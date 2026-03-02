import * as THREE from 'three';

const MAX_PARTICLES = 2000;

class Particle {
  constructor() {
    this.active = false;
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.life = 0;
    this.maxLife = 1;
    this.size = 1;
    this.color = new THREE.Color();
    this.type = 'smoke'; // 'smoke' | 'explosion' | 'streak'
  }
}

export class ParticleSystem {
  constructor(scene) {
    this._scene = scene;
    this._particles = [];
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this._particles.push(new Particle());
    }
    this._freeIndex = 0;

    this._buildMesh();
  }

  _buildMesh() {
    this._positions = new Float32Array(MAX_PARTICLES * 3);
    this._colors = new Float32Array(MAX_PARTICLES * 3);
    this._sizes = new Float32Array(MAX_PARTICLES);

    this._geometry = new THREE.BufferGeometry();
    this._geometry.setAttribute('position', new THREE.BufferAttribute(this._positions, 3));
    this._geometry.setAttribute('color', new THREE.BufferAttribute(this._colors, 3));
    this._geometry.setAttribute('size', new THREE.BufferAttribute(this._sizes, 1));

    this._material = new THREE.ShaderMaterial({
      uniforms: {},
      vertexShader: `
        attribute float size;
        attribute vec3 color;
        varying vec3 vColor;
        void main() {
          vColor = color;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * (300.0 / -mvPos.z);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float alpha = 1.0 - smoothstep(0.2, 0.5, d);
          gl_FragColor = vec4(vColor, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
    });

    this._points = new THREE.Points(this._geometry, this._material);
    this._scene.add(this._points);
  }

  _acquire() {
    // Find an inactive particle
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const idx = (this._freeIndex + i) % MAX_PARTICLES;
      if (!this._particles[idx].active) {
        this._freeIndex = (idx + 1) % MAX_PARTICLES;
        return this._particles[idx];
      }
    }
    return null;
  }

  spawnTireSmoke(pos) {
    for (let i = 0; i < 3; i++) {
      const p = this._acquire();
      if (!p) return;
      p.active = true;
      p.type = 'smoke';
      p.position.set(pos.x + (Math.random() - 0.5) * 2, 0.2, pos.z + 1.5 + Math.random() * 0.5);
      p.velocity.set(
        (Math.random() - 0.5) * 2,
        0.5 + Math.random() * 1.5,
        1 + Math.random() * 2
      );
      p.life = 1;
      p.maxLife = 0.6 + Math.random() * 0.4;
      p.size = 2 + Math.random() * 3;
      p.color.set(0.7, 0.7, 0.7);
    }
  }

  spawnExplosion(pos) {
    // Large sparks
    for (let i = 0; i < 80; i++) {
      const p = this._acquire();
      if (!p) return;
      p.active = true;
      p.type = 'explosion';
      p.position.copy(pos).add(new THREE.Vector3(0, 0.5, 0));
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 12;
      p.velocity.set(
        Math.cos(angle) * speed,
        (1 + Math.random() * 5),
        Math.sin(angle) * speed * 0.5
      );
      p.life = 1;
      p.maxLife = 0.5 + Math.random() * 1.0;
      p.size = 1.5 + Math.random() * 4;
      // Orange-yellow fire colors
      const t = Math.random();
      p.color.setRGB(1.0, 0.3 + t * 0.6, t * 0.1);
    }

    // Smoke after explosion
    for (let i = 0; i < 20; i++) {
      const p = this._acquire();
      if (!p) return;
      p.active = true;
      p.type = 'smoke';
      p.position.copy(pos).add(new THREE.Vector3(
        (Math.random() - 0.5) * 3, 0.5, (Math.random() - 0.5) * 2
      ));
      p.velocity.set((Math.random() - 0.5) * 2, 1 + Math.random() * 3, (Math.random() - 0.5) * 1.5);
      p.life = 1;
      p.maxLife = 1.5 + Math.random() * 1.0;
      p.size = 5 + Math.random() * 8;
      const g = 0.15 + Math.random() * 0.2;
      p.color.setRGB(g, g, g);
    }
  }

  spawnSpeedStreak(pos, speed) {
    if (Math.random() > 0.3) return;
    const p = this._acquire();
    if (!p) return;
    p.active = true;
    p.type = 'streak';
    const xOff = (Math.random() - 0.5) * 16;
    p.position.set(pos.x + xOff, 0.5 + Math.random() * 3, pos.z - 5 - Math.random() * 10);
    p.velocity.set(0, 0, (speed * 0.3) * (0.5 + Math.random()));
    p.life = 1;
    p.maxLife = 0.15 + Math.random() * 0.15;
    p.size = 0.5 + Math.random() * 1;
    const intensity = 0.4 + Math.random() * 0.6;
    p.color.setRGB(intensity * 0.5, intensity * 0.8, intensity);
  }

  update(dt) {
    let pi = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this._particles[i];
      if (!p.active) {
        // Hide
        this._positions[pi * 3] = 0;
        this._positions[pi * 3 + 1] = -1000;
        this._positions[pi * 3 + 2] = 0;
        this._sizes[pi] = 0;
        pi++;
        continue;
      }

      p.life -= dt / p.maxLife;
      if (p.life <= 0) {
        p.active = false;
        this._sizes[pi] = 0;
        pi++;
        continue;
      }

      // Move
      p.position.addScaledVector(p.velocity, dt);

      // Gravity for explosion particles
      if (p.type === 'explosion') {
        p.velocity.y -= 9.8 * dt;
      } else if (p.type === 'smoke') {
        // Expand and rise
        p.velocity.y *= (1 - dt * 0.5);
        p.size += dt * 3;
      }

      const lifeT = p.life;
      const alpha = p.type === 'streak' ? lifeT : lifeT * lifeT;

      this._positions[pi * 3]     = p.position.x;
      this._positions[pi * 3 + 1] = p.position.y;
      this._positions[pi * 3 + 2] = p.position.z;
      this._colors[pi * 3]     = p.color.r * alpha;
      this._colors[pi * 3 + 1] = p.color.g * alpha;
      this._colors[pi * 3 + 2] = p.color.b * alpha;
      this._sizes[pi] = p.size * alpha;
      pi++;
    }

    this._geometry.attributes.position.needsUpdate = true;
    this._geometry.attributes.color.needsUpdate = true;
    this._geometry.attributes.size.needsUpdate = true;
  }

  reset() {
    this._particles.forEach(p => { p.active = false; });
  }
}
