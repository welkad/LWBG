// ==========================================
// TYPE DEFINITIONS
// ==========================================
// js/types.js - Central JSDoc type definitions for VS Code checkJs static analysis

/**
 * Represents a definite player color.
 * @typedef {'black' | 'white'} Player
 */

/**
 * Represents a player color or null if unassigned.
 * @typedef {Player | null} PlayerColor
 */

/**
 * Represents ownership or location of the doubling cube.
 * @typedef {'center' | 'black' | 'white'} CubeOwner
 */

/**
 * Represents current phase of game progression.
 * @typedef {'opening_roll' | 'turns' | 'game_over'} GamePhase
 */

/**
 * Checker count and player ownership for a single board point index (0-23).
 * @typedef {Object} PointData
 * @property {PlayerColor} player - The player occupying this point, or null if empty.
 * @property {number} count - Total checkers on this point.
 */

/**
 * Snapshot of board state used for move history and undo tracking.
 * @typedef {Object} MoveHistorySnapshot
 * @property {PointData[]} boardState - Array of 24 points describing checker layout.
 * @property {{ black: number, white: number }} bar - Count of checkers on the bar per player.
 * @property {number[]} currentRoll - Remaining unused dice for the active turn.
 * @property {number[]} [consumedDice] - Array of die values used/consumed during this move.
 * @property {{ black: number, white: number }} borneOff - Count of checkers borne off.
 * @property {string} [statusMessage] - Persistent status bar message recorded prior to the move.
 * @property {boolean} isForced - Track if move was mandatory
 */

/**
 * Pending resignation offer awaiting the opponent's response.
 * @typedef {Object} PendingResignation
 * @property {Player} resigningPlayer - Player offering to resign.
 * @property {Player} opponent - Opponent deciding to accept or decline offer.
 * @property {number} points - Points offered based on cube multiplier.
 * @property {string} winType - Win label ('Single Win' | 'Gammon' | 'Backgammon').
 */

/**
 * Central state structure governing entire Backgammon application.
 * @typedef {Object} GameState
 * @property {PointData[]} boardState - 24-element array representing board points (0 to 23).
 * @property {{ black: number, white: number }} bar - Checkers waiting on the bar.
 * @property {{ black: number, white: number }} borneOff - Checkers safely borne off.
 * @property {{ black: number, white: number }} scores - Match scores (games/points won).
 * @property {{ black: string, white: string }} playerNames - Display name for players.
 * @property {number | string | null} selectedPoint - Point index (0-23), 'bar', or null.
 * @property {(number | string)[]} validMoves - Legal target destinations (0-23 or 'off').
 * @property {MoveHistorySnapshot[]} moveHistory - Stack of turn move snapshots.
 * @property {number} cubeValue - Current doubling cube multiplier (1, 2, 4, 8...).
 * @property {CubeOwner} cubeOwner - Current owner or center state of doubling cube.
 * @property {boolean} isCubeOffered - True when doubling cube challenge is pending.
 * @property {PlayerColor} cubeOfferedBy - Player offering double.
 * @property {GamePhase} gamePhase - Current phase of active game loop.
 * @property {PlayerColor} losingPlayer - Player who lost or resigned.
 * @property {PlayerColor} currentPlayer - Active player whose turn it is.
 * @property {boolean} isResignOffered - True when resignation challenge is pending.
 * @property {PlayerColor} resignOfferedBy - Player offering resignation.
 * @property {PendingResignation|null} pendingResignation - When awaiting opponent response.
 * @property {{ black: 'yes' | 'no' | null, white: 'yes' | 'no' | null }} playAgainChoices - Post-game choices.
 * @property {boolean} awaitingPlayAgainPrompt - Delay state before showing play again dice.
 * @property {{ black: number | null, white: number | null }} openingRolls - Initial dice roll values.
 * @property {number[]} currentRoll - Active turn dice values (e.g., [5, 3] or [4, 4, 4, 4]).
 * @property {boolean} isDouble - True if current turn rolled matching doubles.
 * @property {PlayerColor} activeRoller - Player currently executing die roll.
 * @property {boolean} isRolling - True while dice rolling animation is active.
 * @property {boolean} hasRolled - True if player rolled dice during current turn.
 * @property {boolean} isInputLocked - Block user interaction during transition delays.
 * @property {boolean} showHoverHighlights - Toggle selection/target point highlights.
 * @property {boolean} turnSwitched - Flag to prevent turn switch from occuring twice.
 * @property {string} gameMode - Game mode can be 'single' | 'match' | 'money'
 * @property {number | null} matchTarget - Target points needed to win Match
 * @property {{ black: number, white: number }} bankRolls - Kitty for 'money' mode
 * @property {number} startingBankroll - Initial bankroll per player for 'money' mode
 * @property {number} moneyAnte - Dollar stake per point/game
 * @property {boolean} useCrawfordRule - Match play option
 * @property {boolean} isCrawfordGame - True only during single Crawford game
 * @property {boolean} crawfordUsed - Trigger Crawford game at most once per match
 * @property {boolean} useJacobyRule - Money play option
 * @property {boolean} useSingleCubeRule - Cube disabled by default during Single mode
 */

/**
 * Supported game setup modes.
 * @typedef {'match' | 'money' | 'single'} SetupMode
 */

/**
 * Custom Window interface extensions for global debugging functions.
 * @typedef {Window & { debugSetBearOff?: function(number=, number=): void }} CustomWindow
 */