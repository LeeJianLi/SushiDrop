// ---------------------------------------------------------------------------
// Central tuning + constants. Everything that affects "feel" lives here so the
// rest of the engine stays declarative and the game is easy to rebalance.
// ---------------------------------------------------------------------------

// Logical resolution. Portrait, mobile-friendly; Phaser's Scale.FIT letterboxes
// this to whatever the real window/device is.
export const GAME_WIDTH = 1000;
export const GAME_HEIGHT = 1280;

// --- Level grid --------------------------------------------------------------
// Each row ("level") is a fixed number of slots. Every slot is either a
// platform (of some type) or empty. A hop always moves one row up and one slot
// left or right, so from slot c you reach c-1 or c+1 on the row above.
export const LEVEL_COLS = 6; // slots per row (configurable)
export const ROW_HEIGHT = 100; // vertical distance of a single hop
export const CENTER_X = GAME_WIDTH / 2;
// COL_STEP (horizontal slot pitch) is derived from the grid width so the whole
// row always fits the screen — see the Platforms section below.

// Target fraction of slots filled on a generated row (before connectivity
// top-ups). Higher = easier, more landing options.
export const ROW_FILL = 0.01;
// Chance that a lower platform gets BOTH up-neighbours (a real left/right
// choice) rather than just one.
export const BRANCH_CHANCE = 0.25;

// Row 0 (the starting floor) sits near the bottom of the world. Climbing makes
// world-y go negative, which Phaser handles fine.
export const BASE_Y = GAME_HEIGHT;

// --- Backdrop ----------------------------------------------------------------
// Sky-blue colour painted behind everything.
export const SKY_COLOR = "#87ceeb";
// Solid dirt colour sampled from the ground tile, used to fill below it so the
// ground never floats over the sky.
export const GROUND_DIRT_COLOR = 0x794100;
// The ground tile is anchored so its grass surface sits just above the row-0
// platforms; this is how far its TOP edge is above BASE_Y.
export const GROUND_SURFACE_OFFSET = 30;

// --- Platforms ---------------------------------------------------------------
// Horizontal padding kept on each side of the grid.
export const SIDE_MARGIN = 24;
// Fraction of each slot the platform occupies; the rest is the visible gap
// (0.6 => 60% platform, 40% gap).
export const PLATFORM_FILL_RATIO = 0.6;

// COL_STEP (slot pitch) and PLATFORM_WIDTH are computed from GAME_WIDTH and
// LEVEL_COLS so every slot — and its gap — always fits on screen no matter how
// many columns. Odd rows are centred; even rows carry the -0.5 brick offset, so
// the binding edge is an even row's leftmost platform. The denominator sizes the
// pitch so that edge lands exactly SIDE_MARGIN from the screen edge (it accounts
// for the -0.5 phase and half a platform overhanging). This leaves a little
// extra margin on the right up higher, the cost of a centred first jump row.
export const COL_STEP =
  (GAME_WIDTH - SIDE_MARGIN * 2) / (LEVEL_COLS + PLATFORM_FILL_RATIO);
export const PLATFORM_WIDTH = COL_STEP * PLATFORM_FILL_RATIO;
export const PLATFORM_HEIGHT = 20;

// --- Hop feel ----------------------------------------------------------------
export const HOP_DURATION = 120; // ms for one tap-hop tween
export const HOP_ARC = 70; // peak height of the hop arc above the chord
export const FALL_GRAVITY = 2600; // px/s^2 once a player misses and falls

// --- Difficulty / fade rule --------------------------------------------------
// Any platform this many rows (or more) below the LEADING player fades + dies.
export const FADE_GAP = 3;
export const FADE_DURATION = 600; // ms fade-out before a doomed platform is gone

// How many rows of platforms to keep generated above the leader.
export const GENERATE_AHEAD = 14;

// Flashing platforms: start appearing this high up, ramping in frequency.
// These CAN be the only way up (intentional difficulty).
export const FLASH_MIN_ROW = 2;
export const FLASH_CHANCE_BASE = 0.1;
export const FLASH_CHANCE_PER_ROW = 0.2;
export const FLASH_CHANCE_MAX = 0.1;
export const FLASH_CYCLE = 3000; // ms for a full off/on flashing cycle

// Spike platforms: decoy traps placed in empty slots. They look solid but drop
// anyone who steps on them. Kept off the guaranteed path, so never unfair.
export const SPIKE_MIN_ROW = 2; // no traps on the first couple of hops
export const SPIKE_CHANCE = 0.15; // chance per empty slot on a row

// --- Countdown ---------------------------------------------------------------
export const COUNTDOWN_FROM = 3; // "3, 2, 1, GO"
export const COUNTDOWN_INTERVAL = 800; // ms per tick

// --- Camera ------------------------------------------------------------------
// Keep the leading player this fraction down the screen (0 = top, 1 = bottom).
export const CAMERA_LEAD_ANCHOR = 0.42;
export const CAMERA_LERP = 0.08;

// Where the starting floor sits down the play area at game start (0 = top,
// 1 = bottom). 0.75 = three-quarters down, leaving room below to fall.
export const BASE_START_ANCHOR = 0.75;

// --- UI ----------------------------------------------------------------------
// Height of the top HUD bar. The game world is rendered BELOW this bar so the
// HUD never overlaps gameplay.
export const UI_BAR_HEIGHT = 96;

// --- Players -----------------------------------------------------------------
export const PLAYER_RADIUS = 22;

// Sushi characters; one is randomly assigned to each player at the start of a
// round. Each has a `_default` (smiley) and `_dropped` (X-eyes) sprite loaded
// from src/assets/characters/split/.
export const CHARACTERS = [
  "buri",
  "onigiri",
  "onigiri2",
  "salmon",
  "shrimp",
  "ebi",
  "drum",
  "tamago",
];
// On-screen height of a character sprite (px); width follows the art's aspect.
export const CHARACTER_HEIGHT = 64;

// Players spawn on the two starting-floor (row 0) slots that straddle screen
// centre. Row 0 is half-offset from the centred first jump row, so these are the
// half-slots flanking the centred middle platform — e.g. cols 2 & 3 for a 5-wide
// grid, cols 2 & 4 for a 6-wide grid. Symmetric about centre for any LEVEL_COLS,
// odd or even, and always on-grid.
const startLeftCol = Math.ceil(LEVEL_COLS / 2) - 1;
const startRightCol = Math.floor(LEVEL_COLS / 2) + 1;

export const PLAYERS = [
  {
    id: 0,
    name: "P1",
    color: 0xff5d73,
    keys: { left: "A", right: "D" },
    startCol: startLeftCol,
  },
  {
    id: 1,
    name: "P2",
    color: 0x4dd2ff,
    keys: { left: "LEFT", right: "RIGHT" },
    startCol: startRightCol,
  },
];

export const DIRECTION = { LEFT: -1, RIGHT: 1 };
