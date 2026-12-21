// js/components/game-mode-toggle.js: Horizontal 3-button mode toggle component
import { state, resetGame, setInputLocked } from '../state.js';
import { updateScoreBoardUI } from '../board.js';
import { logStatus } from '../ui.js';
import './player-rename-modal.js';
import './game-setup-modal.js';

class GameModeToggle extends HTMLElement {
  constructor() {
    super();
    /** @type {string} */
    this.previousMode = 'single';
  }
  connectedCallback() {
    this.render();
    this.initInternalController();
  }

  render() {
    this.innerHTML = `
      <div class="mode-toggle-container">
        <!-- SINGLE GAME -->
        <button class="mode-btn active" data-mode="single" title="Single Game">
          <span class="mode-label">Single</span>
        </button>

        <!-- MATCH PLAY -->
        <button class="mode-btn" data-mode="match" title="Match Play">
          <span class="mode-label">Match</span>
        </button>

        <!-- MONEY PLAY -->
        <button class="mode-btn" data-mode="money" title="Money Play">
          <span class="mode-label">Money</span>
        </button>
      </div>

      <style>
        /* ==========================================
            CONTAINER STYLING
            ========================================== */
        .mode-toggle-container {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          margin-top: 8px;
        }

        /* ==========================================
            BUTTON BASE STYLING
            ========================================== */
        .mode-btn {
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.15);
          border-radius: 12px;
          color: #aaa;
          padding: 4px 10px;
          font-size: 13px;
          font-family: inherit;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 6px;
          white-space: nowrap;
          transition:
            background-color 0.2s ease,
            border-color 0.2s ease,
            color 0.2s ease;
        }
        
        .mode-btn:hover {
          background: rgba(255, 255, 255, 0.12);
          color: #fff;
          border-color: rgba(255, 255, 255, 0.3);
        }

        /* Active radio state (warm accent matching board highlights) */
        .mode-btn.active {
          background: rgba(212, 163, 115, 0.2);
          border-color: #d4a373;
          color: #fff;
          font-weight: 600;
        }
      </style>
    `;
  }
  
  initInternalController() {
    // Sync initial state if already set
    if (state.gameMode) {
      this.setActiveMode(state.gameMode);
      this.previousMode = state.gameMode;
    }

    // Attach click listeners to emit mode selection
    this.querySelectorAll('.mode-btn').forEach(btn => {
      const htmlBtn = /** @type {HTMLElement} */ (btn);
      htmlBtn.addEventListener('click', () => {
        const selectedMode = htmlBtn.dataset.mode;
        if (!selectedMode) return;

        // Check if there is an active game or ongoing scores/bankrolls
        const hasActiveProgress =
          state.scores.black > 0 ||
          state.scores.white > 0 ||
          state.gamePhase === 'turns';

        // Match, Money, or Single game with active progress will use the modal
        this.openSetupModal(selectedMode, hasActiveProgress);
      });
    });
  }

