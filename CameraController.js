import * as THREE from 'three';

const BASE_FOV = 65;
const MAX_FOV = 90;
const OFFSET = new THREE.Vector3(0, 4.5, 10);
const LOOK_AHEAD = new THREE.Vector3(0, 1, -30);

export class CameraController {
  constructor(camera, playerCar) {
    this._camera = camera;
    this._player = playerCar;
    this._currentPos = new THREE.Vector3(0, 4.5, 10);
    this._currentLook = new THREE.Vector3(0, 1, -20);
    this._shakeAmount = 0;
    this._shakeDecay = 5;
  }

  update(dt) {
    const playerPos = this._player.position;
    const speed = this._player.speed;
    const maxSpeed = this._player.maxSpeed;
    const steer = this._player.steer;

    // Target position - slightly behind and above player
    const speedFactor = speed / maxSpeed;
    const heightBonus = speedFactor * 1.5;
    const distBonus = speedFactor * 3;

    const targetPos = new THREE.Vector3(
      playerPos.x * 0.7,
      OFFSET.y + heightBonus,
      playerPos.z + OFFSET.z + distBonus
    );

    // Camera shake
    if (this._shakeAmount > 0) {
      targetPos.x += (Math.random() - 0.5) * this._shakeAmount;
      targetPos.y += (Math.random() - 0.5) * this._shakeAmount * 0.5;
      this._shakeAmount -= this._shakeDecay * dt;
      if (this._shakeAmount < 0) this._shakeAmount = 0;
    }

    // Smooth follow
    const lerpFactor = Math.min(1, 6 * dt);
    this._currentPos.lerp(targetPos, lerpFactor);
    this._camera.position.copy(this._currentPos);

    // Look-ahead target
    const targetLook = new THREE.Vector3(
      playerPos.x * 0.3 + steer * 2,
      1,
      playerPos.z + LOOK_AHEAD.z
    );
    this._currentLook.lerp(targetLook, Math.min(1, 5 * dt));
    this._camera.lookAt(this._currentLook);

    // Cinematic tilt on turns
    const tiltTarget = steer * -0.04;
    this._camera.rotation.z += (tiltTarget - this._camera.rotation.z) * Math.min(1, 4 * dt);

    // Dynamic FOV based on speed
    const fovTarget = BASE_FOV + speedFactor * (MAX_FOV - BASE_FOV);
    this._camera.fov += (fovTarget - this._camera.fov) * Math.min(1, 3 * dt);
    this._camera.updateProjectionMatrix();
  }

  addShake(amount) {
    this._shakeAmount = Math.max(this._shakeAmount, amount);
  }

  reset() {
    this._currentPos.set(0, 4.5, 10);
    this._currentLook.set(0, 1, -20);
    this._camera.fov = BASE_FOV;
    this._camera.rotation.z = 0;
    this._camera.updateProjectionMatrix();
    this._shakeAmount = 0;
  }
}
