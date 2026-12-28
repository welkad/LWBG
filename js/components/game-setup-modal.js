// js/components/game-setup-modal.js: Configure Single, Match and Money play settings.
import { toggleShortcutsModal } from "../keyboard.js";
import { state } from "../state.js";
import {
  attachModalDismissListeners,
  attachModalKeyController,
  focusInitialElement,
  isButtonLikeElement,
} from "./shared-modal-interactions.js";

/**
 * @typedef {{
 *   value: number,
 *   useCrawford: boolean,
 *   useJacoby: boolean,
 *   useSingleCube: boolean,
 * }} SetupFormSnapshot
 */

class GameSetupModal extends HTMLElement {
  constructor() {
    super();
    /** @type {SetupFormSnapshot | null} */
    this._initialSnapshot = null;
    this._handleClick = this._handleClick.bind(this);
    this._handleFormChange = () => {
      this._syncRuleHints();
      this._syncConfirmState();
    };
    /** @type {EventListener} */
    this._handleSwitchKeyDown = (e) => {
      if (!(e instanceof KeyboardEvent)) return;
      const input = /** @type {HTMLInputElement | null} */ (e.target);
      if (!input?.matches(".switch-input")) return;
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;

      const nextChecked = e.key === "ArrowRight";
      if (input.checked === nextChecked) return;

      e.preventDefault();
      input.checked = nextChecked;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    };
    this._restoreAfterShortcuts = null;
    this._detachKeyController = null;
    this._detachDismissListeners = null;
    this._listenersAttached = false;
    this._hasInitialFocus = false;

    /** @type {SetupMode} */
    this.mode = "match";
    this.currentValue = "3";
    this.theme = "floating";
    this.useCrawford = false;
    this.useJacoby = false;
    this.useSingleCube = true;
  }

  connectedCallback() {
    this.useCrawford = this.getAttribute("crawford") === "true";
    this.useJacoby = this.getAttribute("jacoby") === "true";
    this.useSingleCube = this.getAttribute("single-cube") === "true";
    this.mode = /** @type {SetupMode} */ (this.getAttribute("mode") || "match");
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
    this.querySelectorAll(".switch-input").forEach((el) => {
      el.removeEventListener("keydown", this._handleSwitchKeyDown);
    });
  }

