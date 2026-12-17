// js/components/game-setup-modal.js: Modal to configure Match and Money play settings
import { toggleShortcutsModal } from "../keyboard.js";
import { state } from "../state.js";

class GameSetupModal extends HTMLElement {
  constructor() {
    super();
    /**
     * @type {{
     *   blackName: string,
     *   whiteName: string,
     *   value: number,
     *   useCrawford: boolean,
     *   useJacoby: boolean,
     *  } | null}
     * */
    this._initialSnapshot = null;
    this._handleClick = this._handleClick.bind(this);
    this._handleKeyDown = this._handleKeyDown.bind(this);
    this._handleContextMenu = this._handleContextMenu.bind(this);
  }

  connectedCallback() {
    this.useCrawford = this.getAttribute("crawford") === "true";
    this.useJacoby = this.getAttribute("jacoby") === "true";
    this.mode = this.getAttribute("mode") || "match";
    this.currentValue = this.getAttribute("value") || "3";
    this.theme = this.getAttribute("theme") || "floating";
    this.render();

    if (!this._listenersAttached) {
      this.addEventListener("click", this._handleClick);
      this.addEventListener("contextmenu", this._handleContextMenu);
      document.addEventListener("keydown", this._handleKeyDown, {
        capture: true,
      });
      this._listenersAttached = true;
    }
  }

  disconnectedCallback() {
    this.removeEventListener("click", this._handleClick);
    this.removeEventListener("contextmenu", this._handleContextMenu);
    document.removeEventListener("keydown", this._handleKeyDown, {
      capture: true,
    });
    this._listenersAttached = false;
  }

  static get observedAttributes() {
    return [
      "mode",
      "value",
      "theme",
      "warning",
      "in-progress",
      "crawford",
      "jacoby",
    ];
  }

  /**
   * Check if game currently in progress (reflect 'in-progress' attribute).
   * @returns {boolean}
   */
  get inProgress() {
    return this.hasAttribute("in-progress");
  }

  /**
   * @param {boolean} val
   */
  set inProgress(val) {
    if (val) {
      this.setAttribute("in-progress", "");
    } else {
      this.removeAttribute("in-progress");
    }
  }

