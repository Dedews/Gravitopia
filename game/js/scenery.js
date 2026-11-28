/* Gravitopia — decorative scenery: swaying flowers, bridge ropes and floating hearts. */
(function () {
  const GV = (window.GV = window.GV || {});

  function glowTexture(size, inner, mid, outer) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, inner);
    g.addColorStop(0.45, mid);
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const HEART_PIXELS = [
    '0110110',
    '1111111',
    '1111111',
    '0111110',
    '0011100',
    '0001000'
  ];
  const HEART_COLS = 7;
  const HEART_ROWS = 6;
  const HEART_CELL = 0.14;

  class Pickups {
    constructor(scene) {
      this.scene = scene;
      this.group = new THREE.Group();
      this.group.name = 'hearts';
      scene.add(this.group);
      this.items = [];
      this.heartGeo = new THREE.BoxGeometry(HEART_CELL, HEART_CELL, HEART_CELL);
      this.heartMat = new THREE.MeshLambertMaterial({
        color: 0xff87a3, emissive: 0xff4f78, emissiveIntensity: 0.55
      });
      this.heartTexture = glowTexture(96, 'rgba(255,210,222,0.55)', 'rgba(255,125,151,0.32)', 'rgba(255,125,151,0)');
      this.heartCells = [];
      for (let row = 0; row < HEART_ROWS; row++) {
        for (let col = 0; col < HEART_COLS; col++) {
          if (HEART_PIXELS[row][col] === '1') {
            this.heartCells.push({
              x: (col - (HEART_COLS - 1) / 2) * HEART_CELL,
              y: (HEART_ROWS - 1 - row) * HEART_CELL + HEART_CELL * 0.5
            });
          }
        }
      }
    }

    spawn(x, y, z) {
      const holder = new THREE.Group();
      holder.position.set(x, y, z);
      const mesh = new THREE.InstancedMesh(this.heartGeo, this.heartMat, this.heartCells.length);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < this.heartCells.length; i++) {
        const cell = this.heartCells[i];
        dummy.position.set(cell.x, cell.y, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.frustumCulled = false;
      holder.add(mesh);

      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.heartTexture, color: 0xffb3c4, transparent: true, opacity: 0.5,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      }));
      halo.position.set(0, 0.4, 0);
      halo.scale.set(1.6, 1.6, 1);
      holder.add(halo);

      this.group.add(holder);
      this.items.push({
        holder, halo, baseY: y, x, z,
        phase: Math.random() * Math.PI * 2
      });
      return holder;
    }

    update(dt, time, player, canHeal) {
      let healed = 0;
      for (let i = this.items.length - 1; i >= 0; i--) {
        const it = this.items[i];
        it.holder.position.y = it.baseY + Math.sin(time * 2.1 + it.phase) * 0.13;
        it.holder.rotation.y += dt * 1.15;
        it.halo.material.opacity = 0.5 + Math.sin(time * 3 + it.phase) * 0.16;
        if (canHeal) {
          const dx = player.pos.x - it.x;
          const dy = player.pos.y - (it.baseY + 0.45);
          const dz = player.pos.z - it.z;
          if (dx * dx + dz * dz < 1.2 && Math.abs(dy) < 1.9) {
            this.group.remove(it.holder);
            it.halo.material.dispose();
            this.items.splice(i, 1);
            healed++;
          }
        }
      }
      return healed;
    }

    clear() {
      for (const it of this.items) it.halo.material.dispose();
      this.items.length = 0;
      this.group.clear();
    }

    dispose() {
      this.clear();
      this.scene.remove(this.group);
      this.heartGeo.dispose();
      this.heartMat.dispose();
      this.heartTexture.dispose();
    }
  }

  class Scenery {
    constructor(scene, gen) {
      this.scene = scene;
      this.group = new THREE.Group();
      this.group.name = 'scenery';
      scene.add(this.group);
      this.flowerTime = 0;
      this.buildFlowers(gen.flowers || []);
      this.buildBridgeDecor(gen.bridges || []);
    }

    buildFlowers(flowers) {
      this.flowers = flowers;
      if (!flowers.length) return;

      const stemGeo = new THREE.BoxGeometry(0.07, 0.5, 0.07);
      const petalGeo = new THREE.BoxGeometry(0.2, 0.09, 0.2);
      const centreGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
      this.flowerMats = {
        stem: new THREE.MeshLambertMaterial({ color: 0x6fbf7c }),
        petal: new THREE.MeshLambertMaterial({ color: 0xffffff }),
        centre: new THREE.MeshLambertMaterial({ color: 0xffdf8a, emissive: 0x6a4b11, emissiveIntensity: 0.25 })
      };
      this.stemGeo = stemGeo;
      this.petalGeo = petalGeo;
      this.centreGeo = centreGeo;

      this.stems = new THREE.InstancedMesh(stemGeo, this.flowerMats.stem, flowers.length);
      this.petals = new THREE.InstancedMesh(petalGeo, this.flowerMats.petal, flowers.length * 4);
      this.centres = new THREE.InstancedMesh(centreGeo, this.flowerMats.centre, flowers.length);
      this.stems.frustumCulled = false;
      this.petals.frustumCulled = false;
      this.centres.frustumCulled = false;
      this.group.add(this.stems, this.petals, this.centres);

      const colour = new THREE.Color();
      for (let i = 0; i < flowers.length; i++) {
        colour.set(flowers[i].colour);
        for (let p = 0; p < 4; p++) this.petals.setColorAt(i * 4 + p, colour);
      }
      if (this.petals.instanceColor) this.petals.instanceColor.needsUpdate = true;

      this._flowerBase = new THREE.Matrix4();
      this._flowerLocal = new THREE.Matrix4();
      this._flowerOut = new THREE.Matrix4();
      this._flowerQuat = new THREE.Quaternion();
      this._flowerEuler = new THREE.Euler();
      this._flowerPos = new THREE.Vector3();
      this._flowerScale = new THREE.Vector3();
      this._petalOffsets = [
        [0.19, 0.5, 0], [-0.19, 0.5, 0], [0, 0.5, 0.19], [0, 0.5, -0.19]
      ];
      this.updateFlowers(0);
    }

    updateFlowers(time) {
      if (!this.flowers || !this.flowers.length) return;
      const base = this._flowerBase, local = this._flowerLocal, out = this._flowerOut;
      const q = this._flowerQuat, e = this._flowerEuler;
      const pos = this._flowerPos, scl = this._flowerScale;
      for (let i = 0; i < this.flowers.length; i++) {
        const f = this.flowers[i];
        const swayX = Math.sin(time * 1.35 + f.phase) * 0.15;
        const swayZ = Math.cos(time * 1.08 + f.phase * 1.7) * 0.13;
        e.set(swayX, 0, swayZ);
        q.setFromEuler(e);
        pos.set(f.x + 0.5, f.y, f.z + 0.5);
        scl.setScalar(f.scale);
        base.compose(pos, q, scl);

        local.makeTranslation(0, 0.25, 0);
        out.multiplyMatrices(base, local);
        this.stems.setMatrixAt(i, out);

        local.makeTranslation(0, 0.5, 0);
        out.multiplyMatrices(base, local);
        this.centres.setMatrixAt(i, out);

        for (let p = 0; p < 4; p++) {
          const o = this._petalOffsets[p];
          local.makeTranslation(o[0], o[1], o[2]);
          out.multiplyMatrices(base, local);
          this.petals.setMatrixAt(i * 4 + p, out);
        }
      }
      this.stems.instanceMatrix.needsUpdate = true;
      this.centres.instanceMatrix.needsUpdate = true;
      this.petals.instanceMatrix.needsUpdate = true;
    }

    buildBridgeDecor(bridges) {
      const ropes = [];
      const posts = [];
      for (const b of bridges) {
        for (const r of b.ropes || []) ropes.push(r);
        for (const p of b.posts || []) posts.push(p);
      }
      if (ropes.length) {
        this.ropeMat = new THREE.MeshLambertMaterial({ color: 0x87664a });
        this.ropeMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), this.ropeMat, ropes.length);
        const dummy = new THREE.Object3D();
        const a = new THREE.Vector3(), b = new THREE.Vector3(), dir = new THREE.Vector3();
        const q = new THREE.Quaternion();
        const Z = new THREE.Vector3(0, 0, 1);
        for (let i = 0; i < ropes.length; i++) {
          const seg = ropes[i];
          a.set(seg.a[0], seg.a[1], seg.a[2]);
          b.set(seg.b[0], seg.b[1], seg.b[2]);
          dir.subVectors(b, a);
          const len = dir.length();
          dir.normalize();
          q.setFromUnitVectors(Z, dir);
          dummy.position.copy(a).addScaledVector(dir, len / 2);
          dummy.quaternion.copy(q);
          dummy.scale.set(0.055, 0.055, len + 0.02);
          dummy.updateMatrix();
          this.ropeMesh.setMatrixAt(i, dummy.matrix);
        }
        this.ropeMesh.instanceMatrix.needsUpdate = true;
        this.ropeMesh.frustumCulled = false;
        this.group.add(this.ropeMesh);
      }
      if (posts.length) {
        this.postMat = new THREE.MeshLambertMaterial({ color: 0x9a724e });
        this.postMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.13, 1.2, 0.13), this.postMat, posts.length);
        const dummy = new THREE.Object3D();
        for (let i = 0; i < posts.length; i++) {
          const p = posts[i];
          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          this.postMesh.setMatrixAt(i, dummy.matrix);
        }
        this.postMesh.instanceMatrix.needsUpdate = true;
        this.postMesh.frustumCulled = false;
        this.group.add(this.postMesh);
      }
    }

    update(dt, time) {
      this.updateFlowers(time);
    }

    dispose() {
      this.group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
      if (this.flowerMats) for (const k in this.flowerMats) this.flowerMats[k].dispose();
      if (this.ropeMat) this.ropeMat.dispose();
      if (this.postMat) this.postMat.dispose();
      this.scene.remove(this.group);
    }
  }

  GV.Scenery = Scenery;
  GV.Pickups = Pickups;
})();
