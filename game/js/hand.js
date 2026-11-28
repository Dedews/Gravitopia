/* Gravitopia — first-person voxel arm, drawn in a small overlay scene. */
(function () {
  const GV = (window.GV = window.GV || {});

  const SKIN = 0xf0c6a3;
  const SKIN_DARK = 0xd9a87f;
  const SLEEVE = 0x8fe3d1;
  const SLEEVE_DARK = 0x5ebfae;

  class Hand {
    constructor(renderer) {
      this.renderer = renderer;
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(60, 1, 0.01, 4);
      this.scene.add(this.camera);

      this.scene.add(new THREE.AmbientLight(0xfff5e8, 1.55));
      const key = new THREE.DirectionalLight(0xfff1d6, 2.2);
      key.position.set(0.6, 1, 0.8);
      this.scene.add(key);
      const rim = new THREE.DirectionalLight(0xbfe9ff, 0.85);
      rim.position.set(-1, 0.2, -0.6);
      this.scene.add(rim);

      this.root = new THREE.Group();
      this.basePos = new THREE.Vector3(0.49, -0.52, -0.95);
      this.baseRot = new THREE.Euler(0.14, -0.34, 0.06);
      this.root.position.copy(this.basePos);
      this.root.rotation.copy(this.baseRot);
      this.root.scale.setScalar(0.5);
      this.scene.add(this.root);

      const skinMat = new THREE.MeshLambertMaterial({ color: SKIN });
      const skinDarkMat = new THREE.MeshLambertMaterial({ color: SKIN_DARK });
      const sleeveMat = new THREE.MeshLambertMaterial({ color: SLEEVE });
      const sleeveDarkMat = new THREE.MeshLambertMaterial({ color: SLEEVE_DARK });

      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.54, 0.17), skinMat);
      forearm.position.set(0.06, -0.3, 0.1);
      forearm.rotation.set(0.26, 0, -0.32);
      this.root.add(forearm);

      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.23), sleeveMat);
      sleeve.position.set(0.19, -0.55, 0.2);
      sleeve.rotation.set(0.26, 0, -0.32);
      this.root.add(sleeve);
      const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.06, 0.24), sleeveDarkMat);
      cuff.position.set(0.17, -0.47, 0.18);
      cuff.rotation.set(0.26, 0, -0.32);
      this.root.add(cuff);

      const fist = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.21, 0.2), skinMat);
      fist.position.set(-0.01, -0.02, 0);
      this.root.add(fist);
      const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.12), skinDarkMat);
      thumb.position.set(-0.09, 0.02, 0.07);
      thumb.rotation.z = 0.35;
      this.root.add(thumb);

      this.items = {};
      this.itemHolder = new THREE.Group();
      this.root.add(this.itemHolder);
      for (const tool of GV.TOOLS) {
        const model = GV.buildItemModel(tool.id);
        const h = tool.hand || {};
        if (h.pos) model.position.set(h.pos[0], h.pos[1], h.pos[2]);
        if (h.rot) model.rotation.set(h.rot[0], h.rot[1], h.rot[2]);
        if (h.scale) model.scale.setScalar(h.scale);
        model.visible = false;
        this.itemHolder.add(model);
        this.items[tool.id] = model;
      }
      this.selected = null;
      this.visible = false;

      this.swingT = 1;
      this.swingDur = 0.3;
      this.swingPower = 1;
      this.bobPhase = 0;
      this.lastTime = 0;
    }

    setTool(id) {
      if (this.selected === id) return;
      this.selected = id;
      for (const k in this.items) this.items[k].visible = k === id;
    }

    setVisible(v) {
      this.visible = !!v;
    }

    swing(power) {
      this.swingT = 0;
      this.swingPower = power === undefined ? 1 : power;
    }

    update(dt, player, time, toolId) {
      this.setTool(toolId);
      if (!player) return;
      const size = this.renderer.getSize(new THREE.Vector2());
      if (size.y > 0 && this.camera.aspect !== size.x / size.y) {
        this.camera.aspect = size.x / size.y;
        this.camera.updateProjectionMatrix();
      }

      const moving = player.onGround && Math.hypot(player.vel.x, player.vel.z) > 0.45;
      if (moving) this.bobPhase = player.walkPhase;
      const bob = moving
        ? Math.sin(this.bobPhase * 2) * 0.013
        : Math.sin(time * 1.5) * 0.004;
      const sway = moving ? Math.cos(this.bobPhase) * 0.012 : Math.sin(time * 0.9) * 0.003;

      let swingK = 0;
      if (this.swingT < this.swingDur) {
        this.swingT += dt;
        const p = Math.min(1, this.swingT / this.swingDur);
        swingK = Math.sin(p * Math.PI) * this.swingPower;
      }

      this.root.position.set(
        this.basePos.x + sway,
        this.basePos.y + bob - swingK * 0.09,
        this.basePos.z - swingK * 0.14
      );
      this.root.rotation.set(
        this.baseRot.x - swingK * 1.05,
        this.baseRot.y + swingK * 0.3,
        this.baseRot.z + swingK * 0.18
      );
      this.itemHolder.rotation.z = swingK * 0.15;
    }

    render() {
      if (!this.visible) return;
      this.renderer.clearDepth();
      this.renderer.render(this.scene, this.camera);
    }
  }

  GV.Hand = Hand;
})();
