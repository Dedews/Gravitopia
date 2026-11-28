/* Gravitopia — game controller: sky, input, gravity, gates, shards and flow. */
(function () {
  const GV = (window.GV = window.GV || {});
  const SHOT = new URLSearchParams(location.search).get('shot');
  const SHOT_MODE = !!SHOT;

  const TMP = new THREE.Vector3();

  function keyPos(x, y, z) { return x + ',' + y + ',' + z; }

  class Game {
    constructor() {
      this.state = 'loading';
      this.seed = 20261128;
      this.hearts = 3;
      this.shardsFound = 0;
      this.time = 0;
      this.gravityGrace = 0;
      this.flipCooldown = 0;
      this.autoFlipCooldown = 0;
      this.keys = Object.create(null);
      this.winScheduled = false;
      this.winTimer = null;
      this.autoShot = SHOT_MODE;
      this.shardSprites = new Map();
      this.primaryDown = false;
      this.primaryTimer = 0;
      this.mineKey = null;
      this.mineDamage = 0;
      this.mineAge = 0;
      this.meleeCooldown = 0;
      this.bowCooldown = 0;
      this.hintCooldown = 0;
      this.arrows = [];
      this.critters = null;
      this.scenery = null;
      this.pickups = null;
      this.loop = this.loop.bind(this);
    }

    init() {
      GV.Textures.init();

      this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.NoToneMapping;
      this.renderer.autoClear = false;
      this.renderer.setClearColor(0xbfe7ff, 1);
      document.getElementById('game').appendChild(this.renderer.domElement);

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color('#bfe7ff');
      this.scene.fog = new THREE.Fog(0xdcefff, 95, 280);

      this.camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 700);

      this.createEnvironment();

      this.effects = new GV.Effects(this.scene);
      this.hand = new GV.Hand(this.renderer);

      GV.UI.init({
        onStart: () => this.startFromTitle(),
        onResume: () => this.resume(),
        onRestart: () => this.restart(),
        onHint: () => this.hint(),
        onMusic: () => this.toggleMusic()
      });

      this.loadWorld(this.seed);
      this.bindEvents();
      this.applyShot();

      this.last = null;
      requestAnimationFrame(this.loop);
    }

    createEnvironment() {
      // pastel gradient dome, built as vertex-coloured geometry so it needs no custom shader
      const skyGeo = new THREE.SphereGeometry(430, 48, 24);
      const pos = skyGeo.attributes.position;
      const colours = new Float32Array(pos.count * 3);
      const cTop = new THREE.Color('#83c6f7');
      const cMid = new THREE.Color('#cfeaff');
      const cLow = new THREE.Color('#ffe7f2');
      const cBelow = new THREE.Color('#f3d5ea');
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i) / 430;
        let c;
        if (y > 0.25) c = cTop.clone().lerp(cMid, 1 - (y - 0.25) / 0.75);
        else if (y > 0) c = cMid.clone().lerp(cLow, 1 - y / 0.25);
        else c = cLow.clone().lerp(cBelow, Math.min(1, -y * 2.4));
        colours[i * 3] = c.r; colours[i * 3 + 1] = c.g; colours[i * 3 + 2] = c.b;
      }
      skyGeo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
      const skyMat = new THREE.MeshBasicMaterial({
        vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false
      });
      this.sky = new THREE.Mesh(skyGeo, skyMat);
      this.sky.frustumCulled = false;
      this.sky.renderOrder = -10;
      this.scene.add(this.sky);

      // lights
      this.hemi = new THREE.HemisphereLight(0xdaf3ff, 0xffd9e8, 1.45);
      this.scene.add(this.hemi);
      this.sun = new THREE.DirectionalLight(0xfff3de, 2.35);
      this.sun.position.set(62, 112, 44);
      this.sun.target.position.set(0, 24, 0);
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(2048, 2048);
      this.sun.shadow.camera.left = -78;
      this.sun.shadow.camera.right = 78;
      this.sun.shadow.camera.top = 78;
      this.sun.shadow.camera.bottom = -78;
      this.sun.shadow.camera.near = 20;
      this.sun.shadow.camera.far = 260;
      this.sun.shadow.bias = -0.0006;
      this.sun.shadow.normalBias = 0.035;
      this.sun.shadow.radius = 3;
      this.scene.add(this.sun);
      this.scene.add(this.sun.target);
      // a cool fill from below keeps the underside of every isle readable
      this.underLight = new THREE.DirectionalLight(0xffdcef, 0.9);
      this.underLight.position.set(-35, -70, -20);
      this.underLight.target.position.set(0, 24, 0);
      this.scene.add(this.underLight);
      this.scene.add(this.underLight.target);
      this.scene.add(new THREE.AmbientLight(0xd9e6ff, 0.35));

      this.createClouds();

      // shared gate / shard sparkle art
      const sparkTex = this.makeSoftTexture(96, 'rgba(220,255,250,1)', 'rgba(127,243,224,0.65)', 'rgba(127,243,224,0)');
      this.sparkTexture = sparkTex;
      this.sparkMat = new THREE.SpriteMaterial({
        map: sparkTex, color: 0x8ffbe4, transparent: true, opacity: 0.8,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      });

      this.gateMat = new THREE.MeshStandardMaterial({
        color: 0x8ffbe4, emissive: 0x2ed6bd, emissiveIntensity: 1.5,
        roughness: 0.32, metalness: 0.08
      });
      this.gateCoreMat = new THREE.MeshBasicMaterial({ color: 0xe4fffa });
      this.gateRingGeo = new THREE.TorusGeometry(1.8, 0.15, 9, 36);
      this.gateRimGeo = new THREE.TorusGeometry(2.02, 0.045, 6, 36);
      this.gateLightColor = 0x7ff3e0;

      this.sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.makeSoftTexture(128, 'rgba(255,255,255,1)', 'rgba(255,238,190,0.75)', 'rgba(255,225,160,0)'),
        transparent: true, opacity: 0.85, depthWrite: false, fog: false
      }));
      this.sunSprite.position.set(150, 235, 110);
      this.sunSprite.scale.set(120, 120, 1);
      this.scene.add(this.sunSprite);
    }

    makeSoftTexture(size, inner, mid, outer) {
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

    createClouds() {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 128;
      const ctx = c.getContext('2d');
      const blobs = [
        [78, 74, 48], [125, 58, 56], [176, 74, 44], [110, 88, 46], [155, 92, 38], [58, 88, 32]
      ];
      for (const [x, y, r] of blobs) {
        const g = ctx.createRadialGradient(x, y, 1, x, y, r);
        g.addColorStop(0, 'rgba(255,255,255,0.92)');
        g.addColorStop(0.55, 'rgba(255,253,250,0.6)');
        g.addColorStop(1, 'rgba(255,252,250,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.cloudTex = tex;
      this.cloudGroup = new THREE.Group();
      this.clouds = [];
      let s = 7341;
      const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      for (let i = 0; i < 26; i++) {
        const mat = new THREE.SpriteMaterial({
          map: tex, transparent: true, opacity: 0.42 + rnd() * 0.28,
          depthWrite: false, fog: false
        });
        const sp = new THREE.Sprite(mat);
        const ang = rnd() * Math.PI * 2;
        const dist = 55 + rnd() * 150;
        const scale = 26 + rnd() * 44;
        sp.position.set(Math.cos(ang) * dist, -15 + rnd() * 105, Math.sin(ang) * dist);
        sp.scale.set(scale, scale * 0.52, 1);
        sp.userData.speed = 0.35 + rnd() * 0.5;
        sp.userData.drift = rnd() * Math.PI * 2;
        this.cloudGroup.add(sp);
        this.clouds.push(sp);
      }
      this.scene.add(this.cloudGroup);
    }

    disposeWorld() {
      if (this.winTimer) { clearTimeout(this.winTimer); this.winTimer = null; }
      if (this.mesher) { this.mesher.dispose(); this.mesher = null; }
      if (this.gateGroup) {
        this.scene.remove(this.gateGroup);
        this.gateGroup.traverse((o) => { if (o.material && o.material.isSpriteMaterial && o.material !== this.sparkMat) o.material.dispose(); });
        this.gateGroup = null;
      }
      if (this.shardGroup) {
        this.scene.remove(this.shardGroup);
        this.shardGroup = null;
      }
      if (this.effects) this.effects.particles.length = 0;
      if (this.arrows) {
        for (const arrow of this.arrows) arrow.dispose();
        this.arrows.length = 0;
      }
      if (this.critters) { this.critters.dispose(); this.critters = null; }
      if (this.scenery) { this.scenery.dispose(); this.scenery = null; }
      if (this.pickups) { this.pickups.dispose(); this.pickups = null; }
      this.primaryDown = false;
      this.mineKey = null;
      this.mineDamage = 0;
      this.mineAge = 0;
      this.shardSprites.clear();
      this.world = null;
      this.player = null;
    }

    loadWorld(seed) {
      this.disposeWorld();
      this.gen = GV.generateWorld(seed);
      this.world = this.gen.world;
      this.spawn = this.gen.spawn;
      this.shards = this.gen.shards;
      this.gates = this.gen.gates;

      this.mesher = new GV.Mesher(this.world, this.scene, this.renderer);
      this.mesher.buildAll();

      this.player = new GV.Player(this.world, this.camera);
      this.player.reset(this.spawn);

      this.buildGates();
      this.buildShards();

      this.scenery = new GV.Scenery(this.scene, this.gen);
      this.pickups = new GV.Pickups(this.scene);
      this.critters = new GV.Critters(this.scene, this.world, this.gen);
      this.critters.reset(this.player);

      this.hearts = 3;
      this.shardsFound = 0;
      this.gravityGrace = 0;
      this.flipCooldown = 0;
      this.autoFlipCooldown = 0;
      this.winScheduled = false;
      this.gateHinted = false;

      GV.UI.setHearts(3);
      GV.UI.setShards(0, false);
      GV.UI.setGravity(false);
      GV.UI.setSelected(0);
      GV.UI.hideResult();

      this.hintCooldown = 0;
      this.primaryDown = false;
      this.mineKey = null;
      this.mineDamage = 0;
      this.mineAge = 0;
      this.meleeCooldown = 0;
      this.bowCooldown = 0;
      GV.UI.setHintCooldown(0);
      GV.UI.setMusic(!GV.Audio.musicMuted);
    }

    buildGates() {
      this.gateGroup = new THREE.Group();
      this.scene.add(this.gateGroup);
      for (const gate of this.gates) {
        gate.near = false;
        gate.cooldown = 0;
        gate.hinted = false;
        const holder = new THREE.Group();
        holder.position.set(gate.x, gate.y + 2.4, gate.z);
        const ring = new THREE.Mesh(this.gateRingGeo, this.gateMat);
        ring.castShadow = false;
        holder.add(ring);
        const rim = new THREE.Mesh(this.gateRimGeo, this.gateCoreMat);
        holder.add(rim);
        const halo = new THREE.Sprite(this.sparkMat);
        halo.scale.set(6.4, 6.4, 1);
        halo.position.z = 0;
        holder.add(halo);
        const light = new THREE.PointLight(this.gateLightColor, 26, 16, 2);
        light.position.set(0, 0, 0);
        holder.add(light);
        this.gateGroup.add(holder);
        gate.holder = holder;
        gate.ring = ring;
        gate.halo = halo;
        gate.light = light;
        gate.phase = gate.id * 1.9;
      }
    }

    buildShards() {
      this.shardGroup = new THREE.Group();
      this.scene.add(this.shardGroup);
      for (const s of this.shards) {
        const mat = this.sparkMat.clone();
        mat.opacity = 0.85;
        const sp = new THREE.Sprite(mat);
        const yOff = s.side === 'top' ? 1.28 : -0.3;
        sp.position.set(s.x + 0.5, s.y + 0.5 + yOff, s.z + 0.5);
        sp.scale.set(1.9, 1.9, 1);
        sp.userData.baseY = sp.position.y;
        sp.userData.phase = Math.random() * Math.PI * 2;
        this.shardGroup.add(sp);
        this.shardSprites.set(keyPos(s.x, s.y, s.z), sp);
      }
    }

    startFromTitle() {
      GV.Audio.init();
      GV.Audio.startMusic();
      GV.UI.setMusic(!GV.Audio.musicMuted);
      this.state = 'playing';
      GV.UI.showTitle(false);
      GV.UI.showHud(true);
      GV.UI.showPause(false);
      GV.UI.hideResult();
      GV.UI.toast('Find 10 glowshards — mine the glowing blocks', 3200);
      this.requestLock();
    }

    requestLock() {
      if (this.autoShot) return;
      const canvas = this.renderer.domElement;
      const p = canvas.requestPointerLock && canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    }

    resume() {
      if (this.state !== 'paused') return;
      this.state = 'playing';
      GV.UI.showPause(false);
      GV.Audio.startMusic();
      this.requestLock();
    }

    restart() {
      GV.Audio.init();
      GV.Audio.startMusic();
      GV.UI.setMusic(!GV.Audio.musicMuted);
      this.loadWorld(this.seed);
      this.state = 'playing';
      GV.UI.showTitle(false);
      GV.UI.showHud(true);
      GV.UI.showPause(false);
      GV.UI.hideResult();
      GV.UI.toast('A fresh archipelago. Find 10 glowshards.', 2800);
      this.requestLock();
    }

    bindEvents() {
      window.addEventListener('resize', () => {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
      });

      document.addEventListener('keydown', (e) => {
        if (e.code === 'Space') e.preventDefault();
        if (this.state === 'playing') {
          if (e.code === 'KeyW' || e.code === 'ArrowUp') this.keys.forward = true;
          if (e.code === 'KeyS' || e.code === 'ArrowDown') this.keys.back = true;
          if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.keys.left = true;
          if (e.code === 'KeyD' || e.code === 'ArrowRight') this.keys.right = true;
          if (e.code === 'Space' && !e.repeat) this.player.jumpQueued = true;
          if (e.code === 'KeyG' && !e.repeat) this.tryManualFlip();
          if (/^Digit[1-5]$/.test(e.code)) {
            const n = parseInt(e.code.slice(5), 10) - 1;
            GV.UI.setSelectedTool(n);
          }
          if (e.code === 'KeyQ') {
            const n = (GV.UI.selected + GV.HOTBAR.length - 1) % GV.HOTBAR.length;
            GV.UI.setSelected(n);
          }
          if (e.code === 'KeyE') {
            const n = (GV.UI.selected + 1) % GV.HOTBAR.length;
            GV.UI.setSelected(n);
          }
          if (e.code === 'KeyH' && !e.repeat) this.hint();
        }
        if (e.code === 'KeyM' && !e.repeat) this.toggleMusic();
        if (e.code === 'Space') e.preventDefault();
      });

      document.addEventListener('keyup', (e) => {
        if (e.code === 'KeyW' || e.code === 'ArrowUp') this.keys.forward = false;
        if (e.code === 'KeyS' || e.code === 'ArrowDown') this.keys.back = false;
        if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.keys.left = false;
        if (e.code === 'KeyD' || e.code === 'ArrowRight') this.keys.right = false;
      });

      document.addEventListener('mousemove', (e) => {
        if (this.state !== 'playing') return;
        if (document.pointerLockElement !== this.renderer.domElement) return;
        this.player.look(e.movementX || 0, e.movementY || 0);
      });

      document.addEventListener('mousedown', (e) => {
        if (this.state !== 'playing') return;
        if (document.pointerLockElement !== this.renderer.domElement) return;
        if (e.button === 0) {
          this.primaryDown = true;
          this.primaryTimer = 0.34;
          this.useTool();
        } else if (e.button === 2) {
          this.placeBlock();
        }
      });

      document.addEventListener('mouseup', (e) => {
        if (e.button === 0) this.primaryDown = false;
      });

      window.addEventListener('blur', () => { this.primaryDown = false; });

      document.addEventListener('contextmenu', (e) => e.preventDefault());

      document.addEventListener('wheel', (e) => {
        if (this.state !== 'playing') return;
        const dir = e.deltaY > 0 ? 1 : -1;
        const n = (GV.UI.selected + dir + GV.HOTBAR.length) % GV.HOTBAR.length;
        GV.UI.setSelected(n);
      }, { passive: true });

      this.renderer.domElement.addEventListener('click', () => {
        if (this.state === 'playing' && !this.autoShot && document.pointerLockElement !== this.renderer.domElement) {
          this.requestLock();
        }
      });

      document.addEventListener('pointerlockchange', () => {
        if (this.autoShot) return;
        this.primaryDown = false;
        const locked = document.pointerLockElement === this.renderer.domElement;
        if (!locked && this.state === 'playing') {
          this.state = 'paused';
          GV.UI.showPause(true);
        } else if (locked && this.state === 'paused') {
          this.state = 'playing';
          GV.UI.showPause(false);
        }
      });
    }

    nearbyGate(radius) {
      if (!this.player) return null;
      const p = this.player.pos;
      for (const gate of this.gates) {
        const dx = p.x - gate.x, dz = p.z - gate.z, dy = p.y - (gate.y + 2.2);
        if (dx * dx + dz * dz + dy * dy < radius * radius) return gate;
      }
      return null;
    }

    tryManualFlip() {
      if (this.state !== 'playing' || this.flipCooldown > 0) return;
      const p = this.player;
      if (p.gravityUp) {
        this.flipTo(false, 'You let the sky take you back down');
      } else {
        const gate = this.nearbyGate(5.6);
        if (gate) {
          this.flipTo(true, 'The flip gate turns the sky over');
        } else {
          GV.UI.toast('Gravity anchors hold here — find a glowing flip gate', 2300);
        }
      }
    }

    flipTo(upward, message) {
      if (!this.player || this.player.gravityUp === upward) return false;
      this.player.setGravity(upward);
      this.flipCooldown = 0.7;
      this.gravityGrace = 0;
      // after a deliberate flip down, ignore underside currents long enough to clear the isle
      if (!upward) this.autoFlipCooldown = 1.7;
      GV.UI.setGravity(upward);
      GV.UI.flashFlip();
      GV.Audio.flip(upward);
      this.effects.gravityDir.set(0, upward ? 1 : -1, 0);
      this.effects.flipBurst(this.player.eyePosition(TMP), upward);
      if (message) GV.UI.toast(message, 1900);
      return true;
    }

    useTool() {
      if (this.state !== 'playing' || !this.player) return;
      const tool = GV.UI.selectedTool();
      if (!tool) return;
      this.primaryTimer = Math.max(0.16, tool.repeat);
      this.hand.swing(tool.ranged ? 1.25 : 1);

      if (tool.id === 'bow') {
        if (this.bowCooldown > 0) return;
        this.bowCooldown = 1.0;
        this.fireArrow();
        return;
      }
      if (tool.id === 'sword') {
        if (this.meleeCooldown > 0) return;
        this.meleeCooldown = 0.45;
        GV.Audio.swing();
        const hit = this.player.raycast(tool.reach);
        if (hit) this.hitBlock(hit, 1);
        return;
      }

      const hit = this.player.raycast(tool.reach);
      if (!hit) return;
      const id = this.world.get(hit.x, hit.y, hit.z);
      if (!id) return;
      this.hitBlock(hit, GV.toolPower(tool, id));
    }

    hitBlock(hit, power) {
      const id = this.world.get(hit.x, hit.y, hit.z);
      if (!id) return;
      const key = keyPos(hit.x, hit.y, hit.z);
      if (this.mineKey !== key) {
        this.mineKey = key;
        this.mineDamage = 0;
      }
      this.mineDamage += power;
      this.mineAge = 0;
      if (this.mineDamage >= 0.999) {
        this.mineKey = null;
        this.mineDamage = 0;
        this.breakCell(hit.x, hit.y, hit.z);
      } else {
        const def = GV.BLOCKS[id];
        this.effects.gravityDir.set(0, this.player.gravityUp ? 1 : -1, 0);
        this.effects.burst(TMP.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5), def.colour, 4,
          this.player.gravityUp ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, -1, 0), 0.1, 1.3);
        GV.Audio.tap();
      }
    }

    breakCell(x, y, z) {
      const id = this.world.removeBlock(x, y, z);
      if (!id) return false;
      this.mesher.flushDirty(48);
      const def = GV.BLOCKS[id];
      this.effects.gravityDir.set(0, this.player.gravityUp ? 1 : -1, 0);
      this.effects.burst(TMP.set(x + 0.5, y + 0.5, z + 0.5), def.colour, id === 'glowshard' ? 26 : 14,
        this.player.gravityUp ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, -1, 0));
      GV.Audio.break();
      if (id === 'glowshard') this.collectShard(x, y, z);
      return true;
    }

    fireArrow() {
      const origin = new THREE.Vector3();
      this.player.eyePosition(origin);
      origin.addScaledVector(this.player.forwardV, 0.55);
      const dir = this.player.forwardV.clone();
      this.arrows.push(new GV.Arrow(this.scene, this.world, origin, dir, this.player.gravityUp ? 1 : -1));
      GV.Audio.bow();
    }

    updateArrows(dt) {
      for (let i = this.arrows.length - 1; i >= 0; i--) {
        const arrow = this.arrows[i];
        const hit = arrow.update(dt);
        if (!hit) continue;
        if (hit !== 'expired') this.breakCell(hit.x, hit.y, hit.z);
        arrow.dispose();
        this.arrows.splice(i, 1);
      }
    }

    nearestShard() {
      if (!this.player) return null;
      let best = null;
      let bestD = Infinity;
      const p = this.player.pos;
      for (const s of this.shards) {
        if (!this.shardSprites.has(keyPos(s.x, s.y, s.z))) continue;
        const dx = s.x + 0.5 - p.x, dy = s.y + 0.5 - p.y, dz = s.z + 0.5 - p.z;
        const d = dx * dx + dy * dy + dz * dz;
        if (d < bestD) { bestD = d; best = s; }
      }
      return best;
    }

    hint() {
      if (this.state !== 'playing' || !this.critters) return;
      if (this.hintCooldown > 0) {
        GV.UI.toast('Rustle is still catching their breath…', 1400);
        return;
      }
      const target = this.nearestShard();
      if (!target) {
        GV.UI.toast('Every glowshard is already yours', 1600);
        return;
      }
      this.hintCooldown = 5;
      GV.UI.setHintCooldown(5);
      this.critters.showHint({ x: target.x + 0.5, y: target.y + 0.5, z: target.z + 0.5 });
      GV.Audio.bark();
      GV.UI.toast('Rustle sniffs out a glowshard — follow the golden beam', 2200);
    }

    toggleMusic() {
      const on = GV.Audio.toggleMusic();
      GV.UI.setMusic(on);
      GV.UI.toast(on ? 'Ambient music on' : 'Music muted', 1200);
    }

    spawnBonusHeart(shard) {
      if (!this.pickups || !this.gen || !shard) return;
      const pool = this.gen.islands.concat(this.gen.canopies || [], this.gen.islets || []);
      let meta = null;
      let best = Infinity;
      for (const m of pool) {
        const dx = m.cx - (shard.x + 0.5);
        const dz = m.cz - (shard.z + 0.5);
        const dy = m.cy - (shard.y + 0.5);
        const d = dx * dx + dz * dz + dy * dy * 0.35;
        if (d < best) { best = d; meta = m; }
      }
      if (!meta) return;
      const side = shard.side === 'bottom' ? 'bottom' : 'top';
      const map = side === 'top' ? meta.topMap : meta.bottomMap;
      if (!map) return;
      for (let attempt = 0; attempt < 80; attempt++) {
        const a = Math.random() * Math.PI * 2;
        const rr = 0.12 + Math.random() * 0.55;
        const gx = Math.floor(meta.cx + Math.cos(a) * meta.rx * rr);
        const gz = Math.floor(meta.cz + Math.sin(a) * meta.rz * rr);
        const y = map.get(gx + ',' + gz);
        if (y === undefined) continue;
        if (!this.world.get(gx, y, gz)) continue;
        if (side === 'top') {
          if (this.world.get(gx, y + 1, gz) || this.world.get(gx, y + 2, gz)) continue;
          this.pickups.spawn(gx + 0.5, y + 1.55, gz + 0.5);
        } else {
          if (this.world.get(gx, y - 1, gz) || this.world.get(gx, y - 2, gz)) continue;
          this.pickups.spawn(gx + 0.5, y - 1.35, gz + 0.5);
        }
        return;
      }
      // fallback: drift above the isle centre if every column was crowded
      const cy = meta.topMap.get(Math.floor(meta.cx) + ',' + Math.floor(meta.cz));
      if (cy !== undefined) this.pickups.spawn(meta.cx + 0.5, cy + 2.4, meta.cz + 0.5);
    }

    placeBlock() {
      const hit = this.player.raycast(6.6);
      if (!hit) return;
      const tx = hit.x + hit.nx, ty = hit.y + hit.ny, tz = hit.z + hit.nz;
      if (!this.player.canPlaceAt(tx, ty, tz)) return;
      if (ty < -90 || ty > 120) return;
      const id = GV.UI.selectedBlock();
      this.world.setBlock(tx, ty, tz, id);
      this.mesher.flushDirty(48);
      const def = GV.BLOCKS[id];
      this.effects.gravityDir.set(0, this.player.gravityUp ? 1 : -1, 0);
      this.effects.burst(TMP.set(tx + 0.5, ty + 0.5, tz + 0.5), def.colour, 7,
        this.player.gravityUp ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, -1, 0), 0.12, 1.6);
      GV.Audio.place();
    }

    collectShard(x, y, z) {
      this.shardsFound++;
      GV.UI.setShards(this.shardsFound, true);
      GV.Audio.pickup();
      const key = keyPos(x, y, z);
      const sp = this.shardSprites.get(key);
      if (sp) {
        this.shardGroup.remove(sp);
        if (sp.material) sp.material.dispose();
        this.shardSprites.delete(key);
      }
      GV.UI.toast('Glowshard collected — ' + this.shardsFound + ' / 10', 1900);
      this.effects.burst(TMP.set(x + 0.5, y + 0.5, z + 0.5), 0xbffcf0, 24,
        this.player.gravityUp ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, -1, 0), 0.2, 4);
      const shard = this.shards.find((s) => s.x === x && s.y === y && s.z === z);
      this.spawnBonusHeart(shard || { x, y, z, side: 'top' });
      if (this.shardsFound >= 10 && !this.winScheduled) {
        this.winScheduled = true;
        this.winTimer = setTimeout(() => this.winGame(), 700);
      }
    }

    voidFall() {
      if (this.state !== 'playing') return;
      this.hearts = Math.max(0, this.hearts - 1);
      GV.UI.setHearts(this.hearts);
      GV.UI.flashHurt();
      GV.Audio.hurt();
      this.effects.burst(this.player.pos, 0xff7d97, 22, new THREE.Vector3(0, -1, 0), 0.5, 5);
      if (this.hearts <= 0) {
        this.gameOver();
        return;
      }
      const wasUp = this.player.gravityUp;
      this.player.reset(this.spawn);
      GV.UI.setGravity(false);
      GV.UI.toast(wasUp ? 'You drifted into the high void — one heart lost' : 'You fell into the void — one heart lost', 3000);
    }

    gameOver() {
      this.state = 'over';
      GV.UI.showHud(true);
      GV.UI.showResult(false, this.shardsFound);
      if (document.pointerLockElement) document.exitPointerLock();
      GV.Audio.lose();
    }

    winGame() {
      if (this.state !== 'playing') return;
      this.state = 'won';
      this.shardsFound = 10;
      GV.UI.setShards(10, false);
      GV.UI.showResult(true, 10);
      if (document.pointerLockElement) document.exitPointerLock();
      GV.Audio.win();
    }

    updatePlaying(dt) {
      const p = this.player;
      const input = {
        forward: (this.keys.forward ? 1 : 0) - (this.keys.back ? 1 : 0),
        strafe: (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0)
      };
      p.update(dt, input);
      if (p.justJumped) GV.Audio.jump();
      this.flipCooldown = Math.max(0, this.flipCooldown - dt);
      this.autoFlipCooldown = Math.max(0, this.autoFlipCooldown - dt);
      this.meleeCooldown = Math.max(0, this.meleeCooldown - dt);
      this.bowCooldown = Math.max(0, this.bowCooldown - dt);
      this.hintCooldown = Math.max(0, this.hintCooldown - dt);
      GV.UI.setHintCooldown(this.hintCooldown);

      this.mineAge += dt;
      if (this.mineAge > 1.4) {
        this.mineKey = null;
        this.mineDamage = 0;
      }
      if (this.primaryDown) {
        this.primaryTimer -= dt;
        if (this.primaryTimer <= 0) {
          this.useTool();
          const tool = GV.UI.selectedTool();
          this.primaryTimer = Math.max(0.16, tool ? tool.repeat : 0.3);
        }
      }
      this.updateArrows(dt);

      const feet = p.feetY();
      const under = this.world.undersideZoneAt(p.pos.x, feet, p.pos.z, 6.2);
      const gate = this.nearbyGate(5.6);

      if (!p.gravityUp) {
        if (under && this.autoFlipCooldown <= 0) {
          this.flipTo(true, 'An underside current turns you over');
        }
      } else if (under || gate) {
        this.gravityGrace = 0;
      } else {
        this.gravityGrace += dt;
        if (this.gravityGrace > 1.45) {
          this.flipTo(false, 'Gravity settles back toward the isles');
        }
      }

      // walking through a gate flips gravity
      for (const g of this.gates) {
        g.cooldown = Math.max(0, g.cooldown - dt);
        if (g.holder) {
          const pulse = 1 + Math.sin(this.time * 2.4 + g.phase) * 0.035;
          g.holder.scale.setScalar(pulse);
          g.halo.material.opacity = 0.55 + Math.sin(this.time * 2.4 + g.phase) * 0.18;
          if (g.light) g.light.intensity = 22 + Math.sin(this.time * 2.7 + g.phase) * 7;
        }
        const dx = p.pos.x - g.x, dz = p.pos.z - g.z, dy = p.pos.y - (g.y + 2.2);
        const d2 = dx * dx + dz * dz + dy * dy;
        const inside = d2 < 2.65 * 2.65;
        if (inside && !g.near && g.cooldown <= 0) {
          this.flipTo(!p.gravityUp, p.gravityUp ? 'The gate returns you to the isles below' : 'You step through the gate and fall upward');
          g.cooldown = 2.1;
          g.near = true;
        } else if (!inside) {
          g.near = false;
        }
        if (!g.hinted && !p.gravityUp && d2 < 5.6 * 5.6) {
          g.hinted = true;
          GV.UI.toast('Flip gate — press G or step through the ring', 3000);
        }
      }

      // the void, in whichever direction it lies
      if (p.pos.y < -85 || p.pos.y > 118) this.voidFall();
    }

    updateAmbient(dt) {
      for (const cloud of this.clouds) {
        cloud.position.x += cloud.userData.speed * dt;
        if (cloud.position.x > 190) cloud.position.x = -190;
      }
      if (this.shardGroup) {
        for (const sp of this.shardGroup.children) {
          sp.position.y = sp.userData.baseY + Math.sin(this.time * 1.8 + sp.userData.phase) * 0.09;
          const s = 1.75 + Math.sin(this.time * 2.2 + sp.userData.phase) * 0.18;
          sp.scale.set(s, s, 1);
        }
      }
      if (this.gateGroup) {
        for (const gate of this.gates) {
          if (gate.ring) gate.ring.rotation.z = Math.sin(this.time * 0.6 + gate.phase) * 0.08;
          if (gate.holder) gate.holder.rotation.y = Math.sin(this.time * 0.4 + gate.phase) * 0.16;
        }
      }
      if (this.scenery) this.scenery.update(dt, this.time);
      if (this.critters) {
        this.critters.update(dt, this.time, this.player, this.state === 'playing');
      }
      if (this.pickups && this.player) {
        const canHeal = this.state === 'playing' && this.hearts < 3;
        const healed = this.pickups.update(dt, this.time, this.player, canHeal);
        if (healed > 0 && canHeal) {
          this.hearts = Math.min(3, this.hearts + healed);
          GV.UI.setHearts(this.hearts);
          GV.Audio.heal();
          GV.UI.toast('A drifting heart finds you — one heart restored', 2100);
          this.effects.gravityDir.set(0, this.player.gravityUp ? 1 : -1, 0);
          this.effects.burst(this.player.pos, 0xff9db4, 20,
            this.player.gravityUp ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, -1, 0), 0.3, 3);
        }
      }
      if (this.hand) {
        this.hand.setVisible(this.state === 'playing');
        const tool = GV.UI.selectedTool ? GV.UI.selectedTool() : null;
        this.hand.update(dt, this.player, this.time, tool ? tool.id : 'pickaxe');
      }
      this.effects.update(dt);
      this.sky.position.copy(this.camera.position);
    }

    attractCamera() {
      const a = this.time * 0.05 + 0.6;
      this.camera.up.set(0, 1, 0);
      this.camera.position.set(Math.cos(a) * 46, 48 + Math.sin(this.time * 0.16) * 3, Math.sin(a) * 46);
      this.camera.lookAt(0, 25, 0);
    }

    applyShot() {
      if (!SHOT) {
        this.state = 'title';
        GV.UI.showTitle(true);
        GV.UI.showHud(false);
        GV.UI.showPause(false);
        GV.UI.hideResult();
        return;
      }
      GV.UI.showTitle(false);
      GV.UI.showPause(false);
      GV.UI.hideResult();
      GV.UI.showHud(true);

      if (SHOT === 'title') {
        this.state = 'title';
        GV.UI.showTitle(true);
        GV.UI.showHud(false);
        return;
      }

      this.state = 'playing';
      GV.UI.showTitle(false);

      if (SHOT === 'flip') {
        this.stageFlipShot();
      } else {
        // gameplay view from the spawn isle, looking at the gate and the archipelago
        this.player.yaw = -0.68;
        this.player.pitch = -0.06;
        this.player.updateCamera();
      }

      if (SHOT === 'over' || SHOT === 'win') {
        // a wide, settled view of the isles behind the result card
        this.camera.up.set(0, 1, 0);
        this.camera.position.set(26, 46, 34);
        this.camera.lookAt(0, 22, 0);
      }
      if (SHOT === 'over') {
        this.hearts = 0;
        GV.UI.setHearts(0);
        this.state = 'over';
        GV.UI.showResult(false, this.shardsFound);
      } else if (SHOT === 'win') {
        this.shardsFound = 10;
        GV.UI.setShards(10, false);
        this.state = 'won';
        GV.UI.showResult(true, 10);
      }
    }

    stageFlipShot() {
      const isl = this.gen.islands[0];
      const bx = 9, bz = 0;
      const bottom = isl.bottomMap.get(bx + ',' + bz);
      if (bottom === undefined) return;
      const p = this.player;
      p.gravityUp = true;
      p.upV.set(0, -1, 0);
      p.pos.set(bx + 0.5, bottom - p.height * 0.5 - 0.04, bz + 0.5);
      p.vel.set(0, 0, 0);
      p.yaw = -Math.PI / 2;
      p.pitch = -1.1;
      p.updateCamera();

      // show a block placed while upside down: swap the block the crosshair rests on
      const hit = p.raycast(6.6);
      if (hit && this.world.get(hit.x, hit.y, hit.z) && this.world.get(hit.x, hit.y, hit.z) !== 'glowshard') {
        this.world.setBlock(hit.x, hit.y, hit.z, 'cloudstone');
        this.mesher.flushDirty(48);
        this.effects.gravityDir.set(0, 1, 0);
        this.effects.burst(TMP.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5), '#e8e3f4', 14, new THREE.Vector3(0, 1, 0));
      }
      GV.UI.setSelected(1);
      GV.UI.setGravity(true);
      this.effects.gravityDir.set(0, 1, 0);
      this.state = 'paused'; // freeze physics, keep the framed shot
    }

    loop(now) {
      requestAnimationFrame(this.loop);
      if (this.last === null) this.last = now;
      const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      this.time += dt;

      if (this.state === 'playing') {
        this.updatePlaying(dt);
      } else if (this.state === 'title') {
        this.attractCamera();
      }

      this.updateAmbient(dt);
      if (this.mesher) this.mesher.flushDirty(24);
      this.renderer.clear();
      this.renderer.render(this.scene, this.camera);
      this.hand.render();
    }
  }

  GV.Game = Game;
  window.addEventListener('DOMContentLoaded', () => {
    const game = new Game();
    GV.game = game;
    game.init();
  });
})();
