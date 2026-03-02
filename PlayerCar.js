import * as THREE from 'three';

const LANES = [-4.5, -1.5, 1.5, 4.5];
const LANE_COUNT = 4;

export class PlayerCar {
  constructor(scene, inputManager) {
    this._scene = scene;
    this._input = inputManager;
    this._mesh = null;
    this._body = null;

    // Physics
    this._speed = 0;
    this._steer = 0;
    this._steerTarget = 0;
    this._tiltZ = 0;
    this._x = 0;
    this._xVel = 0;
    this._nitro = 1; // 0-1
    this._nitroRecharging = false;
    this._nitroRechargeDelay = 0;
    this._isAccelerating = false;

    // Config
    this._maxSpeed = 180;
    this._acceleration = 40;
    this._friction = 25;
    this._steerSpeed = 6;
    this._steerMaxAngle = 0.35;
    this._laneWidth = 3;

    this._build();
  }

  _build() {
    this._mesh = new THREE.Group();

    // Car body
    const bodyGeo = new THREE.BoxGeometry(1.8, 0.65, 4.2);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xff3c00,
      metalness: 0.5,
      roughness: 0.3,
    });
    this._body = new THREE.Mesh(bodyGeo, bodyMat);
    this._body.position.y = 0.55;
    this._body.castShadow = true;
    this._mesh.add(this._body);

    // Cabin
    const cabinGeo = new THREE.BoxGeometry(1.5, 0.6, 2.2);
    const cabinMat = new THREE.MeshStandardMaterial({
      color: 0x1a1a2e,
      metalness: 0.3,
      roughness: 0.5,
    });
    const cabin = new THREE.Mesh(cabinGeo, cabinMat);
    cabin.position.set(0, 1.15, 0.1);
    cabin.castShadow = true;
    this._mesh.add(cabin);

    // Windows (front)
    const windshieldGeo = new THREE.PlaneGeometry(1.3, 0.55);
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x88ccff,
      metalness: 0.0,
      roughness: 0.0,
      transparent: true,
      opacity: 0.5,
    });
    const windshield = new THREE.Mesh(windshieldGeo, glassMat);
    windshield.position.set(0, 1.18, -0.92);
    windshield.rotation.x = -0.25;
    this._mesh.add(windshield);

    // Rear spoiler
    const spoilerGeo = new THREE.BoxGeometry(1.9, 0.08, 0.5);
    const spoilerMat = new THREE.MeshStandardMaterial({ color: 0x222233, metalness: 0.8 });
    const spoiler = new THREE.Mesh(spoilerGeo, spoilerMat);
    spoiler.position.set(0, 1.1, 1.9);
    this._mesh.add(spoiler);

    // Spoiler posts
    for (const sx of [-0.7, 0.7]) {
      const postGeo = new THREE.BoxGeometry(0.08, 0.4, 0.08);
      const post = new THREE.Mesh(postGeo, spoilerMat);
      post.position.set(sx, 0.86, 1.9);
      this._mesh.add(post);
    }

    // Wheels
    this._wheels = [];
    const wheelPositions = [
      { x: -1.05, y: 0.3, z: -1.3 },
      { x:  1.05, y: 0.3, z: -1.3 },
      { x: -1.05, y: 0.3, z:  1.3 },
      { x:  1.05, y: 0.3, z:  1.3 },
    ];
    const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 12);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.2, roughness: 0.9 });
    const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.3, 8);
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x888899, metalness: 0.9, roughness: 0.1 });

    wheelPositions.forEach(pos => {
      const wGroup = new THREE.Group();
      const wheel = new THREE.Mesh(wheelGeo, wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wGroup.add(wheel);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.rotation.z = Math.PI / 2;
      wGroup.add(rim);
      wGroup.position.set(pos.x, pos.y, pos.z);
      wGroup.castShadow = true;
      this._mesh.add(wGroup);
      this._wheels.push(wGroup);
    });

    // Headlights
    const hlGeo = new THREE.PlaneGeometry(0.3, 0.12);
    const hlMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0aa, emissiveIntensity: 2 });
    for (const hx of [-0.6, 0.6]) {
      const hl = new THREE.Mesh(hlGeo, hlMat);
      hl.position.set(hx, 0.6, -2.1);
      this._mesh.add(hl);

      // Spotlight
      const light = new THREE.SpotLight(0xfff0aa, 1.5, 40, Math.PI / 7, 0.3);
      light.position.set(hx, 0.6, -2.0);
      light.target.position.set(hx * 0.2, -1, -15);
      this._mesh.add(light);
      this._mesh.add(light.target);
    }

    // Tail lights
    const tlMat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 1.5 });
    const tlGeo = new THREE.PlaneGeometry(0.35, 0.12);
    for (const tx of [-0.65, 0.65]) {
      const tl = new THREE.Mesh(tlGeo, tlMat);
      tl.rotation.y = Math.PI;
      tl.position.set(tx, 0.6, 2.11);
      this._mesh.add(tl);
    }

    this._mesh.position.set(0, 0, 0);
    this._scene.add(this._mesh);
  }

  update(dt) {
    const inp = this._input;

    // Acceleration
    const accelerating = inp.isUp();
    const braking = inp.isDown();
    this._isAccelerating = accelerating;

    // Nitro
    const nitroActive = inp.isNitro() && this._nitro > 0;
    const maxSpd = nitroActive ? this._maxSpeed * 1.6 : this._maxSpeed;

    if (accelerating) {
      const accel = this._acceleration * (1 - this._speed / maxSpd);
      this._speed += accel * dt * (nitroActive ? 2.2 : 1);
    }
    if (braking) {
      this._speed -= this._friction * 2.5 * dt;
    }
    if (!accelerating && !braking) {
      this._speed -= this._friction * 0.5 * dt;
    }

    // Idle speed (car slowly moves)
    const baseSpeed = 30;
    this._speed = Math.max(baseSpeed, Math.min(this._speed, maxSpd));

    // Nitro management
    if (nitroActive) {
      this._nitro -= dt * 0.35;
      this._nitro = Math.max(0, this._nitro);
      if (this._nitro <= 0) this._nitroRechargeDelay = 3;
    } else {
      if (this._nitroRechargeDelay > 0) {
        this._nitroRechargeDelay -= dt;
      } else {
        this._nitro = Math.min(1, this._nitro + dt * 0.18);
      }
    }

    // Steering
    if (inp.isLeft()) this._steerTarget = -1;
    else if (inp.isRight()) this._steerTarget = 1;
    else this._steerTarget = 0;

    this._steer += (this._steerTarget - this._steer) * Math.min(1, this._steerSpeed * dt);
    this._x += this._steer * (this._speed * 0.025) * dt;
    this._x = Math.max(-5.5, Math.min(5.5, this._x));

    // Body tilt
    const tiltTarget = this._steer * -0.12;
    this._tiltZ += (tiltTarget - this._tiltZ) * Math.min(1, 8 * dt);
    this._body.rotation.z = this._tiltZ;

    // Front wheel steer
    if (this._wheels[0]) {
      this._wheels[0].rotation.y = this._steer * 0.3;
      this._wheels[1].rotation.y = this._steer * 0.3;
    }

    // Wheel spin
    const spinSpeed = this._speed * 0.05;
    this._wheels.forEach(w => {
      w.rotation.x += spinSpeed * dt;
    });

    // Update position
    this._mesh.position.x = this._x;
    this._mesh.position.y = 0;
    this._mesh.position.z = 0;

    // Subtle yaw from steering
    this._mesh.rotation.y = this._steer * 0.06;
  }

  reset() {
    this._speed = 30;
    this._steer = 0;
    this._steerTarget = 0;
    this._x = 0;
    this._tiltZ = 0;
    this._nitro = 1;
    this._nitroRechargeDelay = 0;
    this._mesh.position.set(0, 0, 0);
    this._mesh.rotation.set(0, 0, 0);
  }

  get position() { return this._mesh.position; }
  get speed() { return this._speed; }
  get maxSpeed() { return this._maxSpeed; }
  get nitro() { return this._nitro; }
  get steer() { return this._steer; }
  get isAccelerating() { return this._isAccelerating; }

  getBoundingBox() {
    const box = new THREE.Box3();
    box.setFromCenterAndSize(
      new THREE.Vector3(this._mesh.position.x, 0.5, this._mesh.position.z),
      new THREE.Vector3(1.6, 1.2, 4.0)
    );
    return box;
  }
}
