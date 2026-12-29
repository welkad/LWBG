// js/components/game-setup-modal.js: Configure Single, Match and Money play settings.
import { toggleShortcutsModal } from "../keyboard.js";
import { state } from "../state.js";
import {
  attachModalDismissListeners,
  attachModalKeyController,
  focusInitialElement,
  handleSwitchArrowKey,
  isButtonLikeElement,
} from "./shared-modal-interactions.js";

const MATCH_POINT_PRESETS = [3, 5, 7, 11];
const DEFAULT_MATCH_TARGET = 3;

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
    /** @type {SetupFormSnapshot | null} */ this._initialSnapshot = null;
    this._handleClick = this._handleClick.bind(this);
    this._handleFormChange = () => {
      if (this.mode === "match" && this._customTargetActive) {
        const input = /** @type {HTMLInputElement | null} */ (
          this.querySelector("#setup-input")
        );
        const parsed = Number.parseInt(input?.value ?? "", 10);
        if (Number.isFinite(parsed) && parsed > 0) {
          this._customMatchTarget = parsed;
        }
      }
      this._syncRuleHints();
      this._syncConfirmState();
    };
    this._restoreAfterShortcuts = null;
    this._detachKeyController = null;
    this._detachDismissListeners = null;
    this._listenersAttached = false;
    this._hasInitialFocus = false;
    /** @type {number | null} */ this._selectedPreset = null;
    /** @type {boolean} */ this._customTargetActive = false;
    /** @type {number} */ this._customMatchTarget = DEFAULT_MATCH_TARGET;
    /** @type {SetupMode} */ this.mode = "match";
    this.currentValue = "3";
    this.theme = "floating";
    this.useCrawford = true;
    this.useJacoby = true;
    this.useSingleCube = true;
  }

  connectedCallback() {
    this.theme = this.getAttribute("theme") || "floating";
    this.useCrawford = this.getAttribute("crawford") === "true";
    this.useJacoby = this.getAttribute("jacoby") === "true";
    this.useSingleCube = this.getAttribute("single-cube") === "true";
    this.mode = /** @type {SetupMode} */ (this.getAttribute("mode") || "match");
    this.currentValue = this.getAttribute("value") || String(DEFAULT_MATCH_TARGET);    
    if (this.mode === "match") {
      this._initMatchTargetState(this.currentValue);
    }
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

        const handledSwitch = handleSwitchArrowKey(e, {
          root: this,
          selector: ".switch-input",
          onToggle: (switchEl, nextChecked) => {
            const input = /** @type {HTMLInputElement} */ (switchEl);
            input.checked = nextChecked;
            input.dispatchEvent(new Event("change", { bubbles: true }));
          },
        });
        if (handledSwitch) return true;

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
    if (name === "mode" &&
      (newValue === "match" || newValue === "money" || newValue === "single")
    ) {
      this.mode = /** @type {SetupMode} */(newValue);
    }
    if (name === "value") {
      this.currentValue = newValue;
      if (this.mode === "match") {
        this._initMatchTargetState(newValue);
      }
    }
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
      return;
    } else if (
      target.closest('[data-action="start-over"]') ||
      target.closest("#modal-confirm")
    ) {
      this._completeSetup(true);
      return;
    } else if (target.closest("#modal-help")) {
      this._openShortcutsSwap();
      return;
    }

    const presetBtn = /** @type {HTMLElement | null} */ (
      target.closest(".preset-btn")
    );
    if (presetBtn) {
      const presetAttr = presetBtn.dataset.preset;
      if (presetAttr === "custom") {
        this._customTargetActive = true;
        this._selectedPreset = null;
      } else if (presetAttr) {
        const parsed = Number.parseInt(presetAttr, 10);
        if (MATCH_POINT_PRESETS.includes(parsed)) {
          this._selectedPreset = parsed;
          this._customTargetActive = false;
          this._customMatchTarget = parsed;
        }
      }

      this._syncPresetUI();
      this._syncConfirmState();
      return;
    }
  }

  _syncPresetUI() {
    const customActive = Boolean(this._customTargetActive);

    this.querySelectorAll(".preset-btn").forEach((btn) => {
      const el = /** @type {HTMLElement} */ (btn);
      const presetAttr = el.dataset.preset;
      const isSelected = 
        presetAttr === "custom"
          ? customActive
          : !customActive && String(this._selectedPreset) === presetAttr;

      el.classList.toggle("active", isSelected);
      el.setAttribute("aria-pressed", String(isSelected));
    });

    const customGroup = /** @type {HTMLElement | null} */ (
      this.querySelector("#custom-match-target-group")
    );
    if (customGroup) {
      customGroup.hidden = !customActive;
    }

    if (customActive) {
      const input = /** @type {HTMLInputElement | null} */ (
        this.querySelector("#setup-input")
      );
      input?.focus();
    }
  }

  /**
   * Read and normalize the current modal form values.
   */
  _getFormSnapshot() {
    let value;
    if (this.mode === "match") {
      value = this._resolveMatchTarget();
    } else {
      const valueInput = /** @type {HTMLInputElement | null} */ (
        this.querySelector("#setup-input")
      );
      const rawVal = parseInt(valueInput?.value || "0", 10);
      value = !Number.isNaN(rawVal) && rawVal > 0 ? rawVal: 100;
    }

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
    if (!confirmBtn) return;

    if (state.gamePhase === 'game_over') {
      confirmBtn.disabled = false;
      return;
    }

    const snap = this._initialSnapshot;
    if (!snap) return;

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

  /**
   * @param {string | number | null | undefined} rawValue 
   */
  _initMatchTargetState(rawValue) {
    const parsed = Number.parseInt(String(rawValue ?? ''), 10);
    const target = Number.isFinite(parsed) && parsed > 0
      ? parsed : DEFAULT_MATCH_TARGET;

    if (MATCH_POINT_PRESETS.includes(target)) {
      this._selectedPreset = target;
      this._customTargetActive = false;
    } else {
      this._selectedPreset = null;
      this._customTargetActive = true;
    }
    this._customMatchTarget = target;
  }

  _resolveMatchTarget() {
    if (this._customTargetActive) {
      const input = /** @type {HTMLInputElement | null} */ (
        this.querySelector('#setup-input')
      );
      const parsed = Number.parseInt(input?.value ?? '', 10);
      return Number.isFinite(parsed) && parsed > 0
        ? parsed : DEFAULT_MATCH_TARGET;
    }

    const selected = this._selectedPreset;
    return typeof selected === 'number' &&
      MATCH_POINT_PRESETS.includes(selected)
        ? selected
        : DEFAULT_MATCH_TARGET;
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

    const customActive = Boolean(this._customTargetActive);
    const customValue = this._customMatchTarget ?? DEFAULT_MATCH_TARGET;

    const presetsMarkup = MATCH_POINT_PRESETS.map((preset) => {
      const isSelected = !customActive && this._selectedPreset === preset;
      return `
        <button
          type="button"
          class="preset-btn ${isSelected ? 'active' : ''}"
          data-preset="${preset}"
          aria-pressed="${isSelected}"
        >
          ${preset}
        </button>
      `;
    }).join("");

    const targetInputMarkup = isMatch
      ? `
        <div class="modal-input-group">
          <span class="modal-label">Match Target (Points):</span>
          <div class="match-presets" role="group" aria-label="Match Target (Points)">
            ${presetsMarkup}
            <button
              type="button"
              class="preset-btn custom-preset-btn ${customActive ? 'active' : ''}"
              data-preset="custom"
              aria-pressed="${customActive}"
            >
              Custom
            </button>
          </div>
        </div>

        <div
          class="modal-input-group"
          id="custom-match-target-group"
          ${customActive ? '' : 'hidden'}
        >
          <label for="setup-input">Custom Target:</label>
          <input
            type="number"
            id="setup-input"
            value="${customValue}"
            min="1"
            step="1"
          />
        </div>
      `
      : !isSingle
        ? `
          <div class="modal-input-group">
            <label for="setup-input">Starting Bankroll - Ante ($):</label>
            <input
              type="number"
              id="setup-input"
              value="${this.currentValue}"
              min="1"
              max="99"
            />
          </div>
        `
        : "";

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

          ${targetInputMarkup}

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
      game-setup-modal .modal-actions {
        margin-top: 15px;
        padding-top: 16px;
        border-top: 1px solid rgba(255, 255, 255, 0.12);
      }

      .modal-input-group {
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        gap: 6px;
        margin-bottom: 20px;       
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

      .modal-label {
        font-size: 0.9rem;
        font-weight: 600;
      }

      .match-presets {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 8px;
        margin-top: 2px;
      }

      .preset-btn {
        min-width: 46px;
        padding: 7px 12px;
        border-radius: 8px;
        border: 1px solid rgba(255, 255, 255, 0.22);
        background: rgba(0, 0, 0, 0.25);
        color: inherit;
        font-size: 0.9rem;
        font-family: inherit;
        font-weight: 600;
        cursor: pointer;
        transition:
          background 0.15s ease,
          border-color 0.15s ease,
          color 0.15s ease;
      }

      .preset-btn:hover {
        border-color: rgba(212, 163, 115, 0.65);
        background: rgba(255, 255, 255, 0.08);
      }

      .modal-card.floating .preset-btn.active,
      .modal-card.floating .preset-btn[aria-pressed="true"] {
        background: rgba(255, 255, 255, 0.9);
        border-color: rgba(255, 255, 255, 0.95);
        color: #111;
      }

      .modal-card.card .preset-btn.active,
      .modal-card.card .preset-btn[aria-pressed="true"] {
        background: rgba(212, 163, 115, 0.92);
        border-color: rgba(245, 205, 155, 0.75);
        color: #191009;
      }

      #custom-match-target-group[hidden] {
        display: none;
      }

      .custom-preset-btn {
        padding-inline: 14px;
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
      enabled: "Doubling cube is disabled during the Crawford game (match-point).",
      disabled: "Doubling cube is enabled at all times during the match.",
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
      enabled:  "Only single-point wins are allowed - unless the cube has been turned.",
      disabled: "Gammon and Backgammon wins are allowed - even without turning the cube.",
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
      enabled:  "Enable doubling cube for casual stakes.",
      disabled: "Disable the doubling cube.",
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