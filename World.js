import * as THREE from 'three';

export class World {
  constructor(scene) {
    this._scene = scene;
    this._props = [];
    this._propPool = [];
    this._spawnTimer = 0;
    this._skyUniforms = null;
    this._timeOfDay = 0;

    this._build();
  }

  _build() {
    this._buildLights();
    this._buildSky();
    this._buildGroundPlane();
    this._buildInitialProps();
  }

  _buildLights() {
    // Ambient
    this._ambient = new THREE.AmbientLight(0x1a1a3a, 0.6);
    this._scene.add(this._ambient);

    // Sun directional
    this._sun = new THREE.DirectionalLight(0xfff5e0, 1.4);
    this._sun.position.set(30, 80, -60);
    this._sun.castShadow = true;
    this._sun.shadow.mapSize.set(2048, 2048);
    this._sun.shadow.camera.near = 1;
    this._sun.shadow.camera.far = 400;
    this._sun.shadow.camera.left = -80;
    this._sun.shadow.camera.right = 80;
    this._sun.shadow.camera.top = 80;
    this._sun.shadow.camera.bottom = -80;
    this._sun.shadow.bias = -0.001;
    this._scene.add(this._sun);

    // Rim / fill light
    this._fillLight = new THREE.DirectionalLight(0x4466ff, 0.3);
    this._fillLight.position.set(-20, 10, 20);
    this._scene.add(this._fillLight);
  }

  _buildSky() {
    // Large sphere with gradient shader
    const geo = new THREE.SphereGeometry(500, 32, 16);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTopColor: { value: new THREE.Color(0x050520) },
        uHorizonColor: { value: new THREE.Color(0x1a0a30) },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform float uTime;
        varying vec3 vPos;
        void main() {
          float t = clamp((vPos.y + 100.0) / 600.0, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uTopColor, pow(t, 0.6));
          // subtle star twinkle
          float star = step(0.998, fract(sin(dot(vPos.xy, vec2(12.9898,78.233))) * 43758.5453));
          col += star * 0.5 * (0.7 + 0.3 * sin(uTime * 3.0 + vPos.z));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this._skyMesh = new THREE.Mesh(geo, mat);
    this._skyUniforms = mat.uniforms;
    this._scene.add(this._skyMesh);
  }

  _buildGroundPlane() {
    // Side terrain (not the road itself)
    const geo = new THREE.PlaneGeometry(500, 2000);
    const mat = new THREE.MeshLambertMaterial({ color: 0x0d1a0d });
    const leftGround = new THREE.Mesh(geo, mat);
    leftGround.rotation.x = -Math.PI / 2;
    leftGround.position.set(-260, -0.05, -800);
    leftGround.receiveShadow = true;
    this._scene.add(leftGround);

    const rightGround = leftGround.clone();
    rightGround.position.set(260, -0.05, -800);
    this._scene.add(rightGround);
  }

  _buildInitialProps() {
    // Pre-create a pool of roadside trees and lights
    for (let i = 0; i < 30; i++) {
      const prop = this._createProp();
      this._propPool.push(prop);
    }

    // Place initial set
    for (let z = -20; z > -280; z -= 18) {
      this._placePropAtZ(z);
    }
  }

  _createProp() {
    const group = new THREE.Group();

    const type = Math.random() < 0.6 ? 'tree' : 'light';

    if (type === 'tree') {
      // Simple stylized tree
      const trunkGeo = new THREE.CylinderGeometry(0.15, 0.25, 2.5, 6);
      const trunkMat = new THREE.MeshLambertMaterial({ color: 0x3d2b1a });
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 1.25;
      trunk.castShadow = true;
      group.add(trunk);

      const foliageGeo = new THREE.ConeGeometry(1.5, 4, 7);
      const foliageMat = new THREE.MeshLambertMaterial({ color: 0x0d3d1a });
      const foliage = new THREE.Mesh(foliageGeo, foliageMat);
      foliage.position.y = 5;
      foliage.castShadow = true;
      group.add(foliage);

      const foliage2 = foliage.clone();
      foliage2.position.y = 6.5;
      foliage2.scale.setScalar(0.7);
      group.add(foliage2);

      group.userData.type = 'tree';
    } else {
      // Street light pole
      const poleGeo = new THREE.CylinderGeometry(0.08, 0.1, 7, 6);
      const poleMat = new THREE.MeshLambertMaterial({ color: 0x334455 });
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 3.5;
      pole.castShadow = true;
      group.add(pole);

      const armGeo = new THREE.CylinderGeometry(0.05, 0.05, 2.5, 4);
      const arm = new THREE.Mesh(armGeo, poleMat);
      arm.rotation.z = Math.PI / 2;
      arm.position.set(1.0, 7.1, 0);
      group.add(arm);

      const lampGeo = new THREE.BoxGeometry(0.5, 0.25, 0.5);
      const lampMat = new THREE.MeshStandardMaterial({ color: 0xffee88, emissive: 0xffdd44, emissiveIntensity: 1 });
      const lamp = new THREE.Mesh(lampGeo, lampMat);
      lamp.position.set(1.25, 6.95, 0);
      group.add(lamp);

      // Point light
      const ptLight = new THREE.PointLight(0xffdd88, 0.8, 20);
      ptLight.position.set(1.25, 6.5, 0);
      group.add(ptLight);

      group.userData.type = 'streetlight';
    }

    group.visible = false;
    this._scene.add(group);
    return group;
  }

  _placePropAtZ(z) {
    const prop = this._propPool.find(p => !p.visible);
    if (!prop) return;

    const side = Math.random() < 0.5 ? -1 : 1;
    const xOffset = side * (8 + Math.random() * 6);
    const scale = 0.8 + Math.random() * 0.6;

    prop.position.set(xOffset, 0, z);
    prop.scale.setScalar(scale);
    prop.rotation.y = Math.random() * Math.PI * 2;
    prop.visible = true;
    this._props.push(prop);
  }

  update(dt, playerSpeed) {
    this._timeOfDay += dt * 0.008;
    this._updateSky();

    // Move props
    const moveZ = playerSpeed * dt;
    for (let i = this._props.length - 1; i >= 0; i--) {
      const prop = this._props[i];
      prop.position.z += moveZ;
      if (prop.position.z > 20) {
        prop.visible = false;
        this._props.splice(i, 1);
        this._placePropAtZ(-260 - Math.random() * 40);
      }
    }

    // Move sky with camera (infinite sky)
    if (this._skyMesh) {
      this._skyUniforms.uTime.value += dt;
    }
  }

  _updateSky() {
    const t = (Math.sin(this._timeOfDay) + 1) * 0.5; // 0-1 cycle
    const topColor = new THREE.Color().lerpColors(
      new THREE.Color(0x000015),
      new THREE.Color(0x0a0a40),
      t * 0.4
    );
    const horizColor = new THREE.Color().lerpColors(
      new THREE.Color(0x100530),
      new THREE.Color(0x301060),
      t * 0.5
    );
    this._skyUniforms.uTopColor.value.copy(topColor);
    this._skyUniforms.uHorizonColor.value.copy(horizColor);

    // Adjust sun color / intensity for time of day
    const sunIntensity = 0.8 + t * 0.8;
    this._sun.intensity = sunIntensity;
    this._ambient.intensity = 0.4 + t * 0.3;
  }

  reset() {
    this._timeOfDay = 0;
  }
}
