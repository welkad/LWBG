// ============================================
// js/ui.js - Display messages in status banner
// ============================================
import { state, getPlayerName } from './state.js';
import { hasAnyLegalMoves } from './rules.js';

/** @type {string[]} */
let messageQueue = [];
let isDisplaying = false;
let previousMessage = ''; // Store prior message before interrupts (i.e. Resign/Cube)
let currentMessage = '';  // Track active message in status bar

/** @type {ReturnType<typeof setTimeout> | null} */
let temporaryMessageTimer = null;
const DISPLAY_DELAY_MS = 1500;  // Delay in milliseconds
/** @type {ReturnType<typeof setTimeout> | null} */
let queueTimer = null;  // To store and cancel the processQueue timer

/**
 * Save current active message so it can be restored if prompt cancelled.
 */
export function saveCurrentStatus() {
  if (state.isRolling) return;  // Prevent saving mid roll status text

  const statusBar = document.getElementById('game-status-bar');
  if (statusBar && statusBar.textContent) {
    previousMessage = statusBar.textContent;
  } else {
    previousMessage = currentMessage;
  }
}

/**
 * Restore message that was active prior to a cancelled prompt.
 */
export function restorePreviousStatus() {
  if (previousMessage) {
    setStatus(previousMessage);
  }
}

// zero-width space guard against double replacements.
const FORMATTED_PREFIX = '\u200B';
/**
 * Replace 'black' or 'white' with configured player display names only once.
 * @param {string} message 
 * @returns {string}
 */
function formatPlayerNames(message) {
  if (typeof message !== 'string') return message;
  if (message.startsWith(FORMATTED_PREFIX)) {
    return message.slice(1);
  }

  const replaced = message.replace(/\b(black|white)\b/gi, (match) => {
    const side = /** @type {Player} */ (match.toLowerCase());
    return getPlayerName(side);
  });

  return `${FORMATTED_PREFIX}${replaced}`;
}

/**
 * Log message to status bar and console
 * @param {string} message
 * @param {number} [timeout=0]
 */
export function logStatus(message, timeout = 0) {    
  const formattedMessage = formatPlayerNames(message);  // Capitalize player names

  // Capture caller stack trace
  const stack = new Error().stack;
  let origin = 'unknown';
 
  if (stack) {
    const lines = stack.split('\n');
    // Find first line in call stack that did not originate from ui.js
    const callerLine = lines.find(line => {
      return line.includes('.js') && !line.includes('ui.js')
    });

    if (callerLine) {
      // Extract filename.js:line:col
      const match = callerLine.match(/([\w-]+\.js:\d+:\d+)/);
      if (match) {
        origin = match[1];
      }
    }
  }
  // Clean console message before displaying it 
  const cleanMessage = formattedMessage.replace(
    new RegExp(`^${FORMATTED_PREFIX}`),
    ''
  );
  // Log message to developer console with call origin details
  console.log(`${cleanMessage} [${origin}]`);

  // Console-only message: Skip status bar display if timeout is explicitly -1
  if (timeout === -1) return;

  // Temporary/interrupting message with a specified duration
  if (timeout > 0) {
    showTemporaryStatus(formattedMessage, timeout);
    return;
  }

  // --- FAST ACTION OVERRIDE ---
  // Bypass queue for rapid action messages (i.e. bearing off or hitting)
  if (formattedMessage.includes('bore off') || formattedMessage.includes('hit')) {
    setStatus(formattedMessage);
    return;
  }

  // Override/clear out any previous temporary message with persistent message
  if (temporaryMessageTimer) {
    clearTimeout(temporaryMessageTimer);
    temporaryMessageTimer = null;
  }
  // Display normal persistent status message
  messageQueue.push(formattedMessage);    
  if (!isDisplaying) {
    processQueue(); // Start queue if not currently running
  }
}

/**
 * @param {string} tempMessage 
 * @param {number} duration 
 * @returns 
 */
function showTemporaryStatus(tempMessage, duration) {
  const statusBar = document.getElementById('game-status-bar');
  if (!statusBar) return;
  // Clear any active temporary message timer
  if (temporaryMessageTimer) {
    clearTimeout(temporaryMessageTimer);
    temporaryMessageTimer = null;
  }
  // Display temporary message immediately
  statusBar.textContent = tempMessage;
  // Restore previous message (or resume queue) after timeout
  temporaryMessageTimer = setTimeout(() => {
    temporaryMessageTimer = null;
    if (messageQueue.length > 0) {
        processQueue();
    } else {
        statusBar.textContent = currentMessage;
    }
  }, duration);
}

/**
 * @param {number} [delay=400]
 */
export function resetStatusToDefault(delay = 400) {
  // Leave last message on board if game is over (don't reset it)
  if (state.gamePhase === 'game_over') return;

  // Allow immediate revert on events like mouseleave
  if (temporaryMessageTimer) {
    clearTimeout(temporaryMessageTimer);
    temporaryMessageTimer = null;
  }
  // Add a slight delay so tempMessage doesn't snap away immediately
  temporaryMessageTimer = setTimeout(() => {
    temporaryMessageTimer = null;
    if(messageQueue.length > 0) {
      processQueue();
      return;
    }
    const statusBar = document.getElementById('game-status-bar');
    if (statusBar) {
        statusBar.textContent = currentMessage;
    }
  }, delay);
}