  /**
   * @param {string} name
   * @param {string} oldValue
   * @param {string} newValue
   */
  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue) return;
    if (name === "mode") this.mode = newValue;
    if (name === "value") this.currentValue = newValue;
    if (name === "crawford") this.useCrawford = newValue === "true";
    if (name === "jacoby") this.useJacoby = newValue === "true";
    if (name === "theme") {
      const nextTheme = newValue === "card" ? "card" : "floating";
      this.theme = nextTheme;
      const card = /** @type {HTMLElement | null} */ (
        this.querySelector(".modal-card")
      );
      if (card) {
        card.classList.toggle("card", nextTheme === "card");
        card.classList.toggle("floating", nextTheme === "floating");
        return;
      }
    }
    this.render();
  }

  /**
   * @param {boolean} resetBoard
   */
  _completeSetup(resetBoard) {
    const input = /** @type {HTMLInputElement | null} */ (
      this.querySelector("#setup-input")
    );
    const val = parseInt(input?.value || "0", 10);
    const resolvedVal =
      !Number.isNaN(val) && val > 0 ? val : this.mode === "match" ? 3 : 100;

    const blackInput = /** @type {HTMLInputElement | null} */ (
      this.querySelector("#setup-name-black")
    );
    const whiteInput = /** @type {HTMLInputElement | null} */ (
      this.querySelector("#setup-name-white")
    );
    const crawfordInput = /** @type {HTMLInputElement | null} */ (
      this.querySelector("#setup-crawford-toggle")
    );
    const jacobyInput = /** @type {HTMLInputElement | null} */ (
      this.querySelector("#setup-jacoby-toggle")
    );

    const isSingle = this.mode == "single";
    const isMatch = this.mode === "match";
    const isMoney = !isSingle && !isMatch;

    const playerNames = {
      black: blackInput?.value.trim() || "Player 1",
      white: whiteInput?.value.trim() || "Player 2",
    };

    const useCrawford = isMatch
      ? Boolean(crawfordInput?.checked)
      : Boolean(state.useCrawfordRule);
    const useJacoby = isMoney
      ? Boolean(jacobyInput?.checked)
      : Boolean(state.useJacobyRule);

    this.dispatchEvent(
      new CustomEvent("setup-complete", {
        detail: {
          mode: this.mode,
          value: resolvedVal,
          playerNames,
          useCrawford,
          useJacoby,
          resetBoard,
        },
        bubbles: true,
        composed: true,
      }),
    );
    this.remove();
  }

  /**
   * @param {MouseEvent} e
   */
  _handleClick(e) {
    const target = /** @type {HTMLElement | null} */ (e.target);
    if (!target) return;

    if (
      target.classList.contains("modal-backdrop") ||
      target.closest("#modal-cancel") ||
      target.closest("#modal-close")
    ) {
      this.dispatchEvent(
        new CustomEvent("setup-cancelled", {
          bubbles: true,
          composed: true,
        }),
      );
      this.remove();
    } else if (target.closest('[data-action="keep-playing"]')) {
      this._completeSetup(false);
    } else if (
      target.closest('[data-action="start-over"]') ||
      target.closest("#modal-confirm")
    ) {
      this._completeSetup(true);
    } else if (target.closest("#modal-help")) {
      this._openShortcutsSwap();
    }
  }

  /**
   * @param {KeyboardEvent} e
   */
  _handleKeyDown(e) {
    if (
      e.key === "Escape" &&
      this.isConnected &&
      this.style.display !== "none"
    ) {
      e.preventDefault();
      e.stopPropagation();
      this.dispatchEvent(
        new CustomEvent("setup-cancelled", {
          bubbles: true,
          composed: true,
        }),
      );
      this.remove();
      return;
    }

    if (e.key === "Enter") {
      const active = document.activeElement;
      const isButton =
        active instanceof HTMLButtonElement ||
        (active instanceof HTMLElement &&
          active.getAttribute("role") === "button");

      // Let focused buttons handle Enter natively
      if (isButton) {
        return;
      }

      if (
        active instanceof HTMLInputElement ||
        active instanceof HTMLSelectElement
      ) {
        e.preventDefault();
        this._completeSetup(!this.inProgress);
      }
    }
  }

  /**
   * @param {MouseEvent} e
   */
  _handleContextMenu(e) {
    if (!this.isConnected) return;
    e.preventDefault();
    this.dispatchEvent(
      new CustomEvent("setup-cancelled", {
        bubbles: true,
        composed: true,
      }),
    );
    this.remove();
  }

  /**
   * Read and normalize the current modal form values.
   */
  _getFormSnapshot() {
    const blackInput = /** @type {HTMLInputElement | null} */ (
      this.querySelector("#setup-name-black")
    );
    const whiteInput = /** @type {HTMLInputElement | null} */ (
      this.querySelector("#setup-name-white")
    );
    const valueInput = /** @type {HTMLInputElement | null} */ (
      this.querySelector("#setup-input")
    );
    const crawfordInput = /** @type {HTMLInputElement | null} */ (
      this.querySelector("#setup-crawford-toggle")
    );
    const jacobyInput = /** @type {HTMLInputElement | null} */ (
      this.querySelector("#setup-jacoby-toggle")
    );

    const rawVal = parseInt(valueInput?.value || "0", 10);
    const resolvedVal =
      !Number.isNaN(rawVal) && rawVal > 0
        ? rawVal
        : this.mode === "match"
          ? 3
          : 100;

    return {
      blackName: blackInput?.value.trim() || "Player 1",
      whiteName: whiteInput?.value.trim() || "Player 2",
      value: resolvedVal,
      useCrawford: Boolean(crawfordInput?.checked),
      useJacoby: Boolean(jacobyInput?.checked),
    };
  }

  /**
   * Enable or disable the Confirm button based on whether values have changed.
   */
  _syncConfirmState() {
    const confirmBtn = /** @type {HTMLButtonElement | null} */ (
      this.querySelector("#modal-confirm")
    );
    const snap = this._initialSnapshot;
    if (!confirmBtn || !snap) return;

    const current = this._getFormSnapshot();
    const isSingle = this.mode === "single";
    const isMatch = this.mode === "match";
    const isMoney = !isSingle && !isMatch;
    const modeChanged = Boolean(state.gameMode) && this.mode !== state.gameMode;

    const hasChanges =
      modeChanged ||
      current.blackName !== snap.blackName ||
      current.whiteName !== snap.whiteName ||
      (!isSingle && current.value !== snap.value) ||
      (isMatch && current.useCrawford !== snap.useCrawford) ||
      (isMoney && current.useJacoby !== snap.useJacoby);

    confirmBtn.disabled = !hasChanges;
  }

  /**
   * Swap to the shortcuts and restore setup modal when closed.
   */
  _openShortcutsSwap() {
    if (document.querySelector("keyboard-shortcuts-modal")) return;

    this.style.display = "none";
    toggleShortcutsModal();

    const restoreModal = () => {
      document.removeEventListener("shortcuts-closed", restoreModal);
      if (!this.isConnected) return;
      this.style.display = "";
      const input = /** @type {HTMLInputElement | null} */ (
        this.querySelector("#setup-input")
      );
      setTimeout(() => {
        input?.focus();
      }, 50);
    };

    document.addEventListener("shortcuts-closed", restoreModal);
  }

  render() {
    const isSingle = this.mode === "single";
    const isMatch = this.mode === "match";

    const title = isSingle
      ? "Configure Single Game"
      : isMatch
        ? "Configure Match Play"
        : "Configure Money Play";

    const helper = isSingle
      ? "Play a single standalone game without match targets or bankrolls."
      : isMatch
        ? "First player to reach this score wins the match."
        : "Set starting bankroll for each player.";

    const warningMessage = this.getAttribute("warning");

    const actionsMarkup = this.inProgress
      ? `
          <button 
            type="button" id="modal-cancel"
            class="modal-btn secondary">
            Cancel
          </button>
          <button
            type="button" data-action="keep-playing"
            class="modal-btn secondary">
            Keep Playing
          </button>
          <button
            type="button" data-action="start-over" id="modal-confirm"
            class="modal-btn primary">
            Start Over
          </button>
        `
      : `
          <button type="button" id="modal-cancel"
            class="modal-btn secondary">
            Cancel
          </button>
          <button type="button" id="modal-confirm"
            class="modal-btn primary">
            Confirm
          </button>
        `;

    const ruleToggleMarkup = isMatch
      ? `
        <div class="setup-field setup-toggle-row">          
          <span class="setup-toggle-label">Crawford Rule</span>
          <label class="rule-switch">
            <input
              id="setup-crawford-toggle"
              type="checkbox"
              class="switch-input"
              ${this.useCrawford ? "checked" : ""}
            />
            <span class="switch-track"><span class="switch-thumb"></span></span>
          </label>          
        </div>
      `
      : !isSingle
        ? `
          <div class="setup-field setup-toggle-row">
            <span class="setup-toggle-label">Jacoby Rule</span>
            <label class="rule-switch">
              <input
                id="setup-jacoby-toggle"
                type="checkbox"
                class="switch-input"
                ${this.useJacoby ? "checked" : ""}
              />
              <span class="switch-track"><span class="switch-thumb"></span></span>
            </label>            
          </div>
        `
        : "";

    this.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card ${this.theme}">
          <h2>${title}</h2>
          <p class="modal-helper">${helper}</p>

          <button
            type="button"
            id="modal-help"
            class="modal-help-btn"
            title="Keyboard Shortcuts"
            aria-label="Keyboard Shortcuts"
          >?</button>

          <button
            type="button"
            id="modal-close"
            class="modal-close-btn"
            title="Close"
            aria-label="Close"
          >&times;</button>

          <div class="modal-name-row">
            <label for="setup-name-black">Player 1 Name:</label>
            <input
              type="text"
              id="setup-name-black"
              value="${this.getAttribute("name-black") || "Player 1"}"
              placeholder="Player 1"
              maxlength="24"
            />
          </div>

          <div class="modal-name-row">
            <label for="setup-name-white">Player 2 Name:</label>
            <input
              type="text"
              id="setup-name-white"
              value="${this.getAttribute("name-white") || "Player 2"}"
              placeholder="Player 2"
              maxlength="24"
            />
          </div>

          ${
            !isSingle
              ? `
            <div class="modal-input-group">
              <label for="setup-input">
                ${
                  isMatch
                    ? "Match Target (Points):"
                    : "Starting Bankroll - Ante ($):"
                }
              </label>
              <input
                type="number"
                id="setup-input"
                value="${this.currentValue}"
                min="1"
                max="99"
              />
          </div>
          `
              : ""
          }

          ${ruleToggleMarkup}

          <div class="modal-actions">            
            ${actionsMarkup}
          </div>

          ${
            warningMessage
              ? `
            <div class="setup-warning-banner">
              ⚠️ ${warningMessage}
            </div>
          `
              : ""
          }
        </div>
      </div>

      <style>
      .modal-input-group {
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        gap: 6px;
        margin-bottom: 10px;       
      }

      .modal-input-group label {
        font-size: 0.9rem;
        font-weight: 600;        
      }

      .modal-input-group input {
        width: 170px;
        padding: 12px 12px;
        border-radius: 8px;
        border: 1px solid rgba(255, 255, 255, 0.2);
        background: rgba(0, 0, 0, 0.2);
        color: inherit;
        font-size: 1rem;
        font-family: inherit;
        text-align: center;          
        outline: none;
      }
      
      .modal-input-group input[type="number"] {
        caret-color: transparent; /* Hide blinking cursor */
      }

      .modal-input-group input:focus {
        border-color: #d4a373;
      }        

      .setup-warning-banner {
          background: rgba(212, 163, 115, 0.15);
          border: 1px solid rgba(212, 163, 115, 0.44);
          color: #d4a373;
          padding: 10px 12px;
          border-radius: 8px;
          font-size: 13px;
          margin-top: 18px;
          line-height: 1.4;
      }
      </style>
    `;

    this._initialSnapshot = this._getFormSnapshot();
    this._syncConfirmState();

    this.querySelectorAll("input, select").forEach((el) => {
      el.addEventListener("input", () => this._syncConfirmState());
      el.addEventListener("change", () => this._syncConfirmState());
    });

    // Auto-focus input
    const input = /** @type {HTMLInputElement | null} */ (
      this.querySelector("#setup-input")
    );
    setTimeout(() => {
      input?.focus();
    }, 50);
  }
}

customElements.define("game-setup-modal", GameSetupModal);
