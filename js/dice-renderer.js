// js/dice-renderer.js - Handles the creation and rendering of dice UI.
import { state } from './state.js';
import { updateLegendUI } from './ui.js';
import { hasAnyLegalMoves } from './rules.js';

// ===============================
//  RENDER PIPS & TEXT CODES
// ===============================

/**
 * @param {HTMLElement | null} element 
 * @param {string | number | null} value 
 */
export function setDieValue(element, value) {
  if (!element) return;

  // Convert numbers or numeric strings ('4' -> 4)
  const numValue = Number(value);

  // If it's a valid die roll (1 through 6) render pips
  if (!isNaN(numValue) && numValue >= 1 && numValue <= 6) {
    element.dataset.value = String(numValue);
    element.textContent = ""; // Clear previous text content
    for (let i = 0; i < numValue; i++) {
      const pip = document.createElement("span");
      pip.className = "pip";
      element.appendChild(pip);
    }
  } else {
    // Otherwise, render text code (e.g. "R" - roll, "U" - undo, "D" - done, etc.)
    element.removeAttribute("data-value");
    element.innerHTML = "";
    element.textContent = value != null ? String(value) : "";
  }
}

// ====================================
//  DOM HELPERS (module-scoped)
// ====================================

/** 
 * Helper: get or create a die
 * @param {'black' | 'white'} playerColor
 * @param {number} index
 * @returns {HTMLElement | null}
 */
function getOrCreateDie(playerColor, index) {
  const dieId = `${playerColor}-die-${index + 1}`;
  let dieEl = document.getElementById(dieId);

  if (!dieEl) {
    const targetZone = document.getElementById(`${playerColor}-dice-zone`);
    if (!targetZone) return null;
    dieEl = document.createElement("div");
    dieEl.id = dieId;
    dieEl.className = "die";      
    targetZone.appendChild(dieEl);
  }
  // Reset className to 'die' every time it gets used
  dieEl.className = "die";
  return dieEl;
}

/**
 * Helper: remove dice above requested count
 * @param {'black' | 'white'} playerColor 
 * @param {number} count 
 */
function removeExtraDice(playerColor, count) {
  const targetZone = document.getElementById(`${playerColor}-dice-zone`);
  if (!targetZone) return;
  const dice = targetZone.querySelectorAll(".die");
  dice.forEach((die) => {
    const match = die.id.match(/-die-(\d+)$/);
    if (!match) return;
    const dieNumber = Number(match[1]);
    if (dieNumber > count) {
      die.remove();
    }
  });
}

// Helper: remove Cube offer when no longer needed
function clearInactiveDice() {
  ['black', 'white'].forEach(player => {
    // Clear both players if game over; otherwise leave active player
    if (state.gamePhase !== 'game_over' && player === state.currentPlayer) return;

    const zone = document.getElementById(`${player}-dice-zone`);
    if (!zone) return;

    zone.querySelectorAll('.die').forEach(die => {
      die.remove();
    });
  });
}

// ================================
//  DYNAMIC DICE UI
// ================================