function processQueue() {
  // Clear queueTimer to avoid double-arming it
  if (queueTimer) {
    clearTimeout(queueTimer);
    queueTimer = null;
  }
  // If temp message displayed, pause queue
  if (temporaryMessageTimer) {
    isDisplaying = false;
    return;
  }
  // Stop loop and keep displaying last message when done
  if (messageQueue.length === 0) {
    isDisplaying = false;
    return;
  }
  isDisplaying = true;
  // Grab first message and save as first persistent message
  const nextMessage = messageQueue.shift();
  if (nextMessage) {
    currentMessage = nextMessage;    
  }
  // Update the DOM
  const statusBar = document.getElementById('game-status-bar');
  if (statusBar) {
    statusBar.textContent = currentMessage;
  }
  // Wait for delay, then process next message (if any)
  queueTimer = setTimeout(() => {
    queueTimer = null;
    processQueue();
  }, DISPLAY_DELAY_MS);
}

/**
 *  Update interactive legend button visibility based on game state
 */
export function updateLegendUI() {
  const rollBtn = /** @type {HTMLButtonElement | null} */
    (document.getElementById('action-roll-btn'));
  const resignBtn =  /** @type {HTMLButtonElement | null} */
    (document.getElementById('action-resign-btn'));
  const undoBtn = /** @type {HTMLButtonElement | null} */
    (document.getElementById('action-undo-btn'));
  const doneBtn = /** @type {HTMLButtonElement | null} */
    (document.getElementById('action-done-btn'));
  // Confirm or Cancel buttons
  const yesBtn = /** @type {HTMLButtonElement | null} */
    (document.getElementById('action-yes-btn'));
  const noBtn = /** @type {HTMLButtonElement | null} */
    (document.getElementById('action-no-btn'));
  const labelYes = document.getElementById('label-yes');
  const labelNo = document.getElementById('label-no');

  if (
    !rollBtn || !resignBtn || !undoBtn || !doneBtn ||
    !yesBtn || !noBtn || !labelYes || !labelNo
  ) return;

  // Helper to hide main action buttons
  const hideActionButtons = () => {
    rollBtn.classList.add('hidden');
    doneBtn.classList.add('hidden');  
    undoBtn.classList.add('hidden');
    resignBtn.classList.add('hidden');
  }

  // Resignation offer prompt for opponent (Y/N)
  if (state.isResignOffered) {
    hideActionButtons();
    labelYes.textContent = ': Accept';
    labelNo.textContent = ': Play On';
    yesBtn.classList.remove('hidden');
    noBtn.classList.remove('hidden');
    return;
  }

  // Doubling cube prompt (Y/N)
  if (state.isCubeOffered) {
    hideActionButtons();
    labelYes.textContent = ': Accept';
    labelNo.textContent = ': Refuse';
    yesBtn.classList.remove('hidden');
    noBtn.classList.remove('hidden');
    return;
  }

  // Game over / play again prompt
  if (state.gamePhase === 'game_over') {
    hideActionButtons();
    const hasChoice = document.querySelector('.die[data-action^="play-again"]');
    if (hasChoice) {
      labelYes.textContent = ': Play Again';
      labelNo.textContent = ': Decline';
      yesBtn.classList.remove('hidden');
      noBtn.classList.remove('hidden');
    } else {
      yesBtn.classList.add('hidden');
      noBtn.classList.add('hidden');
    }
    return;
  }

  // Hide Y/N prompt buttons outside of prompt states
  yesBtn.classList.add('hidden');
  noBtn.classList.add('hidden');

  // During active gameplay keep all four buttons visible
  if (state.gamePhase === 'turns' || state.gamePhase === 'opening_roll') {
    rollBtn.classList.remove('hidden');
    resignBtn.classList.remove('hidden');
    undoBtn.classList.remove('hidden');
    doneBtn.classList.remove('hidden');

    const isOpeningPhase = state.gamePhase === 'opening_roll';

    // Check if both players have rolled/die animating during opening phase
    const blackRolledOrAnimating = state.openingRolls.black !==null ||
      document.getElementById('black-die-1')?.dataset.animating === 'true';
    const whiteRolledOrAnimating = state.openingRolls.white !==null ||
      document.getElementById('white-die-1')?.dataset.animating === 'true';

    const isOpeningLocked = isOpeningPhase 
      && (blackRolledOrAnimating && whiteRolledOrAnimating);

    // Roll button disabled if both players rolled in opening or either in regular play
    rollBtn.disabled = isOpeningLocked
      || (!isOpeningPhase && (state.hasRolled || state.isRolling));
    
    const hasMovesLeft = state.currentRoll.length > 0 && hasAnyLegalMoves();
    doneBtn.disabled = !state.hasRolled || state.isRolling || hasMovesLeft;
    undoBtn.disabled = !state.hasRolled || state.moveHistory.length === 0;

    // Disable resign during opening roll phase OR while dice are actively rolling
    resignBtn.disabled = state.gamePhase === 'opening_roll' || state.isRolling;
    return;
  }
}

/**
 *  Clear any pending queued messages when a cube offer is initiated.
 *  The doubling prompt will overwrite the status bar immediately.
 */
export function clearStatusQueue() {
  messageQueue = [];  // Empty any pending messages
  isDisplaying = false;
  currentMessage = '';  // Clear any stale persistent message reference
  if (temporaryMessageTimer) {
    clearTimeout(temporaryMessageTimer);
    temporaryMessageTimer = null;
  }
  if (queueTimer) {
    clearTimeout(queueTimer);
    queueTimer = null;
  }
}

/**
 * Directly set and display a persistent status message (useful for undo/restore).
 * @param {string} message 
 */
export function setStatus(message) {
  if (temporaryMessageTimer) {
    clearTimeout(temporaryMessageTimer);
    temporaryMessageTimer = null;
  }
  if (queueTimer) {
    clearTimeout(queueTimer);
    queueTimer = null;
  }
  messageQueue = []; // Clear queue
  isDisplaying = false;
  
  currentMessage = formatPlayerNames(message);
  
  const statusBar = document.getElementById('game-status-bar');
  if (statusBar) {
    statusBar.textContent = currentMessage;
  }
}
