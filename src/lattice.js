import { CENTER_X, COL_STEP, ROW_HEIGHT, BASE_Y, LEVEL_COLS } from './config.js';

// ---------------------------------------------------------------------------
// Grid math — a triangular / "brick" lattice.
//
// Each row is LEVEL_COLS slots, but every other row is shifted half a slot, so
// a platform is NEVER directly above another: from slot c your two targets sit
// at c-0.5 and c+0.5 (a V). We model that with a half-slot row phase.
//
// ODD rows have phase 0 so they sit dead-centre on screen — this is what the
// first jump level (row 1) uses, so its middle platform lands at screen centre.
// EVEN rows (including the invisible starting floor, row 0) carry the -0.5 brick
// offset; the players are spawned on the two row-0 slots that straddle centre,
// so they start centred too. COL_STEP is sized so the offset rows still fit.
//
//   even row (phase -0.5):  up-left = c-1,  up-right = c
//   odd  row (phase  0  ):  up-left = c,    up-right = c+1
//
// Only the DIFFERENCE between consecutive phases matters for reachability (it's
// still ∓0.5), so upPair below is unchanged. Either way the two targets are one
// slot apart and the source sits centred below the gap between them.
// ---------------------------------------------------------------------------

const rowPhase = (row) => (row % 2 === 0 ? -0.5 : 0);

// World-x of a slot on a given row (phase makes the V offset).
export const cellX = (col, row) =>
  CENTER_X + (col - (LEVEL_COLS - 1) / 2 + rowPhase(row)) * COL_STEP;

export const cellY = (row) => BASE_Y - row * ROW_HEIGHT;

// A cell key for Map/Set storage.
export const cellKey = (col, row) => `${col},${row}`;

// Is a column within the grid?
export const inBounds = (col) => col >= 0 && col < LEVEL_COLS;

// The up-left / up-right target columns from (col,row), before bounds-checking.
// Left/right is preserved so a player's tap maps to the correct side.
export const upPair = (col, row) =>
  row % 2 === 0
    ? { left: col - 1, right: col }
    : { left: col, right: col + 1 };

// Both reachable, in-bounds columns on the row above — used by generation.
export const upNeighbors = (col, row) => {
  const { left, right } = upPair(col, row);
  return [left, right].filter(inBounds);
};
