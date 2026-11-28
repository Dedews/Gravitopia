/* Gravitopia — sparse voxel store with chunk bookkeeping. */
(function () {
  const GV = (window.GV = window.GV || {});
  const CHUNK = 16;

  function bkey(x, y, z) { return x + ',' + y + ',' + z; }
  function ckey(cx, cy, cz) { return cx + ',' + cy + ',' + cz; }

  class World {
    constructor() {
      this.blocks = new Map();       // "x,y,z" -> block id
      this.chunks = new Map();       // "cx,cy,cz" -> Set("x,y,z")
      this.dirty = new Set();        // chunk keys waiting for a remesh
      this.islands = [];
      this.shardBlocks = new Map();  // "x,y,z" -> true
      this.CHUNK = CHUNK;
    }

    get(x, y, z) {
      return this.blocks.get(bkey(x, y, z)) || null;
    }

    isSolid(x, y, z) {
      return this.blocks.has(bkey(x, y, z));
    }

    setBlock(x, y, z, id) {
      const k = bkey(x, y, z);
      const old = this.blocks.get(k) || null;
      if (old === id) return false;
      if (!id) {
        this.blocks.delete(k);
      } else {
        this.blocks.set(k, id);
      }
      // keep the chunk's block set in step
      const cx = Math.floor(x / CHUNK), cy = Math.floor(y / CHUNK), cz = Math.floor(z / CHUNK);
      const ck = ckey(cx, cy, cz);
      let set = this.chunks.get(ck);
      if (!set) { set = new Set(); this.chunks.set(ck, set); }
      if (id) set.add(k); else set.delete(k);
      if (!set.size) this.chunks.delete(ck);

      // remesh this chunk and any chunk across a changed boundary
      this.dirty.add(ck);
      const lx = ((x % CHUNK) + CHUNK) % CHUNK;
      const ly = ((y % CHUNK) + CHUNK) % CHUNK;
      const lz = ((z % CHUNK) + CHUNK) % CHUNK;
      const nx = [0], ny = [0], nz = [0];
      if (lx === 0) nx.push(-1); if (lx === CHUNK - 1) nx.push(1);
      if (ly === 0) ny.push(-1); if (ly === CHUNK - 1) ny.push(1);
      if (lz === 0) nz.push(-1); if (lz === CHUNK - 1) nz.push(1);
      for (const dx of nx) for (const dy of ny) for (const dz of nz) {
        this.dirty.add(ckey(cx + dx, cy + dy, cz + dz));
      }
      return true;
    }

    removeBlock(x, y, z) {
      const id = this.get(x, y, z);
      if (!id) return null;
      this.setBlock(x, y, z, null);
      this.shardBlocks.delete(bkey(x, y, z));
      return id;
    }

    markAllDirty() {
      for (const ck of this.chunks.keys()) this.dirty.add(ck);
    }

    // highest solid cell in a column, scanning between two y values
    columnTop(x, z, maxY, minY) {
      const hi = maxY === undefined ? 120 : maxY;
      const lo = minY === undefined ? -80 : minY;
      for (let y = hi; y >= lo; y--) {
        if (this.isSolid(x, y, z)) return y;
      }
      return null;
    }

    // lowest solid cell in a column
    columnBottom(x, z, maxY, minY) {
      const hi = maxY === undefined ? 120 : maxY;
      const lo = minY === undefined ? -80 : minY;
      for (let y = lo; y <= hi; y++) {
        if (this.isSolid(x, y, z)) return y;
      }
      return null;
    }

    addIsland(meta) {
      this.islands.push(meta);
    }

    // Is the point beneath an island's underside (the gravity-flip band)?
    undersideZoneAt(x, y, z, depth) {
      const d = depth === undefined ? 6 : depth;
      for (let i = 0; i < this.islands.length; i++) {
        const isl = this.islands[i];
        if (!isl.bottomMap) continue;
        if ((x - isl.cx) / (isl.rx + 1) > 1 || (x - isl.cx) / (isl.rx + 1) < -1) continue;
        if ((z - isl.cz) / (isl.rz + 1) > 1 || (z - isl.cz) / (isl.rz + 1) < -1) continue;
        const bx = Math.floor(x), bz = Math.floor(z);
        const bottom = isl.bottomMap.get(bx + ',' + bz);
        if (bottom === undefined) continue;
        if (y <= bottom + 0.45 && y >= bottom - d) return true;
      }
      return false;
    }
  }

  GV.World = World;
  GV.bkey = bkey;
})();
