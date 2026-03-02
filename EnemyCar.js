import * as THREE from 'three';

const ENEMY_COLORS = [0x2244ff, 0x22bb44, 0xffcc00, 0xcc22cc, 0x00cccc, 0xffffff];
const SPAWN_Z = -130;
const DESPAWN_Z = 15;

let _sharedBodyGeo = null;
let _sharedCabinGeo = null;
let _sharedWheelGeo = null;

function getSharedGeos() {
  if (!_sharedBodyGeo) {
    _sharedBodyGeo = new THREE.BoxGeometry(1.8, 0.65, 4.0);
    _sharedCabinGeo = new THREE.BoxGeometry(1.4, 0.55, 2.0);
    _sharedWheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.26, 8);
  }
  return { body: _sharedBodyGeo, cabin: _sharedCabinGeo, wheel: _sharedWheelGeo };
}

export class EnemyCar {
  constructor(scene) {
    this._scene = scene;
    this._mesh = null;
    this._speed = 60;
    this._lane = 0;
    this._active = false;

    this._build();
  }

  _build() {
    const { body, cabin, wheel } = getSharedGeos();
    this._mesh = new THREE.Group();

    const colorIndex = Math.floor(Math.random() * ENEMY_COLORS.length);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: ENEMY_COLORS[colorIndex],
      metalness: 0.4,
      roughness: 0.4,
    });

    const bodyMesh = new THREE.Mesh(body, bodyMat);
    bodyMesh.position.y = 0.55;
    bodyMesh.castShadow = true;
    this._mesh.add(bodyMesh);

    const cabinMat = new THREE.MeshStandardMaterial({ color: 0x111122, metalness: 0.2, roughness: 0.6 });
    const cabinMesh = new THREE.Mesh(cabin, cabinMat);
    cabinMesh.position.set(0, 1.1, 0.1);
    this._mesh.add(cabinMesh);

    // Wheels
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
    const wheelPositions = [
      [-1.0, 0.3, -1.2], [1.0, 0.3, -1.2],
      [-1.0, 0.3,  1.2], [1.0, 0.3,  1.2],
    ];
    this._wheelMeshes = wheelPositions.map(([x, y, z]) => {
      const wm = new THREE.Mesh(wheel, wheelMat);
      wm.rotation.z = Math.PI / 2;
      wm.position.set(x, y, z);
      this._mesh.add(wm);
      return wm;
    });

    // Tail lights
    const tlMat = new THREE.MeshStandardMaterial({ color: 0xff2200, emissive: 0xff2200, emissiveIntensity: 1.5 });
    const tlGeo = new THREE.PlaneGeometry(0.3, 0.1);
    for (const tx of [-0.6, 0.6]) {
      const tl = new THREE.Mesh(tlGeo, tlMat);
      tl.rotation.y = Math.PI;
      tl.position.set(tx, 0.55, 2.05);
      this._mesh.add(tl);
    }

    this._mesh.visible = false;
  }

  spawnAhead(lane, playerSpeed, difficulty) {
    const geos = getSharedGeos();
    // Randomize color
    const colorIndex = Math.floor(Math.random() * ENEMY_COLORS.length);
    const bodyMesh = this._mesh.children[0];
    bodyMesh.material = new THREE.MeshStandardMaterial({
      color: ENEMY_COLORS[colorIndex],
      metalness: 0.4,
      roughness: 0.4,
    });

    this._lane = lane;
    const baseEnemySpeed = 40 + Math.random() * 40 * difficulty;
    this._speed = baseEnemySpeed;

    this._mesh.position.set(lane, 0, SPAWN_Z);
    this._active = true;
  }

  addToScene() {
    this._mesh.visible = true;
  }

  removeFromScene() {
    this._mesh.visible = false;
    this._active = false;
  }

  reset() {
    this._active = false;
    this._mesh.visible = false;
    this._mesh.position.set(0, 0, SPAWN_Z);
  }

  update(dt, playerSpeed, difficulty) {
    if (!this._active) return;
    // Relative movement: enemy moves toward camera based on speed difference
    const relativeSpeed = playerSpeed - this._speed;
    this._mesh.position.z += relativeSpeed * dt;

    // Wheel spin
    const spinSpeed = this._speed * 0.05;
    this._wheelMeshes.forEach(w => {
      w.rotation.x += spinSpeed * dt;
    });
  }

  isOffScreen() {
    return this._mesh.position.z > DESPAWN_Z;
  }

  getBoundingBox() {
    const box = new THREE.Box3();
    box.setFromCenterAndSize(
      new THREE.Vector3(this._mesh.position.x, 0.5, this._mesh.position.z),
      new THREE.Vector3(1.6, 1.2, 3.8)
    );
    return box;
  }

  get position() { return this._mesh.position; }
  get active() { return this._active; }
}
