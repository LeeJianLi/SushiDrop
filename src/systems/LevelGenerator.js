import Phaser from 'phaser';
import Platform from '../objects/Platform.js';
import FlashingPlatform from '../objects/FlashingPlatform.js';
import SpikePlatform from '../objects/SpikePlatform.js';
import { cellKey, inBounds, upNeighbors } from '../lattice.js';
import {
  LEVEL_COLS,
  ROW_FILL,
  BRANCH_CHANCE,
  FLASH_MIN_ROW,
  FLASH_CHANCE_BASE,
  FLASH_CHANCE_PER_ROW,
  FLASH_CHANCE_MAX,
  SPIKE_MIN_ROW,
  SPIKE_CHANCE,
} from '../config.js';

// ---------------------------------------------------------------------------
// Procedural level generator.
//
// Each row is LEVEL_COLS slots; each slot is a platform (solid or flashing) or
// empty. Guarantee: every platform has at least one reachable platform on the
// row above (so no one is ever dead-ended). On top of that guarantee, rows are
// filled toward a target density so there's room for two players to spread out.
//
// Flashing platforms MAY be the only way up — that's intentional pressure.
// ---------------------------------------------------------------------------
export default class LevelGenerator {
  constructor(scene) {
    this.scene = scene;
    this.platforms = new Map();   // cellKey -> Platform
    this.rowCols = new Map();     // row -> Set<col>
    this.topRow = 0;
  }

  reset() {
    for (const p of this.platforms.values()) p.destroy();
    this.platforms.clear();
    this.rowCols.clear();
    this.topRow = 0;

    // Starting floor: a full solid row so both players have ground to stand on.
    for (let col = 0; col < LEVEL_COLS; col++) this.#place(col, 0, false);
  }

  get(col, row) {
    return this.platforms.get(cellKey(col, row)) ?? null;
  }

  // Generate upward until `targetRow` exists.
  ensureGeneratedTo(targetRow) {
    while (this.topRow < targetRow) {
      this.#generateRow(this.topRow + 1);
    }
  }

  // Remove a platform from the index (called when it has been destroyed).
  forget(platform) {
    const key = cellKey(platform.col, platform.row);
    if (this.platforms.get(key) === platform) {
      this.platforms.delete(key);
      this.rowCols.get(platform.row)?.delete(platform.col);
    }
  }

  // --- internals -----------------------------------------------------------

  #flashChance(row) {
    if (row < FLASH_MIN_ROW) return 0;
    return Math.min(
      FLASH_CHANCE_MAX,
      FLASH_CHANCE_BASE + (row - FLASH_MIN_ROW) * FLASH_CHANCE_PER_ROW
    );
  }

  #generateRow(row) {
    // First jump level: a full row of plain flat platforms, so the opening hop
    // is always safe and never lands on a special/trap platform. Row 1 is on the
    // centred (phase 0) parity, so the whole row sits symmetric on screen with
    // its middle platform dead-centre.
    if (row === 1) {
      for (let col = 0; col < LEVEL_COLS; col++) this.#place(col, row, false);
      this.topRow = row;
      return;
    }

    const prevCols = [...(this.rowCols.get(row - 1) ?? [])];
    const chosen = new Set();

    // 1) Connectivity: every platform below needs at least one reachable
    //    platform above. Process in random order; one new platform can cover
    //    several below it, so we only add when a column isn't covered yet.
    for (const c of Phaser.Utils.Array.Shuffle(prevCols)) {
      const cands = upNeighbors(c, row - 1);
      if (cands.length === 0) continue;
      if (cands.some((col) => chosen.has(col))) continue; // already reachable

      if (cands.length === 2 && Math.random() < BRANCH_CHANCE) {
        chosen.add(cands[0]);
        chosen.add(cands[1]);
      } else {
        chosen.add(Phaser.Utils.Array.GetRandom(cands));
      }
    }

    // 2) Fill toward target density with extra random platforms.
    const target = Math.round(LEVEL_COLS * ROW_FILL);
    let guard = 0;
    while (chosen.size < target && guard++ < LEVEL_COLS * 4) {
      chosen.add(Phaser.Math.Between(0, LEVEL_COLS - 1));
    }

    // 3) Decide each platform's type (flat vs flashing) up front, so we can
    //    repair the layout before any objects are created.
    const chance = this.#flashChance(row);
    const flashing = new Map(); // col -> isFlashing
    for (const col of chosen) {
      if (!inBounds(col)) continue;
      flashing.set(col, Math.random() < chance);
    }

    // 3b) Never force a flashing jump twice in a row. A flashing platform may be
    //     someone's only next-jump option, but the platform you're forced onto
    //     must offer an escape: every FLASHING platform on the row below must be
    //     able to reach at least one solid platform here.
    for (const c of prevCols) {
      const below = this.get(c, row - 1);
      if (!(below instanceof FlashingPlatform)) continue;
      const reachable = upNeighbors(c, row - 1).filter((col) => flashing.has(col));
      if (reachable.length > 0 && reachable.every((col) => flashing.get(col))) {
        flashing.set(Phaser.Utils.Array.GetRandom(reachable), false);
      }
    }

    // 4) Place with the repaired types.
    for (const [col, isFlashing] of flashing) {
      this.#place(col, row, isFlashing);
    }

    // 5) Scatter spike decoys across some of the still-empty slots. These are
    //    traps, not paths, so they're placed AFTER the real platforms and never
    //    enter the connectivity graph.
    if (row >= SPIKE_MIN_ROW) {
      for (let col = 0; col < LEVEL_COLS; col++) {
        if (chosen.has(col)) continue;
        if (Math.random() < SPIKE_CHANCE) this.#placeSpike(col, row);
      }
    }

    this.topRow = row;
  }

  #place(col, row, flashing) {
    const platform = flashing
      ? new FlashingPlatform(this.scene, col, row)
      : new Platform(this.scene, col, row);

    // Keep platforms in the world layer so the UI camera ignores them.
    this.scene.worldLayer?.add(platform);

    this.platforms.set(cellKey(col, row), platform);
    if (!this.rowCols.has(row)) this.rowCols.set(row, new Set());
    this.rowCols.get(row).add(col);
    return platform;
  }

  // Spike decoy: lives in the platform index (so it renders and the fade rule
  // catches it) but is deliberately kept OUT of rowCols, so generation never
  // treats it as a landing the next row must stay reachable from.
  #placeSpike(col, row) {
    const platform = new SpikePlatform(this.scene, col, row);
    this.scene.worldLayer?.add(platform);
    this.platforms.set(cellKey(col, row), platform);
    return platform;
  }
}
