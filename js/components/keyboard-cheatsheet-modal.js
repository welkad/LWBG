// js/components/keyboard-cheatsheet-modal.js:
// Modal displaying available keyboard shortcuts.

const SHORTCUTS = [
  { keys: 'Space / R', action: 'Roll dice (or swap dice if already rolled)' },
  { keys: 'Space / S', action: 'Swap dice order' },
  { keys: 'Space / D', action: 'Complete turn (when all dice are played)' },
  { keys: 'C', action: 'Offer doubling cube' },
  { keys: 'U / Ctrl+Z', action: 'Undo last move' },
  { keys: 'Q', action: 'Prompt resignation' },
  { keys: 'H', action: 'Toggle hover move highlights' },
  { keys: 'V', action: 'Toggle dice legend view (normal vs. icon)' },
  { keys: 'F', action: 'Toggle scoreboard theme (floating vs. card)' },
  { keys: 'Y / N',
    action: 'Confirm or cancel active prompt (Resign / Cube / Play Again)' },
  { keys: 'Esc', action: 'Close this cheat sheet' },
];

class KeyboardCheatsheetModal extends HTMLElement {
  constructor() {
    super();
    /** @type {((e: KeyboardEvent) => void) | null} */
    this._handleKeyDown = null;
  }

  connectedCallback() {
    const legend = /** @type {HTMLElement | null} */ (
      document.querySelector('dice-legend')
    );
    legend?.style.setProperty('pointer-events', 'none');
    
    this.theme = this.getAttribute('theme') || 'floating';
    this.render();
    this.initListeners();
  }

  disconnectedCallback() {
    const legend = /** @type {HTMLElement | null} */ (
      document.querySelector('dice-legend')
    );
    legend?.style.removeProperty('pointer-events');

    if (this._handleKeyDown) {
      document.removeEventListener('keydown', this._handleKeyDown);
      this._handleKeyDown = null;
    }
  }

  static get observedAttributes() {
    return ['theme'];
  }

  /**
   * @param {string} name
   * @param {string} oldValue
   * @param {string} newValue
   */
  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue) return;
    if (name === 'theme') {
      this.theme = newValue;
      this.render();
      this.initListeners();
    }    
  }

  render() {
    const rowsHtml = SHORTCUTS.map(
      ({ keys, action }) => `
        <div class="shortcut-row">
          <kbd class="shortcut-keys">${keys}</kbd>
          <span class="shortcut-action">${action}</span>
        </div>
      `
    ).join('');

    this.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card ${this.theme}" role="dialog"
          aria-modal="true" aria-labelledby="cheatsheet-title">
          <h2 id="cheatsheet-title">Keyboard Shortcuts</h2>
          <p class="modal-helper">
            Right-click anywhere on the board to open or close this guide.
          </p>

          <div class="shortcut-list">${rowsHtml}</div>

          <div class="modal-actions">
            <button id="modal-close" class="modal-btn primary">Close</button>
          </div>
        </div>
      </div>

      <style>
        .modal-backdrop {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background: rgba(0, 0, 0, 0.75);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          backdrop-filter: blur(1px);
          border-radius: inherit;
        }

        .modal-card {
          width: 380px;
          max-width: 92%;
          padding: 22px 24px;
          border-radius: 16px;
          box-sizing: border-box;
          font-family: inherit;
          animation: modalFadeIn 0.2s ease-out;
        }

        /* Floating Theme (default) */
        .modal-card.floating {
          background: #1e1e1e;
          border: 2px solid rgba(255, 255, 255, 0.15);
          color: #f0f0f0;
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.5);
        }

        .modal-card.floating .modal-btn.primary {
          background: rgba(255, 255, 255, 0.9);
          color: #111;
        }

        .modal-card.floating .modal-btn.primary:hover {
          background: #888888;
        }

        /* Card Theme */
        .modal-card.card {
          background: #4a3728;
          border: 2px solid #2d2016;
          color: #f1d779;
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.7);
        }

        .modal-card.card .modal-btn.primary {
          background: #d4a373;
          color: #111111;
          border: 1px solid #b88655;
        }

        .modal-card.card .modal-btn.primary:hover {
          background: #e6b988;
        }

        .modal-card h2 {
          margin: 0 0 6px 0;
          font-size: 1.25rem;
        }

        .modal-helper {
          font-size: 0.85rem;
          opacity: 0.9;
          margin: 0 0 16px 0;
          line-height: 1.4;
        }

        .shortcut-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
          max-height: 280px;
          overflow-y: auto;
          margin-bottom: 18px;
          padding-right: 4px;
        }

        .shortcut-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 6px 8px;
          border-radius: 8px;
          background: rgba(0, 0, 0, 0.2);
          font-size: 0.85rem;
        }

        .shortcut-keys {
          font-family:
            ui-monospace, SFMono-Regular, Menlo,
            Monaco, Consolas, monospace;
          font-size: 0.78rem;
          font-weight: 600;
          padding: 3px 7px;
          border-radius: 6px;
          border: 1px solid rgba(255, 255, 255, 0.25);
          background: rgba(255, 255, 255, 0.08);
          white-space: nowrap;
        }

        .shortcut-action {
          text-align: right;
          line-height: 1.3;
        }

        .modal-actions {
          display: flex;
          justify-content: center;
        }

        .modal-btn {
          padding: 8px 20px;
          border-radius: 8px;
          font-size: 0.9rem;
          font-family: inherit;
          cursor: pointer;
          border: 1px solid transparent;
          transition: background 0.2s;
          font-weight: 600;
        }

        @keyframes modalFadeIn {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
      </style>
    `;
  }

  initListeners() {
    const backdrop = /** @type {HTMLElement | null} */
      (this.querySelector('.modal-backdrop'));
    const closeBtn = /** @type {HTMLButtonElement | null} */
      (this.querySelector('#modal-close'));

    if (this._handleKeyDown) {
      document.removeEventListener('keydown', this._handleKeyDown);
    }

    const closeModal = () => {
      this.dispatchEvent(new CustomEvent('cheatsheet-closed', {
        bubbles: true,
        composed: true
      }));
      this.remove();
    };

    const handleKeyDown = (/** @type {KeyboardEvent} */ e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeModal();
      }
    };

    closeBtn?.addEventListener('click', closeModal);

    backdrop?.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        closeModal();
      }
    });

    setTimeout(() => {
      if (this._handleKeyDown) {
        document.addEventListener('keydown', handleKeyDown);
      }
    }, 0);
  }
}

customElements.define('keyboard-cheatsheet-modal', KeyboardCheatsheetModal);