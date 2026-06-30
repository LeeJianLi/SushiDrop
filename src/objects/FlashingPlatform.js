import Platform from './Platform.js';
import { FLASH_CYCLE } from '../config.js';

// ---------------------------------------------------------------------------
// Flashing platform: cycles solid -> fading -> gone -> back. While it is in its
// "off" window it is not landable, and any player standing on it drops. Stepping
// onto it during the off window therefore loses the game.
//
// The cycle is driven manually from update() (not a tween) so its solid/visual
// state stays perfectly in sync and we can phase-offset each platform.
// ---------------------------------------------------------------------------
export default class FlashingPlatform extends Platform {
  constructor(scene, col, row) {
    super(scene, col, row);
    // Random phase so the field doesn't blink in unison.
    this.phase = Math.random() * FLASH_CYCLE;
  }

  get textureKey() {
    return 'platform_flash';
  }

  // Drives the on/off cycle. `time` is the scene clock (ms).
  tick(time) {
    if (this.dying) return;

    const t = (time + this.phase) % FLASH_CYCLE;
    const frac = t / FLASH_CYCLE; // 0..1 through the cycle

    // Solid for the first ~55% of the cycle, then fades out, off, fades in.
    // alpha curve: 1 while solid, easing to ~0 during the off window.
    let alpha;
    let solid;
    if (frac < 0.5) {
      alpha = 1;
      solid = true;
    } else if (frac < 0.62) {
      // fading out — already not landable so a late jump is punished
      alpha = 1 - (frac - 0.5) / 0.12;
      solid = false;
    } else if (frac < 0.82) {
      alpha = 0.12;
      solid = false;
    } else {
      // fading back in — still not landable until fully on
      alpha = (frac - 0.82) / 0.18;
      solid = false;
    }

    const wasSolid = this.solid;
    this.solid = solid;
    this.draw(Math.max(alpha, 0.12));

    // The frame it switches off, drop anyone standing on it.
    if (wasSolid && !solid) {
      this.dropOccupants();
    }
  }
}
