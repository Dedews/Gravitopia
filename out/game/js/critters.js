/* Gravitopia — ambient rabbits, the hint dog and its bark cues. All built from voxel cubes. */
(function () {
  const GV = (window.GV = window.GV || {});

  const TMP = new THREE.Vector3();

  const matCache = new Map();
  function mat(colour) {
    let m = matCache.get(colour);
    if (!m) {
      m = new THREE.MeshLambertMaterial({ color: colour });
      matCache.set(colour, m);
    }
    return m;
  }

  function cube(parent, colour, w, h, d, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(colour));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  function disposeGroup(root, disposeMats) {
    root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
    if (disposeMats) {
      root.traverse((o) => {
        if (o.material && !Array.isArray(o.material)) o.material.dispose();
      });
    }
  }

  function ringTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    ctx.strokeStyle = 'rgba(255,244,205,1)';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.arc(64, 64, 46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,210,120,0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(64, 64, 52, 0, Math.PI * 2);
    ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function bangTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    g.addColorStop(0, 'rgba(255,252,236,1)');
    g.addColorStop(0.6, 'rgba(255,226,143,1)');
    g.addColorStop(1, 'rgba(255,196,92,0.9)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(64, 64, 50, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(110,78,28,0.85)';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#5a4520';
    ctx.font = 'bold 82px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 64, 68);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  class Critters {
    constructor(scene, world, gen) {
      this.scene = scene;
      this.world = world;
      this.gen = gen;
      this.rabbits = [];
      this.dogLegs = [];
      this.time = 0;
      this.dogWalk = 0;
      this.dogY = 0;
      this.hintTime = 0;
      this.hintAge = 0;
      this.hintTarget = null;
      this.group = new THREE.Group();
      this.group.name = 'critters';
      scene.add(this.group);

      this.spawnRabbits(gen.islands);
      this.buildDog();
      this.buildHintCues();
    }

    spawnRabbits(islands) {
      const wanted = 5;
      const pool = [];
      const order = [0, 3, 5, 7, 9, 2, 4, 6, 8, 10, 11, 1];
      for (const idx of order) if (islands[idx]) pool.push(islands[idx]);
      if (pool.length < wanted) pool.push(...islands);

      for (let n = 0; n < wanted; n++) {
        const meta = pool[n % pool.length];
        let spot = null;
        for (let attempt = 0; attempt < 60 && !spot; attempt++) {
          const a = Math.random() * Math.PI * 2;
          const rr = 0.15 + Math.random() * 0.65;
          const x = Math.floor(meta.cx + Math.cos(a) * meta.rx * rr);
          const z = Math.floor(meta.cz + Math.sin(a) * meta.rz * rr);
          const top = meta.topMap.get(x + ',' + z);
          if (top === undefined) continue;
          const surface = this.surfaceAt(meta, x, z);
          if (surface === null) continue;
          if (this.world.isSolid(x, surface + 1, z) || this.world.isSolid(x, surface + 2, z)) continue;
          spot = { x: x + 0.5, y: surface + 1, z: z + 0.5, meta };
        }
        if (!spot) continue;
        const group = this.buildRabbit();
        group.position.set(spot.x, spot.y, spot.z);
        group.rotation.y = Math.random() * Math.PI * 2;
        this.group.add(group);
        this.rabbits.push({
          group, meta,
          x: spot.x, y: spot.y, z: spot.z,
          state: 'idle',
          timer: 0.4 + Math.random() * 1.8,
          hopT: 0, hopDur: 1,
          from: new THREE.Vector3(spot.x, spot.y, spot.z),
          to: new THREE.Vector3(spot.x, spot.y, spot.z),
          phase: Math.random() * Math.PI * 2,
          ears: group.userData.ears || []
        });
      }
    }

    surfaceAt(meta, x, z) {
      const top = meta.topMap.get(x + ',' + z);
      if (top === undefined) return null;
      let surface = top;
      for (let y = top + 1; y <= top + 3; y++) {
        if (this.world.isSolid(x, y, z)) surface = y;
      }
      return surface;
    }

    buildRabbit() {
      const g = new THREE.Group();
      const fur = 0xf4ecdd;
      const shade = 0xe3d5c0;
      const ear = 0xd8a97a;
      cube(g, fur, 0.46, 0.36, 0.6, 0, 0.33, -0.02);
      cube(g, shade, 0.36, 0.12, 0.5, 0, 0.2, -0.04);
      cube(g, fur, 0.34, 0.32, 0.32, 0, 0.56, 0.26);
      cube(g, 0xfffaf0, 0.2, 0.14, 0.14, 0, 0.5, 0.44);
      cube(g, 0xd98b9c, 0.07, 0.05, 0.03, 0, 0.55, 0.51);
      cube(g, 0x33304a, 0.055, 0.07, 0.03, -0.11, 0.62, 0.42);
      cube(g, 0x33304a, 0.055, 0.07, 0.03, 0.11, 0.62, 0.42);
      const ears = [];
      for (const side of [-1, 1]) {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.1, 0.7, 0.26);
        pivot.rotation.z = side * 0.1;
        pivot.rotation.x = -0.08;
        cube(pivot, fur, 0.09, 0.34, 0.07, 0, 0.17, 0);
        cube(pivot, 0xe7b9c7, 0.045, 0.24, 0.045, 0, 0.18, 0.02);
        g.add(pivot);
        ears.push(pivot);
      }
      cube(g, 0xffffff, 0.16, 0.16, 0.16, 0, 0.36, -0.36);
      g.userData.ears = ears;
      return g;
    }

    buildDog() {
      const g = new THREE.Group();
      this.dog = g;
      g.position.set(0, 24, 0);
      const fur = 0xf1dfbf;
      const tan = 0xd8a76c;
      const dark = 0x4b3a39;
      cube(g, fur, 0.38, 0.34, 0.66, 0, 0.5, -0.02);
      cube(g, 0xe9d2ad, 0.3, 0.1, 0.5, 0, 0.34, -0.02);
      cube(g, fur, 0.36, 0.34, 0.34, 0, 0.68, 0.28);
      cube(g, 0xf7ead0, 0.22, 0.16, 0.22, 0, 0.6, 0.5);
      cube(g, dark, 0.1, 0.07, 0.06, 0, 0.63, 0.61);
      cube(g, dark, 0.06, 0.07, 0.03, -0.1, 0.76, 0.43);
      cube(g, dark, 0.06, 0.07, 0.03, 0.1, 0.76, 0.43);
      for (const side of [-1, 1]) {
        const ear = cube(g, tan, 0.13, 0.24, 0.09, side * 0.16, 0.82, 0.26);
        ear.rotation.z = side * 0.16;
      }
      cube(g, 0xff8a7a, 0.4, 0.07, 0.4, 0, 0.55, 0.2);
      cube(g, 0xf6c66a, 0.08, 0.1, 0.05, 0, 0.48, 0.42);
      // tail
      const tail = new THREE.Group();
      tail.position.set(0, 0.62, -0.36);
      cube(tail, tan, 0.11, 0.11, 0.3, 0, 0.03, -0.13);
      tail.rotation.x = -0.5;
      g.add(tail);
      this.dogTail = tail;
      // legs as hip pivots so they can swing
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const hip = new THREE.Group();
          hip.position.set(sx * 0.14, 0.32, sz * 0.2);
          cube(hip, sz === 1 ? fur : 0xe4cba4, 0.1, 0.3, 0.1, 0, -0.15, 0);
          g.add(hip);
          this.dogLegs.push(hip);
        }
      }
      this.group.add(g);
      return g;
    }

    buildHintCues() {
      this.ringTexture = ringTexture();
      this.bangTexture = bangTexture();

      this.cueRoot = new THREE.Group();
      this.cueRoot.visible = false;
      this.scene.add(this.cueRoot);

      this.bang = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.bangTexture, transparent: true, depthWrite: false, depthTest: false, fog: false
      }));
      this.bang.scale.set(0.62, 0.62, 1);
      this.cueRoot.add(this.bang);

      this.rings = [];
      for (let i = 0; i < 3; i++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({
          map: this.ringTexture, color: 0xffe9b0, transparent: true, opacity: 0,
          depthWrite: false, blending: THREE.AdditiveBlending, fog: false
        }));
        sp.scale.setScalar(0.5);
        this.cueRoot.add(sp);
        this.rings.push(sp);
      }

      this.beamRoot = new THREE.Group();
      this.beamRoot.visible = false;
      this.scene.add(this.beamRoot);
      this.beamMat = new THREE.MeshBasicMaterial({
        color: 0xffe6a8, transparent: true, opacity: 0.7,
        blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false
      });
      const beamGeo = new THREE.BoxGeometry(0.12, 0.12, 1);
      beamGeo.translate(0, 0, 0.5);
      this.beam = new THREE.Mesh(beamGeo, this.beamMat);
      this.beamRoot.add(this.beam);
      this.beamTip = new THREE.Mesh(
        new THREE.ConeGeometry(0.2, 0.4, 4),
        new THREE.MeshBasicMaterial({
          color: 0xfff0c2, transparent: true, opacity: 0.85,
          blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false
        })
      );
      this.beamTip.rotation.x = Math.PI / 2;
      this.beamRoot.add(this.beamTip);
      this.cueTime = 0;
    }

    showHint(target) {
      this.hintTarget = new THREE.Vector3(target.x, target.y, target.z);
      this.hintTime = 3.0;
      this.hintAge = 0;
      this.cueTime = 0;
      this.cueRoot.visible = true;
      this.beamRoot.visible = true;
    }

    reset(player) {
      this.hintTime = 0;
      this.hintAge = 0;
      this.cueRoot.visible = false;
      this.beamRoot.visible = false;
      if (this.dog && player) {
        const y = player.feetY();
        this.dogY = y;
        this.dog.position.set(player.pos.x + 1.6, y, player.pos.z + 1.6);
        this.dog.rotation.y = player.yaw + Math.PI;
        this.dog.scale.y = player.gravityUp ? -1 : 1;
      }
    }

    update(dt, time, player, active) {
      this.time = time;
      this.updateRabbits(dt, time);
      if (!player) return;
      this.updateDog(dt, time, player, !!active);
      this.updateHint(dt, time);
    }

    updateRabbits(dt, time) {
      for (const r of this.rabbits) {
        const g = r.group;
        if (r.state === 'idle') {
          r.timer -= dt;
          for (const ear of r.ears) {
            ear.rotation.z = Math.sin(time * 2.4 + r.phase) * 0.045 + Math.sign(ear.position.x) * 0.1;
          }
          if (r.timer <= 0) {
            let chosen = null;
            for (let attempt = 0; attempt < 12 && !chosen; attempt++) {
              const a = Math.random() * Math.PI * 2;
              const dist = 1.1 + Math.random() * 2.6;
              const tx = Math.floor(g.position.x + Math.cos(a) * dist);
              const tz = Math.floor(g.position.z + Math.sin(a) * dist);
              const surface = this.surfaceAt(r.meta, tx, tz);
              if (surface === null) continue;
              if (this.world.isSolid(tx, surface + 1, tz)) continue;
              if (Math.abs(surface + 1 - r.y) > 2.2) continue;
              chosen = { x: tx + 0.5, y: surface + 1, z: tz + 0.5 };
            }
            if (!chosen) {
              r.timer = 0.5;
            } else {
              r.from.set(g.position.x, g.position.y, g.position.z);
              r.to.set(chosen.x, chosen.y, chosen.z);
              r.hopT = 0;
              r.hopDur = 0.3 + Math.random() * 0.16;
              r.state = 'hop';
              r.yaw = Math.atan2(r.to.x - r.from.x, r.to.z - r.from.z);
              g.rotation.y = r.yaw;
            }
          }
        } else {
          r.hopT += dt;
          const t = Math.min(1, r.hopT / r.hopDur);
          const ease = t * t * (3 - 2 * t);
          g.position.x = r.from.x + (r.to.x - r.from.x) * ease;
          g.position.z = r.from.z + (r.to.z - r.from.z) * ease;
          g.position.y = r.from.y + (r.to.y - r.from.y) * ease + Math.sin(Math.PI * t) * 0.55;
          g.rotation.x = Math.sin(Math.PI * t) * -0.16;
          if (t >= 1) {
            g.position.copy(r.to);
            g.rotation.x = 0;
            r.x = r.to.x;
            r.y = r.to.y;
            r.z = r.to.z;
            r.state = 'idle';
            r.timer = 0.7 + Math.random() * 1.9;
          }
        }
      }
    }

    updateDog(dt, time, player, active) {
      const g = this.dog;
      if (!g) return;
      const upSign = player.upV.y >= 0 ? 1 : -1;
      g.scale.y = upSign;
      const baseY = player.feetY();

      const targetX = player.pos.x - player.horizFwd.x * 1.9 + player.rightV.x * 0.85;
      const targetZ = player.pos.z - player.horizFwd.z * 1.9 + player.rightV.z * 0.85;
      let dx = targetX - g.position.x;
      let dz = targetZ - g.position.z;
      let dist = Math.hypot(dx, dz);

      if (!active) {
        // idle beside the player while the title / result screens are up
        dx = 0; dz = 0; dist = 0;
      }

      if (dist > 18) {
        g.position.x = targetX;
        g.position.z = targetZ;
        dist = 0;
      }

      let moving = false;
      if (dist > 0.32) {
        const speed = Math.min(8, 2.2 + dist * 2.4);
        const step = Math.min(dist, speed * dt);
        g.position.x += (dx / dist) * step;
        g.position.z += (dz / dist) * step;
        if (!this.hintTime) g.rotation.y = Math.atan2(dx, dz);
        this.dogWalk += dt * Math.min(16, 5 + speed * 1.1);
        moving = true;
      }

      this.dogY += (baseY - this.dogY) * Math.min(1, dt * 10);
      if (Math.abs(baseY - this.dogY) > 3) this.dogY = baseY;
      const hop = moving ? Math.abs(Math.sin(this.dogWalk * 2)) * 0.1 : 0;
      g.position.y = this.dogY + upSign * hop;

      for (let i = 0; i < this.dogLegs.length; i++) {
        const hip = this.dogLegs[i];
        const want = moving ? Math.sin(this.dogWalk * 4 + i * Math.PI * 0.5) * 0.55 : 0;
        hip.rotation.x += (want - hip.rotation.x) * Math.min(1, dt * 12);
      }
      if (this.dogTail) {
        this.dogTail.rotation.z = Math.sin(time * (this.hintTime ? 14 : 6)) * (this.hintTime ? 0.5 : 0.24);
      }

      if (this.hintTime) {
        g.rotation.y = Math.atan2(this.hintTarget.x - g.position.x, this.hintTarget.z - g.position.z);
      }

      this.cueRoot.position.set(g.position.x, g.position.y, g.position.z);
    }

    updateHint(dt, time) {
      if (this.hintTime <= 0) {
        this.cueRoot.visible = false;
        this.beamRoot.visible = false;
        return;
      }
      this.hintTime -= dt;
      this.hintAge += dt;
      this.cueTime += dt;
      const upSign = this.dog.scale.y < 0 ? -1 : 1;
      const fade = this.hintTime < 0.5 ? this.hintTime / 0.5 : 1;

      this.bang.position.set(0, upSign * 1.7 + Math.sin(time * 5) * 0.07, 0);
      this.bang.material.opacity = fade;
      const pop = Math.min(1, this.hintAge / 0.18);
      this.bang.scale.setScalar(0.62 * (0.6 + pop * 0.45) * (1 + Math.sin(time * 6) * 0.03));

      for (let i = 0; i < this.rings.length; i++) {
        const phase = (this.cueTime * 1.5 + i / this.rings.length) % 1;
        const sp = this.rings[i];
        sp.position.set(0, upSign * 0.75, 0);
        sp.scale.setScalar(0.35 + phase * 1.9);
        sp.material.opacity = (1 - phase) * 0.75 * fade;
      }

      const t = this.hintTarget;
      const origin = TMP.set(this.dog.position.x, this.dog.position.y + upSign * 0.85, this.dog.position.z);
      this.beamRoot.position.copy(origin);
      this.beamRoot.lookAt(t.x, t.y, t.z);
      const dist = Math.sqrt(
        (t.x - origin.x) * (t.x - origin.x) +
        (t.y - origin.y) * (t.y - origin.y) +
        (t.z - origin.z) * (t.z - origin.z)
      );
      const length = Math.max(1.2, Math.min(9.5, dist * 0.75));
      this.beam.scale.set(1, 1, length);
      this.beamTip.position.set(0, 0, length);
      this.beamMat.opacity = (0.42 + Math.sin(time * 9) * 0.18) * fade;
      this.beamTip.material.opacity = 0.65 * fade;
      this.beamRoot.visible = true;
    }

    dispose() {
      disposeGroup(this.group, false);
      this.group.clear();
      this.rabbits.length = 0;
      this.dogLegs.length = 0;
      this.dog = null;
      this.scene.remove(this.group);
      if (this.cueRoot) {
        disposeGroup(this.cueRoot, true);
        this.scene.remove(this.cueRoot);
      }
      if (this.beamRoot) {
        disposeGroup(this.beamRoot, true);
        this.scene.remove(this.beamRoot);
      }
      if (this.ringTexture) this.ringTexture.dispose();
      if (this.bangTexture) this.bangTexture.dispose();
      for (const m of matCache.values()) m.dispose();
      matCache.clear();
    }
  }

  GV.Critters = Critters;
})();
