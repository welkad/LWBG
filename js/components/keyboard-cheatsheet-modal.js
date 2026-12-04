// js/components/keyboard-cheatsheet-modal.js:
// Modal displaying available keyboard shortcuts.

const SHORTCUTS = [
  { keys: 'Space / R', action: 'Roll dice (or swap dice if already rolled)' },
  { keys: 'Space / S', action: 'Swap dice order' },
  { keys: 'Space / D', action: 'Complete turn (when all dice are played)' },
  { keys: 'C', action: 'Offer doubling cube' },
  { keys: 'U / Ctrl+Z', action: 'Undo last move' },
  { keys: 'Q', action: 'Prompt resignation' },
  { keys: 'H', action: 'Toggle move highlights on hover', toggleId: 'h' },
  { keys: 'V', action: 'Toggle bottom legend style (text vs. icon)', toggleId: 'v' },
  { keys: 'F', 
    action: 'Toggle gameboard theme (future vs. classic)', toggleId: 'f' },
  { keys: 'Y / N',
    action: 'Confirm or cancel (Resign / Cube / Play Again)' },
  { keys: 'K / ?', action: 'View the Keyboard Shortcuts cheat sheet'},
  { keys: 'Esc', action: 'Close this cheat sheet' },
];

class KeyboardCheatsheetModal extends HTMLElement {
  constructor() {
    super();    
    this._handleKeyDown = this._handleKeyDown.bind(this);
    this._handleResize = this.positionCard.bind(this);
    /** @type {{ h: boolean, v: boolean, f: boolean }} */
    this._toggleStates = { h: false, v: false, f: false };
  }

  static get observedAttributes() {
    return ['theme'];
  }

  /**
   * @param {string} name
   * @param {string | null} oldValue
   * @param {string | null} newValue
   */
  attributeChangedCallback(name, oldValue, newValue) {
    if (name === 'theme' && oldValue !== newValue && this.isConnected) {
      const nextTheme = newValue === 'card' ? 'card' : 'floating';
      this.theme = nextTheme;
      
      const card = /** @type {HTMLElement | null} */
        (this.querySelector('.modal-card'));
      if (card) {
        card.classList.toggle('card', nextTheme === 'card');
        card.classList.toggle('floating', nextTheme === 'floating');
        return;
      }
      
      // Fallback if .modal-card has not been rendered yet
      this.render();
      this.setToggleStates(this._toggleStates);
      this.positionCard();
      this.initListeners();
    }
  }

  connectedCallback() {    
    this.theme = this.getAttribute('theme') || 'floating';
    this.render();
    this.positionCard();
    this.initListeners();
    document.addEventListener(
      'keydown', this._handleKeyDown, { capture: true }
    );
    window.addEventListener('resize', this._handleResize);
  }

  disconnectedCallback() {    
    document.removeEventListener(
      'keydown', this._handleKeyDown, { capture: true }
    );
    window.removeEventListener('resize', this._handleResize);
  }

  positionCard() {
    const board = document.querySelector('.master-board');
    const card = /** @type {HTMLElement | null} */
      (this.querySelector('.modal-card'));
    if (!board || !card) return;

    const rect = board.getBoundingClientRect();
    card.style.left = `${rect.left + rect.width / 2}px`;
    card.style.top = `${rect.top + rect.height / 2}px`;
  }

  /**
   * @param {KeyboardEvent} e
   */
  _handleKeyDown(e) {
    if (e.key === 'Escape' && this.isConnected) {
      e.preventDefault();
      e.stopPropagation();
      this.closeModal();
    }
  }
  
  closeModal() {
    this.dispatchEvent(new CustomEvent('cheatsheet-closed', {
      bubbles: true,
      composed: true
    }));
    this.remove();
  }

