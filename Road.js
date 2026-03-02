import * as THREE from 'three';

const ROAD_WIDTH = 12;
const ROAD_LENGTH = 100;
const SEGMENT_COUNT = 6; // seamless tiling

export class Road {
  constructor(scene) {
    this._scene = scene;
    this._segments = [];
    this._markings = [];
    this._totalZ = 0;

    this._roadMat = new THREE.MeshLambertMaterial({ color: 0x1a1a2e });
    this._shoulderMat = new THREE.MeshLambertMaterial({ color: 0x0e0e1a });
    this._markingMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this._edgeMat = new THREE.MeshBasicMaterial({ color: 0xff8800 });

    this._build();
  }

  _build() {
    for (let i = 0; i < SEGMENT_COUNT; i++) {
      this._createSegment(i * -ROAD_LENGTH);
    }
  }

  _createSegment(startZ) {
    const group = new THREE.Group();

    // Road surface
    const roadGeo = new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_LENGTH);
    const road = new THREE.Mesh(roadGeo, this._roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.z = startZ - ROAD_LENGTH / 2;
    road.receiveShadow = true;
    group.add(road);

    // Shoulders
    const shoulderGeo = new THREE.PlaneGeometry(3, ROAD_LENGTH);
    const leftShoulder = new THREE.Mesh(shoulderGeo, this._shoulderMat);
    leftShoulder.rotation.x = -Math.PI / 2;
    leftShoulder.position.set(-(ROAD_WIDTH / 2 + 1.5), -0.01, startZ - ROAD_LENGTH / 2);
    group.add(leftShoulder);

    const rightShoulder = leftShoulder.clone();
    rightShoulder.position.set(ROAD_WIDTH / 2 + 1.5, -0.01, startZ - ROAD_LENGTH / 2);
    group.add(rightShoulder);

    // Lane dividers (dashed)
    const dashCount = 16;
    const dashLength = 3;
    const gap = (ROAD_LENGTH / dashCount) - dashLength;
    const dashGeo = new THREE.PlaneGeometry(0.2, dashLength);

    for (let d = 0; d < dashCount; d++) {
      const zOffset = startZ - d * (dashLength + gap) - dashLength / 2;
      // 3 lane dividers
      for (let lane = -1; lane <= 1; lane += 1) {
        if (lane === 0) continue; // no center line for 4 lanes
        const xPos = lane * (ROAD_WIDTH / 4);
        const dash = new THREE.Mesh(dashGeo, this._markingMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(xPos, 0.005, zOffset);
        group.add(dash);
      }
    }

    // Solid edge lines
    const edgeGeo = new THREE.PlaneGeometry(0.15, ROAD_LENGTH);

    const leftEdge = new THREE.Mesh(edgeGeo, this._edgeMat);
    leftEdge.rotation.x = -Math.PI / 2;
    leftEdge.position.set(-ROAD_WIDTH / 2 + 0.1, 0.005, startZ - ROAD_LENGTH / 2);
    group.add(leftEdge);

    const rightEdge = leftEdge.clone();
    rightEdge.position.set(ROAD_WIDTH / 2 - 0.1, 0.005, startZ - ROAD_LENGTH / 2);
    group.add(rightEdge);

    this._scene.add(group);
    this._segments.push({ group, baseZ: startZ });
  }

  update(dt, playerSpeed) {
    const moveZ = playerSpeed * dt;
    this._totalZ += moveZ;

    this._segments.forEach(seg => {
      seg.group.position.z += moveZ;

      // Recycle when past camera
      if (seg.group.position.z > ROAD_LENGTH) {
        seg.group.position.z -= SEGMENT_COUNT * ROAD_LENGTH;
      }
    });
  }

  reset() {
    this._totalZ = 0;
    this._segments.forEach((seg, i) => {
      seg.group.position.set(0, 0, 0);
    });
  }
}
