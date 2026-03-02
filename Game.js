import * as THREE from 'three';
import { World } from './World.js';
import { PlayerCar } from './PlayerCar.js';
import { EnemyCar } from './EnemyCar.js';
import { Road } from './Road.js';
import { CameraController } from './CameraController.js';
import { InputManager } from './InputManager.js';
import { SoundManager } from './SoundManager.js';
import { UIManager } from './UIManager.js';
import { ParticleSystem } from './ParticleSystem.js';
import { CollisionSystem } from './CollisionSystem.js';
import { ObjectPool } from './ObjectPool.js';

export const GameState = {
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  GAME_OVER: 'GAME_OVER',
};

export class Game {
  constructor(canvas) {
    this._canvas = canvas;
    this._state = GameState.MENU;
    this._clock = new THREE.Clock();
    this._score = 0;
    this._distance = 0;
    this._difficulty = 1;
    this._difficultyTimer = 0;
    this._running = false;
  }

  init() {
    this._setupRenderer();
    this._setupScene();
    this._initSystems();
    this._bindEvents();
    this._uiManager.showMenu();
    this._startLoop();
  }

  // ── Renderer ──────────────────────────────────────────────
  _setupRenderer() {
    this._renderer = new THREE.WebGLRenderer({
      canvas: this._canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this._renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this._renderer.setSize(window.innerWidth, window.innerHeight);
    this._renderer.shadowMap.enabled = true;
    this._renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this._renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this._renderer.toneMappingExposure = 1.1;
    this._renderer.outputEncoding = THREE.sRGBEncoding;
  }

  _setupScene() {
    this._scene = new THREE.Scene();
    this._scene.fog = new THREE.Fog(0x0a0a1a, 80, 300);
    this._camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 1000);
  }

  // ── Systems ───────────────────────────────────────────────
  _initSystems() {
    this._inputManager = new InputManager();
    this._soundManager = new SoundManager();
    this._uiManager = new UIManager(this);

    this._world = new World(this._scene);
    this._road = new Road(this._scene);
    this._particleSystem = new ParticleSystem(this._scene);

    this._playerCar = new PlayerCar(this._scene, this._inputManager);
    this._cameraController = new CameraController(this._camera, this._playerCar);

    this._enemyPool = new ObjectPool(
      () => new EnemyCar(this._scene),
      (car) => car.reset(),
      12
    );
    this._activeEnemies = [];
    this._spawnTimer = 0;
    this._spawnInterval = 2.5;

    this._collisionSystem = new CollisionSystem();
  }

  // ── Events ────────────────────────────────────────────────
  _bindEvents() {
    window.addEventListener('resize', () => this._onResize());

    document.getElementById('start-btn').addEventListener('click', () => this.startGame());
    document.getElementById('pause-btn').addEventListener('click', () => this.togglePause());
    document.getElementById('resume-btn').addEventListener('click', () => this.togglePause());
    document.getElementById('restart-btn').addEventListener('click', () => this.startGame());
    document.getElementById('restart-from-pause-btn').addEventListener('click', () => this.startGame());
    document.getElementById('menu-btn').addEventListener('click', () => this.returnToMenu());

    this._inputManager.onPause(() => {
      if (this._state === GameState.PLAYING || this._state === GameState.PAUSED) {
        this.togglePause();
      }
    });
  }

  _onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    this._camera.aspect = w / h;
    this._camera.updateProjectionMatrix();
    this._renderer.setSize(w, h);
  }

  // ── State Machine ─────────────────────────────────────────
  setState(newState) {
    this._state = newState;
  }

  startGame() {
    this._score = 0;
    this._distance = 0;
    this._difficulty = 1;
    this._difficultyTimer = 0;
    this._spawnTimer = 0;
    this._spawnInterval = 2.5;

    // Clear enemies
    this._activeEnemies.forEach(e => {
      e.removeFromScene();
      this._enemyPool.release(e);
    });
    this._activeEnemies = [];

    this._playerCar.reset();
    this._road.reset();
    this._world.reset();
    this._particleSystem.reset();
    this._cameraController.reset();
    this._soundManager.startEngine();

    this.setState(GameState.PLAYING);
    this._uiManager.showHUD();
    this._clock.getDelta(); // flush delta
  }