  _bindFormListeners() {
    this._unbindFormListeners();
    this.querySelectorAll("input").forEach((el) => {
      el.addEventListener("input", this._handleFormChange);
      el.addEventListener("change", this._handleFormChange);
    });
    this.querySelectorAll(".switch-input").forEach((el) => {
      el.addEventListener("keydown", this._handleSwitchKeyDown);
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
    if (name === "mode" &&
      (newValue === "match" || newValue === "money" || newValue === "single")
    ) {
      this.mode = /** @type {SetupMode} */(newValue);
    }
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

    this.dispatchEvent(
      new CustomEvent("setup-complete", {
        detail: {
          mode: this.mode,
          value: snap.value,          
          useCrawford:
            this.mode === "match"
              ? snap.useCrawford : Boolean(state.useCrawfordRule),
          useJacoby:
            this.mode === "money"
              ? snap.useJacoby : Boolean(state.useJacobyRule),
          useSingleCube:
            this.mode === "single"
              ? snap.useSingleCube : Boolean(state.useSingleCubeRule),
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

    const rawVal = parseInt(valueInput?.value || "0", 10);
    const value =
      !Number.isNaN(rawVal) && rawVal > 0
        ? rawVal
        : this.mode === "match"
          ? 3
          : 100;

    /** @type {SetupFormSnapshot} */
    const snap = {
      value,
      useCrawford: Boolean(this.useCrawford),
      useJacoby: Boolean(this.useJacoby),
      useSingleCube: Boolean(this.useSingleCube),
    };

    for (const rule of Object.values(RULE_CONFIG)) {
      const input = /** @type {HTMLInputElement | null} */ (
        this.querySelector(`#${rule.inputId}`)
      );
      if (input) {
        snap[rule.prop] = input.checked;
      }
    }

    return snap;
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
    const activeRule = RULE_CONFIG[this.mode];
    const modeChanged = Boolean(state.gameMode) && this.mode !== state.gameMode;
    const ruleChanged = activeRule
      ? current[activeRule.prop] !== snap[activeRule.prop]
      : false;

    const hasChanges =
      modeChanged ||
      (this.mode !== 'single' && current.value !== snap.value) ||
      ruleChanged;

    confirmBtn.disabled = !hasChanges;
  }

  _syncRuleHints() {
    const activeRule = RULE_CONFIG[this.mode];
    if (!activeRule) return;

    const input = /** @type {HTMLInputElement | null} */ (
      this.querySelector(`#${activeRule.inputId}`)
    );
    const hintEl = this.querySelector(".setup-rule-hint");
    if (input && hintEl) {
      hintEl.textContent = getRuleHint(activeRule, input.checked);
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

    const activeRule = RULE_CONFIG[this.mode];
    const ruleToggleMarkup = activeRule
      ? renderRuleToggle(activeRule, Boolean(this[activeRule.prop]))
      : "";    

    this.innerHTML = `
      <div class="modal-backdrop">
        <div
          class="modal-card ${this.theme}"
          role="dialog"
          aria-modal="true"
          aria-labelledby="setup-modal-title"
        >
          <h2 id="setup-modal-title">${title}</h2>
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

/**
 * @typedef {Object} RuleConfig
 * @property {SetupMode} mode
 * @property {string} attr
 * @property {'useCrawford' | 'useJacoby' | 'useSingleCube'} prop
 * @property {'useCrawfordRule' | 'useJacobyRule' | 'useSingleCubeRule'} stateKey
 * @property {string} inputId
 * @property {string} label
 * @property {Readonly<{ enabled: string, disabled: string }>} hints
 */

/** @type {Readonly<Record<'match' | 'money'| 'single', RuleConfig>>} */
const RULE_CONFIG = Object.freeze({
  match: {
    mode: 'match',
    attr: 'crawford',
    prop: 'useCrawford',
    stateKey: 'useCrawfordRule',
    inputId: 'setup-crawford-toggle',
    label: 'Crawford Rule',
    hints: Object.freeze({
      enabled: "Doubling the cube is not allowed during the Crawford game (match-point).",
      disabled: "Doubling the cube is allowed during the Crawford game (match-point).",
    }),
  },
  money: {
    mode: 'money',
    attr: 'jacoby',
    prop: 'useJacoby',
    stateKey: 'useJacobyRule',
    inputId: 'setup-jacoby-toggle',
    label: 'Jacoby Rule',
    hints: Object.freeze({
      enabled:  "Only single-point wins are possible - unless the cube has been turned.",
      disabled: "Gammon and Backgammon wins are possible - even without turning the cube.",
    }),
  },
  single: {
    mode: 'single',
    attr: 'single-cube',
    prop: 'useSingleCube',
    stateKey: 'useSingleCubeRule',
    inputId: 'setup-cube-toggle',
    label: 'Doubling Cube',
    hints: Object.freeze({
      enabled:  "Doubling cube enabled for casual stakes in single games.",
      disabled: "Doubling cube is disabled for single-point games.",
    }),
  },
});

/**
 * @param {RuleConfig} rule
 * @param {boolean} enabled
 * @returns {string}
 */
function getRuleHint(rule, enabled) {
  return enabled ? rule.hints.enabled : rule.hints.disabled;
}

/**
 * @param {RuleConfig} rule 
 * @param {boolean} enabled 
 * @returns {string}
 */
function renderRuleToggle(rule, enabled) {  
  return `
    <div class="setup-field setup-toggle-row">
      <span class="setup-toggle-label">${rule.label}</span>
      <label class="rule-switch">
        <input
          id="${rule.inputId}"
          type="checkbox"
          class="switch-input"
          ${enabled ? 'checked' : ''}
        />
      <span class="switch-track"><span class="switch-thumb"></span></span>
      </label>
    </div>
    <p class="setup-rule-hint">${getRuleHint(rule, enabled)}</p>
  `;
}