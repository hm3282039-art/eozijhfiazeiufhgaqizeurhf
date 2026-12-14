import * as THREE from '../vendor/three.module.js';
import { isSolid } from './blocks.js';
import { SEA_LEVEL } from './world.js';

// Contrôle du joueur : déplacement à la première personne, gravité et collisions voxel.
export class Player {
  constructor(camera, world) {
    this.camera = camera;
    this.world = world;
    this.pos = new THREE.Vector3(64, 50, 64);
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.height = 1.8;
    this.width = 0.6;
    this.eye = 1.62;
    this.speed = 4.5;
    this.gravity = 22;
    this.jump = 8;
    this.onGround = false;
    this.airStart = 0;
    this.wasGround = true;
    this.lastFall = 0;
    this.keys = {};
    this.spawn();
  }

  // Place le joueur au-dessus d'une colline d'herbe (hors de l'eau).
  spawn() {
    const cx = Math.floor(this.pos.x), cz = Math.floor(this.pos.z);
    let sx = cx, sz = cz;
    outer:
    for (let r = 0; r < 200; r++) {
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        const x = cx + dx, z = cz + dz;
        const g = this.world.groundHeight(x, z);
        if (g > SEA_LEVEL + 2 && this.world.get(x, g, z) === 1) {
          sx = x; sz = z; this.pos.set(x, g + 1, z); break outer;
        }
      }
    }
    if (this.pos.y < 2) this.pos.set(sx, this.world.groundHeight(sx, sz) + 1, sz);
    this.vel.set(0, 0, 0);
  }

  update(dt) {
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    forward.y = 0; forward.normalize();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

    const move = new THREE.Vector3();
    if (this.keys['KeyW'] || this.keys['KeyZ']) move.add(forward);
    if (this.keys['KeyS']) move.sub(forward);
    if (this.keys['KeyD']) move.add(right);
    if (this.keys['KeyA'] || this.keys['KeyQ']) move.sub(right);
    if (move.lengthSq() > 0) move.normalize().multiplyScalar(this.speed);

    this.vel.x = move.x;
    this.vel.z = move.z;
    this.vel.y -= this.gravity * dt;
    if (this.keys['Space'] && this.onGround) { this.vel.y = this.jump; this.onGround = false; }

    this.onGround = false;
    this.moveAxis('x', this.vel.x * dt);
    this.moveAxis('y', this.vel.y * dt);
    this.moveAxis('z', this.vel.z * dt);

    // Suivi de la chute pour les dégâts (mode survie)
    if (this.onGround && !this.wasGround) {
      const fall = this.airStart - this.pos.y;
      if (fall > 4) this.lastFall = fall;
    }
    if (!this.onGround && this.wasGround) this.airStart = this.pos.y;
    this.wasGround = this.onGround;

    this.updateCamera();
  }

  moveAxis(axis, amount) {
    this.pos[axis] += amount;
    if (this.collides()) {
      this.pos[axis] -= amount;
      if (axis === 'y') { if (amount < 0) this.onGround = true; this.vel.y = 0; }
    }
  }

  collides() {
    const w = this.width / 2;
    const x0 = this.pos.x - w, x1 = this.pos.x + w;
    const y0 = this.pos.y, y1 = this.pos.y + this.height;
    const z0 = this.pos.z - w, z1 = this.pos.z + w;
    const minX = Math.floor(x0), maxX = Math.floor(x1 - 1e-4);
    const minY = Math.floor(y0), maxY = Math.floor(y1 - 1e-4);
    const minZ = Math.floor(z0), maxZ = Math.floor(z1 - 1e-4);
    for (let x = minX; x <= maxX; x++)
      for (let y = minY; y <= maxY; y++)
        for (let z = minZ; z <= maxZ; z++)
          if (isSolid(this.world.get(x, y, z))) return true;
    return false;
  }

  updateCamera() {
    this.camera.position.set(this.pos.x, this.pos.y + this.eye, this.pos.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
  }
}
