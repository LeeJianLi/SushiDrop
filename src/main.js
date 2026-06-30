import Phaser from 'phaser';
import './style.css';
import { GAME_WIDTH, GAME_HEIGHT, SKY_COLOR } from './config.js';
import GameScene from './scenes/GameScene.js';

const config = {
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: SKY_COLOR,
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  render: {
    pixelArt: false,
    antialias: true,
  },
  scene: [GameScene],
};

// eslint-disable-next-line no-new
new Phaser.Game(config);
