// js/components/player-rename-modal.js: Lightweight modal to rename a player

class PlayerRenameModal extends HTMLElement {
  constructor() {
    super();
    this._handleClick = this._handleClick.bind(this);
    this._handleKeyDown = this._handleKeyDown.bind(this);
    this._handleContextMenu = this._handleContextMenu.bind(this);
    this._handleInput = this._handleInput.bind(this);
    this._positionCard = this._positionCard.bind(this);
  }

  static get observedAttributes() {
    return ['player', 'current-name', 'theme'];
  }

  connectedCallback() {
    this.render();
    this._bindEvents();
    this._syncButtons();
    this._positionCard();
    this._focusInput();
    window.addEventListener('resize', this._positionCard);
  }

  disconnectedCallback() {
    this.removeEventListener('click', this._handleClick);
    this.removeEventListener('contextmenu', this._handleContextMenu);
    document.removeEventListener('keydown', this._handleKeyDown, { capture: true });
    window.removeEventListener('resize', this._positionCard);
  }

  /** @returns {Player} */
  get player() {
    return this.getAttribute('player') === 'white' ? 'white' : 'black';
  }

  /** @returns {string} */
  get defaultName() {
    return this.getAttribute('player') === 'white' ? 'Player 2' : 'Player 1';
  }

  /** @returns {string} */
  get originalName() {
    const raw = this.getAttribute('current-name');
    return (raw && raw.trim()) || this.defaultName;
  }

  /** @returns {'card' | 'floating'} */
  get theme() {
    return this.getAttribute('theme') === 'card' ? 'card' : 'floating';
  }

