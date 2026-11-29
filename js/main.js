// js/main.js - Application entry point. Import functions, setup event listeners 
// on DOM elements, and trigger initial renders.
import { initBoardState } from './state.js';
import { renderBoard } from './board.js';
import { updateTurnUI, initDiceListeners } from './dice.js';
import { setupMouseAndDragListeners } from './mouse.js';
import { setupKeyboardListeners } from './keyboard.js';
import { renderDiceUI } from './dice-renderer.js';
import { initDebugModule } from './debug.js';
import { logStatus } from './ui.js';
import './components/game-mode-toggle.js';
import './components/player-scoreboard.js';
import './components/dice-legend.js';
import './components/keyboard-cheatsheet-modal.js';

function initApp() {
  // Initialize non-DOM state first
  initBoardState();
  initDebugModule();  // Initialize debugging mode

  // Defer DOM reads and renders until browser completes style recalculation
  requestAnimationFrame(() => {
    // Log game instructions at start
    const statusBar = document.getElementById('game-status-bar');
    if (statusBar && statusBar.textContent.trim()) {
        logStatus(statusBar.textContent.trim());
    }

    // Initial UI render
    renderBoard();
    renderDiceUI();
    updateTurnUI();

    // Attach click handlers and keyboard listeners
    initDiceListeners();
    setupMouseAndDragListeners();
    setupKeyboardListeners();
  });
}

// Run setup after DOM is interactive and stylesheets are parsed
if (document.readyState === "loading") {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}