/**
 * Age of Conflicts — Contrôleur Principal (SPA Grand Strategy Multijoueur)
 */
import { TERRITORIES, TERRITORY_MAP, BUILDINGS, NATION_COLORS, NATION_FLAGS } from './mapData.js';
import { getSupabaseConfig, saveSupabaseConfig, clearSupabaseConfig } from './config.js';
import {
  initSupabase,
  fetchWorldState,
  claimCountry,
  syncResources,
  buildStructure,
  recruitTroops,
  moveTroops,
  attackTerritory,
  sendDiplomacyAction,
  sendTrade,
  subscribeWorldRealtime
} from './supabaseClient.js';
import { MapRenderer } from './mapRenderer.js';
import { ChatManager } from './chatManager.js';

const SESSION_KEY = 'aoc_player_id';

const state = {
  players: [],
  playersById: new Map(),
  territories: [],
  territoriesById: new Map(),
  diplomacy: [],
  warLogs: [],
  currentPlayerId: localStorage.getItem(SESSION_KEY) || null,
  currentPlayer: null,
  selectedTerritoryId: null,
  activeLeftDrawer: null, // null | 'economy' | 'diplomacy' | 'logs'
  activeRightDrawer: null, // null | 'territory' | 'chat'
  pendingOrder: null, // null | { type: 'move' | 'attack', fromId: string }
  connectionStatus: 'disconnected',
  selectedColor: NATION_COLORS[0],
  selectedFlag: NATION_FLAGS[0],
  selectedSpawnId: ''
};

let mapRenderer = null;
let chatManager = null;
let tickInterval = null;

// ===== Utilitaires =====
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
}

function fmtNum(n) {
  return Math.floor(Number(n) || 0).toLocaleString('fr-FR');
}

function fmtRate(r) {
  const val = Math.round(r * 10) / 10;
  return `${val >= 0 ? '+' : ''}${val}/m`;
}

