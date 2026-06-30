import Phaser from 'phaser';
import {
  PLAYER_RADIUS,
  CHARACTER_HEIGHT,
  HOP_DURATION,
  HOP_ARC,
  FALL_GRAVITY,
  GAME_HEIGHT,
} from '../config.js';
import { cellX, cellY, upPair } from '../lattice.js';

const STATE = {
  STANDING: 'standing',
  HOPPING: 'hopping',
  FALLING: 'falling',
  DEAD: 'dead',
};

// ---------------------------------------------------------------------------
// A player token. Discrete tap-hop: a left/right tap commits a single diagonal
// hop to the next row. It lands only if a landable platform is actually there;
// otherwise it falls. Standing on a platform that vanishes also starts a fall.
// ---------------------------------------------------------------------------
export default class Player {
  constructor(scene, cfg, character) {
    this.scene = scene;
    this.cfg = cfg;
    this.character = character; // sushi assigned for this round
    this.state = STATE.STANDING;

    this.col = 0;
    this.row = 0;             // last LANDED row (used for camera/leader)
    this.currentPlatform = null;
    this.vy = 0;             // vertical velocity while FALLING (px/s)
    this.hopTween = null;

    this.container = scene.add.container(0, 0);
    this.container.setDepth(10);

    // Character art, anchored by its feet so it sits on the platform exactly
    // where the old token's base was (PLAYER_RADIUS below the container origin).
    this.sprite = scene.add.image(0, PLAYER_RADIUS, `${character}_default`);
    this.sprite.setOrigin(0.5, 1);
    this.#fitSprite();
    this.container.add(this.sprite);

    const label = scene.add.text(0, PLAYER_RADIUS - this.sprite.displayHeight - 10, cfg.name, {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '22px',
      color: '#000000',
      fontStyle: 'bold',
    });
    label.setOrigin(0.5);
    this.container.add(label);
  }

  // Scale the current texture to CHARACTER_HEIGHT, preserving aspect. Re-applied
  // whenever the pose texture changes (default <-> dropped may differ in size).
  #fitSprite() {
    this.sprite.setScale(CHARACTER_HEIGHT / this.sprite.height);
  }

  #setPose(pose) {
    this.sprite.setTexture(`${this.character}_${pose}`);
    this.#fitSprite();
  }

  get x() { return this.container.x; }
  get y() { return this.container.y; }
  get isAlive() { return this.state !== STATE.DEAD; }
  get canHop() { return this.state === STATE.STANDING; }

  spawnOn(platform) {
    this.state = STATE.STANDING;
    this.col = platform.col;
    this.row = platform.row;
    this.vy = 0;
    this.currentPlatform = platform;
    platform.addOccupant(this);
    this.container.setPosition(platform.x, platform.y - PLAYER_RADIUS - 4);
    this.container.setAlpha(1);
  }

  tryHop(direction) {
    if (!this.canHop) return;

    const fromX = this.x;
    const fromY = this.y;
    // Brick lattice: the two targets are c-0.5 / c+0.5, decided by row parity.
    const pair = upPair(this.col, this.row);
    const targetCol = direction < 0 ? pair.left : pair.right;
    const targetRow = this.row + 1;
    const targetX = cellX(targetCol, targetRow);
    const targetY = cellY(targetRow) - PLAYER_RADIUS - 4;

    if (this.currentPlatform) {
      this.currentPlatform.removeOccupant(this);
      this.currentPlatform = null;
    }
    this.state = STATE.HOPPING;

    const ref = { t: 0 };
    this.hopTween = this.scene.tweens.add({
      targets: ref,
      t: 1,
      duration: HOP_DURATION,
      ease: 'Sine.easeOut',
      onUpdate: () => {
        const t = ref.t;
        const x = Phaser.Math.Linear(fromX, targetX, t);
        const y = Phaser.Math.Linear(fromY, targetY, t) - HOP_ARC * Math.sin(Math.PI * t);
        this.container.setPosition(x, y);
      },
      onComplete: () => this.#resolveLanding(targetCol, targetRow),
    });
  }

  #resolveLanding(col, row) {
    const platform = this.scene.level.get(col, row);
    if (platform && platform.isLandable()) {
      this.col = col;
      this.row = row;
      this.currentPlatform = platform;
      platform.addOccupant(this);
      this.state = STATE.STANDING;
      this.scene.onPlayerLanded(this);
    } else {
      // hopped into empty air (or onto a faded flashing platform) -> fall
      this.#beginFall();
    }
  }

  // Called by a platform that stops supporting us.
  onPlatformLost(platform) {
    if (this.currentPlatform !== platform) return;
    this.currentPlatform = null;
    if (this.state === STATE.STANDING) this.#beginFall();
  }

  #beginFall() {
    if (this.currentPlatform) {
      this.currentPlatform.removeOccupant(this);
      this.currentPlatform = null;
    }
    this.state = STATE.FALLING;
    this.vy = 0;
    this.#setPose('dropped'); // X-eyes the moment the player drops
  }

  update(deltaMs, cameraBottomY) {
    if (this.state === STATE.FALLING) {
      const dt = deltaMs / 1000;
      this.vy += FALL_GRAVITY * dt;
      this.container.y += this.vy * dt;
    }

    if (this.state !== STATE.DEAD && this.y > cameraBottomY + PLAYER_RADIUS) {
      this.#die();
    }
  }

  #die() {
    this.state = STATE.DEAD;
    if (this.currentPlatform) {
      this.currentPlatform.removeOccupant(this);
      this.currentPlatform = null;
    }
    this.container.setAlpha(0.25);
    this.scene.onPlayerDied(this);
  }

  destroy() {
    if (this.hopTween) this.hopTween.remove();
    this.container.destroy();
  }
}

export { STATE };