  render() {
    const rowsHtml = SHORTCUTS.map(
      ({ keys, action, toggleId }) => {
      const toggleHtml = toggleId
        ? `
          <label class="shortcut-switch" data-toggle="${toggleId}">            
            <input type="checkbox" class="switch-input" aria-label="${action}" />
            <span class="switch-track"><span class="switch-thumb"></span></span>
          </label>
        ` 
        : '';
        
      return `
        <div class="shortcut-row">
          <div class="shortcut-controls">
            <kbd class="shortcut-keys">${keys}</kbd>            
            ${toggleHtml}
          </div>
          <span class="shortcut-action">${action}</span>
        </div>
      `;
    }).join('');

    this.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card ${this.theme}" role="dialog"
          aria-modal="true" aria-labelledby="cheatsheet-title">
          <h2 id="cheatsheet-title">Keyboard Shortcuts</h2>
          <p class="modal-helper">
            Press K (or ?) to toggle this guide, or Esc to close.
          </p>

          <div class="shortcut-list">${rowsHtml}</div>

          <div class="modal-actions">
            <button id="modal-close" class="modal-btn primary">Close</button>
          </div>
        </div>
      </div>

      <style>
        .modal-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.35);
          z-index: 1000;
          backdrop-filter: blur(2px);
        }

        .modal-card {
          position: fixed;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: 540px;
          max-width: 94%;
          padding: 24px 28px;
          border-radius: 16px;
          box-sizing: border-box;
          font-family: inherit;
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          animation: modalFadeIn 0.2s ease-out;
          transition:
            background 0.2s ease,
            border-color 0.2s ease,
            color 0.2s ease;
        }

        /* Floating Theme (translucent dark slate glass) */
        .modal-card.floating {
          background: rgba(24, 24, 27, 0.74);
          border: 1px solid rgba(255, 255, 255, 0.18);
          color: #f5f5f5;
          box-shadow:
            0 18px 42px rgba(0, 0, 0, 0.55),
            inset 0 1px 0 rgba(255, 255, 255, 0.14);
        }

        .modal-card.floating .shortcut-row {
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.07);
        }

        .modal-card.floating .shortcut-keys {
          background: rgba(255, 255, 255, 0.12);
          border: 1px solid rgba(255, 255, 255, 0.24);
          border-bottom-width: 2px;
          color: #ffffff;
        }

        .modal-card.floating .modal-btn.primary {
          background: rgba(255, 255, 255, 0.9);
          color: #111;
        }

        .modal-card.floating .modal-btn.primary:hover {
          background: #ffffff;
        }

        /* Card Theme (translucent warm espresso glass) */
        .modal-card.card {
          background: rgba(36, 24, 16, 0.66);
          border: 1.5px solid rgba(235, 190, 125, 0.42);
          color: #f7e29c;
          box-shadow:
            0 18px 42px rgba(0, 0, 0, 0.65),
            inset 0 1px 0 rgba(255, 226, 150, 0.2);
        }

        .modal-card.card h2 {
          color: #fff0b8;
          letter-spacing: 0.01em;
        }

        .modal-card.card .modal-helper {
          color: #e8cb86;
        }

        .modal-card.card .shortcut-row {
          background: rgba(18, 11, 7, 0.36);
          border: 1px solid rgba(235, 190, 125, 0.16);
        }

        .modal-card.card .shortcut-keys {
          background: rgba(212, 163, 115, 0.18);
          border: 1px solid rgba(235, 190, 125, 0.45);
          border-bottom-width: 2px;
          color: #fff2c2;
        }

        .modal-card.card .shortcut-action {
          color: #f6df98;
        }

        .modal-card.card .modal-btn.primary {
          background: rgba(212, 163, 115, 0.92);
          color: #191009;
          border: 1px solid rgba(245, 205, 155, 0.7);
        }

        .modal-card.card .modal-btn.primary:hover {
          background: #e4b582;
        }

        .modal-card h2 {
          margin: 0 0 6px 0;
          font-size: 1.3rem;
          font-weight: 700;
          letter-spacing: -0.015em;
        }

        .modal-helper {
          font-size: 0.85rem;
          opacity: 0.82;
          margin: 0 0 16px 0;
          line-height: 1.4;
        }

        .shortcut-list {
          display: flex;
          flex-direction: column;
          gap: 6px;
          margin-bottom: 18px;
        }

        .shortcut-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          padding: 6px 11px;
          border-radius: 8px;
          font-size: 0.85rem;
          transition:
            background 0.2s ease,
            border-color 0.2s ease,
            color 0.2s ease;
        }

        .shortcut-keys {
          font-family:
            ui-monospace, SFMono-Regular, Menlo,
            Monaco, Consolas, monospace;
          font-size: 0.77rem;
          font-weight: 600;
          padding: 3px 8px;
          border-radius: 6px;
          white-space: nowrap;
          transition:
            background 0.2s ease,
            border-color 0.2s ease,
            color 0.2s ease;
        }

        .shortcut-action {
          text-align: right;
          line-height: 1.3;
          opacity: 0.92;
        }

        .modal-actions {
          display: flex;
          justify-content: center;
        }

        .modal-btn {
          padding: 8px 22px;
          border-radius: 4px;
          font-size: 0.9rem;
          font-family: inherit;
          cursor: pointer;
          border: 1px solid transparent;
          transition: background 0.18s ease, transform 0.1s ease;
          font-weight: 600;
          transition:
            background 0.2s ease,
            border-color 0.2s ease,
            color 0.2s ease;
        }

        .modal-btn:active {
          transform: scale(0.98);
        }

        @keyframes modalFadeIn {
          from { opacity: 0; transform: translate(-50%, -50%) scale(0.95); }
          to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
        }
        
        /**
         * TOGGLE BUTTON STYLING
         */
        .shortcut-controls {
          display: inline-flex;
          align-items: center;
          gap: 12px;
          flex-shrink: 0;
        }

        .shortcut-switch {
          position: relative;
          display: inline-flex;
          align-items: center;
          cursor: pointer;
          user-select: none;
        }

        .switch-input {
          position: absolute;
          opacity: 0;
          width: 0;
          height: 0;
        }

        .switch-track {
          position: relative;
          width: 34px;
          height: 18px;
          border-radius: 999px;
          background: rgba(160, 160, 168, 0.25);
          border: 1px solid rgba(255, 255, 255, 0.16);
          transition: background-color 0.2s ease, border-color 0.2s ease;
          box-sizing: border-box;
        }

        .switch-thumb {
          position: absolute;
          top: 1px;
          left: 1px;
          width: 14px;
          height: 14px;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.72);
          box-shadow: 0 1px 2px rgba(0, 0, 0, 0.45);
          transition: transform 0.2s ease, background-color 0.2s ease;
        }

        .switch-input:checked + .switch-track .switch-thumb {
          transform: translateX(16px);
          background: #ffffff;
        }

        /* Floating theme active switch */
        .modal-card.floating .switch-input:checked + .switch-track {
          background: rgba(96, 165, 250, 0.75);
          border-color: rgba(147, 197, 253, 0.9);
        }

        /* Card (dark wood) theme inactive & active switch */
        .modal-card.card .switch-track {
          background: rgba(140, 125, 110, 0.24);
          border-color: rgba(235, 190, 125, 0.22);
        }

        .modal-card.card .switch-input:checked + .switch-track {
          background: rgba(212, 163, 115, 0.85);
          border-color: #ffe8a3;
        }

        .modal-card.card .switch-input:checked + .switch-track .switch-thumb {
          background: #1c120b;
        }

        .switch-input:focus-visible + .switch-track {
          outline: 2px solid rgba(255, 255, 255, 0.65);
          outline-offset: 2px;
        }        
      </style>
    `;
  }

  /**
   * Helper function to sync checkbox pills to current states
   * @param {{ h?: boolean, v?: boolean, f?: boolean }} states
   */
  setToggleStates(states) {
    /** @type {Array<'h' | 'v' | 'f'>} */
    const keys = ['h', 'v', 'f'];
    keys.forEach((key) => {
      const checked = states[key];
      if (typeof checked !== 'boolean') return;
      
      this._toggleStates[key] = checked;
      const input = /** @type {HTMLInputElement | null} */ (
        this.querySelector(`.shortcut-switch[data-toggle="${key}"] .switch-input`)
      );
      if (input) {
        input.checked = checked;
      }
    });
  }

  initListeners() {
    const backdrop = /** @type {HTMLElement | null} */
      (this.querySelector('.modal-backdrop'));
    const closeBtn = /** @type {HTMLButtonElement | null} */
      (this.querySelector('#modal-close'));

    closeBtn?.addEventListener('click', () => this.closeModal());

    backdrop?.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        this.closeModal();
      }
    });

    this.querySelectorAll('.switch-input').forEach((input) => {
      const checkbox = /** @type {HTMLInputElement} */ (input);
      checkbox.addEventListener('change', () => {
        const toggleId = /** @type {'h'|'v'|'f'|null} */ (
          checkbox.closest('.shortcut-switch')?.getAttribute('data-toggle')
        );
        if (!toggleId) return;

        this._toggleStates[toggleId] = checkbox.checked;

        this.dispatchEvent(new CustomEvent('shortcut-toggle', {
          detail: { key: toggleId, enabled: checkbox.checked },
          bubbles: true,
          composed: true
        }));
      });
    });
  }
}

customElements.define('keyboard-cheatsheet-modal', KeyboardCheatsheetModal);