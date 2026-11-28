/* Gravitopia — the floating isles: a hand-composed archipelago with procedural detail. */
(function () {
  const GV = (window.GV = window.GV || {});

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function noise2(a, b) {
    return Math.sin(a * 0.83 + b * 0.41) * 0.5 +
           Math.sin(a * 0.27 - b * 0.77 + 1.7) * 0.32 +
           Math.sin(a * 1.31 + b * 1.13 + 0.4) * 0.18;
  }

  const ISLANDS = [
    // the spawn isle
    { cx: 0,   cz: 0,   cy: 18, rx: 12, rz: 10, ry: 6,  trees: 3, gate: { ox: 8, oz: -4 } },
    { cx: -30, cz: -22, cy: 25, rx: 9,  rz: 8,  ry: 5,  trees: 2 },
    { cx: 31,  cz: -31, cy: 31, rx: 10, rz: 8,  ry: 6,  trees: 2, gate: { ox: -4.5, oz: 3 } },
    { cx: 45,  cz: 7,   cy: 12, rx: 7,  rz: 7,  ry: 4,  trees: 1 },
    { cx: -23, cz: 25,  cy: 41, rx: 8,  rz: 7,  ry: 5,  trees: 2, gate: { ox: 3, oz: 2.5 } },
    { cx: 9,   cz: 33,  cy: 49, rx: 6,  rz: 6,  ry: 4,  trees: 1 },
    { cx: -49, cz: -3,  cy: 31, rx: 6,  rz: 6,  ry: 5,  trees: 1 },
    { cx: 19,  cz: 9,   cy: 7,  rx: 8,  rz: 7,  ry: 4,  trees: 1 },
    { cx: -9,  cz: -9,  cy: 64, rx: 6,  rz: 5,  ry: 4,  trees: 1 },
    { cx: 52,  cz: 36,  cy: 37, rx: 6,  rz: 6,  ry: 4,  trees: 1 },
    { cx: -39, cz: 44,  cy: 13, rx: 7,  rz: 6,  ry: 4,  trees: 1 },
    { cx: -4,  cz: -49, cy: 31, rx: 7,  rz: 7,  ry: 5,  trees: 1 }
  ];

  function generate(seed) {
    seed = seed || 20261128;
    const rnd = mulberry32(seed);
    const world = new GV.World();

    function addIsland(opts) {
      const { cx, cy, cz, rx, ry, rz } = opts;
      const topMap = new Map();
      const bottomMap = new Map();
      let minY = Infinity, maxY = -Infinity, count = 0;
      const wob = (opts.wobble === undefined ? 0.22 : opts.wobble);

      const x0 = Math.floor(cx - rx - 1), x1 = Math.ceil(cx + rx + 1);
      const z0 = Math.floor(cz - rz - 1), z1 = Math.ceil(cz + rz + 1);

      for (let x = x0; x <= x1; x++) {
        for (let z = z0; z <= z1; z++) {
          const nx = (x + 0.5 - cx) / rx;
          const nz = (z + 0.5 - cz) / rz;
          const d2 = nx * nx + nz * nz;
          if (d2 >= 1) continue;
          const shape = Math.sqrt(1 - d2);
          const n = noise2(x * 0.33 + seed * 0.001, z * 0.33);

          const topH = ry * shape * (1 + wob * n) + (rnd() - 0.5) * 1.1;
          // underside is a little more jagged and taper-y than the dome
          const botH = ry * shape * (0.78 + wob * 0.8 * noise2(x * 0.5, z * 0.41 + 7)) +
                       (rnd() - 0.5) * 1.5 + 0.6;

          let top = Math.floor(cy + topH);
          let bottom = Math.floor(cy - botH);
          if (top < bottom) { top = bottom; }

          for (let y = bottom; y <= top; y++) {
            let id;
            if (y === top) id = 'skygrass';
            else if (y > cy + topH * 0.42) id = 'cloudstone';
            else id = 'deeprock';

            const r = rnd();
            if (y < top && r < 0.014) id = 'amberstone';
            else if (y < top && r < 0.021) id = 'sunstone';
            else if (y < top - 2 && r > 0.992) id = 'mistglass';

            world.setBlock(x, y, z, id);
            count++;
          }

          topMap.set(x + ',' + z, top);
          bottomMap.set(x + ',' + z, bottom);
          if (top > maxY) maxY = top;
          if (bottom < minY) minY = bottom;
        }
      }

      const meta = {
        cx, cy, cz, rx, ry, rz,
        topMap, bottomMap, minY, maxY, count,
        canopy: !!opts.canopy,
        label: opts.label || 'isle'
      };
      world.addIsland(meta);
      return meta;
    }

    function topAt(meta, x, z) {
      return meta.topMap.get(Math.floor(x) + ',' + Math.floor(z));
    }

    function clearAt(x, y, z) {
      if (world.get(x, y, z)) world.setBlock(x, y, z, null);
    }

    // ----- main islands -----
    const main = ISLANDS.map((spec) => addIsland(spec));

    const treeSpots = [];
    const gateSpots = [];
    for (const spec of ISLANDS) {
      if (spec.gate) {
        gateSpots.push({ x: spec.cx + spec.gate.ox, z: spec.cz + spec.gate.oz });
      }
    }

    function placeShrub(x, z, id) {
      const surface = world.columnTop(x, z, 90, -20);
      if (surface === null) return;
      if (world.get(x, surface + 1, z)) return;
      world.setBlock(x, surface + 1, z, id);
    }

    function plantTree(meta, x, z) {
      const top = topAt(meta, x, z);
      if (top === undefined) return false;
      if (world.get(x, top + 1, z)) return false;
      const height = 3 + Math.floor(rnd() * 3);
      for (let i = 1; i <= height; i++) world.setBlock(x, top + i, z, 'skywood');
      const crown = top + height;
      for (let dy = 0; dy <= 2; dy++) {
        const rad = dy === 2 ? 1.35 : 2.15;
        for (let dx = -2; dx <= 2; dx++) {
          for (let dz = -2; dz <= 2; dz++) {
            if (dx === 0 && dz === 0 && dy === 0) continue;
            if (dx * dx + dz * dz > rad * rad) continue;
            const lx = x + dx, ly = crown + dy, lz = z + dz;
            if (world.get(lx, ly, lz)) continue;
            const id = rnd() < 0.17 ? 'blossomleaf' : 'leafpuff';
            world.setBlock(lx, ly, lz, id);
          }
        }
      }
      // one bright blossom right on the crown
      world.setBlock(x, crown + 3, z, 'blossomleaf');
      treeSpots.push({ x, z });
      return true;
    }

    const SPAWN_X = 0, SPAWN_Z = 4;

    for (let i = 0; i < main.length; i++) {
      const meta = main[i];
      const specs = ISLANDS[i];
      let planted = 0;
      for (let attempt = 0; attempt < 40 && planted < specs.trees; attempt++) {
        const a = rnd() * Math.PI * 2;
        const rr = 0.15 + rnd() * 0.5;
        const x = Math.floor(meta.cx + Math.cos(a) * meta.rx * rr);
        const z = Math.floor(meta.cz + Math.sin(a) * meta.rz * rr);
        let tooClose = false;
        if (i === 0 && (x - SPAWN_X) * (x - SPAWN_X) + (z - SPAWN_Z) * (z - SPAWN_Z) < 64) continue;
        for (const g of gateSpots) {
          if ((g.x - x) * (g.x - x) + (g.z - z) * (g.z - z) < 36) { tooClose = true; break; }
        }
        for (const t of treeSpots) {
          if ((t.x - x) * (t.x - x) + (t.z - z) * (t.z - z) < 20) { tooClose = true; break; }
        }
        if (tooClose) continue;
        if (plantTree(meta, x, z)) planted++;
      }
      // a few low puffs dotted around the rim
      for (let k = 0; k < 5; k++) {
        const a = rnd() * Math.PI * 2;
        const rr = 0.55 + rnd() * 0.35;
        const x = Math.floor(meta.cx + Math.cos(a) * meta.rx * rr);
        const z = Math.floor(meta.cz + Math.sin(a) * meta.rz * rr);
        if (i === 0 && (x - SPAWN_X) * (x - SPAWN_X) + (z - SPAWN_Z) * (z - SPAWN_Z) < 25) continue;
        placeShrub(x, z, rnd() < 0.2 ? 'blossomleaf' : 'leafpuff');
      }
    }

    // ----- flip gates and their floating canopies -----
    const gates = [];
    const canopies = [];
    for (let i = 0; i < ISLANDS.length; i++) {
      const spec = ISLANDS[i];
      if (!spec.gate) continue;
      const meta = main[i];
      let gx = Math.floor(spec.cx + spec.gate.ox);
      let gz = Math.floor(spec.cz + spec.gate.oz);

      // find the highest nearby surface so the gate platform has a view
      let platformY = -Infinity;
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          const t = topAt(meta, gx + dx, gz + dz);
          if (t !== undefined && t > platformY) platformY = t;
        }
      }
      if (!isFinite(platformY)) continue;

      // clear headroom for the arch
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          for (let dy = 1; dy <= 5; dy++) clearAt(gx + dx, platformY + dy, gz + dz);
        }
      }
      // flat platform + trim
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          const corner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
          world.setBlock(gx + dx, platformY, gz + dz, corner ? 'sunstone' : 'cloudstone');
          for (let dy = 1; dy <= 4; dy++) {
            if (!world.get(gx + dx, platformY - dy, gz + dz)) {
              world.setBlock(gx + dx, platformY - dy, gz + dz, 'deeprock');
            }
          }
        }
      }
      // lamp posts framing the walk-through path
      for (const side of [-1, 1]) {
        world.setBlock(gx + 2, platformY + 1, gz + side * 2, 'skywood');
        world.setBlock(gx + 2, platformY + 2, gz + side * 2, 'sunstone');
        world.setBlock(gx - 2, platformY + 1, gz + side * 2, 'skywood');
        world.setBlock(gx - 2, platformY + 2, gz + side * 2, 'sunstone');
      }

      const gate = {
        id: gates.length,
        x: gx + 0.5,
        y: platformY + 1,
        z: gz + 0.5,
        platformY,
        cooldown: 0,
        canopy: null
      };

      // a capped rock above the gate: flip up here and you land on its underside
      const canopy = addIsland({
        cx: gx + 0.5,
        cy: gate.y + 11,
        cz: gz + 0.5,
        rx: 5,
        rz: 4.2,
        ry: 2.4,
        canopy: true,
        wobble: 0.3,
        label: 'gate canopy'
      });
      gate.canopy = canopy;
      canopies.push(canopy);
      gates.push(gate);
    }

    // ----- small drifting rocks for depth -----
    const islets = [];
    const isletCount = 11;
    for (let i = 0; i < isletCount; i++) {
      let placed = false;
      for (let attempt = 0; attempt < 40 && !placed; attempt++) {
        const angle = rnd() * Math.PI * 2;
        const dist = 22 + rnd() * 55;
        const cx = Math.cos(angle) * dist;
        const cz = Math.sin(angle) * dist;
        const cy = -6 + rnd() * 70;
        const rx = 1.6 + rnd() * 2.2;
        const rz = 1.6 + rnd() * 2.2;
        const ry = 1 + rnd() * 1.6;
        let clear = true;
        for (const isl of world.islands) {
          const iso = isl.rx + 6;
          if ((isl.cx - cx) * (isl.cx - cx) + (isl.cz - cz) * (isl.cz - cz) < iso * iso &&
              Math.abs(isl.cy - cy) < isl.ry + ry + 7) { clear = false; break; }
        }
        if (!clear) continue;
        islets.push(addIsland({ cx, cy, cz, rx, rz, ry, wobble: 0.4, label: 'islet' }));
        placed = true;
      }
    }

    // ----- rope bridges and floating stepping stones joining every isle -----
    // A spanning tree guarantees each isle is reachable on foot. Endpoints sit on the
    // rim and every link is steered clear of the flip gates, so no bridge crosses a
    // gate platform or arch. Long or steep hops become floating stepping stones.
    const bridges = [];

    // Rim cells on the near side of an isle, with headroom, sorted by how far they
    // sit from the nearest flip gate. Several options let a link steer around a gate.
    function rimCandidates(meta, tx, tz) {
      const baseAng = Math.atan2(tz - meta.cz, tx - meta.cx);
      const offsets = [0, -0.16, 0.16, -0.32, 0.32, -0.48, 0.48, -0.64, 0.64, -0.8, 0.8];
      const seen = new Set();
      const out = [];
      for (const off of offsets) {
        const ang = baseAng + off;
        const ux = Math.cos(ang), uz = Math.sin(ang);
        let found = null;
        for (let r = 1.3; r >= 0.12; r -= 0.04) {
          const px = Math.floor(meta.cx + ux * meta.rx * r);
          const pz = Math.floor(meta.cz + uz * meta.rz * r);
          const key = px + ',' + pz;
          const top = meta.topMap.get(key);
          if (top === undefined) continue;
          if (world.get(px, top + 1, pz) || world.get(px, top + 2, pz)) continue;
          found = { x: px, z: pz, y: top };
          break;
        }
        if (!found) continue;
        const cellKey = found.x + ',' + found.z;
        if (seen.has(cellKey)) continue;
        seen.add(cellKey);
        let clear = Infinity;
        for (const gate of gates) {
          const d = Math.hypot(found.x + 0.5 - gate.x, found.z + 0.5 - gate.z);
          if (d < clear) clear = d;
        }
        found.gateClear = clear;
        out.push(found);
      }
      out.sort((a, b) => b.gateClear - a.gateClear);
      return out;
    }

    // Closest approach (in the XZ plane) from any flip gate to the link's straight line.
    function gateClearance(ra, rb) {
      const ax = ra.x + 0.5, az = ra.z + 0.5;
      const bx = rb.x + 0.5, bz = rb.z + 0.5;
      const vx = bx - ax, vz = bz - az;
      const len2 = vx * vx + vz * vz || 1;
      let clear = Infinity;
      for (const gate of gates) {
        let t = ((gate.x - ax) * vx + (gate.z - az) * vz) / len2;
        if (t < 0) t = 0; else if (t > 1) t = 1;
        const dx = gate.x - (ax + vx * t);
        const dz = gate.z - (az + vz * t);
        const d = Math.hypot(dx, dz);
        if (d < clear) clear = d;
      }
      return clear;
    }

    function chooseRims(a, b) {
      const ca = rimCandidates(a, b.cx, b.cz);
      const cb = rimCandidates(b, a.cx, a.cz);
      let best = null;
      for (const ra of ca) {
        for (const rb of cb) {
          if (Math.hypot(rb.x - ra.x, rb.z - ra.z) < 4) continue;
          const clear = gateClearance(ra, rb);
          if (!best || clear > best.clear) best = { ra, rb, clear };
          if (clear >= 6.5) return best;
        }
      }
      return best;
    }

    // Every integer cell a straight XZ line crosses, so a deck is a connected ribbon.
    function lineCells(ax, az, bx, bz) {
      let x = Math.floor(ax), z = Math.floor(az);
      const ex = Math.floor(bx), ez = Math.floor(bz);
      const dx = bx - ax, dz = bz - az;
      const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
      const tdx = dx !== 0 ? Math.abs(1 / dx) : Infinity;
      const tdz = dz !== 0 ? Math.abs(1 / dz) : Infinity;
      let tmx = dx !== 0 ? (dx > 0 ? (x + 1 - ax) / dx : (ax - x) / -dx) : Infinity;
      let tmz = dz !== 0 ? (dz > 0 ? (z + 1 - az) / dz : (az - z) / -dz) : Infinity;
      const cells = [{ x, z, t: 0 }];
      for (let guard = 0; guard < 400 && (x !== ex || z !== ez); guard++) {
        let t;
        if (tmx < tmz) { x += sx; t = tmx; tmx += tdx; }
        else { z += sz; t = tmz; tmz += tdz; }
        cells.push({ x, z, t: Math.min(1, t) });
      }
      return cells;
    }

    function buildRopeBridge(ra, rb) {
      const dx = rb.x - ra.x, dz = rb.z - ra.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 4) return null;
      const ux = dx / dist, uz = dz / dist;
      const px = -uz, pz = ux;
      const sag = Math.min(2.4, dist * 0.08);
      const deckAt = (t) => Math.round(ra.y + (rb.y - ra.y) * t - Math.sin(Math.PI * t) * sag);

      // planks cover every crossed cell and never rise or drop more than one block at
      // a time, so the deck is walkable in both directions without jumping
      let prevY = ra.y;
      for (const cell of lineCells(ra.x, ra.z, rb.x, rb.z)) {
        let y = deckAt(cell.t);
        if (y > prevY + 1) y = prevY + 1;
        if (y < prevY - 1) y = prevY - 1;
        prevY = y;
        for (const off of [-1, 0, 1]) {
          const wx = Math.round(cell.x + px * off);
          const wz = Math.round(cell.z + pz * off);
          if (!world.get(wx, y, wz)) world.setBlock(wx, y, wz, 'skywood');
        }
      }

      // posts and two rope rails, one on each side of the planks
      const steps = Math.max(3, Math.round(dist));
      const indexStep = Math.max(3, Math.round(steps / 6));
      const marks = [];
      for (let i = 0; i < steps; i += indexStep) marks.push(i);
      marks.push(steps);
      const ropes = [];
      const posts = [];
      let prev = null;
      for (const i of marks) {
        const t = i / steps;
        const x = ra.x + dx * t;
        const z = ra.z + dz * t;
        const y = deckAt(t);
        const side = [];
        for (const off of [-1.45, 1.45]) {
          const wx = x + px * off;
          const wz = z + pz * off;
          posts.push({ x: wx, y: y + 1.6, z: wz });
          side.push([wx, y + 2.12, wz]);
        }
        if (prev) {
          ropes.push({ a: prev[0], b: side[0] });
          ropes.push({ a: prev[1], b: side[1] });
        }
        prev = side;
      }
      return { kind: 'bridge', ropes, posts, a: ra, b: rb };
    }

    function buildSteppingStones(ra, rb) {
      const dx = rb.x - ra.x, dz = rb.z - ra.z;
      const dist = Math.hypot(dx, dz);
      const dy = rb.y - ra.y;
      if (dist < 4) return null;
      // at most one block of climb per stone, and about three blocks between pads
      const n = Math.max(3, Math.ceil(dist / 3.2), Math.ceil(Math.abs(dy)));
      let prevY = ra.y;
      for (let i = 1; i < n; i++) {
        const t = i / n;
        let y = Math.round(ra.y + dy * t);
        if (y > prevY + 1) y = prevY + 1;
        if (y < prevY - 1) y = prevY - 1;
        prevY = y;
        const x = Math.round(ra.x + dx * t);
        const z = Math.round(ra.z + dz * t);
        for (let ox = 0; ox <= 1; ox++) {
          for (let oz = 0; oz <= 1; oz++) {
            if (!world.get(x + ox, y, z + oz)) {
              world.setBlock(x + ox, y, z + oz, i % 2 ? 'cloudstone' : 'mistglass');
            }
          }
        }
        if (i % 2 === 0 && !world.get(x, y - 2, z)) world.setBlock(x, y - 2, z, 'sunstone');
      }
      return { kind: 'stones', ropes: [], posts: [], a: ra, b: rb };
    }

    // Cheapest links first, but only between isles that are not already joined, so the
    // built network is a spanning tree: one continuous walk across every isle. Height
    // differences are penalised so links prefer gentle, climbable crossings.
    const bridgePairs = [];
    for (let i = 0; i < main.length; i++) {
      for (let j = i + 1; j < main.length; j++) {
        const a = main[i], b = main[j];
        const horiz = Math.hypot(a.cx - b.cx, a.cz - b.cz);
        const rise = Math.abs(a.cy - b.cy);
        const cost = horiz + 3 * Math.max(0, rise - horiz * 0.45);
        bridgePairs.push({ i, j, cost });
      }
    }
    bridgePairs.sort((p, q) => p.cost - q.cost);

    const parent = main.map((_, i) => i);
    function findRoot(i) {
      while (parent[i] !== i) {
        parent[i] = parent[parent[i]];
        i = parent[i];
      }
      return i;
    }

    let components = main.length;
    for (const pair of bridgePairs) {
      if (components <= 1) break;
      if (findRoot(pair.i) === findRoot(pair.j)) continue;
      const a = main[pair.i], b = main[pair.j];
      const rims = chooseRims(a, b);
      if (!rims || rims.clear < 4.2) continue;
      const ra = rims.ra, rb = rims.rb;
      const horiz = Math.hypot(rb.x - ra.x, rb.z - ra.z);
      const rise = Math.abs(rb.y - ra.y);
      if (horiz < 4) continue;
      let built;
      if (rise > horiz * 0.9 || horiz > 40 || rise > 14) built = buildSteppingStones(ra, rb);
      else built = buildRopeBridge(ra, rb);
      if (!built) continue;
      built.gateClearance = rims.clear;
      built.pair = [pair.i, pair.j];
      bridges.push(built);
      parent[findRoot(pair.i)] = findRoot(pair.j);
      components--;
    }

    // ----- the ten glowshards -----
    const shardSpots = [
      { island: main[0], side: 'top' },
      { island: main[1], side: 'top' },
      { island: main[2], side: 'top' },
      { island: main[2], side: 'bottom' },
      { island: main[3], side: 'top' },
      { island: main[4], side: 'bottom' },
      { island: main[5], side: 'top' },
      { island: main[7], side: 'bottom' },
      { island: canopies[0], side: 'bottom' },
      { island: canopies[1], side: 'bottom' }
    ];

    const shards = [];
    const usedShardCols = new Set();

    function placeShard(meta, side) {
      if (!meta) return null;
      for (let attempt = 0; attempt < 80; attempt++) {
        const a = rnd() * Math.PI * 2;
        const rr = (side === 'top' ? 0.12 : 0.15) + rnd() * 0.48;
        const x = Math.floor(meta.cx + Math.cos(a) * meta.rx * rr);
        const z = Math.floor(meta.cz + Math.sin(a) * meta.rz * rr);
        const colKey = x + ',' + z;
        if (usedShardCols.has(colKey)) continue;
        const y = side === 'top' ? meta.topMap.get(colKey) : meta.bottomMap.get(colKey);
        if (y === undefined) continue;

        const existing = side === 'top' ? meta.topMap.get(colKey) : meta.bottomMap.get(colKey);
        if (existing === undefined) continue;

        if (side === 'top') {
          // keep the shard visible from above and out of tree/gate structures
          let blocked = false;
          for (let dy = 1; dy <= 4; dy++) {
            if (world.get(x, y + dy, z)) { blocked = true; break; }
          }
          const here = world.get(x, y, z);
          if (!here || here === 'leafpuff' || here === 'blossomleaf' || here === 'skywood') blocked = true;
          if (blocked) continue;
        } else {
          if (world.get(x, y - 1, z)) continue;
          const here = world.get(x, y, z);
          if (!here) continue;
        }

        world.setBlock(x, y, z, 'glowshard');
        world.shardBlocks.set(x + ',' + y + ',' + z, true);
        usedShardCols.add(colKey);
        return { x, y, z, side };
      }
      return null;
    }

    for (const spot of shardSpots) {
      const s = placeShard(spot.island, spot.side);
      if (s) shards.push(s);
    }

    // safety net: if any placement failed, fill up from the remaining isles
    if (shards.length < 10) {
      const pool = main.concat(canopies, islets);
      for (const meta of pool) {
        if (shards.length >= 10) break;
        const s = placeShard(meta, rnd() < 0.5 ? 'top' : 'bottom');
        if (s) shards.push(s);
      }
    }

    // ----- little voxel flowers scattered over the grass (decorative, no collision) -----
    const flowerColours = ['#ff7d97', '#ffd166', '#fff7ea', '#8fb4ff'];
    const flowers = [];
    const flowerCols = new Set();
    for (let attempt = 0; attempt < 420 && flowers.length < 200; attempt++) {
      const meta = main[Math.floor(rnd() * main.length)];
      const a = rnd() * Math.PI * 2;
      const rr = Math.sqrt(rnd()) * 0.88;
      const x = Math.floor(meta.cx + Math.cos(a) * meta.rx * rr);
      const z = Math.floor(meta.cz + Math.sin(a) * meta.rz * rr);
      const key = x + ',' + z;
      if (flowerCols.has(key)) continue;
      const top = meta.topMap.get(key);
      if (top === undefined) continue;
      if (world.get(x, top, z) !== 'skygrass') continue;
      if (world.get(x, top + 1, z) || world.get(x, top + 2, z)) continue;
      flowerCols.add(key);
      flowers.push({
        x, y: top + 1, z,
        colour: flowerColours[Math.floor(rnd() * flowerColours.length)],
        phase: rnd() * Math.PI * 2,
        scale: 0.8 + rnd() * 0.55
      });
    }

    // ----- spawn on the home isle, looking out over the archipelago -----
    let spawnX = SPAWN_X, spawnZ = SPAWN_Z, spawnTop = -Infinity;
    const home = main[0];
    for (const [sx, sz] of [[SPAWN_X, SPAWN_Z], [1, 4], [0, 3], [-1, 4], [0, 2], [-2, 3], [2, 2]]) {
      const top = topAt(home, sx, sz);
      if (top === undefined) continue;
      let clear = true;
      for (let dy = 1; dy <= 3; dy++) if (world.get(sx, top + dy, sz)) clear = false;
      if (!clear) continue;
      spawnX = sx; spawnZ = sz; spawnTop = top; break;
    }
    if (!isFinite(spawnTop)) spawnTop = home.maxY;

    world.markAllDirty();

    return {
      seed,
      world,
      islands: main,
      canopies,
      islets,
      gates,
      shards,
      bridges,
      flowers,
      spawn: {
        x: spawnX + 0.5,
        y: spawnTop + 1,
        z: spawnZ + 0.5,
        yaw: -0.72,
        pitch: -0.06
      }
    };
  }

  GV.generateWorld = generate;
})();
