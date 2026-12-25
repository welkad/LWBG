// js/components/player-rename-modal.js: Lightweight modal to rename a player

import {
  attachModalDismissListeners,
  attachModalKeyController,
  focusInitialElement,
} from './shared-modal-interactions.js';

class PlayerRenameModal extends HTMLElement {
  constructor() {
    super();
    this._handleClick = this._handleClick.bind(this);
    this._handleInput = this._handleInput.bind(this);
    this._positionCard = this._positionCard.bind(this);
    this._detachKeyController = null;
    this._detachDismissListeners = null;
  }

  static get observedAttributes() {
    return ['player', 'current-name', 'theme'];
  }

  connectedCallback() {
    this.render();
    this._bindEvents();
    this._syncButtons();
    this._positionCard();
    this._attachSharedControllers();
    
    focusInitialElement(this, ['#rename-input'], {
      delayMs: 50,
      selectText: true,
      preventScroll: true,
      isActive: () => this.isConnected && this.style.display !== 'none',
    });

    window.addEventListener('resize', this._positionCard);
  }

  disconnectedCallback() {
    this._detachSharedControllers();
    this.removeEventListener('click', this._handleClick);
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
    this._positionCard();
    this._attachSharedControllers();
  }

  _attachSharedControllers() {
    this._detachSharedControllers();
    if (!this.isConnected) return;

    this._detachKeyController = attachModalKeyController({
      host: this,
      trapScope: () => this.querySelector('.modal-card'),
      onEscape: () => this._cancel(),
      onKeyDown: (e) => {
        if (this.style.display === 'none') return false;
        if (e.key === 'Enter' && document.activeElement?.id  === 'rename-input') {
          e.preventDefault();
          this._save();
          return true;
        }
        return false;
      },
    });

    this._detachDismissListeners = attachModalDismissListeners({
      host: this,
      onDismiss: () => this._cancel(),
      dismissSelectors: ['.modal-backdrop', '#rename-close', '#rename-cancel'],
      isDismissBlocked: () => this.style.display === 'none',
    });
  }

  _detachSharedControllers() {
    this._detachKeyController?.();
    this._detachKeyController = null;

    this._detachDismissListeners?.();
    this._detachDismissListeners = null;
  }

  render() {
    const fallbackLabel = this.player === 'white' ? 'Player 2' : 'Player 1';
    const initialValue = this.originalName;
    const headingName = initialValue !== fallbackLabel ? initialValue : fallbackLabel;

    this.innerHTML = `
      <div class="modal-backdrop">
        <div
          class="modal-card rename-popover ${this.theme} player-${this.player}"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rename-title"
        >
          <div class="rename-header">
            <h2>Rename ${this._escapeAttr(headingName)}</h2>
            <button
              type="button"
              id="rename-close"
              class="modal-close-btn"
              title="Close"
              aria-label="Close"
            >&times;</button>
          </div>

          <hr class="rename-divider" />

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

          <hr class="rename-divider" />

          <div class="modal-actions rename-actions">
            <button
              type="button"
              id="rename-reset"
              class="modal-btn secondary"
            >Reset</button>
            <div class="rename-actions-right">
              <button
                type="button"
                id="rename-cancel"
                class="modal-btn secondary"
              >Cancel</button>
              <button
                type="button"
                id="rename-save"
                class="modal-btn primary"
                disabled
              >Save</button>
            </div>
          </div>
        </div>
      </div>
      <style>${this._styles()}</style>
    `;
  }