  /**
   * Open setup/confirmation modal with shared theme, listeners and mounting logic.
   * @param {string} selectedMode
   * @param {boolean} hasActiveProgress
   */
  openSetupModal(selectedMode, hasActiveProgress) {
    if (document.querySelector('game-setup-modal')) return;

    setInputLocked(true); // Lock inputs and apply background blur    
    const modal = /** @type {HTMLElement & { inProgress?: boolean}} */ (
      document.createElement('game-setup-modal')
    );
    modal.setAttribute('mode', selectedMode);
    modal.inProgress = hasActiveProgress;
    modal.setAttribute('name-black', state.playerNames?.black || 'Player 1');
    modal.setAttribute('name-white', state.playerNames?.white || 'Player 2');
    modal.setAttribute('crawford', String(Boolean(state.useCrawfordRule)));
    modal.setAttribute('jacoby', String(Boolean(state.useJacobyRule)));

    if (selectedMode === 'match' || selectedMode === 'money') {          
      modal.setAttribute(
        'value',
        String(selectedMode === 'match' ? (state.matchTarget || 3) : 100)
      );
      
      // Conditionally attach warning attribute if active game in progress
      if (hasActiveProgress) {
        modal.setAttribute(
          'warning',
          'Starting over will reset your current game and scores.'
        );
      }
    }
          
    // Match the active header theme if present
    const headerContainer = document.querySelector('.header-container');
    if (headerContainer?.classList.contains('card')) {
      modal.setAttribute('theme', 'card');
    }

    modal.addEventListener('setup-complete', (e) => {
      const { 
        mode,
        value,
        playerNames,
        useCrawford,
        useJacoby,
        resetBoard = true
      } =  /** @type {CustomEvent} */ (e).detail;
      setInputLocked(false);  // Unlock inputs and remove blur
      this.applyModeTransition(mode, value, resetBoard, playerNames, {
        useCrawford,
        useJacoby,
      });
    });

    modal.addEventListener('setup-cancelled', () => {
      setInputLocked(false);  // Unlock inputs and remove blur
      // Revert toggle button visual back to previous state if cancelled
      state.gameMode = this.previousMode;
      this.setActiveMode(this.previousMode);
    });

    // Append to master-board or fallback safely to body
    const masterBoard = /** @type {HTMLElement | null} */ (
      document.querySelector('.master-board')
    );
    if (masterBoard) {
      // Ensure master-board has relative positioning 
      if (getComputedStyle(masterBoard).position === 'static') {
        masterBoard.style.position = 'relative';
      }
      masterBoard.appendChild(modal);
    } else {
      document.body.appendChild(modal); // Fallback
    }
  }

  /**
   * Determine if any configurations were changed when staying in the same mode.
   * @param {string} mode
   * @param {number | undefined} value
   * @param {{ black?: string, white?: string } | undefined} playerNames
   * @param {{ black: string, white: string }} prevNames
   * @param {{ useCrawford?: boolean, useJacoby?: boolean } | undefined} rules
   * @param {{ useCrawford: boolean, useJacoby: boolean }} prevRules
   * @returns {boolean}
   */
  _hasSameModeChanges(mode, value, playerNames, prevNames, rules, prevRules) {
    const nextBlack = playerNames?.black?.trim() || 'Player 1';
    const nextWhite = playerNames?.white?.trim() || 'Player 2';
    const namesChanged = nextBlack !== prevNames.black || nextWhite !== prevNames.white;

    const valueChanged = 
      (mode === 'match' && typeof value === 'number' && value !== state.matchTarget) ||
      (mode === 'money' && typeof value === 'number' &&
        (value !== state.bankRolls?.black || value !== state.bankRolls?.white));

    const crawfordChanged = 
      mode === 'match' && 
      typeof rules?.useCrawford === 'boolean' &&
      rules.useCrawford !== prevRules.useCrawford;

    const jacobyChanged = 
      mode === 'money' &&
      typeof rules?.useJacoby === 'boolean' &&
      rules.useJacoby !== prevRules.useJacoby;

    return namesChanged || valueChanged || crawfordChanged || jacobyChanged;
  }