  togglePause() {
    if (this._state === GameState.PLAYING) {
      this.setState(GameState.PAUSED);
      this._soundManager.pauseAll();
      this._uiManager.showPause();
    } else if (this._state === GameState.PAUSED) {
      this.setState(GameState.PLAYING);
      this._soundManager.resumeAll();
      this._uiManager.showHUD();
      this._clock.getDelta();
    }
  }

  triggerCrash() {
    if (this._state !== GameState.PLAYING) return;
    this.setState(GameState.GAME_OVER);
    this._soundManager.playCrash();
    this._soundManager.stopEngine();
    this._particleSystem.spawnExplosion(this._playerCar.position);
    this._uiManager.flashScreen();
    this._uiManager.screenShake();
    setTimeout(() => {
      this._uiManager.showGameOver(this._score);
    }, 1200);
  }

  returnToMenu() {
    this.setState(GameState.MENU);
    this._soundManager.stopEngine();
    this._activeEnemies.forEach(e => {
      e.removeFromScene();
      this._enemyPool.release(e);
    });
    this._activeEnemies = [];
    this._playerCar.reset();
    this._road.reset();
    this._uiManager.showMenu();
  }

  // ── Update ────────────────────────────────────────────────
  _update(dt) {
    if (this._state !== GameState.PLAYING) return;

    const speed = this._playerCar.speed;

    // Difficulty scaling
    this._difficultyTimer += dt;
    if (this._difficultyTimer > 15) {
      this._difficultyTimer = 0;
      this._difficulty = Math.min(this._difficulty + 0.15, 4);
      this._spawnInterval = Math.max(0.8, 2.5 - this._difficulty * 0.4);
    }

    // Score / distance
    this._distance += speed * dt;
    this._score = Math.floor(this._distance * 0.1 + this._difficulty * 50);

    this._playerCar.update(dt);
    this._road.update(dt, speed);
    this._world.update(dt, speed);
    this._particleSystem.update(dt);
    this._cameraController.update(dt);
    this._soundManager.updateEngine(speed / this._playerCar.maxSpeed);

    // Enemy spawning
    this._spawnTimer += dt;
    if (this._spawnTimer >= this._spawnInterval) {
      this._spawnTimer = 0;
      this._spawnEnemy(speed);
    }

    // Update enemies
    for (let i = this._activeEnemies.length - 1; i >= 0; i--) {
      const enemy = this._activeEnemies[i];
      enemy.update(dt, speed, this._difficulty);
      if (enemy.isOffScreen()) {
        enemy.removeFromScene();
        this._enemyPool.release(enemy);
        this._activeEnemies.splice(i, 1);
      }
    }

    // Collisions
    if (this._collisionSystem.checkPlayerEnemyCollision(this._playerCar, this._activeEnemies)) {
      this.triggerCrash();
    }

    // Tire smoke
    if (this._playerCar.isAccelerating && speed > 20) {
      this._particleSystem.spawnTireSmoke(this._playerCar.position);
    }

    // Speed streaks
    if (speed > 120) {
      this._particleSystem.spawnSpeedStreak(this._playerCar.position, speed);
    }

    // UI
    this._uiManager.updateHUD(speed, this._score, this._playerCar.nitro);
  }

  _spawnEnemy(playerSpeed) {
    const enemy = this._enemyPool.acquire();
    if (!enemy) return;
    const lane = [-3, -1, 1, 3][Math.floor(Math.random() * 4)];
    enemy.spawnAhead(lane, playerSpeed, this._difficulty);
    enemy.addToScene();
    this._activeEnemies.push(enemy);
  }

  // ── Loop ──────────────────────────────────────────────────
  _startLoop() {
    this._running = true;
    const loop = () => {
      if (!this._running) return;
      requestAnimationFrame(loop);
      const dt = Math.min(this._clock.getDelta(), 0.05);
      this._update(dt);
      this._renderer.render(this._scene, this._camera);
    };
    loop();
  }

  get score() { return this._score; }
  get difficulty() { return this._difficulty; }
}
