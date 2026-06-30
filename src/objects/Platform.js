import Phaser from 'phaser';
import { PLATFORM_WIDTH, FADE_DURATION } from '../config.js';
import { cellX, cellY } from '../lattice.js';

// ---------------------------------------------------------------------------
// Base solid platform. Drawn as a rounded rectangle. Tracks which players are
// standing on it so it can drop them the instant it stops being solid (either
// because the fade rule killed it, or a subclass toggled it off).
// ---------------------------------------------------------------------------
export default class Platform extends Phaser.GameObjects.Container {
  constructor(scene, col, row) {
    super(scene, cellX(col, row), cellY(row));
    scene.add.existing(this);

    this.col = col;
    this.row = row;
    this.solid = true;          // can a player land/stand on it right now?
    this.dying = false;         // fade-out in progress, no longer landable
    this.occupants = new Set(); // players currently standing on it

    this.halfWidth = PLATFORM_WIDTH / 2;

    // Sprite art, scaled to the slot's platform width (aspect preserved). The
    // texture key is override-friendly so subclasses can pick a different look.
    this.sprite = scene.add.image(0, 0, this.textureKey);
    this.sprite.setScale(PLATFORM_WIDTH / this.sprite.width);
    this.add(this.sprite);
    this.draw();

    // Row 0 is the starting floor: the grass-ground backdrop already draws it,
    // so the platforms there stay landable but invisible.
    if (row === 0) this.sprite.setVisible(false);
  }

  // Override-friendly texture key (loaded in GameScene.preload).
  get textureKey() {
    return 'platform_flat';
  }

  draw(alpha = 1) {
    this.sprite.setAlpha(alpha);
  }

  // True if a player may land on / keep standing on this platform this frame.
  isLandable() {
    return this.solid && !this.dying;
  }

  addOccupant(player) {
    this.occupants.add(player);
  }

  removeOccupant(player) {
    this.occupants.delete(player);
  }

  // Called when the platform stops supporting players (fade rule or flashing).
  dropOccupants() {
    for (const player of [...this.occupants]) {
      player.onPlatformLost(this);
    }
  }

  // Keep the generator's index in sync when we leave the world.
  destroy(fromScene) {
    this.scene?.level?.forget(this);
    super.destroy(fromScene);
  }

  // Fade out and remove. Players keep standing through the whole fade and only
  // drop once it has fully finished (the platform is gone). New hops can't land
  // on it while it's fading, but anyone already on it gets the full grace.
  vanish() {
    if (this.dying) return;
    this.dying = true;
    this.solid = false; // can't newly land on a fading platform

    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      duration: FADE_DURATION,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.dropOccupants(); // drop only now, when the platform is truly gone
        this.destroy();
      },
    });
  }
}
