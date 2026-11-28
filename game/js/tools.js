/* Gravitopia — hand tools: blocky models, hotbar icons and the bow's arrow. */
(function () {
  const GV = (window.GV = window.GV || {});

  const C = {
    wood: 0xb07a4f,
    woodDark: 0x8a5b38,
    mint: 0x8fe3d1,
    mintDark: 0x4fb7a4,
    steel: 0xdff1f2,
    steelDark: 0x9db9c4,
    gold: 0xf6c66a,
    bow: 0xc58f5d,
    string: 0xf6ead6,
    feather: 0xffb3c8
  };

  const mats = new Map();
  function mat(colour) {
    let m = mats.get(colour);
    if (!m) {
      m = new THREE.MeshLambertMaterial({ color: colour });
      mats.set(colour, m);
    }
    return m;
  }

  function box(parent, colour, w, h, d, x, y, z, rx, ry, rz) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(colour));
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    parent.add(m);
    return m;
  }

  // Each model is built with the grip at the origin and the working end toward +Y.
  function buildItemModel(id) {
    const g = new THREE.Group();
    if (id === 'pickaxe') {
      box(g, C.wood, 0.055, 0.64, 0.055, 0, 0.3, 0);
      box(g, C.woodDark, 0.07, 0.1, 0.07, 0, 0.02, 0);
      box(g, C.mint, 0.4, 0.07, 0.09, 0, 0.62, 0);
      box(g, C.mint, 0.07, 0.17, 0.075, -0.19, 0.57, 0, 0, 0, 0.28);
      box(g, C.mint, 0.07, 0.17, 0.075, 0.19, 0.57, 0, 0, 0, -0.28);
      box(g, C.mintDark, 0.19, 0.05, 0.08, 0, 0.655, 0);
    } else if (id === 'axe') {
      box(g, C.wood, 0.055, 0.66, 0.055, 0, 0.31, 0);
      box(g, C.woodDark, 0.07, 0.1, 0.07, 0, 0.02, 0);
      box(g, C.steelDark, 0.12, 0.15, 0.07, 0.04, 0.6, 0);
      box(g, C.steel, 0.21, 0.24, 0.055, 0.12, 0.58, 0, 0, 0, -0.24);
      box(g, C.steel, 0.13, 0.2, 0.05, 0.22, 0.47, 0, 0, 0, -0.6);
    } else if (id === 'shovel') {
      box(g, C.wood, 0.055, 0.62, 0.055, 0, 0.29, 0);
      box(g, C.woodDark, 0.07, 0.09, 0.07, 0, 0.02, 0);
      box(g, C.steelDark, 0.07, 0.09, 0.07, 0, 0.6, 0);
      box(g, C.steel, 0.2, 0.22, 0.055, 0, 0.66, 0.01, 0.12, 0, 0);
      box(g, C.steelDark, 0.2, 0.05, 0.06, 0, 0.77, 0.01);
    } else if (id === 'sword') {
      box(g, C.woodDark, 0.07, 0.17, 0.07, 0, 0.08, 0);
      box(g, C.gold, 0.28, 0.055, 0.09, 0, 0.18, 0);
      box(g, C.gold, 0.07, 0.07, 0.07, 0, 0.18, 0);
      box(g, C.steel, 0.075, 0.5, 0.035, 0, 0.46, 0);
      box(g, C.steel, 0.055, 0.1, 0.03, 0, 0.74, 0, 0, 0, 0.18);
      box(g, C.steelDark, 0.02, 0.46, 0.02, -0.02, 0.46, 0.022);
    } else if (id === 'bow') {
      box(g, C.bow, 0.06, 0.26, 0.06, 0, 0.3, 0);
      box(g, C.bow, 0.055, 0.24, 0.055, -0.1, 0.53, 0.01, 0, 0, 0.5);
      box(g, C.bow, 0.055, 0.24, 0.055, 0.1, 0.53, 0.01, 0, 0, -0.5);
      box(g, C.bow, 0.05, 0.2, 0.05, -0.17, 0.68, 0.02, 0, 0, 0.22);
      box(g, C.bow, 0.05, 0.2, 0.05, 0.17, 0.68, 0.02, 0, 0, -0.22);
      box(g, C.string, 0.012, 0.67, 0.012, 0, 0.6, 0.06);
      box(g, C.gold, 0.06, 0.1, 0.06, 0, 0.32, 0.01);
    }
    return g;
  }

  // 64x64 pixel-art icon, painted in code (no image files)
  function drawIcon(id) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const line = (x1, y1, x2, y2, w, colour) => {
      ctx.strokeStyle = colour;
      ctx.lineWidth = w;
      ctx.lineCap = 'square';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };
    const rect = (x, y, w, h, colour) => {
      ctx.fillStyle = colour;
      ctx.fillRect(x, y, w, h);
    };
    // shared handle, rising from bottom-left toward the working end
    line(20, 52, 38, 22, 8, '#8a5b38');
    line(22, 50, 38, 24, 4, '#c39a70');
    if (id === 'pickaxe') {
      line(20, 20, 44, 10, 9, '#8fe3d1');
      rect(16, 14, 10, 6, '#4fb7a4');
      rect(46, 6, 8, 8, '#4fb7a4');
      rect(30, 12, 12, 6, '#c8fff4');
    } else if (id === 'axe') {
      rect(30, 6, 20, 22, '#dff1f2');
      rect(38, 20, 16, 12, '#9db9c4');
      rect(28, 10, 8, 14, '#ffffff');
    } else if (id === 'shovel') {
      rect(32, 6, 20, 20, '#dff1f2');
      rect(34, 22, 16, 8, '#9db9c4');
      rect(36, 10, 8, 12, '#ffffff');
    } else if (id === 'sword') {
      line(44, 8, 26, 38, 8, '#dff1f2');
      line(44, 8, 26, 38, 3, '#ffffff');
      rect(18, 38, 18, 6, '#f6c66a');
      line(18, 44, 12, 54, 7, '#8a5b38');
    } else if (id === 'bow') {
      ctx.strokeStyle = '#c58f5d';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(24, 32, 22, -1.15, 1.15);
      ctx.stroke();
      line(34, 13, 34, 51, 2, '#f6ead6');
      rect(25, 28, 7, 9, '#f6c66a');
    }
    return c.toDataURL('image/png');
  }

  const TOOLS = [
    {
      id: 'pickaxe', name: 'Pickaxe', reach: 6.6, repeat: 0.26,
      power: { stone: 1, crystal: 1, wood: 0.5, soil: 0.55 },
      hand: { pos: [0.0, 0.02, 0.0], rot: [0.12, 0.0, 0.5], scale: 1.0 }
    },
    {
      id: 'axe', name: 'Axe', reach: 6.3, repeat: 0.26,
      power: { wood: 1, soil: 0.55, stone: 0.4, crystal: 0.3 },
      hand: { pos: [0.0, 0.02, 0.0], rot: [0.1, 0.0, 0.46], scale: 1.0 }
    },
    {
      id: 'shovel', name: 'Shovel', reach: 6.3, repeat: 0.26,
      power: { soil: 1, wood: 0.5, stone: 0.4, crystal: 0.3 },
      hand: { pos: [0.0, 0.02, 0.0], rot: [0.05, 0.0, 0.42], scale: 1.0 }
    },
    {
      id: 'sword', name: 'Sword', reach: 3.5, repeat: 0.45,
      power: { stone: 1, crystal: 1, wood: 1, soil: 1 },
      hand: { pos: [0.0, 0.02, 0.0], rot: [0.1, 0.0, 0.55], scale: 1.0 }
    },
    {
      id: 'bow', name: 'Bow', reach: 0, repeat: 0.9, ranged: true,
      hand: { pos: [0.0, 0.06, -0.02], rot: [0.0, 0.0, 0.12], scale: 1.05 }
    }
  ];

  function toolIndex(id) {
    for (let i = 0; i < TOOLS.length; i++) if (TOOLS[i].id === id) return i;
    return 0;
  }

  function toolPower(tool, blockId) {
    const def = GV.BLOCKS[blockId];
    if (!def || !tool.power) return 0.3;
    return tool.power[def.material] === undefined ? 0.3 : tool.power[def.material];
  }

  // ----- arrows -----
  const arrowGeoCache = {
    shaft: new THREE.BoxGeometry(0.045, 0.045, 0.62),
    tip: new THREE.BoxGeometry(0.09, 0.09, 0.16),
    fletch: new THREE.BoxGeometry(0.13, 0.13, 0.1)
  };
  const arrowMats = {
    shaft: new THREE.MeshLambertMaterial({ color: 0xd9b98f }),
    tip: new THREE.MeshLambertMaterial({ color: 0x8fe3d1 }),
    fletch: new THREE.MeshLambertMaterial({ color: 0xffb3c8 })
  };

  class Arrow {
    constructor(scene, world, origin, dir, gravityDir) {
      this.scene = scene;
      this.world = world;
      this.group = new THREE.Group();
      const shaft = new THREE.Mesh(arrowGeoCache.shaft, arrowMats.shaft);
      shaft.rotation.x = Math.PI / 2;
      const tip = new THREE.Mesh(arrowGeoCache.tip, arrowMats.tip);
      tip.position.z = 0.32;
      tip.rotation.x = Math.PI / 4;
      const fletch = new THREE.Mesh(arrowGeoCache.fletch, arrowMats.fletch);
      fletch.position.z = -0.27;
      fletch.rotation.z = Math.PI / 4;
      const fletch2 = fletch.clone();
      fletch2.rotation.z = -Math.PI / 4;
      this.group.add(shaft, tip, fletch, fletch2);
      this.group.position.copy(origin);
      this.vel = dir.clone().normalize().multiplyScalar(30);
      this.gravityDir = gravityDir || -1;
      this.life = 3.2;
      this.align();
      scene.add(this.group);
    }

    align() {
      const d = this.vel.clone().normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
      this.group.quaternion.copy(q);
    }

    update(dt) {
      this.vel.y += this.gravityDir * 17 * dt;
      const steps = Math.max(1, Math.ceil(this.vel.length() * dt / 0.18));
      const step = dt / steps;
      for (let i = 0; i < steps; i++) {
        this.group.position.addScaledVector(this.vel, step);
        const x = Math.floor(this.group.position.x);
        const y = Math.floor(this.group.position.y);
        const z = Math.floor(this.group.position.z);
        if (this.world.isSolid(x, y, z)) {
          return { x, y, z };
        }
      }
      this.align();
      this.life -= dt;
      if (this.life <= 0) return 'expired';
      return null;
    }

    dispose() {
      this.scene.remove(this.group);
    }
  }

  GV.TOOLS = TOOLS;
  GV.toolIndex = toolIndex;
  GV.toolPower = toolPower;
  GV.buildItemModel = buildItemModel;
  GV.drawToolIcon = drawIcon;
  GV.Arrow = Arrow;
})();
