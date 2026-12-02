/**
 * Moteur de rendu de la carte du monde SVG interactive (Zoom, Pan, Calques, Ordres militaires)
 */
import { MAP_VIEWBOX, TERRITORIES, TERRITORY_MAP, SEA_LANES } from './mapData.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const SPECIALTY_COLORS = {
  energy: '#d97706',
  food: '#16a34a',
  materials: '#0284c7',
  gold: '#ca8a04'
};

export class MapRenderer {
  constructor(containerEl, tooltipEl, callbacks = {}) {
    this.container = containerEl;
    this.tooltip = tooltipEl;
    this.onSelect = callbacks.onSelect || (() => {});

    this.layer = 'political'; // 'political' | 'resources' | 'diplomacy'
    this.selectedId = null;
    this.actionMode = null; // null | { type: 'move' | 'attack', fromId: string, validTargets: Set<string> }

    // État de caméra (zoom/pan)
    this.scale = 1;
    this.tx = 0;
    this.ty = 0;
    this.isDragging = false;
    this.dragMoved = false;
    this.dragStart = { x: 0, y: 0, tx: 0, ty: 0 };

    this.pathEls = new Map();
    this.badgeEls = new Map();
    this.lastState = null;

    this._buildSVG();
    this._bindInteractions();
  }

  _el(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  _buildSVG() {
    this.container.innerHTML = '';

    this.svg = this._el('svg', {
      viewBox: `0 0 ${MAP_VIEWBOX.width} ${MAP_VIEWBOX.height}`,
      class: 'world-svg',
      preserveAspectRatio: 'xMidYMid meet'
    });

    // Définitions (filtres légers + motif océan)
    const defs = this._el('defs');
    const radial = this._el('radialGradient', { id: 'oceanGrad', cx: '50%', cy: '45%', r: '65%' });
    radial.append(
      this._el('stop', { offset: '0%', 'stop-color': '#101b2d' }),
      this._el('stop', { offset: '100%', 'stop-color': '#070c14' })
    );
    defs.appendChild(radial);
    this.svg.appendChild(defs);

    // Fond océanique
    this.svg.appendChild(this._el('rect', {
      x: 0, y: 0, width: MAP_VIEWBOX.width, height: MAP_VIEWBOX.height,
      fill: 'url(#oceanGrad)'
    }));

    // Groupe transformable (zoom + pan)
    this.viewport = this._el('g', { class: 'map-viewport' });
    this.svg.appendChild(this.viewport);

    // Parallèles & méridiens subtils
    const gridGroup = this._el('g', { class: 'map-graticule' });
    for (let x = 100; x < MAP_VIEWBOX.width; x += 100) {
      gridGroup.appendChild(this._el('line', { x1: x, y1: 0, x2: x, y2: MAP_VIEWBOX.height }));
    }
    for (let y = 100; y < MAP_VIEWBOX.height; y += 100) {
      gridGroup.appendChild(this._el('line', { x1: 0, y1: y, x2: MAP_VIEWBOX.width, y2: y }));
    }
    this.viewport.appendChild(gridGroup);

    // Liaisons maritimes
    const lanesGroup = this._el('g', { class: 'sea-lanes' });
    for (const [aId, bId] of SEA_LANES) {
      const a = TERRITORY_MAP[aId];
      const b = TERRITORY_MAP[bId];
      if (!a || !b) continue;
      lanesGroup.appendChild(this._el('line', {
        x1: a.cx, y1: a.cy, x2: b.cx, y2: b.cy,
        class: 'sea-lane'
      }));
    }
    this.viewport.appendChild(lanesGroup);

    // Couche territoires
    const terrGroup = this._el('g', { class: 'territories-layer' });
    const labelsGroup = this._el('g', { class: 'labels-layer' });

    for (const t of TERRITORIES) {
      const path = this._el('path', {
        d: t.path,
        class: 'territory-path',
        'data-id': t.id
      });
      path.addEventListener('click', (e) => {
        if (this.dragMoved) return;
        e.stopPropagation();
        this.onSelect(t.id);
      });
      path.addEventListener('mouseenter', (e) => this._showTooltip(t.id, e));
      path.addEventListener('mousemove', (e) => this._moveTooltip(e));
      path.addEventListener('mouseleave', () => this._hideTooltip());

      terrGroup.appendChild(path);
      this.pathEls.set(t.id, path);

      // Marqueur central (nom + pastille troupes)
      const g = this._el('g', {
        class: 'territory-marker',
        transform: `translate(${t.cx}, ${t.cy})`,
        'pointer-events': 'none'
      });

      const dot = this._el('circle', { r: 3.2, cy: -11, class: 'capital-dot' });
      const label = this._el('text', { y: -1, class: 'territory-label', 'text-anchor': 'middle' });
      label.textContent = t.name.length > 18 ? t.name.slice(0, 16) + '…' : t.name;

      const pill = this._el('rect', {
        x: -22, y: 4, width: 44, height: 15, rx: 4,
        class: 'troop-pill'
      });
      const troopText = this._el('text', {
        y: 14.5, class: 'troop-text', 'text-anchor': 'middle'
      });
      troopText.textContent = '20';

      g.append(dot, label, pill, troopText);
      labelsGroup.appendChild(g);
      this.badgeEls.set(t.id, { group: g, dot, label, pill, troopText });
    }

    this.viewport.append(terrGroup, labelsGroup);
    this.container.appendChild(this.svg);
  }

  _bindInteractions() {
    this.svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.14 : 0.88;
      this.zoomBy(factor);
    }, { passive: false });

