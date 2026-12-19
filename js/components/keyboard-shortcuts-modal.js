// js/components/keyboard-shortcuts-modal.js:
// Modal displaying available keyboard shortcuts.

const SHORTCUTS = [
  { keys: "Space / R", action: "Roll dice (or swap after roll)" },
  { keys: "Space / S", action: "Swap dice order (after roll)" },
  { keys: "Space / D", action: "Complete turn (when done)" },
  { keys: "C", action: "Offer doubling cube" },
  { keys: "U / Ctrl+Z", action: "Undo last move" },
  { keys: "Q", action: "Prompt resignation" },
  { keys: "H", action: "Toggle move highlighting (on / off)", toggleId: "h" },
  { keys: "V", action: "Toggle actions (Text vs. Icon)", toggleId: "v", },
  { keys: "F", action: "Toggle theme (Modern vs. Classic)", toggleId: "f", },
  { keys: "Y / N", action: "Confirm or Cancel dice prompts" },
  { keys: "K / ?", action: "Toggle Keyboard Shortcuts (on / off)" },
  { keys: "Esc / R-Click", action: "Close Keyboard Shortcuts" },
];

class KeyboardShortcutsModal extends HTMLElement {
  constructor() {    
    super();
    this._isPinned = false;
    this._handleKeyDown = this._handleKeyDown.bind(this);
    this._handleContextMenu = this._handleContextMenu.bind(this);
    this._handleOutsideClick = this._handleOutsideClick.bind(this);
    this._listenersInitialized = false;
    /** @type {{ h: boolean, v: boolean, f: boolean }} */
    this._toggleStates = { h: false, v: false, f: false };
  }

  static get observedAttributes() {
    return ["theme"];
  }

  /**
   * @param {string} name
   * @param {string | null} oldValue
   * @param {string | null} newValue
   */
  attributeChangedCallback(name, oldValue, newValue) {
    if (name === "theme" && oldValue !== newValue && this.isConnected) {
      const nextTheme = newValue === "card" ? "card" : "floating";
      this.theme = nextTheme;

      const card =
        /** @type {HTMLElement | null} */
        (this.querySelector(".modal-card"));
      if (card) {
        card.classList.toggle("card", nextTheme === "card");
        card.classList.toggle("floating", nextTheme === "floating");
        return;
      }

      // Fallback if .modal-card has not been rendered yet
      this.render();
      this.setToggleStates(this._toggleStates);
      this.initListeners();
    }
  }

  connectedCallback() {
    this.theme = this.getAttribute("theme") || "floating";
    this.render();
    this.initListeners();
    document.addEventListener("keydown", this._handleKeyDown, {
      capture: true,
    });
    document.addEventListener("click", this._handleOutsideClick, {
      capture: true,
    });
  }

  disconnectedCallback() {
    document.removeEventListener("keydown", this._handleKeyDown, {
      capture: true,
    });
    document.removeEventListener("click", this._handleOutsideClick, {
      capture: true,
    });
  }

  /**
   * @param {KeyboardEvent} e
   */
  _handleKeyDown(e) {
    if (e.key === "Escape" && this.isConnected) {
      e.preventDefault();
      e.stopPropagation();
      this.closeModal();
    }
  }

  /**
   * @param {MouseEvent} e
   */
  _handleOutsideClick(e) {
    if (!this.isConnected || this._isPinned) return;

    const card = this.querySelector(".modal-card");
    if (!card) return;

    // Close modal if clicking outside of it (unless pinned) and stop the click
    if (!card.contains(/** @type {Node} */ (e.target))) {
      e.preventDefault();
      e.stopPropagation();
      this.closeModal();
    }
  }

  closeModal() {
    this.dispatchEvent(
      new CustomEvent("shortcuts-closed", {
        bubbles: true,
        composed: true,
      }),
    );
    this.remove();
  }