  /**
   * @param {string} name
   * @param {string | null} oldValue
   * @param {string | null} newValue
   */
  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue || !this.isConnected) return;
    if (name === 'theme') {
      const card = this.querySelector('.modal-card');
      if (card) {
        card.classList.toggle('card', this.theme === 'card');
        card.classList.toggle('floating', this.theme === 'floating');
        return;
      }
    }
    this.render();
    this._bindEvents();
    this._syncButtons();
  }

  render() {
    const sideLabel = this.player === 'white' ? 'Player 2' : 'Player 1';
    const initialValue = this.originalName;

    // Inherit any active checker CSS from player's scoreboard if present
    const scoreboardEl = document.getElementById(`scoreboard-${this.player}`);
    const panel = /** @type {HTMLElement | null} */ (
      scoreboardEl?.querySelector('.scoreboard-panel') ?? null
    );
    const accentVar = panel?.
        style.getPropertyValue('--checker-accent-color') || '';
    
    this.innerHTML = `
      <div class="modal-backdrop">
        <div
          class="modal-card rename-popover ${this.theme} player-${this.player}"
          style="${accentVar ? `--checker-accent-color: ${accentVar}` : ''}"
        >
          <div class="rename-header">
            <span class="rename-badge ${this.player}" aria-hidden="true"></span>
            <h2>Rename ${sideLabel}</h2>
          </div>

          <button
            type="button"
            id="rename-close"
            class="modal-close-btn"
            title="Close"
            aria-label="Close"
          >&times;</button>

          <div class="rename-field">
            <label for="rename-input">Display Name</label>
            <input
              id="rename-input"
              type="text"
              maxlength="64"
              value="${this._escapeAttr(initialValue)}"
              autocomplete="off"
            />
          </div>

          <div class="modal-actions rename-actions">
            <button type="button" id="rename-reset" class="modal-btn secondary">
              Reset
            </button>
            <button type="button" id="rename-cancel" class="modal-btn secondary">
              Cancel
            </button>
            <button type="button" id="rename-save" class="modal-btn primary" disabled>
              Save
            </button>
          </div>
        </div>      
      </div>
      <style>${this._styles()}</style>
    `;
  }

  _bindEvents() {
    this.removeEventListener('click', this._handleClick);
    this.removeEventListener('contextmenu', this._handleContextMenu);
    document.removeEventListener('keydown', this._handleKeyDown, { capture: true });

    this.addEventListener('click', this._handleClick);
    this.addEventListener('contextmenu', this._handleContextMenu);
    document.addEventListener('keydown', this._handleKeyDown, { capture: true });

    const input = /** @type {HTMLInputElement | null} */
      (this.querySelector('#rename-input'));
    input?.removeEventListener('input', this._handleInput);
    input?.addEventListener('input', this._handleInput);
  }

  _handleInput() {
    this._syncButtons();
  }

  _syncButtons() {
    const input = /** @type {HTMLInputElement | null} */ 
      (this.querySelector('#rename-input'));
    const saveBtn = /** @type {HTMLButtonElement | null} */
      (this.querySelector('#rename-save'));
    const resetBtn = /** @type {HTMLButtonElement | null} */
      (this.querySelector('#rename-reset'));
    if (!input || !saveBtn || !resetBtn) return;

    const trimmed = input.value.trim();
    const isEmpty = trimmed.length === 0;
    const unchanged = trimmed === this.originalName;

    saveBtn.disabled = isEmpty || unchanged;
    resetBtn.disabled = trimmed === this.defaultName;
  }

  _focusInput() {
    const input = /** @type {HTMLInputElement | null} */
      (this.querySelector('#rename-input'));
    setTimeout(() => {
      input?.focus();
      input?.select();
    }, 50);
  }

  _save() {
    const input = /** @type {HTMLInputElement | null} */
      (this.querySelector('#rename-input'));
    const trimmed = input?.value.trim() || '';
    if (!trimmed || trimmed === this.originalName) return;

    this.dispatchEvent(
      new CustomEvent('rename-save', {
        detail: { player: this.player, name: trimmed },
        bubbles: true,
        composed: true,
      })
    );
    this.remove();
  }

  _cancel() {
    this.dispatchEvent(
      new CustomEvent('rename-cancel', {
        bubbles: true,
        composed: true,
      })
    );
    this.remove();
  }

  /** @param {MouseEvent} e */
  _handleClick(e) {
    const target = /** @type {HTMLElement | null} */ (e.target);
    if (!target) return;

    if (
      target.classList.contains('modal-backdrop') ||
      target.closest('#rename-close') ||
      target.closest('#rename-cancel')
    ) {
      this._cancel();
    } else if (target.closest('#rename-reset')) {
      const input = /** @type {HTMLInputElement | null} */
        (this.querySelector('#rename-input'));
      if (input) {
        input.value = this.defaultName;
        this._syncButtons();
        input.focus();
      }
    } else if (target.closest('#rename-save')) {
      this._save();
    }
  }

  /** @param {KeyboardEvent} e */
  _handleKeyDown(e) {
    if (!this.isConnected || this.style.display === 'none') return;

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this._cancel();
      return;
    }

    if (e.key === 'Enter' && document.activeElement?.id === 'rename-input') {
      e.preventDefault();
      this._save();
    }
  }

  /** @param {MouseEvent} e */
  _handleContextMenu(e) {
    if (!this.isConnected) return;
    e.preventDefault();
    this._cancel();
  }

  /** @param {string} value */
  _escapeAttr(value) {
    return value
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  _positionCard() {
    const card = /** @type {HTMLElement | null} */
      (this.querySelector('.modal-card'));
    if (!card) return;

    const anchor = 
      document.getElementById(`name-${this.player}`) ||
      document.getElementById(`scoreboard-${this.player}`);

    if (!anchor) {
      card.style.position = '';
      card.style.top = '';
      card.style.left = '';
      return;
    }

    const rect = anchor.getBoundingClientRect();
    const gap = 8;
    const margin = 12;

    card.style.position = 'fixed';
    card.style.margin = '0';

    // Measure after applying fixed positioning
    const cardRect = card.getBoundingClientRect();
    const cardWidth = cardRect.width || 320;
    const cardHeight = cardRect.height || 200;

    // Align left with player black or right-align near player white
    let left = 
      this.player === 'white'
        ? rect.right - cardWidth
        : rect.left;

    left = Math.max(
      margin, Math.min(left, window.innerWidth - cardWidth - margin)
    );

    // Prefer directly below name, flip above if no room
    let top = rect.bottom + gap;
    if  (top + cardHeight > window.innerHeight - margin) {
      top = Math.max(margin, rect.top - cardHeight - gap);
    }

    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(top)}px`;
  }

  _styles() {
    return `
      .modal-backdrop {
        position: fixed;
        inset: 0;
        border-radius: 0;
      }

      .modal-card.rename-popover {
        position: fixed;
        right: auto;
        bottom: auto;
        width: min(340px, calc(100vw - 24px));
        max-width: calc(100vw - 24px);
        padding-top: 44px;
      }

      .rename-popover .modal-close-btn {
        right: 16px;
      }

      .rename-header {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
        margin-bottom: 12px;
      }

      .rename-header h2 {
        margin: 0;
        color: var(--checker-accent-color, inherit);
      }

      .rename-badge {
        width: 22px;
        height: 22px;
        border-radius: 50%;
        flex-shrink: 0;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.45);
      }

      .rename-badge.black {
        background: radial-gradient(circle at 35% 35%, #555 0%, #111 60%, #000 100%);
        border: 1px solid #000;
      }

      .rename-badge.white {
        background: radial-gradient(circle at 35% 35%, #fff 0%, #d1d1d1 60%, #8a8a8a 100%);
        border: 1px solid #666;
      }

      .rename-field {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin: 12px 0 18px;
      }

      .rename-field label {
        font-size: 0.9rem;
        font-weight: 600;
      }

      .rename-field input {
        width: 100%;
        box-sizing: border-box;
        padding: 10px 12px;
        border-radius: 8px;
        border: 1px solid rgba(255, 255, 255, 0.22);
        background: rgba(0, 0, 0, 0.25);
        color: inherit;
        font-size: 1rem;
        font-family: inherit;
        outline: none;
      }

      .rename-field input:focus {
        border-color: var(--checker-accent-color, #d4a373);
      }

      .rename-actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
      }
    `;
  }
}

customElements.define('player-rename-modal', PlayerRenameModal);