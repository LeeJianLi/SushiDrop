import Phaser from 'phaser';
import {
  GAME_WIDTH,
  GAME_HEIGHT,
  LEVEL_COLS,
  PLAYERS,
  DIRECTION,
  FADE_GAP,
  GENERATE_AHEAD,
  CAMERA_LEAD_ANCHOR,
  CAMERA_LERP,
  BASE_START_ANCHOR,
  COUNTDOWN_FROM,
  COUNTDOWN_INTERVAL,
  UI_BAR_HEIGHT,
  BASE_Y,
  SKY_COLOR,
  GROUND_DIRT_COLOR,
  GROUND_SURFACE_OFFSET,
  CHARACTERS,
} from '../config.js';
import LevelGenerator from '../systems/LevelGenerator.js';
import Player from '../objects/Player.js';
import platformFlatUrl from '../assets/background/sushidrop_platform_grass_flat.png';
import platformFlashUrl from '../assets/background/sushidrop_platform_special_red.png';
import platformSpikesUrl from '../assets/background/sushidrop_platform_grass_spikes.png';
import groundUrl from '../assets/background/sushidrop_background_grass_ground.png';
import cloudsUrl from '../assets/background/sushidrop_background_clouds.png';

// All split character pose sprites, keyed by texture name (e.g. "salmon_default").
const characterUrls = import.meta.glob('../assets/characters/split/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
});

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  preload() {
    // Regular platforms use the flat grass art; flashing ones use the red
    // special art; spikes are the trap decoys.
    this.load.image('platform_flat', platformFlatUrl);
    this.load.image('platform_flash', platformFlashUrl);
    this.load.image('platform_spikes', platformSpikesUrl);
    // Backdrop: tiling ground strip + cloud band at the starting level.
    this.load.image('ground', groundUrl);
    this.load.image('clouds', cloudsUrl);
    // Character poses (texture key = filename without extension).
    for (const [path, url] of Object.entries(characterUrls)) {
      const key = path.split('/').pop().replace('.png', '');
      this.load.image(key, url);
    }
  }

  create() {
    this.roundOver = false;
    this.started = false; // input is ignored until the countdown finishes
    this.bestRow = 0;

    // Cameras + layers must exist before any world/UI object is created.
    this.#setupCameras();

    // Sky + ground/cloud backdrop sits behind the level.
    this.#buildBackdrop();

    // Level
    this.level = new LevelGenerator(this);
    this.level.reset();
    this.level.ensureGeneratedTo(GENERATE_AHEAD);

    // Randomly assign a distinct sushi character to each player this round.
    const roster = Phaser.Utils.Array.Shuffle([...CHARACTERS]);

    // Players spawn on their own slot of the starting floor. Clamp to a real
    // platform so an out-of-range startCol can never blank the screen.
    this.players = PLAYERS.map((cfg, i) => {
      const p = new Player(this, cfg, roster[i % roster.length]);
      const col = Phaser.Math.Clamp(cfg.startCol, 0, LEVEL_COLS - 1);
      p.spawnOn(this.level.get(col, 0));
      this.worldLayer.add(p.container);
      return p;
    });

    this.#bindInput();
    this.#buildHud();

    // Start with the base row BASE_START_ANCHOR of the way down the play area
    // (e.g. 3/4). The camera only scrolls up once the leader climbs past the
    // anchor line.
    const cam = this.cameras.main;
    cam.setScroll(0, BASE_Y - cam.height * BASE_START_ANCHOR);

    this.#runCountdown();
  }

  // --- cameras -------------------------------------------------------------

  // The world renders in a viewport BELOW the HUD bar; a separate UI camera
  // draws the bar/overlays on top so the HUD never sits over gameplay.
  #setupCameras() {
    this.worldLayer = this.add.layer();
    this.uiLayer = this.add.layer();

    const cam = this.cameras.main;
    cam.setViewport(0, UI_BAR_HEIGHT, GAME_WIDTH, GAME_HEIGHT - UI_BAR_HEIGHT);
    cam.setBackgroundColor(SKY_COLOR);
    cam.ignore(this.uiLayer);

    this.uiCam = this.cameras.add(0, 0, GAME_WIDTH, GAME_HEIGHT);
    this.uiCam.ignore(this.worldLayer);
  }

  // --- backdrop ------------------------------------------------------------

  // A horizontally-tiled grass/dirt ground strip at the starting level, with a
  // cloud band floating just above it. Both live in the world layer (so they
  // scroll away as players climb) and sit behind the platforms.
  #buildBackdrop() {
    // Ground tile anchored so its grass surface sits just above row 0.
    const groundTopY = BASE_Y - GROUND_SURFACE_OFFSET;
    const tex = this.textures.get('ground').getSourceImage();
    const ground = this.add
      .tileSprite(0, groundTopY, GAME_WIDTH, tex.height, 'ground')
      .setOrigin(0, 0)
      .setDepth(-10);

    // Solid dirt below the strip so the ground never floats over the sky.
    const dirtTop = groundTopY + tex.height;
    const dirt = this.add
      .rectangle(0, dirtTop, GAME_WIDTH, BASE_Y, GROUND_DIRT_COLOR)
      .setOrigin(0, 0)
      .setDepth(-11);

    // Cloud band resting right on top of the ground, behind everything else.
    const clouds = this.add
      .image(GAME_WIDTH / 2, groundTopY + 15, 'clouds')
      .setOrigin(0.5, 1)
      .setDepth(-20);

    this.worldLayer.add([dirt, ground, clouds]);
  }

  // --- countdown -----------------------------------------------------------

  #runCountdown() {
    const text = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT * 0.4, '', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '160px',
        color: '#ffffff',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(200);
    this.uiLayer.add(text);

    let n = COUNTDOWN_FROM;
    const showTick = (value) => {
      text.setText(value);
      text.setScale(1.4);
      text.setAlpha(1);
      this.tweens.add({ targets: text, scale: 1, duration: 220, ease: 'Back.easeOut' });
    };
    showTick(String(n));

    this.time.addEvent({
      delay: COUNTDOWN_INTERVAL,
      repeat: COUNTDOWN_FROM, // ticks for n-1..1, then "GO"
      callback: () => {
        n -= 1;
        if (n > 0) {
          showTick(String(n));
        } else if (n === 0) {
          showTick('GO!');
          this.started = true;
        } else {
          this.tweens.add({
            targets: text,
            alpha: 0,
            duration: 250,
            onComplete: () => text.destroy(),
          });
        }
      },
    });
  }

  // --- input ---------------------------------------------------------------

  #bindInput() {
    const kb = this.input.keyboard;
    for (const player of this.players) {
      const { left, right } = player.cfg.keys;
      kb.on(`keydown-${left}`, () => this.#hop(player, DIRECTION.LEFT));
      kb.on(`keydown-${right}`, () => this.#hop(player, DIRECTION.RIGHT));
    }
  }

  #hop(player, direction) {
    if (this.roundOver || !this.started) return;
    player.tryHop(direction);
  }

  // --- per-player callbacks (invoked by Player) ----------------------------

  onPlayerLanded(player) {
    if (player.row > this.bestRow) this.bestRow = player.row;
  }

  onPlayerDied() {
    if (this.roundOver) return;
    const alive = this.players.filter((p) => p.isAlive);
    if (alive.length <= 1) {
      this.#endRound(alive[0] ?? null);
    }
  }

  // --- main loop -----------------------------------------------------------

  update(time, delta) {
    // Flashing platforms cycle on the scene clock.
    for (const p of this.level.platforms.values()) {
      if (p.tick) p.tick(time);
    }

    const cam = this.cameras.main;
    const cameraBottomY = cam.scrollY + cam.height;
    for (const player of this.players) player.update(delta, cameraBottomY);

    if (this.roundOver) return;

    const leaderRow = this.#leaderRow();

    // Keep platforms generated ahead of the leader.
    this.level.ensureGeneratedTo(leaderRow + GENERATE_AHEAD);

    // Fade rule: anything FADE_GAP rows (or more) below the leader dies.
    const killRow = leaderRow - FADE_GAP;
    if (killRow >= 0) {
      for (const p of this.level.platforms.values()) {
        if (p.row <= killRow && !p.dying) p.vanish();
      }
    }

    // Camera follows the leading player, only ever moving up.
    const desired = this.#desiredScroll(this.#leaderWorldY());
    if (desired < cam.scrollY) {
      cam.scrollY = Phaser.Math.Linear(cam.scrollY, desired, CAMERA_LERP);
    }

    this.heightText.setText(`HEIGHT  ${this.bestRow}`);
  }

  // --- leader helpers ------------------------------------------------------

  #alivePlayers() {
    return this.players.filter((p) => p.isAlive);
  }

  #leaderRow() {
    const alive = this.#alivePlayers();
    if (alive.length === 0) return this.bestRow;
    return Math.max(...alive.map((p) => p.row));
  }

  // World-y of the highest (leading) player, used to drive the camera.
  #leaderWorldY() {
    const cam = this.cameras.main;
    const alive = this.#alivePlayers();
    if (alive.length === 0) return cam.scrollY + cam.height / 2;
    return Math.min(...alive.map((p) => p.y));
  }

  #desiredScroll(worldY) {
    return worldY - this.cameras.main.height * CAMERA_LEAD_ANCHOR;
  }

  // --- HUD + round end -----------------------------------------------------

  #buildHud() {
    const barBg = this.add
      .rectangle(0, 0, GAME_WIDTH, UI_BAR_HEIGHT, 0x141527, 1)
      .setOrigin(0, 0);
    const barLine = this.add
      .rectangle(0, UI_BAR_HEIGHT - 3, GAME_WIDTH, 3, 0x2a2c4a, 1)
      .setOrigin(0, 0);

    this.heightText = this.add
      .text(28, UI_BAR_HEIGHT / 2, 'HEIGHT  0', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '40px',
        color: '#ffffff',
        fontStyle: 'bold',
      })
      .setOrigin(0, 0.5);

    const controls = this.add
      .text(GAME_WIDTH - 28, UI_BAR_HEIGHT / 2, 'P1  A / D       P2  ← / →', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '26px',
        color: '#9aa0c0',
      })
      .setOrigin(1, 0.5);

    this.uiLayer.add([barBg, barLine, this.heightText, controls]);
  }

  #endRound(winner) {
    this.roundOver = true;

    const message = winner ? `${winner.cfg.name} WINS!` : 'DRAW';
    const color = winner ? Phaser.Display.Color.IntegerToColor(winner.cfg.color).rgba : '#ffffff';

    const panel = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2).setDepth(200);
    this.uiLayer.add(panel);

    const bg = this.add.graphics();
    bg.fillStyle(0x000000, 0.55);
    bg.fillRoundedRect(-280, -160, 560, 320, 24);
    panel.add(bg);

    const title = this.add
      .text(0, -50, message, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '64px',
        color,
        fontStyle: 'bold',
      })
      .setOrigin(0.5);
    panel.add(title);

    const sub = this.add
      .text(0, 40, `Height reached: ${this.bestRow}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '30px',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    panel.add(sub);

    const hint = this.add
      .text(0, 110, 'Press R or tap to play again', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '26px',
        color: '#9aa0c0',
      })
      .setOrigin(0.5);
    panel.add(hint);

    const restart = () => this.scene.restart();
    this.input.keyboard.once('keydown-R', restart);
    this.input.once('pointerdown', restart);
  }
}