  render() {
    const rowsHtml = SHORTCUTS.map(({ keys, action, toggleId }) => {
      const toggleHtml = toggleId
        ? `
          <label class="shortcut-switch" data-toggle="${toggleId}">            
            <input type="checkbox" class="switch-input" aria-label="${action}" />
            <span class="switch-track"><span class="switch-thumb"></span></span>
          </label>
        `
        : "";

      return `
        <div class="shortcut-row">
          <div class="shortcut-controls">
            <kbd class="shortcut-keys">${keys}</kbd>            
            ${toggleHtml}
          </div>
          <span class="shortcut-action">${action}</span>
        </div>
      `;
    }).join("");

    this.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card ${this.theme}" role="dialog"
          aria-modal="true" aria-labelledby="shortcuts-title">

          <button
            type="button"
            class="modal-close-btn"
            title="Close"
            aria-label="Close"
          >&times;</button>

          <button
            type="button"
            class="modal-pin-btn"
            title="Click to pin (keep open)"
            aria-label="Pin guide"
            aria-pressed="false"
          >📌</button>

          <h2 id="shortcuts-title">Keyboard Shortcuts</h2>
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
        keyboard-shortcuts-modal .modal-card {
          width: 800px;
          max-width: 94%;
          padding: 24px 26px;
        }

        keyboard-shortcuts-modal .modal-card.floating .shortcut-row {
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.07);
        }

        keyboard-shortcuts-modal .modal-card.floating .shortcut-keys {
          background: rgba(255, 255, 255, 0.12);
          border: 1px solid rgba(255, 255, 255, 0.24);
          border-bottom-width: 2px;
          color: #ffffff;
        }

        keyboard-shortcuts-modal .modal-card.card .shortcut-row {
          background: rgba(18, 11, 7, 0.36);
          border: 1px solid rgba(235, 190, 125, 0.16);
        }

        keyboard-shortcuts-modal .modal-card.card .shortcut-keys {
          background: rgba(212, 163, 115, 0.18);
          border: 1px solid rgba(235, 190, 125, 0.45);
          border-bottom-width: 2px;
          color: #fff2c2;
        }

        keyboard-shortcuts-modal .modal-card.card .shortcut-action {
          color: #f6df98;
        }

        keyboard-shortcuts-modal .shortcut-list {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 8px 14px;
          margin-bottom: 18px;
        }

