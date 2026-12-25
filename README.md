# Backgammon Web Application

A lightweight, vanilla JavaScript implementation of Backgammon designed to run entirely in the browser.

## File Architecture

```text
/
├── index.html                        # SPA entry point
├── style.css                         # Global CSS entry point
├── jsconfig.json                     # VS Code configuration enabling strict JSDoc static analysis (checkJS)
├── README.md                         # This document
│
├── assets/
│   ├── icons/
│   │   └── favicon.svg               # Browser tab icon
│   └── pieces/
│       └── checker-relief.svg        # Concentric turned-ring relief overlay for alternate checker themes
│
├── css/
│   ├── board.css                     # Board layout, wood frame, point geometry, and grid structures
│   ├── controls.css                  # Dice zones, dice appearance, interactive controls, and doubling cube
│   ├── modal.css                     # Shared styles for custom game modals
│   └── pieces.css                    # Checker pieces, bear-off pockets, bar pieces, and piece positioning
│
└── js/
    ├── main.js                       # Application entry point; initializes game state, board, dice UI, and event listeners
    ├── state.js                      # Central game state, initial board setup, turn switching, and game-phase management
    ├── board.js                      # Board creation, point rendering, checker placement, and board DOM updates
    ├── moves.js                      # User interaction, move execution, hit handling, and undo history management
    ├── rules.js                      # Core rules, pathfinding recursive search, bear-off checks, and move validation logic
    │
    ├── dice.js                       # Dice interaction controller; handles die clicks, turn UI, dice reset, and dice listeners
    ├── dice-rolling.js               # Dice rolling logic, opening rolls, animated rolling, and generation of roll values
    ├── dice-renderer.js              # Creates and updates dice DOM elements, pip rendering, and dice state display
    ├── doubling-cube.js              # Doubling cube offers, accept/decline handling, cube ownership, and cube positioning
    │
    ├── ui.js                         # Status messages, game notifications, legend updates, and general UI feedback
    ├── keyboard.js                   # Global keyboard shortcuts for game actions
    ├── mouse.js                      # Mouse & drag-and-drop handlers
    │
    ├── types.js                      # Central JSDoc type definitions for state, point data, and custom window objects
    ├── debug.js                      # Developer utilities and trace logging - toggle on or off via keypress ('T')
    ├── test-moves.js                 # Automated move-validation test harness
    │
    └── components/
        ├── dice-legend.js                # Dynamic action buttons supporting Normal and Icon views
        ├── game-mode-toggle.js           # Horizontal 3-button mode toggle component for Single, Match, and Money play
        ├── game-setup-modal.js           # Custom modal for configuring Match and Money play settings
        ├── keyboard-shortcuts-modal.js   # Modal displaying keyboard shortcuts cheat sheet
        ├── player-scoreboard.js          # Component to display pips and score for players
        ├── player-rename-modal.js        # Lightweight anchored popover modal for renaming individual players
        ├── resign-points-modal.js        # Modal to choose resignation Cube multiplier (1x, 2x, 3x)
        └── shared-modal-interactions.js  # Shared focus-trapping, keyboard, and backdrop/contextmenu helpers for modals
```
