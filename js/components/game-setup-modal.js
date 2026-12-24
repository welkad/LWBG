// js/components/game-setup-modal.js: Configure Single, Match and Money play settings.
import { toggleShortcutsModal } from "../keyboard.js";
import { state } from "../state.js";

class GameSetupModal extends HTMLElement {
  constructor() {
    super();
    /**
     * @type {{
     *   value: number,
     *   useCrawford: boolean,
     *   useJacoby: boolean,
     *   useSingleCube: boolean,
     *  } | null}
     * */
    this._initialSnapshot = null;
    this._handleClick = this._handleClick.bind(this);
    this._handleKeyDown = this._handleKeyDown.bind(this);
    this._handleContextMenu = this._handleContextMenu.bind(this);
    this._handleFormChange = () => {
      this._syncRuleHints();
      this._syncConfirmState();
    };
    this._restoreAfterShortcuts = null;
    this.useCrawford = false;
    this.useJacoby = false;
    this.useSingleCube = true;
  }

  connectedCallback() {
    this.useCrawford = this.getAttribute("crawford") === "true";
    this.useJacoby = this.getAttribute("jacoby") === "true";
    this.useSingleCube = this.getAttribute("single-cube") === "true";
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
    this._unbindFormListeners();
    if (this._restoreAfterShortcuts) {
      document.removeEventListener("shortcuts-closed", this._restoreAfterShortcuts);
      this._restoreAfterShortcuts = null;
    }
    this._listenersAttached = false;
  }

  _unbindFormListeners() {
    this.querySelectorAll("input").forEach((el) => {
      el.removeEventListener("input", this._handleFormChange);
      el.removeEventListener("change", this._handleFormChange);
    });
  }

