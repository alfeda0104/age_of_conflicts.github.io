/**
 * Gestionnaire de Chat temps réel (Général, Alliance, Messages Privés)
 */
import { fetchMessages, sendChatMessage } from './supabaseClient.js';

export function makeDmChannel(idA, idB) {
  return idA < idB ? `dm:${idA}:${idB}` : `dm:${idB}:${idA}`;
}

export class ChatManager {
  constructor(dom, getState, onNotify) {
    this.dom = dom;
    this.getState = getState;
    this.onNotify = onNotify || (() => {});

    this.activeTab = 'general'; // 'general' | 'alliance' | 'dm'
    this.dmTargetId = '';
    this.currentChannel = 'general';
    this.messages = [];
    this.unreadCount = 0;
    this.isOpen = false;

    this._bindEvents();
  }

  _bindEvents() {
    this.dom.tabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.switchTab(btn.dataset.chatTab);
      });
    });

    this.dom.dmSelect.addEventListener('change', () => {
      this.dmTargetId = this.dom.dmSelect.value;
      if (this.activeTab === 'dm') {
        this.loadActiveChannel();
      }
    });

    this.dom.form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const content = this.dom.input.value.trim();
      if (!content) return;

      const { currentPlayer } = this.getState();
      if (!currentPlayer) return;

      const channel = this.resolveChannel();
      if (!channel) return;

      this.dom.input.value = '';
      try {
        await sendChatMessage({
          channel,
          senderId: currentPlayer.id,
          senderName: currentPlayer.username,
          countryName: currentPlayer.country_name,
          countryColor: currentPlayer.color,
          content
        });
      } catch (err) {
        this.onNotify(`Erreur d'envoi : ${err.message}`, 'error');
      }
    });
  }

  setOpen(open) {
    this.isOpen = open;
    if (open) {
      this.unreadCount = 0;
      this._updateBadge();
      this.refreshDmContacts();
      this.loadActiveChannel();
    }
  }

  openDmWith(playerId) {
    this.dmTargetId = playerId;
    this.refreshDmContacts();
    this.dom.dmSelect.value = playerId;
    this.switchTab('dm');
  }

  switchTab(tab) {
    this.activeTab = tab;
    this.dom.tabs.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.chatTab === tab);
    });
    this.dom.dmBar.classList.toggle('hidden', tab !== 'dm');
    this.refreshDmContacts();
    this.loadActiveChannel();
  }

  refreshDmContacts() {
    const { players, currentPlayer } = this.getState();
    const others = players.filter((p) => !currentPlayer || p.id !== currentPlayer.id);
    const prev = this.dmTargetId;

    this.dom.dmSelect.innerHTML = '';
    if (others.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'Aucun autre joueur inscrit';
      this.dom.dmSelect.appendChild(opt);
      this.dmTargetId = '';
      return;
    }

    for (const p of others) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = `${p.flag_emoji} ${p.country_name} (${p.username})`;
      this.dom.dmSelect.appendChild(opt);
    }

    if (prev && others.some((p) => p.id === prev)) {
      this.dmTargetId = prev;
    } else {
      this.dmTargetId = others[0].id;
    }
    this.dom.dmSelect.value = this.dmTargetId;
  }

  resolveChannel() {
    const { currentPlayer } = this.getState();
    if (this.activeTab === 'general') return 'general';
    if (this.activeTab === 'alliance') {
      return currentPlayer?.alliance_id ? `alliance:${currentPlayer.alliance_id}` : null;
    }
    if (this.activeTab === 'dm') {
      if (!currentPlayer || !this.dmTargetId) return null;
      return makeDmChannel(currentPlayer.id, this.dmTargetId);
    }
    return 'general';
  }

  async loadActiveChannel() {
    const channel = this.resolveChannel();
    this.currentChannel = channel;

    if (!channel) {
      this.messages = [];
      this.dom.list.innerHTML = '';
      const empty = document.createElement('div');
      empty.className = 'chat-empty';
      empty.textContent = this.activeTab === 'alliance'
        ? 'Vous ne faites partie d’aucune alliance. Proposez une alliance dans l’onglet Diplomatie pour débloquer ce salon.'
        : 'Sélectionnez un joueur humain pour démarrer une discussion privée.';
      this.dom.list.appendChild(empty);
      this.dom.input.disabled = true;
      return;
    }

    this.dom.input.disabled = false;
    try {
      this.messages = await fetchMessages(channel, 80);
      this.renderMessages();
    } catch (err) {
      this.dom.list.innerHTML = '';
      const errDiv = document.createElement('div');
      errDiv.className = 'chat-empty';
      errDiv.textContent = 'Impossible de charger les messages.';
      this.dom.list.appendChild(errDiv);
    }
  }

  handleIncomingMessage(msg) {
    const { currentPlayer } = this.getState();
    const isMine = currentPlayer && msg.sender_id === currentPlayer.id;

    // Est-ce que ce message nous concerne ?
    const isGeneral = msg.channel === 'general';
    const isMyAlliance = currentPlayer?.alliance_id && msg.channel === `alliance:${currentPlayer.alliance_id}`;
    const isMyDm = currentPlayer && msg.channel.startsWith('dm:') && msg.channel.includes(currentPlayer.id);
    if (!isGeneral && !isMyAlliance && !isMyDm) return;

    if (msg.channel === this.currentChannel) {
      if (!this.messages.some((m) => m.id === msg.id)) {
        this.messages.push(msg);
        this.renderMessages();
      }
    }

    if (!isMine && (!this.isOpen || msg.channel !== this.currentChannel)) {
      this.unreadCount += 1;
      this._updateBadge();
      if (isMyDm) {
        this.onNotify(`Message privé de ${msg.sender_name} (${msg.country_name})`, 'info');
      }
    }
  }

  _updateBadge() {
    if (!this.dom.badge) return;
    this.dom.badge.textContent = this.unreadCount > 99 ? '99+' : String(this.unreadCount);
    this.dom.badge.classList.toggle('hidden', this.unreadCount === 0);
  }

  renderMessages() {
    const { currentPlayer } = this.getState();
    this.dom.list.innerHTML = '';

    if (this.messages.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'chat-empty';
      empty.textContent = 'Aucun message dans ce salon. Lancez la conversation diplomatique !';
      this.dom.list.appendChild(empty);
      return;
    }

    for (const m of this.messages) {
      const isMine = currentPlayer && m.sender_id === currentPlayer.id;
      const item = document.createElement('div');
      item.className = `chat-msg ${isMine ? 'mine' : ''}`;

      const head = document.createElement('div');
      head.className = 'chat-msg-head';

      const dot = document.createElement('span');
      dot.className = 'color-dot';
      dot.style.background = m.country_color || '#d4a84b';

      const author = document.createElement('strong');
      author.textContent = `${m.sender_name}${m.country_name ? ` · ${m.country_name}` : ''}`;

      const time = document.createElement('span');
      time.className = 'chat-time';
      const d = new Date(m.created_at);
      time.textContent = isNaN(d) ? '' : d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

      head.append(dot, author, time);

      const body = document.createElement('div');
      body.className = 'chat-msg-body';
      body.textContent = m.content;

      item.append(head, body);
      this.dom.list.appendChild(item);
    }

    this.dom.list.scrollTop = this.dom.list.scrollHeight;
  }
}