  /**
   * Apply new mode configuration and reset board/scores conditionally.
   * @param {string} mode
   * @param {number} [value]
   * @param {boolean} [resetBoard=true]
   * @param {{ black?: string, white?: string }} [playerNames]
   * @param {{ useCrawford?: boolean, useJacoby?: boolean }} [rules]
   */
  applyModeTransition(mode, value, resetBoard = true, playerNames, rules) {
    const prevNames = {
      black: state.playerNames?.black || 'Player 1',
      white: state.playerNames?.white || 'Player 2',
    };
    const prevRules = {
      useCrawford: Boolean(state.useCrawfordRule),
      useJacoby: Boolean(state.useJacobyRule),
    };
    const modeChanged = this.previousMode !== mode;

    state.gameMode = mode;

    if (playerNames) {
      state.playerNames = {
        black: playerNames.black?.trim() || 'Player 1',
        white: playerNames.white?.trim() || 'Player 2',
      };
    }

    if (typeof rules?.useCrawford === 'boolean') {
      state.useCrawfordRule = rules.useCrawford;
    }
    if (typeof rules?.useJacoby === 'boolean') {
      state.useJacobyRule = rules.useJacoby;
    }

    if (mode === 'match' && value) {
      state.matchTarget = value;
    } else if (mode === 'money' && value) {
      state.bankRolls = { black: value, white: value };
    }

    if ((mode === 'match' && resetBoard) || !state.useCrawfordRule) {
      state.isCrawfordGame = false;
      state.crawfordUsed = false;
    }

    if (resetBoard) {
      state.scores = { black: 0, white: 0 };
      resetGame();
    }
    
    this.previousMode = mode;
    this.setActiveMode(mode);
    updateScoreBoardUI();
    
    if (modeChanged) {
      const suffix = 
        mode === 'match' ? ` (${value} Points)` :
        mode === 'money' ? ` ($${value}) Bankroll` : '';
      logStatus(`Mode set to: ${mode.toUpperCase()}${suffix}`, 2000);
    } else if (this._hasSameModeChanges
      (
        mode,
        value,
        playerNames,
        prevNames,
        rules,
        prevRules,
      )
    ) {
      logStatus("Player settings updated.", 2000);
    }

    this.dispatchEvent(new CustomEvent('mode-changed', {
      detail: {
        mode: state.gameMode,
        matchTarget: state.matchTarget,
        bankRolls: state.bankRolls,
        playerNames: state.playerNames,
        useCrawfordRule: state.useCrawfordRule,
        useJacobyRule: state.useJacobyRule,
        resetBoard,
      },
      bubbles: true,
      composed: true
    }));
  }

  /**
   * Helper method to programmatically set the active mode button visual state
   * @param {string} activeMode - 'single' | 'match' | 'money'
   */
  setActiveMode(activeMode) {
    this.querySelectorAll('.mode-btn').forEach(btn => {
      const htmlBtn = /** @type {HTMLElement} */ (btn);
      const isSelected = htmlBtn.dataset.mode === activeMode;
      btn.classList.toggle('active', isSelected);
    });
  }
}

customElements.define('game-mode-toggle', GameModeToggle);

document.addEventListener('player-rename-request', (event) => {
  if (document.querySelector('player-rename-modal')) return;

  const ce =
    /** @type {CustomEvent<{ player?: 'black' | 'white', currentName?: string }>} */
    (event);

  const side = ce.detail?.player === 'white' ? 'white' : 'black';
  const fallback = side === 'white' ? 'Player 2' : 'Player 1';
  const currentName = (state.playerNames?.[side] || ce.detail?.currentName || fallback)
    .trim() || fallback;

  const modal = document.createElement('player-rename-modal');
  modal.setAttribute('player', side);
  modal.setAttribute('current-name', currentName);

  const headerContainer = document.querySelector('.header-container');
  if (headerContainer?.classList.contains('card')) {
    modal.setAttribute('theme', 'card');
  }

  let unlocked = false;
  const unlock = () => {
    if (unlocked) return;
    unlocked = true;
    setInputLocked(false);
  };

  modal.addEventListener('rename-save', (saveEvent) => {
    const detail = 
      /** @type {CustomEvent<{ player: 'black' | 'white', name: string }>} */
      (saveEvent).detail;
    const nextName = (detail?.name || '').trim();
    unlock();

    if (!nextName || nextName === state.playerNames[side]) return;

    state.playerNames[side] = nextName;
    updateScoreBoardUI();
    logStatus(`${side === 'white' ? 'Player 2' : 'Player 1'} `
      + `renamed to "${nextName}".`, 2000);
  });

  modal.addEventListener('rename-cancel', unlock);

  setInputLocked(true);
  document.body.appendChild(modal);
});