export function renderDiceUI() {
  // Sync resign button visibility with current turn phase
  updateResignButtonsUI();

  // --- CUBE OFFER PENDING STATE ---
  if (state.isCubeOffered) {
    const respondingPlayer =
      state.cubeOfferedBy === "black" ? "white" : "black";
    renderChoiceDice(respondingPlayer, 'cube-accept', 'cube-decline');
    return;
  }

  // --- RESIGN OFFER PENDING STATE (Opponent accepts/declines offer) ---
  if (state.isResignOffered) {
    const respondingPlayer = 
      state.pendingResignation?.opponent ||
      (state.resignOfferedBy === 'black' ? 'white' : 'black');
    if (respondingPlayer) {
      renderChoiceDice(respondingPlayer, 'resign-accept', 'resign-decline');
    }
    return;
  }

  // --- GAME OVER PLAY AGAIN STATE ---
  if (state.gamePhase === 'game_over') {
    // Clear dice containers and return early during victory message
    if (state.awaitingPlayAgainPrompt) {
      clearInactiveDice();
      updateLegendUI(); // Clear legend during victory message
      return;
    }
    // Render Y/N choices in BOTH dice zones after victory message finished
    renderChoiceDice(['black', 'white'], 'play-again-yes', 'play-again-no');    
    return;
  }

  // Cube or resign offer has ended - remove old Y/N dice
  clearInactiveDice();

  // Opening Roll Phase
  if (state.gamePhase === "opening_roll") {
    /** @type {('black' | 'white')[]} */
    const openingPlayers = ["white", "black"];
    openingPlayers.forEach((playerColor) => {       
      const die1 = getOrCreateDie(playerColor, 0);
      const die2 = getOrCreateDie(playerColor, 1);      

      // Only one die is needed during opening roll
      if (die2) die2.style.display = "none";

      if (die1) {
        die1.style.display = "";
        // If this player hasn't rolled yet, show 'R'
        if (state.openingRolls[playerColor] === null) {
          setDieValue(die1, "R");
        } else {
          // Show their rolled value
          setDieValue(die1, state.openingRolls[playerColor]);
        }
      }
      // Opening roll should never have dice 3/4
      removeExtraDice(playerColor, 2);
    });

    updateLegendUI();
    return;
  }

  // Regular turn
  const player = state.currentPlayer;
  if (!player) return;

  const zone = document.getElementById(`${player}-dice-zone`);
  if (!zone) return;

  // Primary dice elements
  const die1 = getOrCreateDie(player, 0);
  const die2 = getOrCreateDie(player, 1);

  if (!die1 || !die2) return;

  // Before roll state
  if (!state.hasRolled) {
    removeExtraDice(player, 2);
    setDieValue(die1, "R");
    setDieValue(die2, "R");
    die1.classList.remove("used");
    die2.classList.remove("used");
    die1.style.display = "";
    die2.style.display = "";
    updateLegendUI();
    return;
  }

  // Store how many moves/dice remain
  const movesMade = state.moveHistory.length;
  const movesLeft = state.currentRoll.length;
  const isStuck = movesLeft > 0 && !hasAnyLegalMoves(); // Check if player stuck

  // If doubles rolled
  if (state.isDouble) {
    // Total individual dice consumed across snapshots
    const usedCount = state.moveHistory.reduce((total, snapshot) => {
      const consumed = snapshot.consumedDice;
      return total + (consumed ? consumed.length : 1);
    }, 0);

    // When all 4 moves are finished or no legal moves remain -> show U U U D
    if ((movesLeft === 0 || isStuck) && movesMade > 0) {
      for (let i = 0; i < 4; i++) {
        const dieEl = getOrCreateDie(player, i);
        if (!dieEl) continue;
        dieEl.style.display = "";

        if (i < 3) {
          setDieValue(dieEl, "U");
          dieEl.classList.remove("used");
        } else {
          setDieValue(dieEl, "D");
          dieEl.classList.remove("used");
        }
      }
      removeExtraDice(player, 4);
      updateLegendUI();
      return;
    }

    // Active playing phase -> render pips based on current roll length
    const totalDiceToShow = movesMade === 0 ? state.currentRoll.length : 4;
     
    // Show 'U' for spent dice, number for remaining
    for (let i = 0; i < totalDiceToShow; i++) {
      const dieEl = getOrCreateDie(player, i);
      if (!dieEl) continue;
      dieEl.style.display = "";

      if (i < usedCount) {
        setDieValue(dieEl, "U");
        dieEl.classList.remove("used");
      } else {
        const rollIndex = i - usedCount;
        setDieValue(dieEl, state.currentRoll[rollIndex]);
        dieEl.classList.remove("used");
      }
    }

    removeExtraDice(player, 4);
    updateLegendUI();
    return;
  }

  // Normal two-dice roll
  removeExtraDice(player, 2);

  // When all moves completed or no legal moves remain -> Show U D
  if ((movesLeft === 0 || isStuck) && movesMade > 0) {
    setDieValue(die1, "U");
    setDieValue(die2, "D");
    die1.classList.remove("used");
    die2.classList.remove("used");
    die1.style.display = "";
    die2.style.display = "";
    updateLegendUI();
    return;
  }

  // No moves made yet
  if (movesMade === 0) {
    setDieValue(die1, state.currentRoll[0]);
    setDieValue(die2, state.currentRoll[1]);
    die1.classList.remove("used");
    die2.classList.remove("used");
    die1.style.display = "";
    die2.style.display = "";
    updateLegendUI();
    return;
  }

  // One move made, one die remains
  if (movesMade > 0 && movesLeft > 0) {
    setDieValue(die1, "U");
    setDieValue(die2, state.currentRoll[0]);
    die1.classList.remove("used");
    die2.classList.remove("used");
    die1.style.display = "";
    die2.style.display = "";
    updateLegendUI();
    return;
  }
}