        keyboard-shortcuts-modal .shortcut-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 7px 11px;
          border-radius: 8px;
          font-size: 0.85rem;
          transition:
            background 0.2s ease,
            border-color 0.2s ease,
            color 0.2s ease;
        }

        keyboard-shortcuts-modal .shortcut-keys {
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

        keyboard-shortcuts-modal .shortcut-action {
          text-align: right;
          line-height: 1.3;
          opacity: 0.92;
        }

        /* Toggle button styling */
        keyboard-shortcuts-modal .shortcut-controls {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          flex-shrink: 0;
        }

        /* Modal Close Button */
        keyboard-shortcuts-modal .modal-close-btn {
          display: inline-flex
          align-items: center;
          justify-content: center;
          line-height: 1;
          padding: 0;
          transform: translateY(-0.5px); /* optional vertical adjusment */
          position: absolute;
          top: 16px;
          right: 20px;
        }

        /* Pin toggle button (tilted = unpinned (default), upright when pinned) */
        keyboard-shortcuts-modal .modal-pin-btn {
          position: absolute;
          top: 16px;
          /* right: 55px;   Adjust to add space between close button */
          left: 20px;
          width: 28px;
          height: 28px;
          border-radius: 50%;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: rgba(15, 15, 17, 0.55);
          color: rgba(255, 255, 255, 0.55);
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 0.85rem;
          opacity: 0.9;
          transform: rotate(0deg);
          transform-origin: center;
          transition: 
            transform: 0.2s cubic-bezier(0.34, 1.56, 0.64, 1),
            opacity 0.15s ease,
            background 0.15s ease,
            border-color 0.15s ease;
        }

        /* Hover feedback (keeps tilt while unpinned) */
        keyboard-shortcuts-modal .modal-pin-btn:hover {
          opacity: 1;
          background: rgba(255, 255, 255, 0.16);
        }

        /* Pinned state (floating theme): snaps upright with a subtle pop */
        keyboard-shortcuts-modal .modal-pin-btn.pinned {
          opacity: 1;
          transform: rotate(-43deg) scale(1.06);
          background: rgba(96, 165, 250, 0.22);
          border-color: rgba(147, 197, 253, 0.75);
        }

        /* Pinned state override (card / dark wood theme) */
        keyboard-shortcuts-modal .modal-card.card .modal-pin-btn.pinned {
          background: rgba(212, 163, 115, 0.28);
          border-color: #ffe8a3;
        }

        keyboard-shortcuts-modal .modal-helper {
          margin-bottom: 22px;
        }

        keyboard-shortcuts-modal .modal-actions {
          margin-top: 22px;
        }

        @media (max-width: 740px) {
          keyboard-shortcuts-modal .shortcut-list {
            grid-template-columns: 1fr;
          }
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
    const keys = ["h", "v", "f"];
    keys.forEach((key) => {
      const checked = states[key];
      if (typeof checked !== "boolean") return;

      this._toggleStates[key] = checked;
      const input = /** @type {HTMLInputElement | null} */ (
        this.querySelector(
          `.shortcut-switch[data-toggle="${key}"] .switch-input`,
        )
      );
      if (input) {
        input.checked = checked;
      }
    });
  }

  /**
   * @param {MouseEvent} e
   */
  _handleContextMenu(e) {
    if (!this.isConnected) return;
    e.preventDefault();
    this.closeModal();
  }

  initListeners() {
    const backdrop = /** @type {HTMLElement | null} */
      (this.querySelector(".modal-backdrop"));
    const closeBtn = /** @type {HTMLButtonElement | null} */
      (this.querySelector("#modal-close"));
    const topCloseBtn = /** @type {HTMLButtonElement | null} */
      (this.querySelector(".modal-close-btn"));
    const pinBtn = /** @type {HTMLButtonElement | null} */ (
      (this.querySelector(".modal-pin-btn"))
    );

    closeBtn?.addEventListener("click", () => this.closeModal());
    topCloseBtn?.addEventListener("click", () => this.closeModal());
    backdrop?.addEventListener("click", (e) => {
      if (e.target === backdrop && !this._isPinned) {
        this.closeModal();
      }
    });

    pinBtn?.addEventListener("click", () => {
      this._isPinned = !this._isPinned;
      pinBtn.classList.toggle("pinned", this._isPinned);
      pinBtn.setAttribute("aria-pressed", String(this._isPinned));
      pinBtn.title = this._isPinned
        ? "Click to unpin (close)"
        : "Click to pin (keep open)"
    });

    // Close modal on right-click
    if (!this._listenersInitialized) {
      this.addEventListener("contextmenu", this._handleContextMenu);
      this._listenersInitialized = true;
    }

    this.querySelectorAll(".switch-input").forEach((input) => {
      const checkbox = /** @type {HTMLInputElement} */ (input);
      checkbox.addEventListener("change", () => {
        const toggleId = /** @type {'h'|'v'|'f'|null} */ (
          checkbox.closest(".shortcut-switch")?.getAttribute("data-toggle")
        );
        if (!toggleId) return;

        this._toggleStates[toggleId] = checkbox.checked;

        this.dispatchEvent(
          new CustomEvent("shortcut-toggle", {
            detail: { key: toggleId, enabled: checkbox.checked },
            bubbles: true,
            composed: true,
          }),
        );
      });
    });
  }
}

customElements.define("keyboard-shortcuts-modal", KeyboardShortcutsModal);