  _bindEvents() {
    this.removeEventListener('click', this._handleClick);
    this.addEventListener('click', this._handleClick);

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

    if (target.closest('#rename-reset')) {
      const input = /** @type {HTMLInputElement | null} */
        (this.querySelector('#rename-input'));
      if (input) {
        input.value = this.defaultName;
        this._syncButtons();
        input.focus();
        input.select();
      }
    } else if (target.closest('#rename-save')) {
      this._save();
    }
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
      document.getElementById(`scoreboard-${this.player}`) ||
      document.getElementById(`name-${this.player}`);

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

    const cardRect = card.getBoundingClientRect();
    const cardWidth = cardRect.width || 400;
    const cardHeight = cardRect.height || 140;

    const board = /** @type {HTMLElement | null} */
      (document.querySelector('.master-board, .board'));
    const bounds = board
      ? board.getBoundingClientRect()
      : { left: 0, right: window.innerWidth };

    const minLeft = Math.max(margin, bounds.left);
    const maxLeft = Math.min(
      window.innerWidth - cardWidth - margin,
      bounds.right - cardWidth
    );

    // Align flush with the board edge for each side, clamped to viewport
    let left =
      this.player === 'white'
        ? Math.min(rect.right - cardWidth, bounds.right - cardWidth)
        : Math.max(rect.left, bounds.left);

    left = Math.max(minLeft, Math.min(left, Math.max(minLeft, maxLeft)));

    let top = rect.bottom + gap;
    if (top + cardHeight > window.innerHeight - margin) {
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
        width: min(420px, calc(100vw - 24px));
        max-width: calc(100vw - 24px);
        padding: 16px 18px;
        border-radius: 12px;
        text-align: left;
      }

      .rename-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }

      .rename-header h2 {
        margin: 0;
        font-size: 1.05rem;
        font-weight: 600;
        line-height: 1.25;
      }

      .rename-popover .modal-close-btn {
        position: static;
        flex: 0 0 auto;
        width: 28px;
        height: 28px;
        font-size: 1rem;
      }

      .rename-divider {
        border: 0;
        border-top: 1px solid rgba(255, 255, 255, 0.12);
        margin: 14px 0;
      }

      .modal-card.rename-popover.card .rename-divider {
        border-top-color: rgba(235, 190, 125, 0.22);
      }

      .rename-field {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        margin: 0;
      }

      .rename-field label {
        font-size: 0.92rem;
        font-weight: 500;
        white-space: nowrap;
        opacity: 0.92;
      }

      .rename-field input {
        flex: 1;
        min-width: 0;
        box-sizing: border-box;
        padding: 9px 12px;
        border-radius: 8px;
        border: 1px solid rgba(255, 255, 255, 0.2);
        background: rgba(12, 10, 8, 0.55);
        color: inherit;
        font-size: 0.95rem;
        font-family: inherit;
        outline: none;
      }

      .modal-card.rename-popover.card .rename-field input {
        border-color: rgba(235, 190, 125, 0.35);
      }

      .rename-field input:focus {
        border-color: #e5b567;
        box-shadow: 0 0 0 2px rgba(229, 181, 103, 0.22);
      }

      .modal-card.rename-popover .rename-actions {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }

      .rename-actions-right {
        display: flex;
        align-items: center;
        gap: 10px;
      }

      .modal-card.rename-popover .modal-btn {
        padding: 8px 18px;
      }

      /* Floating theme: warm sand Save button (including disabled state) */
      .modal-card.rename-popover.floating .modal-btn.primary,
      .modal-card.rename-popover.floating .modal-btn.primary:disabled,
      .modal-card.rename-popover.floating .modal-btn.primary:disabled:hover {
        background: #e5b567;
        color: #18140e;
        border-color: rgba(245, 210, 145, 0.65);
        font-weight: 600;
        filter: none;
      }

      /* Card theme: espresso-gold Save button (including disabled state) */
      .modal-card.rename-popover.card .modal-btn.primary,
      .modal-card.rename-popover.card .modal-btn.primary:disabled,
      .modal-card.rename-popover.card .modal-btn.primary:disabled:hover {
        background: #d4a373;
        color: #191009;
        border-color: rgba(245, 205, 155, 0.7);
        font-weight: 600;
        filter: none;
      }

      .modal-card.rename-popover .modal-btn.primary:disabled,
      .modal-card.rename-popover .modal-btn.primary:disabled:hover {
        opacity: 0.55;
      }

      .modal-card.rename-popover .modal-btn.primary:hover:not(:disabled) {
        background: #efc379;
      }
    `;
  }
}

customElements.define('player-rename-modal', PlayerRenameModal);