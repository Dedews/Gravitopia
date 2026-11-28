/* Gravitopia — voxel shards and sparkle particles. */
(function () {
  const GV = (window.GV = window.GV || {});

  const MAX = 220;

  class Effects {
    constructor(scene) {
      this.particles = [];
      const geo = new THREE.BoxGeometry(1, 1, 1);
      const mat = new THREE.MeshLambertMaterial({ vertexColors: false, color: 0xffffff });
      this.mesh = new THREE.InstancedMesh(geo, mat, MAX);
      this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.mesh.frustumCulled = false;
      this.mesh.castShadow = false;
      this.mesh.receiveShadow = false;
      this.dummy = new THREE.Object3D();
      this.colours = new THREE.Color();
      this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
      this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.mesh.instanceColor.needsUpdate = true;
      for (let i = 0; i < MAX; i++) {
        this.dummy.position.set(0, -999, 0);
        this.dummy.scale.setScalar(0.0001);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
      }
      scene.add(this.mesh);
      this.gravityDir = new THREE.Vector3(0, -1, 0);
    }

    burst(pos, colour, count, gravityDir, spread, speed) {
      const n = count || 12;
      const c = new THREE.Color(colour || 0xffffff);
      for (let i = 0; i < n; i++) {
        if (this.particles.length >= MAX) this.particles.shift();
        const s = spread === undefined ? 0.22 : spread;
        const v = speed === undefined ? 3.4 : speed;
        this.particles.push({
          x: pos.x + (Math.random() - 0.5) * s,
          y: pos.y + (Math.random() - 0.5) * s,
          z: pos.z + (Math.random() - 0.5) * s,
          vx: (Math.random() - 0.5) * v,
          vy: (Math.random() - 0.5) * v + 1.2,
          vz: (Math.random() - 0.5) * v,
          life: 0.5 + Math.random() * 0.55,
          maxLife: 1.05,
          size: 0.06 + Math.random() * 0.12,
          r: c.r * (0.75 + Math.random() * 0.35),
          g: c.g * (0.75 + Math.random() * 0.35),
          b: c.b * (0.75 + Math.random() * 0.35)
        });
      }
      this.gravityDir.copy(gravityDir || new THREE.Vector3(0, -1, 0));
    }

    flipBurst(pos, upward) {
      const colour = new THREE.Color(upward ? 0x8ffbe4 : 0xffd39c);
      for (let ring = 0; ring < 2; ring++) {
        for (let i = 0; i < 14; i++) {
          if (this.particles.length >= MAX) this.particles.shift();
          const a = (i / 14) * Math.PI * 2 + ring * 0.2;
          this.particles.push({
            x: pos.x + Math.cos(a) * 0.7,
            y: pos.y,
            z: pos.z + Math.sin(a) * 0.7,
            vx: Math.cos(a) * 3.3,
            vy: (ring === 0 ? 1.6 : -1.6) + (Math.random() - 0.5),
            vz: Math.sin(a) * 3.3,
            life: 0.6 + Math.random() * 0.3,
            maxLife: 0.9,
            size: 0.07 + Math.random() * 0.08,
            r: colour.r, g: colour.g, b: colour.b
          });
        }
      }
    }

    update(dt) {
      const gx = this.gravityDir.x * 12, gy = this.gravityDir.y * 12, gz = this.gravityDir.z * 12;
      let n = 0;
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) { this.particles.splice(i, 1); continue; }
        p.vx += gx * dt;
        p.vy += gy * dt;
        p.vz += gz * dt;
        p.vx *= 1 - dt * 0.8;
        p.vz *= 1 - dt * 0.8;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
      }
      for (let i = 0; i < MAX; i++) {
        const p = this.particles[i];
        if (!p) {
          this.dummy.position.set(0, -999, 0);
          this.dummy.scale.setScalar(0.0001);
        } else {
          const k = Math.min(1, p.life * 2.4);
          this.dummy.position.set(p.x, p.y, p.z);
          this.dummy.rotation.set(p.x * 3 + p.life * 4, p.y * 2, p.z * 3);
          this.dummy.scale.setScalar(p.size * k);
          this.colours.setRGB(p.r, p.g, p.b);
          this.mesh.setColorAt(i, this.colours);
        }
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
  }

  GV.Effects = Effects;
})();