  _bindFormListeners() {
    this._unbindFormListeners();
    this.querySelectorAll("input").forEach((el) => {
      el.addEventListener("input", this._handleFormChange);
      el.addEventListener("change", this._handleFormChange);
    });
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
      "single-cube",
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
    if (name === "single-cube") this.useSingleCube = newValue === "true";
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
    const snap = this._getFormSnapshot();
    const isSingle = this.mode === "single";
    const isMatch = this.mode === "match";
    const isMoney = !isSingle && !isMatch;

    const useCrawford = isMatch
      ? snap.useCrawford
      : Boolean(state.useCrawfordRule);
    const useJacoby = isMoney
      ? snap.useJacoby
      : Boolean(state.useJacobyRule);
    const useSingleCube = isSingle
      ? snap.useSingleCube
      : Boolean(state.useSingleCubeRule);

    this.dispatchEvent(
      new CustomEvent("setup-complete", {
        detail: {
          mode: this.mode,
          value: snap.value,          
          useCrawford,
          useJacoby,
          useSingleCube,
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
   * Collect visible, enabled focusable elements inside the modal.
   * @returns {HTMLElement[]}
   */
  _getFocusableElements() {
    const selectors = [
      "button:not([disabled])",
      "input:not([disabled])",
      "select:not([disabled])",
      "textarea:not([disabled])",
      "[tabindex]:not([tabindex='-1'])",
    ].join(", ");

    return /** @type {HTMLElement[]} */ (    
      Array.from(this.querySelectorAll(selectors)).filter((el) => {
        if (!(el instanceof HTMLElement)) return false;
        if (el.offsetParent === null) return false;
        return getComputedStyle(el).visibility !== "hidden";
      })
    );
  }

  /**
   * Trap Tab / Shift+Tab cycling inside the modal.
   * @param {KeyboardEvent} e
   * @returns {boolean} True if handled
   */
  _trapTabKey(e) {
    if (e.key !== "Tab") return false;

    const focusables = this._getFocusableElements();
    if (focusables.length === 0) return false;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;

    if (e.shiftKey) {
      if (!active || !this.contains(active) || active === first) {
        e.preventDefault();
        last.focus();
        return true;
      }
    } else if (!active || !this.contains(active) || active == last) {
      e.preventDefault();
      first.focus();
      return true;
    }

    return false;
  }

  /**
   * @param {KeyboardEvent} e
   */
  _handleKeyDown(e) {
    if (!this.isConnected || this.style.display === "none") return;

    if (e.key === "Escape") {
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

    if (this._trapTabKey(e)) {
      e.stopPropagation();
      return;
    }

    if (e.key === "Enter") {
      const confirmBtn = /** @type {HTMLButtonElement | null} */ (
        this.querySelector("#modal-confirm")
      );
      const active = document.activeElement;

      // TEMP DIAGNOSTIC:
      console.log("[game-setup-modal Enter]", {
        mode: this.mode,
        inProgress: this.inProgress,
        confirmDisabled: confirmBtn?.disabled,
        active,
        isInsideModal:  active ? this.contains(active) : false,
      });

      const isButton =
        active instanceof HTMLButtonElement ||
        (active instanceof HTMLElement &&
          active.getAttribute("role") === "button");

      // Let focused buttons handle Enter natively
      if (isButton) {
        return;
      }

      const isInsideOrUnfocused =
        !active || active === document.body || this.contains(active);

      if (!isInsideOrUnfocused) {
        return;
      }

      e.preventDefault();

      // Default to 'Keep Playing' if setup not complete
      if (!this.inProgress && confirmBtn?.disabled) {
        return;
      }

      this._completeSetup(!this.inProgress);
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
    const valueInput = /** @type {HTMLInputElement | null} */ (
      this.querySelector("#setup-input")
    );
    const crawfordInput = /** @type {HTMLInputElement | null} */ (
      this.querySelector("#setup-crawford-toggle")
    );
    const jacobyInput = /** @type {HTMLInputElement | null} */ (
      this.querySelector("#setup-jacoby-toggle")
    );
    const cubeInput = /** @type {HTMLInputElement | null} */ (
      this.querySelector("#setup-cube-toggle")
    );

    const rawVal = parseInt(valueInput?.value || "0", 10);
    const resolvedVal =
      !Number.isNaN(rawVal) && rawVal > 0
        ? rawVal
        : this.mode === "match"
          ? 3
          : 100;

    return {
      value: resolvedVal,
      useCrawford: Boolean(crawfordInput?.checked),
      useJacoby: Boolean(jacobyInput?.checked),
      useSingleCube: Boolean(cubeInput?.checked),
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
      (!isSingle && current.value !== snap.value) ||
      (isSingle && current.useSingleCube !== snap.useSingleCube) ||
      (isMatch && current.useCrawford !== snap.useCrawford) ||
      (isMoney && current.useJacoby !== snap.useJacoby);

    confirmBtn.disabled = !hasChanges;
  }

  _syncRuleHints() {
    const rules = /** @type {const} */ ([
      ["crawford", "#setup-crawford-toggle", "#crawford-rule-hint"],
      ["jacoby", "#setup-jacoby-toggle", "#jacoby-rule-hint"],
      ["singleCube", "#setup-cube-toggle", "#cube-rule-hint"],
    ]);

    for (const [rule, inputSelector, hintSelector] of rules) {
      const input = /** @type {HTMLInputElement | null} */ (
        this.querySelector(inputSelector)
      );
      const hintEl = this.querySelector(hintSelector);
      if (input && hintEl) {
        hintEl.textContent = getRuleHint(rule, input.checked);
      }
    }
  }

  /**
   * Swap to the shortcuts and restore setup modal when closed.
   */
  _openShortcutsSwap() {
    if (document.querySelector("keyboard-shortcuts-modal")) return;

    this.style.display = "none";
    toggleShortcutsModal();

    if (this._restoreAfterShortcuts) {
      document.removeEventListener("shortcuts-closed", this._restoreAfterShortcuts);
    }

    const restoreModal = () => {
      document.removeEventListener("shortcuts-closed", restoreModal);
      if (this._restoreAfterShortcuts === restoreModal) {
        this._restoreAfterShortcuts = null;
      }
      if (!this.isConnected) return;
      this.style.display = "";
      const input = /** @type {HTMLInputElement | null} */ (
        this.querySelector("#setup-input")
      );
      setTimeout(() => {
        input?.focus();
      }, 50);
    };

    this._restoreAfterShortcuts = restoreModal;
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

    const crawfordHint = getRuleHint("crawford", Boolean(this.useCrawford));
    const jacobyHint = getRuleHint("jacoby", Boolean(this.useJacoby));
    const singleCubeHint = getRuleHint("singleCube", Boolean(this.useSingleCube));

    const ruleToggleMarkup = isSingle
      ? `
        <div class="setup-field setup-toggle-row">
          <span class="setup-toggle-label">Casual Stakes (Cube)</span>
          <label class="rule-switch">
            <input
              id="setup-cube-toggle"
              type="checkbox"
              class="switch-input"
              ${this.useSingleCube ? "checked" : ""}
            />
            <span class="switch-track"><span class="switch-thumb"></span></span>
          </label>
        </div>
        <p id="cube-rule-hint" class="setup-rule-hint">
          ${singleCubeHint}
        </p>
      `    
      : isMatch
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
          <p id="crawford-rule-hint" class="setup-rule-hint">
            ${crawfordHint}
          </p>
        `
        : `            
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
          <p id="jacoby-rule-hint" class="setup-rule-hint">
            ${jacobyHint}
          </p>
        `;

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

        .setup-rule-hint {
          margin: -8px 0 16px;
          font-size: 0.78rem;
          line-height: 1.35;
          opacity: 0.78;
          text-align: center;
        }
      </style>
    `;

    this._initialSnapshot = this._getFormSnapshot();
    this._syncConfirmState();
    this._bindFormListeners();

    // Auto-focus input
    const input = /** @type {HTMLInputElement | null} */ (
      this.querySelector("#setup-input")
    );
    setTimeout(() => {
      if (!this.isConnected) return;
      const input = /** @type {HTMLInputElement | null} */ (
        this.querySelector("#setup-input")
      );
      if (input) {
        input.focus();
        return;
      }
      const confirmBtn = /** @type {HTMLButtonElement | null} */ (
        this.querySelector("#modal-confirm")
      );
      if (confirmBtn && !confirmBtn.disabled) {
        confirmBtn.focus();
      } else {
        this._getFocusableElements()[0]?.focus();
      }
    }, 50);
  }
}

customElements.define("game-setup-modal", GameSetupModal);

const RULE_HINTS = {
  crawford: {
    enabled: "Doubling the cube is not allowed during the Crawford game (match-point).",
    disabled: "Doubling the cube is allowed during the Crawford game (match-point).",
  },
  jacoby: {
    enabled: "Only single-point wins are possible - unless the doubling cube has been turned.",
    disabled: "Gammon and Backgammon wins are possible - even without turning the cube.",
  },
  singleCube: {
    enabled:  "Doubling cube enabled for casual stakes in single games.",
    disabled: "Doubling cube is disabled for single-point games.",
  },
};

/**
 * @param {'crawford' | 'jacoby' | 'singleCube'} rule
 * @param {boolean} enabled
 * @returns {string}
 */
function getRuleHint(rule, enabled) {
  return enabled ? RULE_HINTS[rule].enabled : RULE_HINTS[rule].disabled;
}
