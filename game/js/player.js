/* Gravitopia — first-person body with a reversible gravity frame. */
(function () {
  const GV = (window.GV = window.GV || {});

  const EPS = 0.0008;
  const TMP = new THREE.Vector3();
  const TMP2 = new THREE.Vector3();

  class Player {
    constructor(world, camera) {
      this.world = world;
      this.camera = camera;
      this.pos = new THREE.Vector3(0, 30, 0);   // centre of the body
      this.vel = new THREE.Vector3();
      this.yaw = 0;
      this.pitch = 0;
      this.gravityUp = false;
      this.onGround = false;
      this.radius = 0.32;
      this.height = 1.72;
      this.eyeOffset = 0.68;
      this.speed = 5.5;
      this.jumpQueued = false;
      this.justJumped = false;
      this.walkPhase = 0;

      this.upV = new THREE.Vector3(0, 1, 0);
      this.horizFwd = new THREE.Vector3(0, 0, -1);
      this.rightV = new THREE.Vector3(1, 0, 0);
      this.forwardV = new THREE.Vector3(0, 0, -1);
      this.lookAtV = new THREE.Vector3();
    }

    up(out) {
      return (out || this.upV).set(0, this.gravityUp ? -1 : 1, 0);
    }

    feetY() {
      return this.pos.y - this.upV.y * (this.height * 0.5);
    }

    reset(spawn) {
      this.pos.set(spawn.x, spawn.y + this.height * 0.5 + 0.02, spawn.z);
      this.vel.set(0, 0, 0);
      this.yaw = spawn.yaw === undefined ? 0 : spawn.yaw;
      this.pitch = spawn.pitch === undefined ? 0 : spawn.pitch;
      this.gravityUp = false;
      this.onGround = false;
      this.jumpQueued = false;
      this.upV.set(0, 1, 0);
      this.updateCamera();
    }

    setGravity(upward) {
      if (this.gravityUp === upward) return false;
      this.gravityUp = upward;
      this.up(this.upV);
      this.vel.y = 0;
      if (upward) {
        // a gentle push into the new gravity direction (world +Y)
        this.vel.addScaledVector(this.upV, -2.2);
      }
      this.onGround = false;
      return true;
    }

    look(dx, dy) {
      // when the body is upside down, turning the view right means the opposite yaw
      this.yaw += (this.gravityUp ? 1 : -1) * dx * 0.0023;
      this.pitch -= dy * 0.0023;
      const lim = Math.PI / 2 - 0.035;
      if (this.pitch > lim) this.pitch = lim;
      if (this.pitch < -lim) this.pitch = -lim;
    }

    // centre-AABB, checked against the solid voxels
    collides() {
      const r = this.radius, half = this.height * 0.5;
      const minX = this.pos.x - r, maxX = this.pos.x + r;
      const minY = this.pos.y - half, maxY = this.pos.y + half;
      const minZ = this.pos.z - r, maxZ = this.pos.z + r;
      const x0 = Math.floor(minX + EPS), x1 = Math.floor(maxX - EPS);
      const y0 = Math.floor(minY + EPS), y1 = Math.floor(maxY - EPS);
      const z0 = Math.floor(minZ + EPS), z1 = Math.floor(maxZ - EPS);
      for (let x = x0; x <= x1; x++) {
        for (let y = y0; y <= y1; y++) {
          for (let z = z0; z <= z1; z++) {
            if (this.world.isSolid(x, y, z)) return true;
          }
        }
      }
      return false;
    }

    groundCheck() {
      this.pos.addScaledVector(this.upV, -0.14);
      const hit = this.collides();
      this.pos.addScaledVector(this.upV, 0.14);
      return hit;
    }

    moveAxis(axis, amount) {
      if (!amount) return true;
      const steps = Math.max(1, Math.ceil(Math.abs(amount) / 0.16));
      const delta = amount / steps;
      for (let i = 0; i < steps; i++) {
        this.pos[axis] += delta;
        if (this.collides()) {
          this.pos[axis] -= delta;
          this.vel[axis] = 0;
          return false;
        }
      }
      return true;
    }

    // Horizontal movement that can climb a single block: the rope bridges are a
    // gentle staircase of planks, and island rims are one plank up.
    moveHorizontal(axis, amount) {
      if (!amount) return;
      const startX = this.pos.x, startY = this.pos.y, startZ = this.pos.z;
      if (this.moveAxis(axis, amount)) return;
      if (!this.onGround) return;
      const keepVel = this.vel[axis];
      this.pos.set(startX, startY, startZ);
      this.pos.addScaledVector(this.upV, 1.03);
      if (this.collides()) {
        this.pos.set(startX, startY, startZ);
        return;
      }
      if (this.moveAxis(axis, amount)) {
        this.vel[axis] = keepVel;
      } else {
        this.pos.set(startX, startY, startZ);
      }
    }

    update(dt, input) {
      this.up(this.upV);
      const up = this.upV;

      this.horizFwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      this.rightV.crossVectors(this.horizFwd, up);

      let wishX = 0, wishZ = 0;
      const fwd = input.forward || 0;
      const strafe = input.strafe || 0;
      wishX = this.horizFwd.x * fwd + this.rightV.x * strafe;
      wishZ = this.horizFwd.z * fwd + this.rightV.z * strafe;
      const wl = Math.hypot(wishX, wishZ);
      if (wl > 1) { wishX /= wl; wishZ /= wl; }

      const accel = this.onGround ? 16 : 5.5;
      const blend = Math.min(1, accel * dt);
      this.vel.x += (wishX * this.speed - this.vel.x) * blend;
      this.vel.z += (wishZ * this.speed - this.vel.z) * blend;

      this.justJumped = false;
      if (this.jumpQueued && this.onGround) {
        this.vel.addScaledVector(up, 8.4);
        this.jumpQueued = false;
        this.onGround = false;
        this.justJumped = true;
      }
      this.jumpQueued = false;

      // gravity pulls opposite the body's up vector
      this.vel.addScaledVector(up, -27 * dt);
      if (this.vel.y > 40) this.vel.y = 40;
      if (this.vel.y < -40) this.vel.y = -40;
      const drag = Math.max(0, 1 - 0.02 * dt);
      this.vel.x *= drag;
      this.vel.z *= drag;

      this.moveHorizontal('x', this.vel.x * dt);
      this.moveAxis('y', this.vel.y * dt);
      this.moveHorizontal('z', this.vel.z * dt);

      this.onGround = this.groundCheck();
      if (this.onGround) {
        const along = this.vel.dot(up);
        if (along < 0) this.vel.addScaledVector(up, -along);
      }

      if (this.onGround && (Math.abs(this.vel.x) + Math.abs(this.vel.z)) > 0.4) {
        this.walkPhase += dt * 9;
      }

      this.updateCamera();
    }

    updateCamera() {
      this.up(this.upV);
      const up = this.upV;
      this.horizFwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      this.forwardV.copy(this.horizFwd).multiplyScalar(Math.cos(this.pitch));
      this.forwardV.addScaledVector(up, Math.sin(this.pitch)).normalize();

      this.camera.position.copy(this.pos).addScaledVector(up, this.eyeOffset);
      this.camera.up.copy(up);
      this.lookAtV.copy(this.camera.position).add(this.forwardV);
      this.camera.lookAt(this.lookAtV);
    }

    eyePosition(out) {
      return (out || TMP).copy(this.pos).addScaledVector(this.upV, this.eyeOffset);
    }

    // voxel raycast from the camera; returns the first solid cell and the face normal
    raycast(maxDist) {
      const origin = this.eyePosition(TMP);
      const dir = this.forwardV;
      let x = Math.floor(origin.x), y = Math.floor(origin.y), z = Math.floor(origin.z);
      const stepX = dir.x > 0 ? 1 : -1;
      const stepY = dir.y > 0 ? 1 : -1;
      const stepZ = dir.z > 0 ? 1 : -1;
      const tDeltaX = dir.x !== 0 ? Math.abs(1 / dir.x) : Infinity;
      const tDeltaY = dir.y !== 0 ? Math.abs(1 / dir.y) : Infinity;
      const tDeltaZ = dir.z !== 0 ? Math.abs(1 / dir.z) : Infinity;
      let tMaxX = dir.x > 0 ? (x + 1 - origin.x) / dir.x : dir.x < 0 ? (origin.x - x) / -dir.x : Infinity;
      let tMaxY = dir.y > 0 ? (y + 1 - origin.y) / dir.y : dir.y < 0 ? (origin.y - y) / -dir.y : Infinity;
      let tMaxZ = dir.z > 0 ? (z + 1 - origin.z) / dir.z : dir.z < 0 ? (origin.z - z) / -dir.z : Infinity;
      let nx = 0, ny = 1, nz = 0;
      let t = 0;
      const max = maxDist || 6.5;

      for (let i = 0; i < 160; i++) {
        if (this.world.isSolid(x, y, z)) {
          return { x, y, z, nx, ny, nz, distance: t };
        }
        if (tMaxX < tMaxY && tMaxX < tMaxZ) {
          x += stepX; t = tMaxX; tMaxX += tDeltaX; nx = -stepX; ny = 0; nz = 0;
        } else if (tMaxY < tMaxZ) {
          y += stepY; t = tMaxY; tMaxY += tDeltaY; nx = 0; ny = -stepY; nz = 0;
        } else {
          z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; nx = 0; ny = 0; nz = -stepZ;
        }
        if (t > max) break;
      }
      return null;
    }

    canPlaceAt(x, y, z) {
      if (this.world.isSolid(x, y, z)) return false;
      const r = this.radius + 0.02, half = this.height * 0.5 + 0.02;
      const minX = this.pos.x - r, maxX = this.pos.x + r;
      const minY = this.pos.y - half, maxY = this.pos.y + half;
      const minZ = this.pos.z - r, maxZ = this.pos.z + r;
      if (maxX <= x || minX >= x + 1) return true;
      if (maxY <= y || minY >= y + 1) return true;
      if (maxZ <= z || minZ >= z + 1) return true;
      return false;
    }
  }

  GV.Player = Player;
})();
