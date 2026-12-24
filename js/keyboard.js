// js/keyboard.js - Global keyboard shortcuts for game actions.
import { renderDiceUI } from "./dice-renderer.js";
import { handleYesAction, handleNoAction, initiateResignOffer } from "./dice.js";
import { handleCubeClick, isDoublingCubeEnabled } from "./doubling-cube.js";
import { handleDiceRoll, toggleDiceOrder } from "./dice-rolling.js";
import { clearHoverHighlights, renderBoard } from "./board.js";
import { state, switchTurn } from "./state.js";
import { undoLastMove } from "./moves.js";
import { logStatus } from "./ui.js";

/**
 * - Space / R : Roll dice
 * - Space / S : Swap dice order
 * - C         : Offer doubling cube
 * - U         : Undo last move (or Ctrl+Z)
 * - Space / D : Complete turn
 * - Q         : Prompt resignation
 * - H         : Toggle move highlighting ON or OFF
 * - Y / N     : Confirm / cancel active prompt (Resign or Doubling Cube)
 * - V         : Toggle visual Icons vs Buttons underneath status bar
 * - F         : Toggle scoreboard theme (floating vs card)
 * - K / ?     : Toggle shortcuts modal ON or OFF
 */

export function setupKeyboardListeners() {
  document.addEventListener("keydown", (event) => {
    const activeEl = document.activeElement;
    const isFormField =
      activeEl && ["INPUT", "TEXTAREA", "SELECT"].includes(activeEl.tagName);
    const resignModal = /** @type {HTMLElement | null} */ (
      document.querySelector("resign-points-modal")
    );
    const blockingModalOpen = Array.from(
      document.querySelectorAll("game-setup-modal, resign-points-modal"),
    ).some((el) => /** @type {HTMLElement} */ (el).style.display !== "none");
    const shortcutsModal = /** @type {HTMLElement | null} */ (
      document.querySelector("keyboard-shortcuts-modal")
    );

    const isVisualToggleKey =
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      ["KeyH", "KeyV", "KeyF"].includes(event.code);

    const isShortcutsKey =
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      (event.code === "KeyK" || event.key === "?");

    const isResignToggleKey =
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      event.code === "KeyQ" &&
      Boolean(resignModal);

    if (isFormField) {
      return; // Do not toggle options when typing into input form!
    }

    if (
      !isVisualToggleKey &&
      !isShortcutsKey &&
      !isResignToggleKey &&
      (blockingModalOpen ||
        (shortcutsModal && event.code !== "KeyK" && event.key !== "?") ||
        state.isInputLocked)
    ) {
      return;
    }

    const key = event.code;

    // Check active prompt conditions
    const isPlayAgainActive = state.gamePhase === "game_over";
    const isResignActive = state.isResignOffered;
    const isCubeActive = state.isCubeOffered;
    const isChoiceActive = isPlayAgainActive || isResignActive || isCubeActive;
    const isShortcutsShortcut =
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      (event.code === "KeyK" || event.key === "?");

    if (isShortcutsShortcut) {
      event.preventDefault();
      toggleShortcutsModal();
      return;
    }

    if (isChoiceActive) {
      if (key === "KeyY") {
        event.preventDefault();
        handleYesAction();
        return;
      }
      if (key === "KeyN") {
        event.preventDefault();
        handleNoAction();
        return;
      }
    }

    switch (key) {
      // TOGGLE SCOREBOARD THEME
      case "KeyF":
        event.preventDefault();

        // Toggle header container theme class
        const headerEl = document.querySelector(".header-container");
        let isCard = false;
        if (headerEl) {
          headerEl.classList.toggle("card");
          isCard = headerEl.classList.contains("card");

          // Sync both scoreboards to match
          const scoreboards = document.querySelectorAll("player-scoreboard");
          scoreboards.forEach((sb) => {
            sb.setAttribute("theme", isCard ? "card" : "floating");
          });
        }

        const nextTheme = isCard ? "card" : "floating";

        // Sync open shortcuts modal theme to match
        if (shortcutsModal) {
          shortcutsModal.setAttribute("theme", nextTheme);
          const modalCard = shortcutsModal.querySelector(".modal-card");
          modalCard?.classList.toggle("card", isCard);
          modalCard?.classList.toggle("floating", !isCard);
        }

        // Sync setup modal theme whether visible or hidden
        const setupModal = document.querySelector("game-setup-modal");
        if (setupModal) {
          setupModal.setAttribute("theme", nextTheme);
        }
        break;

      // TOGGLE LEGEND VIEW (Normal vs Icon)
      case "KeyV":
        event.preventDefault();
        const legendEl = document.querySelector("dice-legend .dice-legend");
        if (legendEl) {
          legendEl.classList.toggle("icon-view");
        }
        break;

      // SPACEBAR: Roll, Swap Dice or Complete turn
      case "Space":
        event.preventDefault();
        if (state.gamePhase === "opening_roll") {
          // Identify who needs to roll
          if (!state.openingRolls?.black) {
            handleDiceRoll("black");
          } else if (!state.openingRolls?.white) {
            handleDiceRoll("white");
          }
        } else if (state.gamePhase === "turns" && !state.hasRolled) {
          // Roll dice
          handleDiceRoll(state.currentPlayer);
        } else if (state.gamePhase === "turns" && state.hasRolled) {
          if (state.currentRoll.length === 0) {
            // All dice played: switch turn (same as 'D')
            switchTurn();
          } else {
            // Unplayed dice remain: swap dice order (same as 'S')
            toggleDiceOrder(state.currentPlayer);
          }
        }
        break;
      // KEY R: Roll or Swap Dice
      case "KeyR":
        event.preventDefault();
        if (state.gamePhase === "opening_roll") {
          // Identify who needs to roll
          if (!state.openingRolls?.black) {
            handleDiceRoll("black");
          } else if (!state.openingRolls?.white) {
            handleDiceRoll("white");
          }
        } else if (state.gamePhase === "turns" && !state.hasRolled) {
          // Roll dice
          handleDiceRoll(state.currentPlayer);
        } else if (state.gamePhase === "turns" && state.hasRolled) {
          // Unplayed dice remain: swap dice order (same as 'S')
          toggleDiceOrder(state.currentPlayer);
        }
        break;

      // SWAP DICE
      case "KeyS":
        event.preventDefault();
        toggleDiceOrder(state.currentPlayer);
        break;

      // OFFER CUBE
      case "KeyC":
        event.preventDefault();
        if (
          !state.hasRolled &&
          !state.isCubeOffered &&
          isDoublingCubeEnabled() &&
          state.gamePhase !== "game_over"
        ) {
          handleCubeClick(state.currentPlayer);
        }
        break;

      // UNDO LAST MOVE
      case "KeyU":
        event.preventDefault();
        if (state.gamePhase !== "game_over") {
          undoLastMove();
          renderDiceUI();
        }
        break;

      // DONE MOVING
      case "KeyD":
        event.preventDefault();
        if (
          state.gamePhase !== "game_over" &&
          state.hasRolled &&
          state.currentRoll.length === 0
        ) {
          switchTurn();
        }
        break;

      // RESIGN or QUIT
      case "KeyQ":
        event.preventDefault();
        const openResignModal = /** @type {HTMLElement | null} */ (
          document.querySelector("resign-points-modal")
        );
        if (openResignModal) {
          const cancelBtn = /** @type {HTMLButtonElement | null} */ (
            openResignModal.querySelector("#resign-modal-cancel")
          );
          if (cancelBtn) {
            cancelBtn?.click();
          } else {
            openResignModal.dispatchEvent(
              new CustomEvent("resign-cancelled", {
                bubbles: true,
                composed: true,
              }),
            );
            openResignModal.remove();
          }
        } else {
          initiateResignOffer();
        }
        break;

      // HIGHLIGHT TOGGLE
      case "KeyH":
        event.preventDefault();
        state.showHoverHighlights = !state.showHoverHighlights;

        // Toggle the CSS class on the board container
        const boardEl = document.querySelector(".master-board");
        if (boardEl) {
          boardEl.classList.toggle(
            "show-highlights",
            state.showHoverHighlights,
          );
        }

        const highlightStatus = state.showHoverHighlights
          ? "enabled"
          : "disabled";
        logStatus(
          `Hover highlights ${highlightStatus}. Press 'H' to toggle.`,
          2000,
        );

        // Clear or refresh active hover effects immediately
        if (
          !state.showHoverHighlights &&
          typeof clearHoverHighlights === "function"
        ) {
          clearHoverHighlights();
        }

        // Re-render board to update active target points
        if (typeof renderBoard === "function") {
          renderBoard();
        }
        break;

      // UNDO (Ctrl+Z / Cmd+Z or Ctrl+Shift+Z / Cmd+Shift+Z)
      case "KeyZ":
        if (event.ctrlKey || event.metaKey) {
          event.preventDefault();
          if (state.gamePhase !== "game_over") {
            // Handle both Cmd+Z and Cmd+Shift+Z regardless of Shift state
            if (typeof undoLastMove === "function") {
              undoLastMove();
              renderDiceUI();
            }
          }
        }
        break;

      default:
        break;
    }

    const modal =
      /** @type  {(HTMLElement & { setToggleStates?: (s: { h?: boolean, v?: boolean, f?: boolean}) => void }) | null} */ (
        document.querySelector("keyboard-shortcuts-modal")
      );

    if (modal?.setToggleStates) {
      const isCardTheme = Boolean(
        document.querySelector(".header-container")?.classList.contains("card"),
      );
      const isIconView = Boolean(
        document
          .querySelector("dice-legend .dice-legend")
          ?.classList.contains("icon-view"),
      );
      modal.setToggleStates({
        h: Boolean(state.showHoverHighlights),
        v: isIconView,
        f: isCardTheme,
      });
    }
  });
}