// ========================================
// OPENING ROLL RESULT
// ========================================
/**
 * @param {'black' | 'white'} winner 
 * @param {number} higherVal 
 * @param {number} lowerVal 
 */
export function renderWinnerOpeningDice(winner, higherVal, lowerVal) {
  const loser = winner === 'black' ? 'white' : 'black';
  
  // Clear the losing player's dice (but keep DOM elements)
  const loserDie1 = document.getElementById(`${loser}-die-1`);
  const loserDie2 = document.getElementById(`${loser}-die-2`);

  if (loserDie1) {
    setDieValue(loserDie1, '');
    loserDie1.classList.remove('used');
    loserDie1.style.display = 'none';
  }
  if (loserDie2) {
    setDieValue(loserDie2, '');
    loserDie2.classList.remove('used');
    loserDie2.style.display = 'none';
  }
  
  // Display winning player's roll
  const winnerDie1 = document.getElementById(`${winner}-die-1`);
  const winnerDie2 = document.getElementById(`${winner}-die-2`);
  
  if (winnerDie1) {
      winnerDie1.style.display = '';
      setDieValue(winnerDie1, higherVal);
  }
  if (winnerDie2) {
      winnerDie2.style.display = '';
      setDieValue(winnerDie2, lowerVal);
  } 
}

// ==========================================
//  HELPER FUNCTION TO DISPLAY Y/N DICE
// ==========================================
/**
 * Renders 'Y' and 'N' dice for specific target player and update zone visibility.
 * @param {'black'|'white'|Array<'black'|'white'>} targetPlayers - Show Y/N to player(s).
 * @param {string} yesAction - Dataset action tag for the 'Y' die.
 * @param {string} noAction  - Dataset action tag for the 'N' die.
 */
function renderChoiceDice(targetPlayers, yesAction = 'yes', noAction = 'no') {
  const players = Array.isArray(targetPlayers) ? targetPlayers : [targetPlayers];

  /** @type {('black' | 'white')[]} */
  const allPlayers = ['black', 'white'];

  // Configure visibility for both dice zones
  allPlayers.forEach(player => {
    const zone = document.getElementById(`${player}-dice-zone`);
    if (!zone) return;

    if (players.includes(player)) {
      zone.style.display = 'flex';

      // Check if player already accepted play-again request
      if (yesAction === 'play-again-yes' && state.playAgainChoices?.[player] === 'yes') {
        const die1 = getOrCreateDie(player, 0);
        const die2 = getOrCreateDie(player, 1);
        if (die1) {
          die1.style.display = '';
          setDieValue(die1, 'Y');  // '✓'
          die1.style.pointerEvents = 'none';
          die1.classList.add('disabled');
        }
        if (die2) die2.style.display = 'none';
        removeExtraDice(player, 1);
        return;
      }

      // Render Yes-No dice
      const die1 = getOrCreateDie(player, 0);
      const die2 = getOrCreateDie(player, 1);

      if (die1 && die2) {
        die1.style.display = '';
        die2.style.display = '';
        setDieValue(die1, "Y");
        setDieValue(die2, "N");
        die1.classList.remove('used');
        die2.classList.remove('used');
        // Action attributes for event handling
        die1.dataset.action = yesAction;
        die1.dataset.player = player;
        die2.dataset.action = noAction;
        die2.dataset.player = player;        
      }
      removeExtraDice(player, 2);
    } else {
      // Hide zone if player not in active target list
      zone.style.display = 'none';
    }
  });

  updateLegendUI();
}

// ==============================================
//  RESIGN BUTTON VISIBILITY
// ==============================================
function updateResignButtonsUI() {
  const blackBtn = document.getElementById('resign-black-btn');
  const whiteBtn = document.getElementById('resign-white-btn');

  if (!blackBtn || !whiteBtn) return;

  // Only allow resignation during actve play and without pending prompts
  const canResign = state.gamePhase === 'turns' && !state.isResignOffered
    && !state.isCubeOffered;
  
  if (!canResign) {
    blackBtn.classList.add('hidden');
    whiteBtn.classList.add('hidden');
    return; // Exit early if no resignation possible
  }

  // Display flag exclusively for the active player
  if (state.currentPlayer === 'black') {
    blackBtn.classList.remove('hidden');
    whiteBtn.classList.add('hidden');
  } else {
    blackBtn.classList.add('hidden');
    whiteBtn.classList.remove('hidden');
  }
}