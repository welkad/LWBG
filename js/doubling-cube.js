// js/doubling-cube.js - Contains all doubling cube logic.
import { logStatus, resetStatusToDefault, clearStatusQueue, updateLegendUI, saveCurrentStatus } from "./ui.js";
import { handleResignation, state } from "./state.js";
import { isCrawfordGameActive } from "./rules.js";
import { renderDiceUI } from "./dice-renderer.js";

const DISPLAY_TIME = 2000; // Temporary message duration

/**
 * Check if the doubling cube is allowed/visible in the current game mode.
 * Single mode hides/disables it unless "Casual Stakes" is enabled.
 * @returns {boolean}
 */
export function isDoublingCubeEnabled() {
  if (state.gameMode === "single") {
    return Boolean(state.useSingleCubeRule);  // "Casual Stakes" is ON or OFF
  }
  return true;
}

/**
 * @param {PlayerColor} player
 */
export function handleCubeClick(player) {
  if (!isDoublingCubeEnabled()) {
    return;
  }

  // Disable cube if game is over or an offer is pending
  if (
    state.isInputLocked ||
    state.isCubeOffered ||
    state.isResignOffered ||
    state.gamePhase === "game_over"
  ) {
    return;
  }
  // Disable cube during opening roll phase
  if (state.gamePhase === "opening_roll") {
    logStatus(
      "Doubling cube is disabled during the opening roll.",
      DISPLAY_TIME,
    );
    return;
  }
  // Disable if a cube offer is already pending
  if (state.isCubeOffered) {
    logStatus("A cube decision is currently pending.", DISPLAY_TIME);
    return;
  }
  // Disable if not player's turn
  if (player !== state.currentPlayer) {
    logStatus("You can only double on your turn.", DISPLAY_TIME);
    return;
  }
  // Cannot double after rolling the dice
  if (state.isRolling || state.hasRolled) {
    logStatus("You cannot double after rolling the dice!", DISPLAY_TIME);
    return;
  }
  // Cannot double during Crawford game
  if (isCrawfordGameActive()) {
    logStatus("Cannot double during the Crawford game.", DISPLAY_TIME);
    return;
  }
  // Cube must be in center or 'owned' by the current player
  if (state.cubeOwner !== "center" && state.cubeOwner !== player) {
    logStatus(
      `You cannot double - ${state.cubeOwner} owns the doubling cube!`,
      DISPLAY_TIME,
    );
    return;
  }
  // Determine proposed next value
  const targetValue = state.cubeValue === 1 ? 2 : state.cubeValue * 2;
  if (targetValue > 64) {
    logStatus("Cube value cannot exceed 64.", DISPLAY_TIME);
    return;
  }

  // Set pending offer state after saving status-bar message
  saveCurrentStatus();  
  state.isCubeOffered = true;
  state.cubeOfferedBy = player;
  const respondingPlayer = player === "black" ? "white" : "black";

  // Refresh cube UI so classes update immediately
  updateCubePositionUI();
  updateLegendUI(); // Swap legend buttons to display Y / N

  // Clear stale queued messages (e.g. "Turn switched") so Doubles prompt can render
  clearStatusQueue();
  logStatus(
    `${player} offered to double the cube to ${targetValue}. Does ${respondingPlayer} accept?`,
  );

  // Render interactive dice for opponent
  renderDiceUI();
}

/**
 * Handle the opponent's accept or decline decision.
 * @param {boolean} accepted 
 * @param {number} targetValue 
 */
export function resolveCubeOffer(accepted, targetValue) {
  const offeringPlayer = state.cubeOfferedBy;
  const opponent = offeringPlayer === "black" ? "white" : "black";

  // Clear flags and wipe any stale status messages
  state.isCubeOffered = false;
  state.cubeOfferedBy = null;
  clearStatusQueue();

  if (accepted) {
    // Update cube value and assign ownership to accepting player
    state.cubeValue = targetValue;
    state.cubeOwner = opponent;
    state.currentPlayer = offeringPlayer; // Player who offered Cube continues their turn

    logStatus(
      `${opponent} accepted the cube! ...${offeringPlayer}'s turn to play.`,
    );
    
    updateCubePositionUI(); // Move cube to new owner's tray
    updateLegendUI(); // Restore legend UI to standard action buttons

    // Show offering player's dice zone again
    const currentZone = document.getElementById(`${offeringPlayer}-dice-zone`);
    if (currentZone) {
      currentZone.style.display = ""; // Removed 'flex' so CSS can control
    }
    // Restore normal dice UI for the player whose turn it is
    renderDiceUI();
  } else {
    // Opponent declined -> Resign current game
    handleResignation(opponent);
  }
}

// Helper function if mouse  pointer leaves cube during opening
export function handleCubeMouseLeave() {
  // Restore any previous status message immediately when cursor exits
  resetStatusToDefault(DISPLAY_TIME);
}

/**
 *  Update CUBE position in CSS
 */
export function updateCubePositionUI() {
  const cubeEl = document.getElementById("doubling-cube");
  if (!cubeEl) return;

  if (!isDoublingCubeEnabled()) {
    cubeEl.style.display = "none";
    cubeEl.classList.remove("active", "pending-offer", "disabled");
    return;
  }

  cubeEl.style.display = "";

  let targetContainerId;
  if (state.isCubeOffered) {
    targetContainerId = 'bar';  // Center cube during any pending offer
  } else {
    if (state.cubeOwner === "black") {
      targetContainerId = "doubling-cube-tray";
    } else if (state.cubeOwner === "white") {
      targetContainerId = "home-bar";
    } else {
      targetContainerId = "bar";  // Center starting position
    }
  }
  
  const targetContainer = document.getElementById(targetContainerId);
  if (targetContainer && cubeEl.parentElement !== targetContainer) {
    targetContainer.appendChild(cubeEl);
  }

  // Calculate display value (double current value if an offer is pending)
  let displayValue = state.cubeValue;  
  if (state.isCubeOffered) {
     displayValue = state.cubeValue === 1 ? 2 : state.cubeValue * 2;
  }

  // Display standard value of 64 unless a cube double has been offered
  cubeEl.textContent = (!state.isCubeOffered && state.cubeValue === 1)
    ? '64' : `${displayValue}`;  
  cubeEl.setAttribute("data-owner", state.cubeOwner); // Set CSS data attribute

  // Determine if the cube should be visually active/clickable
  const isOpening = state.gamePhase === "opening_roll";
  const isGameOver = state.gamePhase === "game_over";
  const isOwnedByOpponent =
    state.cubeOwner !== "center" && state.cubeOwner !== state.currentPlayer;
  const isAtMaxCubeValue = state.cubeValue >= 64; // Cannot cube past 64
  const isCrawfordBlocked = isCrawfordGameActive();

  // Apply proper CSS class state
  if (state.isCubeOffered) {
    cubeEl.classList.add("pending-offer");
    cubeEl.classList.remove("active", "disabled");
  } else if (
    isGameOver ||
    isOpening ||
    state.isRolling ||
    state.hasRolled ||
    isOwnedByOpponent ||
    state.isResignOffered ||
    isCrawfordBlocked ||
    isAtMaxCubeValue  // Treat max cube value (64) as disabled
  ) {
    cubeEl.classList.add("disabled");
    cubeEl.classList.remove("active", "pending-offer");
  } else {
    cubeEl.classList.add("active");
    cubeEl.classList.remove("disabled", "pending-offer");
  }
}