    this.svg.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.isDragging = true;
      this.dragMoved = false;
      this.dragStart = { x: e.clientX, y: e.clientY, tx: this.tx, ty: this.ty };
      this.svg.classList.add('dragging');
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.dragStart.x;
      const dy = e.clientY - this.dragStart.y;
      if (Math.hypot(dx, dy) > 4) this.dragMoved = true;

      const rect = this.svg.getBoundingClientRect();
      const ratioX = MAP_VIEWBOX.width / Math.max(1, rect.width);
      const ratioY = MAP_VIEWBOX.height / Math.max(1, rect.height);
      this.tx = this.dragStart.tx + dx * ratioX;
      this.ty = this.dragStart.ty + dy * ratioY;
      this._applyTransform();
    });

    window.addEventListener('pointerup', () => {
      if (!this.isDragging) return;
      this.isDragging = false;
      this.svg.classList.remove('dragging');
      setTimeout(() => { this.dragMoved = false; }, 0);
    });
  }

  zoomBy(factor) {
    const next = Math.min(3.2, Math.max(0.85, this.scale * factor));
    const cx = MAP_VIEWBOX.width / 2;
    const cy = MAP_VIEWBOX.height / 2;
    const ratio = next / this.scale;
    this.tx = cx - (cx - this.tx) * ratio;
    this.ty = cy - (cy - this.ty) * ratio;
    this.scale = next;
    this._applyTransform();
  }

  resetView() {
    this.scale = 1;
    this.tx = 0;
    this.ty = 0;
    this._applyTransform();
  }

  _applyTransform() {
    this.viewport.setAttribute('transform', `translate(${this.tx.toFixed(1)}, ${this.ty.toFixed(1)}) scale(${this.scale.toFixed(3)})`);
  }

  setLayer(layer) {
    this.layer = layer;
    if (this.lastState) this.render(this.lastState);
  }

  setSelected(id) {
    this.selectedId = id;
    if (this.lastState) this.render(this.lastState);
  }

  setActionMode(mode) {
    this.actionMode = mode;
    if (this.lastState) this.render(this.lastState);
  }

  render(state) {
    this.lastState = state;
    const { territoriesById, playersById, currentPlayer, getRelation } = state;

    for (const meta of TERRITORIES) {
      const t = territoriesById.get(meta.id);
      const path = this.pathEls.get(meta.id);
      const badge = this.badgeEls.get(meta.id);
      if (!path || !badge) continue;

      const owner = t?.owner_id ? playersById.get(t.owner_id) : null;
      let fill = '#1a2436';

      if (this.layer === 'political') {
        fill = owner ? owner.color : '#1b2638';
      } else if (this.layer === 'resources') {
        fill = SPECIALTY_COLORS[meta.specialty] || '#334155';
      } else if (this.layer === 'diplomacy') {
        if (!owner) {
          fill = '#1b2638';
        } else if (currentPlayer && owner.id === currentPlayer.id) {
          fill = '#2563eb';
        } else if (currentPlayer) {
          const rel = getRelation(currentPlayer.id, owner.id);
          if (rel === 'alliance') fill = '#16a34a';
          else if (rel === 'war') fill = '#dc2626';
          else fill = '#475569';
        } else {
          fill = '#475569';
        }
      }

      path.style.fill = fill;
      path.style.fillOpacity = owner || this.layer === 'resources' ? '0.78' : '0.92';

      path.classList.toggle('is-selected', this.selectedId === meta.id);
      path.classList.toggle('is-mine', Boolean(currentPlayer && owner?.id === currentPlayer.id));

      const isTarget = Boolean(this.actionMode?.validTargets?.has(meta.id));
      path.classList.toggle('is-action-target', isTarget);
      path.classList.toggle('is-attack-target', isTarget && this.actionMode?.type === 'attack');
      path.classList.toggle('is-move-target', isTarget && this.actionMode?.type === 'move');

      const troops = t ? t.troops : 20;
      const fortIcon = t && t.fort_lvl > 0 ? '🛡' : '';
      badge.troopText.textContent = `${fortIcon}${troops}`;
      badge.pill.style.stroke = owner ? owner.color : '#334155';
      badge.dot.style.fill = owner ? '#f8fafc' : '#64748b';
    }
  }

  _showTooltip(id, e) {
    if (!this.tooltip || !this.lastState) return;
    const meta = TERRITORY_MAP[id];
    const t = this.lastState.territoriesById.get(id);
    const owner = t?.owner_id ? this.lastState.playersById.get(t.owner_id) : null;

    const ownerHtml = owner
      ? `<span class="tt-owner"><span class="color-dot" style="background:${owner.color}"></span>${owner.flag_emoji} ${this._esc(owner.country_name)} (${this._esc(owner.username)})</span>`
      : `<span class="tt-neutral">Territoire neutre (disponible)</span>`;

    const troops = t ? t.troops : 20;
    const fort = t ? t.fort_lvl : 0;
    const eYield = (t?.energy_yield ?? meta.yields.energy) + (t?.power_plant_lvl ?? 0) * 8;
    const fYield = (t?.food_yield ?? meta.yields.food) + (t?.farm_lvl ?? 0) * 9;
    const mYield = (t?.materials_yield ?? meta.yields.materials) + (t?.factory_lvl ?? 0) * 8;
    const gYield = (t?.gold_yield ?? meta.yields.gold) + (t?.factory_lvl ?? 0) * 6;

    this.tooltip.innerHTML = `
      <div class="tt-title">${meta.flag} ${this._esc(meta.name)}</div>
      ${ownerHtml}
      <div class="tt-stats">
        <span>🪖 ${troops} troupes</span>
        ${fort > 0 ? `<span>🛡️ Fort Niv.${fort}</span>` : ''}
      </div>
      <div class="tt-yields">
        <span>⚡+${eYield}</span>
        <span>🌾+${fYield}</span>
        <span>🧱+${mYield}</span>
        <span>💰+${gYield}</span>
      </div>
    `;
    this.tooltip.classList.add('visible');
    this._moveTooltip(e);
  }

  _moveTooltip(e) {
    if (!this.tooltip) return;
    const pad = 16;
    const rect = this.tooltip.getBoundingClientRect();
    let left = e.clientX + pad;
    let top = e.clientY + pad;
    if (left + rect.width > window.innerWidth - 10) left = e.clientX - rect.width - pad;
    if (top + rect.height > window.innerHeight - 10) top = e.clientY - rect.height - pad;
    this.tooltip.style.left = `${left}px`;
    this.tooltip.style.top = `${top}px`;
  }

  _hideTooltip() {
    this.tooltip?.classList.remove('visible');
  }

  _esc(str) {
    return String(str ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
  }
}
