/* =========================================================================
   Particle physics
   -------------------------------------------------------------------------
   Tiny integrator for FX: gravity, drag, spin and a once-only "pop" hook so
   bubbles can burst into droplets without allocating new worlds.
   ========================================================================= */

export class ParticleWorld {
  constructor(limit) {
    this.items = [];
    this.limit = limit || 620;
  }

  add(particle) {
    if (this.items.length >= this.limit) this.items.shift();
    const p = Object.assign(
      {
        x: 0, y: 0, vx: 0, vy: 0,
        g: 0, drag: 0.995,
        age: 0, life: 1,
        size: 6, rot: 0, spin: 0,
        kind: "spark", color: "#ff2e88",
        alpha: 1, popped: false, wobble: 0, phase: 0,
      },
      particle
    );
    this.items.push(p);
    return p;
  }

  update(dt) {
    const step = Math.min(0.05, Math.max(0, dt));
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.age += step;
      if (p.kind === "chaser") {
        if (p.age >= p.life) {
          this.items.splice(i, 1);
          if (p.onArrive) p.onArrive(p);
        }
        continue;
      }
      if (p.kind === "bolt" || p.kind === "ring" || p.kind === "flash") {
        if (p.age >= p.life) this.items.splice(i, 1);
        continue;
      }
      p.vx *= Math.pow(p.drag, step * 60);
      p.vy *= Math.pow(p.drag, step * 60);
      p.vy += p.g * step;
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.rot += p.spin * step;
      if (p.age >= p.life) this.items.splice(i, 1);
    }
  }

  each(fn) {
    for (let i = 0; i < this.items.length; i++) fn(this.items[i], i);
  }

  clear() {
    this.items.length = 0;
  }
}
