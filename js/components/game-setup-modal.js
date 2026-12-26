// js/components/game-setup-modal.js: Configure Single, Match and Money play settings.
import { toggleShortcutsModal } from "../keyboard.js";
import { state } from "../state.js";
import {
  attachModalDismissListeners,
  attachModalKeyController,
  focusInitialElement,
  isButtonLikeElement,
} from "./shared-modal-interactions.js";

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
    this._handleFormChange = () => {
      this._syncRuleHints();
      this._syncConfirmState();
    };
    this._restoreAfterShortcuts = null;
    this._detachKeyController = null;
    this._detachDismissListeners = null;
    this._listenersAttached = false;
    this._hasInitialFocus = false;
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
    this._attachClickListener();
    this._attachSharedControllers();
    this._focusInitialControl();
  }

  disconnectedCallback() {
    this._detachSharedControllers();
    this._detachClickListener();
    this._unbindFormListeners();

    if (this._restoreAfterShortcuts) {
      document.removeEventListener("shortcuts-closed", this._restoreAfterShortcuts);
      this._restoreAfterShortcuts = null;
    }

    this._hasInitialFocus = false;
  }

  _attachClickListener() {
    if (this._listenersAttached) return;
    this.addEventListener("click", this._handleClick);
    this._listenersAttached = true;
  }

  _detachClickListener() {
    if (!this._listenersAttached) return;
    this.removeEventListener("click", this._handleClick);
    this._listenersAttached = false;
  }

  _attachSharedControllers() {
    this._detachSharedControllers();
    if (!this.isConnected) return;

    this._detachKeyController = attachModalKeyController({
      host: this,
      trapScope: () => this.querySelector(".modal-card"),
      onEscape: () => this._cancelSetup(),
      onKeyDown: (e) => {
        if (this.style.display === "none") return false;
        if (e.key !== "Enter") return false;

        const active = document.activeElement;
        if (isButtonLikeElement(active) && this.contains(active)) {
          return false;
        }

        const isInsideOrUnfocused =
          !active || active === document.body || this.contains(active);
        if (!isInsideOrUnfocused) return false;

        e.preventDefault();

        if (!active || active === document.body) {          
          this._cancelSetup();
          return true;
        }

        this._completeSetup(!this.inProgress);
        return true;
      },
    });

    this._detachDismissListeners = attachModalDismissListeners({
      host: this,
      onDismiss: () => this._cancelSetup(),
      dismissSelectors: [".modal-backdrop", "#modal-cancel", "#modal-close"],
      isDismissBlocked: () => this.style.display === "none",
    });
  }

  _detachSharedControllers() {
    this._detachKeyController?.();
    this._detachKeyController = null;

    this._detachDismissListeners?.();
    this._detachDismissListeners = null;
  }

  _focusInitialControl(force = false) {
    if (!force && this._hasInitialFocus) return;
    this._hasInitialFocus = true;

    const selectors = [
      "#modal-cancel",
      "#setup-input",
      "#setup-cube-toggle",
      ".modal-close-btn",
    ];

    focusInitialElement(this, selectors, {
      delayMs: 50,
      preventScroll: true,
      isActive: () => this.isConnected && this.style.display !== "none",
    });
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

    if (this.isConnected) {
      this.render();
      this._attachSharedControllers();
    }
  }

  _cancelSetup() {
    this.dispatchEvent(
      new CustomEvent("setup-cancelled", {
        bubbles: true,
        composed: true,
      })
    );
    this.remove();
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

    if (target.closest('[data-action="keep-playing"]')) {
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
      this._attachSharedControllers();
      this._focusInitialControl(true);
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
        <div
          class="modal-card ${this.theme}"
          role="dialog"
          aria-model="true"
          aria-labelledby="setup-modal-title"
        >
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

      <style>${this._styles()}</style>
    `;

    this._initialSnapshot = this._getFormSnapshot();
    this._syncConfirmState();
    this._bindFormListeners();
  }

  _styles() {
    return `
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
    `;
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
