export class UIManager {
  constructor(game) {
    this._game = game;
    this._highScore = parseInt(localStorage.getItem('velocity_hs') || '0', 10);

    // Elements
    this._hud = document.getElementById('hud');
    this._menuScreen = document.getElementById('menu-screen');
    this._pauseScreen = document.getElementById('pause-screen');
    this._gameoverScreen = document.getElementById('gameover-screen');
    this._screenFlash = document.getElementById('screen-flash');

    this._speedValue = document.getElementById('speed-value');
    this._scoreValue = document.getElementById('score-value');
    this._highscoreValue = document.getElementById('highscore-value');
    this._nitroBar = document.getElementById('nitro-bar');
    this._gameoverScore = document.getElementById('gameover-score');
    this._gameoverBest = document.getElementById('gameover-best');
    this._gameoverNewRecord = document.getElementById('gameover-new-record');
    this._menuHighscore = document.getElementById('menu-highscore-value');

    // Shake state
    this._shakeEl = document.getElementById('ui-overlay');
    this._shaking = false;

    this._updateMenuHighScore();
  }

  // ── Screens ───────────────────────────────────────────────
  showMenu() {
    this._setScreen('menu');
    this._updateMenuHighScore();
  }

  showHUD() {
    this._setScreen('hud');
  }

  showPause() {
    this._setScreen('pause');
  }

  showGameOver(score) {
    const isNewRecord = score > this._highScore;
    if (isNewRecord) {
      this._highScore = score;
      localStorage.setItem('velocity_hs', score.toString());
    }
    this._gameoverScore.textContent = score.toLocaleString();
    this._gameoverBest.textContent = this._highScore.toLocaleString();
    this._gameoverNewRecord.classList.toggle('hidden', !isNewRecord);
    this._setScreen('gameover');
    this._updateHighScoreHUD();
  }

  _setScreen(name) {
    // Reset all
    this._menuScreen.classList.add('hidden');
    this._pauseScreen.classList.add('hidden');
    this._gameoverScreen.classList.add('hidden');
    this._hud.classList.add('hidden');

    if (name === 'menu') this._menuScreen.classList.remove('hidden');
    else if (name === 'pause') this._pauseScreen.classList.remove('hidden');
    else if (name === 'gameover') this._gameoverScreen.classList.remove('hidden');
    else if (name === 'hud') this._hud.classList.remove('hidden');
  }

  // ── HUD Updates ───────────────────────────────────────────
  updateHUD(speed, score, nitro) {
    const speedInt = Math.floor(speed);
    this._speedValue.textContent = speedInt;
    this._speedValue.classList.toggle('fast', speedInt > 140);
    this._scoreValue.textContent = score.toLocaleString();
    this._nitroBar.style.width = `${(nitro * 100).toFixed(1)}%`;
    this._nitroBar.classList.toggle('empty', nitro <= 0.05);
  }

  _updateHighScoreHUD() {
    this._highscoreValue.textContent = this._highScore.toLocaleString();
  }

  _updateMenuHighScore() {
    this._menuHighscore.textContent = this._highScore.toLocaleString();
    this._highscoreValue.textContent = this._highScore.toLocaleString();
  }

  // ── Effects ───────────────────────────────────────────────
  flashScreen() {
    this._screenFlash.style.opacity = '1';
    setTimeout(() => {
      this._screenFlash.style.transition = 'opacity 0.4s';
      this._screenFlash.style.opacity = '0';
    }, 60);
    setTimeout(() => {
      this._screenFlash.style.transition = '';
    }, 500);
  }

  screenShake() {
    const canvas = document.getElementById('game-canvas');
    canvas.style.transition = 'none';
    let t = 0;
    const duration = 600;
    const intensity = 8;
    const shakeInterval = setInterval(() => {
      t += 16;
      const decay = 1 - t / duration;
      if (decay <= 0) {
        clearInterval(shakeInterval);
        canvas.style.transform = '';
        return;
      }
      const x = (Math.random() - 0.5) * intensity * decay;
      const y = (Math.random() - 0.5) * intensity * decay;
      canvas.style.transform = `translate(${x}px, ${y}px)`;
    }, 16);
  }
}
