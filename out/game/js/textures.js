/* Gravitopia — procedural 16x16 block textures, painted pixel by pixel into an atlas. */
(function () {
  const GV = (window.GV = window.GV || {});
  const TILE = 16;
  const COLS = 8;
  const ROWS = 2;

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hexToRgb(h) {
    return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  }
  function rgbCss(r, g, b, a) {
    if (a === undefined) return 'rgb(' + r + ',' + g + ',' + b + ')';
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }
  function jitter(rgb, amount, rnd) {
    const d = (rnd() * 2 - 1) * amount;
    return [Math.max(0, Math.min(255, rgb[0] + d)), Math.max(0, Math.min(255, rgb[1] + d)), Math.max(0, Math.min(255, rgb[2] + d))];
  }

  const painters = [];

  function paint(index, base, amount, rnd, extra) {
    painters[index] = function (ctx, size) {
      const rgb = hexToRgb(base);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const c = jitter(rgb, amount, rnd);
          ctx.fillStyle = rgbCss(c[0] | 0, c[1] | 0, c[2] | 0);
          ctx.fillRect(x, y, 1, 1);
        }
      }
      if (extra) extra(ctx, size, rnd);
    };
  }

  function px(ctx, x, y, colour) {
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, 1, 1);
  }

  function speckle(ctx, size, rnd, colours, count, minSize, maxSize) {
    for (let i = 0; i < count; i++) {
      const s = minSize + Math.floor(rnd() * (maxSize - minSize + 1));
      const x = Math.floor(rnd() * (size - s + 1));
      const y = Math.floor(rnd() * (size - s + 1));
      ctx.fillStyle = colours[Math.floor(rnd() * colours.length)];
      ctx.globalAlpha = 0.55 + rnd() * 0.45;
      ctx.fillRect(x, y, s, s);
    }
    ctx.globalAlpha = 1;
  }

  // 0 Skygrass top — mint turf with tiny blossoms
  paint(0, '#9bdb8f', 16, mulberry32(11), function (ctx, size, rnd) {
    speckle(ctx, size, rnd, ['#b9ecad', '#84c97d', '#c8f2bc', '#72bb74'], 26, 1, 2);
    for (let i = 0; i < 7; i++) px(ctx, Math.floor(rnd() * size), Math.floor(rnd() * size), i % 2 ? '#ffe9a8' : '#f8c6de');
  });

  // 1 Skygrass side — rich soil under a torn grass fringe
  paint(1, '#b58a6c', 13, mulberry32(12), function (ctx, size, rnd) {
    const grass = ['#8fd488', '#7cc57a', '#a5e19b'];
    for (let x = 0; x < size; x++) {
      const depth = 4 + Math.floor(rnd() * 4);
      for (let y = 0; y < depth; y++) {
        px(ctx, x, y, grass[(x + y) % grass.length]);
      }
      px(ctx, x, depth, '#6fb26c');
    }
    speckle(ctx, size, rnd, ['#9b7256', '#c99d7d', '#7f5a45'], 16, 1, 1);
  });

  // 2 Dirt / grass underside
  paint(2, '#ab8162', 14, mulberry32(13), function (ctx, size, rnd) {
    speckle(ctx, size, rnd, ['#936b50', '#c19673', '#7a5640', '#b98d6b'], 24, 1, 2);
  });

  // 3 Cloudstone — soft cream-lavender stone with cloud-like blotches
  paint(3, '#e8e3f3', 8, mulberry32(14), function (ctx, size, rnd) {
    speckle(ctx, size, rnd, ['#f7f3ff', '#d6cfea', '#ded7f0', '#fbf8ff'], 18, 1, 4);
    speckle(ctx, size, rnd, ['#c8c0e0'], 8, 1, 1);
  });

  // 4 Deeprock — dusky violet bedrock
  paint(4, '#8b83a7', 12, mulberry32(15), function (ctx, size, rnd) {
    speckle(ctx, size, rnd, ['#736b90', '#a49cbd', '#655d83', '#b5adc9'], 26, 1, 3);
    for (let i = 0; i < 4; i++) {
      const y = Math.floor(rnd() * size);
      ctx.fillStyle = 'rgba(88,78,120,0.6)';
      ctx.fillRect(0, y, size, 1);
    }
  });

  // 5 Glowshard ore — dark sky-rock veined with luminous cyan crystal
  paint(5, '#4d5a72', 10, mulberry32(16), function (ctx, size, rnd) {
    speckle(ctx, size, rnd, ['#3d4860', '#647490', '#38435a'], 20, 1, 2);
    const crystals = [[2, 10], [6, 7], [10, 11], [12, 4], [8, 12], [3, 5]];
    for (let i = 0; i < crystals.length; i++) {
      const [cx, cy] = crystals[i];
      const len = 2 + Math.floor(rnd() * 3);
      for (let k = 0; k < len; k++) {
        px(ctx, cx + (k % 2), cy - k, k === 0 ? '#eafffb' : '#7ff3e0');
        px(ctx, cx + (k % 2) - 1, cy - k, '#3fd6c4');
      }
      px(ctx, cx - 1, cy + 1, '#4fe0d0');
      px(ctx, cx + 1, cy + 1, '#2ebfb4');
    }
    speckle(ctx, size, rnd, ['#b9fff3'], 5, 1, 1);
  });

  // 6 Skywood side — warm bark with vertical grain
  paint(6, '#b98b63', 10, mulberry32(17), function (ctx, size, rnd) {
    for (let x = 0; x < size; x += 3) {
      ctx.fillStyle = 'rgba(140, 96, 62, 0.55)';
      ctx.fillRect(x, 0, 1, size);
    }
    speckle(ctx, size, rnd, ['#cfa57c', '#a3744f', '#d9b48e'], 18, 1, 1);
  });

  // 7 Skywood top — growth rings
  paint(7, '#d3a97f', 8, mulberry32(18), function (ctx, size) {
    const mid = size / 2 - 0.5;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const d = Math.sqrt((x - mid) * (x - mid) + (y - mid) * (y - mid));
        if (Math.floor(d) % 3 === 0) px(ctx, x, y, '#b2845a');
        else if (Math.floor(d) % 3 === 1) px(ctx, x, y, '#e3bd92');
      }
    }
    px(ctx, 7, 7, '#8f6344');
    px(ctx, 8, 7, '#8f6344');
    px(ctx, 7, 8, '#8f6344');
    px(ctx, 8, 8, '#8f6344');
  });

  // 8 Leafpuff — fluffy mint leaves
  paint(8, '#84d4bc', 16, mulberry32(19), function (ctx, size, rnd) {
    speckle(ctx, size, rnd, ['#b5f0df', '#66bda6', '#9ce7d1', '#4fa48f'], 30, 1, 3);
    for (let i = 0; i < 6; i++) px(ctx, Math.floor(rnd() * size), Math.floor(rnd() * size), '#e2fff7');
  });

  // 9 Blossomleaf — rosy puffs
  paint(9, '#f0afd0', 15, mulberry32(20), function (ctx, size, rnd) {
    speckle(ctx, size, rnd, ['#ffd9ec', '#dc8fba', '#f8c3dd', '#c97ba5'], 30, 1, 3);
    for (let i = 0; i < 8; i++) px(ctx, Math.floor(rnd() * size), Math.floor(rnd() * size), '#fff2f8');
  });

  // 10 Amberstone — honeyed rock with bright flecks
  paint(10, '#edc069', 12, mulberry32(21), function (ctx, size, rnd) {
    speckle(ctx, size, rnd, ['#ffdf9a', '#d9a54b', '#f5d284'], 22, 1, 2);
    for (let i = 0; i < 5; i++) {
      const x = Math.floor(rnd() * size), y = Math.floor(rnd() * size);
      px(ctx, x, y, '#fff6cf');
      px(ctx, x + 1, y, '#f3d68d');
    }
  });

  // 11 Mistglass — pale glassy blue with diagonal shine
  paint(11, '#c6e6f3', 7, mulberry32(22), function (ctx, size) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if ((x + y) % 9 === 0) px(ctx, x, y, '#eafcff');
        if ((x - y + 32) % 13 === 0) px(ctx, x, y, '#9dcfe3');
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(3, 12, 5, 1);
    ctx.fillRect(11, 4, 3, 1);
  });

  // 12 Sunstone — glowing apricot mineral
  paint(12, '#ffd29b', 9, mulberry32(23), function (ctx, size, rnd) {
    const mid = size / 2 - 0.5;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const d = Math.sqrt((x - mid) * (x - mid) + (y - mid) * (y - mid));
        if (d < 3.2) px(ctx, x, y, '#fff4d2');
        else if (d < 5.4) px(ctx, x, y, '#ffc17a');
      }
    }
    speckle(ctx, size, rnd, ['#ffa962', '#fff0c4'], 10, 1, 1);
  });

  // 13 Cloud puff (used by the sky sprites, not a block)
  painters[13] = function (ctx, size) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.55, 'rgba(255,253,250,0.8)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  // 14 Soft spark (glow shard beacon / particles)
  painters[14] = function (ctx, size) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(220,255,250,1)');
    g.addColorStop(0.32, 'rgba(127,243,224,0.85)');
    g.addColorStop(1, 'rgba(127,243,224,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  let atlas = null;
  let tileCache = {};

  function buildAtlas() {
    const atlasCanvas = document.createElement('canvas');
    atlasCanvas.width = COLS * TILE;
    atlasCanvas.height = ROWS * TILE;
    const actx = atlasCanvas.getContext('2d');
    actx.imageSmoothingEnabled = false;

    for (let i = 0; i < COLS * ROWS; i++) {
      const tileCanvas = document.createElement('canvas');
      tileCanvas.width = TILE;
      tileCanvas.height = TILE;
      const tctx = tileCanvas.getContext('2d');
      tctx.imageSmoothingEnabled = false;
      if (painters[i]) painters[i](tctx, TILE, mulberry32(1000 + i));
      else { tctx.fillStyle = '#e8e3f3'; tctx.fillRect(0, 0, TILE, TILE); }
      actx.drawImage(tileCanvas, (i % COLS) * TILE, Math.floor(i / COLS) * TILE);
      tileCache[i] = tileCanvas.toDataURL('image/png');
    }

    const tex = new THREE.CanvasTexture(atlasCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;

    return { canvas: atlasCanvas, texture: tex };
  }

  function tileURL(index) {
    if (!atlas) return '';
    return tileCache[index] || '';
  }

  function tileUV(index, inset) {
    const inx = inset === undefined ? 0 : inset;
    const col = index % COLS;
    const row = Math.floor(index / COLS);
    const u0 = (col * TILE + inx) / (COLS * TILE);
    const u1 = ((col + 1) * TILE - inx) / (COLS * TILE);
    const v1 = 1 - (row * TILE + inx) / (ROWS * TILE);
    const v0 = 1 - ((row + 1) * TILE - inx) / (ROWS * TILE);
    return [u0, v0, u1, v1];
  }

  GV.Textures = {
    init: function () { if (!atlas) atlas = buildAtlas(); return atlas; },
    get: function () { return atlas; },
    tileURL: tileURL,
    tileUV: tileUV,
    TILE: TILE
  };
})();
