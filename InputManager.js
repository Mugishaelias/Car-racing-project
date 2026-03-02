export class InputManager {
  constructor() {
    this._keys = new Set();
    this._pauseCallbacks = [];

    window.addEventListener('keydown', (e) => this._onKeyDown(e));
    window.addEventListener('keyup', (e) => this._onKeyUp(e));
  }

  _onKeyDown(e) {
    this._keys.add(e.code);
    if (e.code === 'Escape' || e.code === 'KeyP') {
      this._pauseCallbacks.forEach(cb => cb());
    }
    // Prevent page scroll
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
  }

  _onKeyUp(e) {
    this._keys.delete(e.code);
  }

  isUp()    { return this._keys.has('ArrowUp')    || this._keys.has('KeyW'); }
  isDown()  { return this._keys.has('ArrowDown')  || this._keys.has('KeyS'); }
  isLeft()  { return this._keys.has('ArrowLeft')  || this._keys.has('KeyA'); }
  isRight() { return this._keys.has('ArrowRight') || this._keys.has('KeyD'); }
  isNitro() { return this._keys.has('Space'); }

  onPause(cb) { this._pauseCallbacks.push(cb); }
}
