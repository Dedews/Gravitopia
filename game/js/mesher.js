/* Gravitopia — turns the sparse block map into culled chunk meshes. */
(function () {
  const GV = (window.GV = window.GV || {});

  // vertex order per face: top-left, bottom-left, top-right, bottom-right (seen from outside)
  const FACES = [
    { dir: [1, 0, 0],  shade: 0.88, verts: [[1, 1, 1], [1, 0, 1], [1, 1, 0], [1, 0, 0]], tile: 'side' },
    { dir: [-1, 0, 0], shade: 0.76, verts: [[0, 1, 0], [0, 0, 0], [0, 1, 1], [0, 0, 1]], tile: 'side' },
    { dir: [0, 1, 0],  shade: 1.0,  verts: [[0, 1, 0], [0, 1, 1], [1, 1, 0], [1, 1, 1]], tile: 'top' },
    { dir: [0, -1, 0], shade: 0.54, verts: [[0, 0, 1], [0, 0, 0], [1, 0, 1], [1, 0, 0]], tile: 'bottom' },
    { dir: [0, 0, 1],  shade: 0.94, verts: [[0, 1, 1], [0, 0, 1], [1, 1, 1], [1, 0, 1]], tile: 'side' },
    { dir: [0, 0, -1], shade: 0.68, verts: [[1, 1, 0], [1, 0, 0], [0, 1, 0], [0, 0, 0]], tile: 'side' }
  ];

  class Mesher {
    constructor(world, scene, renderer) {
      this.world = world;
      this.scene = scene;
      this.meshes = new Map();
      this.group = new THREE.Group();
      this.group.name = 'voxels';
      scene.add(this.group);

      const atlas = GV.Textures.get();
      const tex = atlas.texture;
      tex.anisotropy = renderer ? Math.min(4, renderer.capabilities.getMaxAnisotropy()) : 1;

      this.solidMat = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true });
      this.glowMat = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, toneMapped: false });
    }

    buildChunk(ck) {
      const set = this.world.chunks.get(ck);
      const existing = this.meshes.get(ck);

      if (!set || set.size === 0) {
        if (existing) {
          this._dispose(existing);
          this.meshes.delete(ck);
        }
        return;
      }

      const s = { pos: [], nor: [], uv: [], col: [], idx: [], v: 0 };
      const g = { pos: [], nor: [], uv: [], col: [], idx: [], v: 0 };

      for (const key of set) {
        const comma = key.split(',');
        const x = +comma[0], y = +comma[1], z = +comma[2];
        const id = this.world.blocks.get(key);
        if (!id) continue;
        const isGlow = !!GV.BLOCKS[id].glow;
        const out = isGlow ? g : s;

        for (let f = 0; f < 6; f++) {
          const face = FACES[f];
          const nx = x + face.dir[0], ny = y + face.dir[1], nz = z + face.dir[2];
          if (this.world.isSolid(nx, ny, nz)) continue;

          const tileIndex = GV.faceTile(id, face.tile);
          const uv = GV.Textures.tileUV(tileIndex, 0.25);
          const base = out.v;

          for (let k = 0; k < 4; k++) {
            const v = face.verts[k];
            out.pos.push(x + v[0], y + v[1], z + v[2]);
            out.nor.push(face.dir[0], face.dir[1], face.dir[2]);
            if (k === 0) out.uv.push(uv[0], uv[3]);
            else if (k === 1) out.uv.push(uv[0], uv[1]);
            else if (k === 2) out.uv.push(uv[2], uv[3]);
            else out.uv.push(uv[2], uv[1]);
            out.col.push(face.shade, face.shade, face.shade);
          }
          out.idx.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
          out.v += 4;
        }
      }

      const bundle = { solid: null, glow: null };
      if (s.pos.length) bundle.solid = this._mesh(s, this.solidMat, true);
      if (g.pos.length) bundle.glow = this._mesh(g, this.glowMat, false);

      if (existing) this._dispose(existing);

      const group = new THREE.Group();
      group.name = 'chunk ' + ck;
      if (bundle.solid) group.add(bundle.solid);
      if (bundle.glow) group.add(bundle.glow);
      this.group.add(group);
      bundle.group = group;
      this.meshes.set(ck, bundle);
    }

    _mesh(data, material, shadows) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(data.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(data.nor, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(data.col, 3));
      geo.setIndex(data.idx);
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, material);
      mesh.castShadow = shadows;
      mesh.receiveShadow = shadows;
      mesh.matrixAutoUpdate = false;
      return mesh;
    }

    _dispose(bundle) {
      if (bundle.group) this.group.remove(bundle.group);
      if (bundle.solid) bundle.solid.geometry.dispose();
      if (bundle.glow) bundle.glow.geometry.dispose();
    }

    buildAll() {
      const keys = new Set(this.world.chunks.keys());
      for (const ck of keys) this.buildChunk(ck);
    }

    dispose() {
      for (const bandle of this.meshes.values()) this._dispose(bandle);
      this.meshes.clear();
      this.scene.remove(this.group);
      this.solidMat.dispose();
      this.glowMat.dispose();
    }

    flushDirty(limit) {
      const dirty = this.world.dirty;
      let n = 0;
      const max = limit || 12;
      for (const ck of Array.from(dirty)) {
        dirty.delete(ck);
        this.buildChunk(ck);
        if (++n >= max) break;
      }
    }
  }

  GV.Mesher = Mesher;
})();