function dipKey(a, b) {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

function getDiplomacyRecord(p1, p2) {
  if (!p1 || !p2 || p1 === p2) return null;
  const key = dipKey(p1, p2);
  return state.diplomacy.find((d) => d.id === key) || null;
}

function getRelation(p1, p2) {
  return getDiplomacyRecord(p1, p2)?.status || 'peace';
}

function getPlayerTerritories(playerId) {
  return state.territories.filter((t) => t.owner_id === playerId);
}

function computeRates(playerId) {
  const owned = getPlayerTerritories(playerId);
  let energy = 0, food = 0, materials = 0, gold = 0, troops = 0;
  for (const t of owned) {
    energy += t.energy_yield + t.power_plant_lvl * 8;
    food += t.food_yield + t.farm_lvl * 9;
    materials += t.materials_yield + t.factory_lvl * 8;
    gold += t.gold_yield + t.factory_lvl * 6;
    troops += t.troops;
  }
  energy -= troops * 0.08;
  food -= troops * 0.12;
  return { energy, food, materials, gold, troops, count: owned.length };
}

function getInterpolatedResources(player) {
  if (!player) return { energy: 0, food: 0, materials: 0, gold: 0 };
  const rates = computeRates(player.id);
  const lastTick = new Date(player.last_tick_at).getTime();
  const elapsedMin = Math.min(1440, Math.max(0, (Date.now() - lastTick) / 60000));
  return {
    energy: Math.max(0, Number(player.energy) + rates.energy * elapsedMin),
    food: Math.max(0, Number(player.food) + rates.food * elapsedMin),
    materials: Math.max(0, Number(player.materials) + rates.materials * elapsedMin),
    gold: Math.max(0, Number(player.gold) + rates.gold * elapsedMin)
  };
}

function showToast(message, type = 'info') {
  const container = $('#toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 4200);
}

// ===== Synchronisation état =====
function rebuildIndexes() {
  state.playersById = new Map(state.players.map((p) => [p.id, p]));
  state.territoriesById = new Map(state.territories.map((t) => [t.id, t]));
  state.currentPlayer = state.currentPlayerId ? (state.playersById.get(state.currentPlayerId) || null) : null;
}

function renderAll() {
  rebuildIndexes();
  renderHUD();
  renderMap();
  if (state.activeLeftDrawer === 'economy') renderEconomyDrawer();
  if (state.activeLeftDrawer === 'diplomacy') renderDiplomacyDrawer();
  if (state.activeLeftDrawer === 'logs') renderLogsDrawer();
  if (state.activeRightDrawer === 'territory' && state.selectedTerritoryId) {
    renderTerritoryInspector(state.selectedTerritoryId);
  }
  chatManager?.refreshDmContacts();
  renderSpawnTerritoryOptions();
}

function renderHUD() {
  const p = state.currentPlayer;
  const hud = $('#top-hud');
  if (!p) {
    hud.classList.add('hud-dimmed');
    $('#hud-country-name').textContent = 'Aucune nation';
    $('#hud-player-name').textContent = 'Rejoignez la partie';
    $('#hud-flag').textContent = '🌍';
    $('#hud-color-bar').style.background = '#475569';
    return;
  }

  hud.classList.remove('hud-dimmed');
  $('#hud-flag').textContent = p.flag_emoji;
  $('#hud-country-name').textContent = p.country_name;
  $('#hud-player-name').textContent = p.username;
  $('#hud-color-bar').style.background = p.color;

  const res = getInterpolatedResources(p);
  const rates = computeRates(p.id);

  $('#res-energy').textContent = fmtNum(res.energy);
  $('#rate-energy').textContent = fmtRate(rates.energy);
  $('#rate-energy').className = `hud-rate ${rates.energy < 0 ? 'neg' : 'pos'}`;

  $('#res-food').textContent = fmtNum(res.food);
  $('#rate-food').textContent = fmtRate(rates.food);
  $('#rate-food').className = `hud-rate ${rates.food < 0 ? 'neg' : 'pos'}`;

  $('#res-materials').textContent = fmtNum(res.materials);
  $('#rate-materials').textContent = fmtRate(rates.materials);
  $('#rate-materials').className = 'hud-rate pos';

  $('#res-gold').textContent = fmtNum(res.gold);
  $('#rate-gold').textContent = fmtRate(rates.gold);
  $('#rate-gold').className = 'hud-rate pos';

  $('#res-troops').textContent = fmtNum(rates.troops);
  $('#res-territories').textContent = `${rates.count}/${TERRITORIES.length} pays`;
  $('#hud-players-count').textContent = `${state.players.length} joueur${state.players.length > 1 ? 's' : ''}`;
}

function renderMap() {
  if (!mapRenderer) return;
  let actionMode = null;
  if (state.pendingOrder && state.currentPlayer) {
    const fromMeta = TERRITORY_MAP[state.pendingOrder.fromId];
    const validTargets = new Set();
    for (const nId of fromMeta.neighbors) {
      const nt = state.territoriesById.get(nId);
      if (!nt) continue;
      if (state.pendingOrder.type === 'move' && nt.owner_id === state.currentPlayer.id) {
        validTargets.add(nId);
      } else if (state.pendingOrder.type === 'attack' && nt.owner_id !== state.currentPlayer.id) {
        validTargets.add(nId);
      }
    }
    actionMode = { ...state.pendingOrder, validTargets };
  }
  mapRenderer.setSelected(state.selectedTerritoryId);
  mapRenderer.setActionMode(actionMode);
  mapRenderer.render({
    territoriesById: state.territoriesById,
    playersById: state.playersById,
    currentPlayer: state.currentPlayer,
    getRelation
  });
}

// ===== Sélection d'un territoire =====
function handleSelectTerritory(id) {
  // Si un ordre militaire (déplacement / attaque) est en attente, clic sur une cible valide ouvre la modale d'ordre
  if (state.pendingOrder && state.currentPlayer) {
    const fromMeta = TERRITORY_MAP[state.pendingOrder.fromId];
    const target = state.territoriesById.get(id);
    if (fromMeta.neighbors.includes(id)) {
      if (state.pendingOrder.type === 'move' && target?.owner_id === state.currentPlayer.id) {
        openOrderModal('move', state.pendingOrder.fromId, id);
        return;
      }
      if (state.pendingOrder.type === 'attack' && target?.owner_id !== state.currentPlayer.id) {
        openOrderModal('attack', state.pendingOrder.fromId, id);
        return;
      }
    }
    cancelPendingOrder();
  }

  state.selectedTerritoryId = id;
  openRightDrawer('territory');
  renderMap();
  renderTerritoryInspector(id);
}

function cancelPendingOrder() {
  state.pendingOrder = null;
  $('#order-banner').classList.add('hidden');
  renderMap();
}

function startPendingOrder(type, fromId) {
  const meta = TERRITORY_MAP[fromId];
  state.pendingOrder = { type, fromId };
  const banner = $('#order-banner');
  banner.classList.remove('hidden');
  $('#order-banner-text').textContent = type === 'attack'
    ? `⚔️ Mode Attaque depuis ${meta.name} — Cliquez sur un territoire voisin surligné en rouge`
    : `🪖 Mode Déplacement depuis ${meta.name} — Cliquez sur un de vos territoires voisins surligné en bleu`;
  renderMap();
}

// ===== Inspecteur de territoire (Tiroir droit) =====
function renderTerritoryInspector(id) {
  const body = $('#territory-drawer-body');
  const meta = TERRITORY_MAP[id];
  const t = state.territoriesById.get(id);
  if (!meta || !t) return;

  const owner = t.owner_id ? state.playersById.get(t.owner_id) : null;
  const isMine = Boolean(state.currentPlayer && owner?.id === state.currentPlayer.id);
  const rel = state.currentPlayer && owner && !isMine ? getRelation(state.currentPlayer.id, owner.id) : null;

  const eYield = t.energy_yield + t.power_plant_lvl * 8;
  const fYield = t.food_yield + t.farm_lvl * 9;
  const mYield = t.materials_yield + t.factory_lvl * 8;
  const gYield = t.gold_yield + t.factory_lvl * 6;
  const defBonus = t.fort_lvl * 25;

  const discount = Math.max(0.5, 1 - t.barracks_lvl * 0.1);
  const recG = Math.ceil(10 * 4 * discount);
  const recF = Math.ceil(10 * 3 * discount);
  const recM = Math.ceil(10 * 2 * discount);

  let ownerBlock = `<div class="owner-pill neutral">🏳️ Territoire neutre (aucun joueur)</div>`;
  if (owner) {
    const relTag = isMine
      ? '<span class="tag tag-blue">Votre territoire</span>'
      : rel === 'war'
        ? '<span class="tag tag-red">En guerre</span>'
        : rel === 'alliance'
          ? '<span class="tag tag-green">Allié</span>'
          : '<span class="tag tag-slate">Paix</span>';
    ownerBlock = `
      <div class="owner-pill">
        <span class="color-dot" style="background:${owner.color}"></span>
        <div class="owner-info">
          <strong>${owner.flag_emoji} ${esc(owner.country_name)}</strong>
          <span>Dirigé par ${esc(owner.username)}</span>
        </div>
        ${relTag}
      </div>
    `;
  }

  let actionsHtml = '';
  if (isMine) {
    actionsHtml = `
      <div class="panel-section">
        <h4>Ordres militaires</h4>
        <div class="btn-row">
          <button class="btn btn-danger" id="btn-start-attack" ${t.troops <= 1 ? 'disabled' : ''}>⚔️ Attaquer voisin</button>
          <button class="btn btn-secondary" id="btn-start-move" ${t.troops <= 1 ? 'disabled' : ''}>🪖 Déplacer</button>
        </div>
      </div>

      <div class="panel-section">
        <h4>Recrutement (Caserne Niv.${t.barracks_lvl})</h4>
        <p class="muted-small">10 troupes = 💰${recG} · 🌾${recF} · 🧱${recM}</p>
        <div class="btn-row">
          <button class="btn btn-primary" data-recruit="10">+10 Troupes</button>
          <button class="btn btn-primary" data-recruit="25">+25</button>
          <button class="btn btn-primary" data-recruit="50">+50</button>
        </div>
      </div>

      <div class="panel-section">
        <h4>Infrastructures du territoire</h4>
        <div class="building-list">
          ${Object.values(BUILDINGS).map((b) => {
            const lvl = t[b.col] || 0;
            const maxed = lvl >= b.maxLevel;
            const mult = Math.pow(1.55, lvl);
            const cm = Math.round(b.baseCost.materials * mult);
            const cg = Math.round(b.baseCost.gold * mult);
            const ce = Math.round(b.baseCost.energy * mult);
            return `
              <div class="building-row">
                <div class="building-info">
                  <div class="building-title">${b.icon} ${b.short} <span class="lvl-badge">Niv.${lvl}/${b.maxLevel}</span></div>
                  <div class="muted-small">${b.desc}</div>
                  ${!maxed ? `<div class="cost-line">🧱${cm} · 💰${cg}${ce > 0 ? ` · ⚡${ce}` : ''}</div>` : '<div class="cost-line">Niveau max atteint</div>'}
                </div>
                <button class="btn btn-sm btn-secondary" data-build="${b.id}" ${maxed ? 'disabled' : ''}>${maxed ? 'Max' : 'Améliorer'}</button>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  } else if (state.currentPlayer) {
    // Territoire neutre ou ennemi
    const myNeighbors = meta.neighbors.filter((nId) => state.territoriesById.get(nId)?.owner_id === state.currentPlayer.id);
    const canAttackDirect = myNeighbors.length > 0 && (!owner || rel === 'war');

    actionsHtml = `
      <div class="panel-section">
        <h4>Actions tactiques</h4>
        ${owner && rel !== 'war' ? `
          <p class="muted-small">Pour envahir un pays contrôlé par un joueur humain, vous devez d’abord lui déclarer la guerre.</p>
          <div class="btn-row">
            <button class="btn btn-danger" id="btn-quick-war">🔥 Déclarer la guerre</button>
            <button class="btn btn-secondary" id="btn-quick-dm">💬 Message privé</button>
          </div>
        ` : ''}
        ${canAttackDirect ? `
          <button class="btn btn-danger full-width" id="btn-attack-this">⚔️ Lancer un assaut sur ${esc(meta.name)}</button>
        ` : myNeighbors.length === 0 ? `
          <p class="muted-small">Aucun de vos territoires n’est adjacent à ${esc(meta.name)}.</p>
        ` : ''}
      </div>
    `;
  }

  body.innerHTML = `
    <div class="terr-header">
      <div class="terr-flag">${meta.flag}</div>
      <div>
        <h3>${esc(meta.name)}</h3>
        <div class="muted-small">${meta.neighbors.length} frontières / liaisons</div>
      </div>
    </div>
    ${ownerBlock}
    <div class="stats-grid">
      <div class="stat-box"><span>🪖 Garnison</span><strong>${t.troops}</strong></div>
      <div class="stat-box"><span>🛡️ Défense</span><strong>+${defBonus}%</strong></div>
      <div class="stat-box"><span>⚡ Énergie</span><strong>+${eYield}/m</strong></div>
      <div class="stat-box"><span>🌾 Nourriture</span><strong>+${fYield}/m</strong></div>
      <div class="stat-box"><span>🧱 Matériaux</span><strong>+${mYield}/m</strong></div>
      <div class="stat-box"><span>💰 Or</span><strong>+${gYield}/m</strong></div>
    </div>
    ${actionsHtml}
  `;

  // Bind événements dynamiques
  body.querySelector('#btn-start-attack')?.addEventListener('click', () => startPendingOrder('attack', id));
  body.querySelector('#btn-start-move')?.addEventListener('click', () => startPendingOrder('move', id));

  body.querySelectorAll('[data-recruit]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const amount = Number(btn.dataset.recruit);
      btn.disabled = true;
      try {
        await recruitTroops(state.currentPlayer.id, id, amount);
        showToast(`+${amount} troupes recrutées à ${meta.name}`, 'success');
        await refreshWorld();
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        btn.disabled = false;
      }
    });
  });

  body.querySelectorAll('[data-build]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const building = btn.dataset.build;
      btn.disabled = true;
      try {
        await buildStructure(state.currentPlayer.id, id, building);
        showToast(`${BUILDINGS[building].short} amélioré(e) à ${meta.name} !`, 'success');
        await refreshWorld();
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        btn.disabled = false;
      }
    });
  });

  body.querySelector('#btn-quick-war')?.addEventListener('click', async () => {
    if (!owner) return;
    try {
      await sendDiplomacyAction(state.currentPlayer.id, owner.id, 'declare_war');
      showToast(`Guerre déclarée contre ${owner.country_name} !`, 'warning');
      await refreshWorld();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  body.querySelector('#btn-quick-dm')?.addEventListener('click', () => {
    if (!owner) return;
    openRightDrawer('chat');
    chatManager.openDmWith(owner.id);
  });

  body.querySelector('#btn-attack-this')?.addEventListener('click', () => {
    const myNeighbors = meta.neighbors
      .map((nId) => state.territoriesById.get(nId))
      .filter((nt) => nt && nt.owner_id === state.currentPlayer.id && nt.troops > 1)
      .sort((a, b) => b.troops - a.troops);
    if (myNeighbors.length === 0) {
      showToast('Aucun territoire adjacent avec plus d’1 troupe disponible.', 'error');
      return;
    }
    openOrderModal('attack', myNeighbors[0].id, id);
  });
}

// ===== Modale d'ordre militaire (Attaque / Déplacement) =====
function openOrderModal(type, fromId, toId) {
  const fromMeta = TERRITORY_MAP[fromId];
  const toMeta = TERRITORY_MAP[toId];
  const fromT = state.territoriesById.get(fromId);
  const toT = state.territoriesById.get(toId);
  const maxSend = Math.max(1, (fromT?.troops || 1) - 1);

  const modal = $('#order-modal');
  modal.classList.remove('hidden');

  $('#order-modal-title').textContent = type === 'attack'
    ? `⚔️ Assaut : ${fromMeta.name} → ${toMeta.name}`
    : `🪖 Déplacement : ${fromMeta.name} → ${toMeta.name}`;

  const slider = $('#order-amount');
  slider.min = 1;
  slider.max = maxSend;
  slider.value = Math.max(1, Math.floor(maxSend * 0.6));

  const updatePreview = () => {
    const amt = Number(slider.value);
    $('#order-amount-label').textContent = `${amt} / ${maxSend} troupes`;
    if (type === 'attack') {
      const energyCost = Math.ceil(amt * 1.2);
      const defBonus = (toT?.fort_lvl || 0) * 25;
      $('#order-details').innerHTML = `
        <div>Coût logistique : <strong>⚡ ${energyCost} Énergie</strong></div>
        <div>Garnison ennemie : <strong>🪖 ${toT?.troops ?? 20}</strong> (Forteresse +${defBonus}%)</div>
      `;
    } else {
      $('#order-details').innerHTML = `<div>Transfert gratuit entre vos territoires adjacents.</div>`;
    }
  };

  slider.oninput = updatePreview;
  updatePreview();

  const confirmBtn = $('#btn-confirm-order');
  confirmBtn.textContent = type === 'attack' ? 'Lancer l’assaut' : 'Déplacer les troupes';
  confirmBtn.className = `btn ${type === 'attack' ? 'btn-danger' : 'btn-primary'}`;

  confirmBtn.onclick = async () => {
    const amt = Number(slider.value);
    confirmBtn.disabled = true;
    try {
      if (type === 'attack') {
        const res = await attackTerritory(state.currentPlayer.id, fromId, toId, amt);
        if (res.won) {
          showToast(`Victoire ! ${toMeta.name} conquis (${res.remaining_troops} survivants).`, 'success');
        } else {
          showToast(`Assaut repoussé sur ${toMeta.name} (${res.attacker_losses} pertes).`, 'warning');
        }
      } else {
        await moveTroops(state.currentPlayer.id, fromId, toId, amt);
        showToast(`${amt} troupes déplacées vers ${toMeta.name}.`, 'success');
      }
      modal.classList.add('hidden');
      cancelPendingOrder();
      await refreshWorld();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      confirmBtn.disabled = false;
    }
  };
}

// ===== Tiroir Gauche : Économie =====
function renderEconomyDrawer() {
  const body = $('#left-drawer-body');
  const p = state.currentPlayer;
  if (!p) {
    body.innerHTML = '<p class="muted-small">Rejoignez la partie pour gérer votre économie.</p>';
    return;
  }
  const owned = getPlayerTerritories(p.id);
  const rates = computeRates(p.id);
  const upkeepFood = (rates.troops * 0.12).toFixed(1);
  const upkeepEnergy = (rates.troops * 0.08).toFixed(1);

  body.innerHTML = `
    <div class="panel-section">
      <h4>Bilan de production net</h4>
      <div class="stats-grid">
        <div class="stat-box"><span>⚡ Énergie</span><strong class="${rates.energy < 0 ? 'text-danger' : ''}">${fmtRate(rates.energy)}</strong></div>
        <div class="stat-box"><span>🌾 Nourriture</span><strong class="${rates.food < 0 ? 'text-danger' : ''}">${fmtRate(rates.food)}</strong></div>
        <div class="stat-box"><span>🧱 Matériaux</span><strong>${fmtRate(rates.materials)}</strong></div>
        <div class="stat-box"><span>💰 Or</span><strong>${fmtRate(rates.gold)}</strong></div>
      </div>
      <p class="muted-small" style="margin-top:8px;">Entretien armée (${rates.troops} troupes) : -${upkeepFood} 🌾/m · -${upkeepEnergy} ⚡/m</p>
    </div>

    <div class="panel-section">
      <h4>Vos territoires (${owned.length})</h4>
      <div class="list-stack">
        ${owned.map((t) => {
          const m = TERRITORY_MAP[t.id];
          return `
            <button class="list-card" data-focus-terr="${t.id}">
              <div>
                <strong>${m.flag} ${esc(m.name)}</strong>
                <div class="muted-small">⚡${t.power_plant_lvl} · 🌾${t.farm_lvl} · 🧱${t.factory_lvl} · 🛡️${t.fort_lvl} · 🪖${t.barracks_lvl}</div>
              </div>
              <span class="troop-badge">🪖 ${t.troops}</span>
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `;

  body.querySelectorAll('[data-focus-terr]').forEach((btn) => {
    btn.addEventListener('click', () => handleSelectTerritory(btn.dataset.focusTerr));
  });
}

// ===== Tiroir Gauche : Diplomatie & Classement =====
function renderDiplomacyDrawer() {
  const body = $('#left-drawer-body');
  const me = state.currentPlayer;

  const ranked = [...state.players].map((p) => {
    const owned = getPlayerTerritories(p.id);
    const troops = owned.reduce((s, t) => s + t.troops, 0);
    return { ...p, territoryCount: owned.length, totalTroops: troops };
  }).sort((a, b) => b.territoryCount - a.territoryCount || b.totalTroops - a.totalTroops);

  if (ranked.length === 0) {
    body.innerHTML = '<p class="muted-small">Aucun joueur humain inscrit pour le moment.</p>';
    return;
  }

  body.innerHTML = `
    <div class="panel-section">
      <h4>Nations humaines (${ranked.length})</h4>
      <div class="list-stack">
        ${ranked.map((p, idx) => {
          const isMe = me && p.id === me.id;
          const dip = me && !isMe ? getDiplomacyRecord(me.id, p.id) : null;
          const status = dip?.status || 'peace';

          let badge = '<span class="tag tag-slate">Paix</span>';
          if (isMe) badge = '<span class="tag tag-blue">Vous</span>';
          else if (status === 'war') badge = '<span class="tag tag-red">Guerre</span>';
          else if (status === 'alliance') badge = '<span class="tag tag-green">Allié</span>';
          else if (status === 'pending_alliance') badge = '<span class="tag tag-amber">Alliance en attente</span>';
          else if (status === 'pending_peace') badge = '<span class="tag tag-amber">Paix en attente</span>';

          let btns = '';
          if (me && !isMe) {
            if (status === 'peace') {
              btns = `
                <button class="btn btn-xs btn-danger" data-dip="${p.id}" data-act="declare_war">Guerre</button>
                <button class="btn btn-xs btn-success" data-dip="${p.id}" data-act="propose_alliance">Allier</button>
              `;
            } else if (status === 'pending_alliance') {
              btns = dip.proposed_by !== me.id
                ? `<button class="btn btn-xs btn-success" data-dip="${p.id}" data-act="accept_alliance">Accepter alliance</button>`
                : `<span class="muted-small">Proposition envoyée</span>`;
            } else if (status === 'alliance') {
              btns = `<button class="btn btn-xs btn-secondary" data-dip="${p.id}" data-act="break_alliance">Rompre</button>`;
            } else if (status === 'war') {
              btns = `<button class="btn btn-xs btn-secondary" data-dip="${p.id}" data-act="propose_peace">Proposer paix</button>`;
            } else if (status === 'pending_peace') {
              btns = dip.proposed_by !== me.id
                ? `<button class="btn btn-xs btn-success" data-dip="${p.id}" data-act="accept_peace">Signer paix</button>`
                : `<span class="muted-small">Paix proposée</span>`;
            }

            btns += `
              <button class="btn btn-xs btn-secondary" data-trade="${p.id}">📦 Envoyer</button>
              <button class="btn btn-xs btn-secondary" data-dm="${p.id}">💬</button>
            `;
          }

          return `
            <div class="dip-card">
              <div class="dip-top">
                <div class="dip-id">
                  <span class="rank-num">#${idx + 1}</span>
                  <span class="color-dot" style="background:${p.color}"></span>
                  <div>
                    <strong>${p.flag_emoji} ${esc(p.country_name)}</strong>
                    <div class="muted-small">${esc(p.username)} · ${p.territoryCount} pays · 🪖${p.totalTroops}</div>
                  </div>
                </div>
                ${badge}
              </div>
              ${btns ? `<div class="dip-actions">${btns}</div>` : ''}
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;

  body.querySelectorAll('[data-dip]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await sendDiplomacyAction(me.id, btn.dataset.dip, btn.dataset.act);
        showToast('Action diplomatique transmise.', 'success');
        await refreshWorld();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  body.querySelectorAll('[data-dm]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openRightDrawer('chat');
      chatManager.openDmWith(btn.dataset.dm);
    });
  });

  body.querySelectorAll('[data-trade]').forEach((btn) => {
    btn.addEventListener('click', () => openTradeModal(btn.dataset.trade));
  });
}

function openTradeModal(targetId) {
  const target = state.playersById.get(targetId);
  if (!target || !state.currentPlayer) return;
  const modal = $('#trade-modal');
  modal.classList.remove('hidden');
  $('#trade-modal-title').textContent = `📦 Envoyer des ressources à ${target.country_name}`;
  $('#trade-amount').value = 50;

  $('#btn-confirm-trade').onclick = async () => {
    const resource = $('#trade-resource').value;
    const amount = Number($('#trade-amount').value);
    try {
      await sendTrade(state.currentPlayer.id, targetId, resource, amount);
      showToast(`${amount} ${resource} envoyés à ${target.country_name}.`, 'success');
      modal.classList.add('hidden');
      await refreshWorld();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };
}

// ===== Tiroir Gauche : Journal des Guerres =====
function renderLogsDrawer() {
  const body = $('#left-drawer-body');
  if (state.warLogs.length === 0) {
    body.innerHTML = '<p class="muted-small">Aucun événement géopolitique enregistré pour le moment.</p>';
    return;
  }
  body.innerHTML = `
    <div class="log-list">
      ${state.warLogs.map((l) => {
        const d = new Date(l.created_at);
        const time = isNaN(d) ? '' : d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        return `
          <div class="log-item log-${esc(l.event_type)}">
            <span class="log-time">${time}</span>
            <p>${esc(l.summary)}</p>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

// ===== Gestion des tiroirs =====
function openLeftDrawer(name) {
  const drawer = $('#left-drawer');
  if (state.activeLeftDrawer === name) {
    closeLeftDrawer();
    return;
  }
  state.activeLeftDrawer = name;
  drawer.classList.remove('hidden');

  const titles = {
    economy: '⚒️ Économie & Territoires',
    diplomacy: '🤝 Diplomatie & Classement',
    logs: '📜 Chronique Mondiale'
  };
  $('#left-drawer-title').textContent = titles[name] || '';

  $$('[data-left-tab]').forEach((b) => b.classList.toggle('active', b.dataset.leftTab === name));

  if (name === 'economy') renderEconomyDrawer();
  if (name === 'diplomacy') renderDiplomacyDrawer();
  if (name === 'logs') renderLogsDrawer();
}

function closeLeftDrawer() {
  state.activeLeftDrawer = null;
  $('#left-drawer').classList.add('hidden');
  $$('[data-left-tab]').forEach((b) => b.classList.remove('active'));
}

function openRightDrawer(name) {
  state.activeRightDrawer = name;
  $('#territory-drawer').classList.toggle('hidden', name !== 'territory');
  $('#chat-drawer').classList.toggle('hidden', name !== 'chat');
  $('#btn-toggle-chat').classList.toggle('active', name === 'chat');
  chatManager?.setOpen(name === 'chat');
}

function closeRightDrawer() {
  state.activeRightDrawer = null;
  $('#territory-drawer').classList.add('hidden');
  $('#chat-drawer').classList.add('hidden');
  $('#btn-toggle-chat').classList.remove('active');
  chatManager?.setOpen(false);
}

// ===== Écran d'accueil / Rejoindre un pays =====
function renderSpawnTerritoryOptions() {
  const sel = $('#join-territory');
  if (!sel) return;
  const prev = sel.value;
  sel.innerHTML = '';

  const available = TERRITORIES.filter((m) => !state.territoriesById.get(m.id)?.owner_id);
  if (available.length === 0) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = 'Tous les pays sont déjà occupés (reconnectez-vous avec votre pseudo)';
    sel.appendChild(opt);
    return;
  }

  for (const m of available) {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = `${m.flag} ${m.name} (⚡${m.yields.energy} 🌾${m.yields.food} 🧱${m.yields.materials} 💰${m.yields.gold})`;
    sel.appendChild(opt);
  }
  if (prev && available.some((m) => m.id === prev)) sel.value = prev;
}

function initOnboardingPickers() {
  const colorWrap = $('#color-picker');
  colorWrap.innerHTML = '';
  for (const c of NATION_COLORS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `color-swatch ${c === state.selectedColor ? 'active' : ''}`;
    btn.style.background = c;
    btn.onclick = () => {
      state.selectedColor = c;
      colorWrap.querySelectorAll('.color-swatch').forEach((s) => s.classList.remove('active'));
      btn.classList.add('active');
    };
    colorWrap.appendChild(btn);
  }

  const flagWrap = $('#flag-picker');
  flagWrap.innerHTML = '';
  for (const f of NATION_FLAGS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `flag-swatch ${f === state.selectedFlag ? 'active' : ''}`;
    btn.textContent = f;
    btn.onclick = () => {
      state.selectedFlag = f;
      flagWrap.querySelectorAll('.flag-swatch').forEach((s) => s.classList.remove('active'));
      btn.classList.add('active');
    };
    flagWrap.appendChild(btn);
  }
}

// ===== Connexion Supabase & Boot =====
async function refreshWorld() {
  const data = await fetchWorldState();
  state.players = data.players;
  state.territories = data.territories;
  state.diplomacy = data.diplomacy;
  state.warLogs = data.warLogs;
  renderAll();
}

async function bootBackend() {
  const cfg = getSupabaseConfig();
  const setupModal = $('#setup-modal');
  const joinModal = $('#join-modal');

  if (!cfg.isConfigured) {
    $('#conn-dot').className = 'conn-dot offline';
    $('#conn-label').textContent = 'Non configuré';
    setupModal.classList.remove('hidden');
    joinModal.classList.add('hidden');
    // Afficher quand même la carte vide en fond
    state.territories = TERRITORIES.map((m) => ({
      id: m.id, name: m.name, region: m.region, owner_id: null, troops: 20,
      energy_yield: m.yields.energy, food_yield: m.yields.food,
      materials_yield: m.yields.materials, gold_yield: m.yields.gold,
      power_plant_lvl: 0, farm_lvl: 0, factory_lvl: 0, fort_lvl: 0, barracks_lvl: 0
    }));
    renderAll();
    return;
  }

  initSupabase();
  try {
    await refreshWorld();
    setupModal.classList.add('hidden');

    if (state.currentPlayer) {
      await syncResources(state.currentPlayer.id);
      await refreshWorld();
      joinModal.classList.add('hidden');
    } else {
      joinModal.classList.remove('hidden');
    }

    subscribeWorldRealtime({
      onConnectionStatus: (status) => {
        state.connectionStatus = status;
        const ok = status === 'SUBSCRIBED';
        $('#conn-dot').className = `conn-dot ${ok ? 'online' : 'connecting'}`;
        $('#conn-label').textContent = ok ? 'Temps réel' : 'Connexion...';
      },
      onTerritoryChange: (payload) => {
        const updated = payload.new;
        if (!updated) return;
        const idx = state.territories.findIndex((t) => t.id === updated.id);
        if (idx >= 0) state.territories[idx] = updated;
        else state.territories.push(updated);
        renderAll();
      },
      onPlayerChange: (payload) => {
        const updated = payload.new;
        if (!updated) return;
        const idx = state.players.findIndex((p) => p.id === updated.id);
        if (idx >= 0) state.players[idx] = updated;
        else state.players.push(updated);
        renderAll();
      },
      onDiplomacyChange: (payload) => {
        const updated = payload.new;
        if (!updated) return;
        const idx = state.diplomacy.findIndex((d) => d.id === updated.id);
        if (idx >= 0) state.diplomacy[idx] = updated;
        else state.diplomacy.push(updated);
        renderAll();
      },
      onWarLogInsert: (log) => {
        state.warLogs.unshift(log);
        if (state.warLogs.length > 60) state.warLogs.pop();
        if (state.activeLeftDrawer === 'logs') renderLogsDrawer();
        if (log.event_type === 'war_declared' || log.event_type === 'conquest') {
          showToast(log.summary, 'warning');
        }
      },
      onMessageInsert: (msg) => {
        chatManager?.handleIncomingMessage(msg);
      }
    });
  } catch (err) {
    console.error(err);
    $('#conn-dot').className = 'conn-dot offline';
    $('#conn-label').textContent = 'Erreur DB';
    showToast(`Erreur Supabase : ${err.message}`, 'error');
    setupModal.classList.remove('hidden');
  }
}

// ===== Initialisation DOM =====
function initApp() {
  mapRenderer = new MapRenderer($('#map-container'), $('#map-tooltip'), {
    onSelect: handleSelectTerritory
  });

  chatManager = new ChatManager(
    {
      tabs: $$('[data-chat-tab]'),
      dmBar: $('#chat-dm-bar'),
      dmSelect: $('#chat-dm-select'),
      list: $('#chat-messages'),
      form: $('#chat-form'),
      input: $('#chat-input'),
      badge: $('#chat-unread-badge')
    },
    () => state,
    showToast
  );

  initOnboardingPickers();

  // Contrôles de carte
  $('#btn-zoom-in').onclick = () => mapRenderer.zoomBy(1.22);
  $('#btn-zoom-out').onclick = () => mapRenderer.zoomBy(0.82);
  $('#btn-zoom-reset').onclick = () => mapRenderer.resetView();

  $$('[data-map-layer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      $$('[data-map-layer]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      mapRenderer.setLayer(btn.dataset.mapLayer);
    });
  });

  // Tiroirs
  $$('[data-left-tab]').forEach((btn) => {
    btn.addEventListener('click', () => openLeftDrawer(btn.dataset.leftTab));
  });
  $('#btn-close-left').onclick = closeLeftDrawer;
  $('#btn-close-territory').onclick = closeRightDrawer;
  $('#btn-close-chat').onclick = closeRightDrawer;
  $('#btn-toggle-chat').onclick = () => {
    if (state.activeRightDrawer === 'chat') closeRightDrawer();
    else openRightDrawer('chat');
  };

  $('#btn-cancel-order').onclick = cancelPendingOrder;
  $('#btn-close-order-modal').onclick = () => $('#order-modal').classList.add('hidden');
  $('#btn-close-trade-modal').onclick = () => $('#trade-modal').classList.add('hidden');

  // Paramètres & Déconnexion
  $('#btn-open-settings').onclick = () => {
    const cfg = getSupabaseConfig();
    $('#setup-url').value = cfg.url;
    $('#setup-key').value = cfg.key;
    $('#setup-modal').classList.remove('hidden');
  };
  $('#btn-close-setup').onclick = () => $('#setup-modal').classList.add('hidden');

  $('#setup-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = $('#setup-url').value.trim();
    const key = $('#setup-key').value.trim();
    if (!url.startsWith('https://') || !key) {
      showToast('Veuillez saisir une URL https:// et une clé anon valides.', 'error');
      return;
    }
    saveSupabaseConfig(url, key);
    showToast('Configuration Supabase enregistrée ! Connexion...', 'success');
    await bootBackend();
  });

  $('#btn-reset-setup').onclick = () => {
    clearSupabaseConfig();
    localStorage.removeItem(SESSION_KEY);
    location.reload();
  };

  $('#btn-logout').onclick = () => {
    localStorage.removeItem(SESSION_KEY);
    state.currentPlayerId = null;
    state.currentPlayer = null;
    renderAll();
    $('#join-modal').classList.remove('hidden');
  };

  // Formulaire rejoindre / reprendre un pays
  $('#join-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = $('#join-username').value.trim();
    const pin = $('#join-pin').value.trim() || '0000';
    const territoryId = $('#join-territory').value;
    const countryName = $('#join-country-name').value.trim();

    if (!username) {
      showToast('Veuillez saisir un pseudo.', 'error');
      return;
    }

    const submitBtn = $('#btn-join-submit');
    submitBtn.disabled = true;
    try {
      const player = await claimCountry({
        username,
        pin,
        territoryId,
        countryName,
        color: state.selectedColor,
        flag: state.selectedFlag
      });
      state.currentPlayerId = player.id;
      localStorage.setItem(SESSION_KEY, player.id);
      $('#join-modal').classList.add('hidden');
      showToast(`Bienvenue, commandant ${player.username} (${player.country_name}) !`, 'success');
      await refreshWorld();
      if (territoryId) handleSelectTerritory(territoryId);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      submitBtn.disabled = false;
    }
  });

  // Interpolation fluide des ressources chaque seconde
  tickInterval = setInterval(() => {
    if (state.currentPlayer) renderHUD();
  }, 1000);

  bootBackend();
}

document.addEventListener('DOMContentLoaded', initApp);