/**
 * Open or close the keyboard shortcuts modal.
 */
export function toggleShortcutsModal() {
  const existingModal =
    /** @type {(Element & { closeModal?: () => void}) | null} */ (
      document.querySelector("keyboard-shortcuts-modal")
    );
  if (existingModal) {
    if (typeof existingModal.closeModal === "function") {
      existingModal.closeModal();
    } else {
      existingModal.remove();
    }
    return;
  }

  const boardEl = document.querySelector(".master-board");
  if (!boardEl) return;

  const headerEl = document.querySelector(".header-container");
  const isCardTheme = Boolean(headerEl?.classList.contains("card"));
  const modalEl = /** @type {KeyboardShortcutsModal} */ (
    document.createElement("keyboard-shortcuts-modal")
  );
  modalEl.setAttribute("theme", isCardTheme ? "card" : "floating");
  boardEl.appendChild(modalEl);

  modalEl.setToggleStates({
    h: Boolean(state.showHoverHighlights),
    v: Boolean(
      document
        .querySelector("dice-legend .dice-legend")
        ?.classList.contains("icon-view"),
    ),
    f: isCardTheme,
  });

  modalEl.addEventListener("shortcut-toggle", (event) => {
    const { key, enabled } = /** @type {CustomEvent} */ (event).detail;

    if (key === "h") {
      state.showHoverHighlights = Boolean(enabled);
      boardEl.classList.toggle("show-highlights", state.showHoverHighlights);

      const highlightStatus = state.showHoverHighlights
        ? "enabled"
        : "disabled";
      logStatus(
        `Hover highlights ${highlightStatus}. Press 'H' to toggle`,
        2000,
      );

      if (!state.showHoverHighlights) {
        clearHoverHighlights();
      }
      renderBoard();
    } else if (key === "v") {
      const legendEl = document.querySelector("dice-legend .dice-legend");
      legendEl?.classList.toggle("icon-view", Boolean(enabled));
    } else if (key === "f") {
      const nextTheme = enabled ? "card" : "floating";
      const header = document.querySelector(".header-container");

      header?.classList.toggle("card", enabled);
      document.querySelectorAll("player-scoreboard").forEach((sb) => {
        sb.setAttribute("theme", enabled ? "card" : "floating");
      });
      modalEl.setAttribute("theme", enabled ? "card" : "floating");
      modalEl.setToggleStates({ f: Boolean(enabled) });

      const setupModalEl = document.querySelector("game-setup-modal");
      if (setupModalEl) {
        setupModalEl.setAttribute("theme", nextTheme);
      }
    }
  });
}
