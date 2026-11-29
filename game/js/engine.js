// Verlet physics core for Orbitworks: particles, distance constraints,
// point-mass gravity with softening, and simple circle collisions.

export const FIXED_DT = 1 / 60;
const SUBSTEPS = 3;
const SOLVER_PASSES = 4;

export function makeParticle(x, y, options = {}) {
  return {
    x, y,
    px: x - (options.vx || 0) * FIXED_DT,
    py: y - (options.vy || 0) * FIXED_DT,
    radius: options.radius ?? 10,
    mass: options.mass ?? 1,
    pinned: !!options.pinned,
    kind: options.kind || 'node',
    hue: options.hue ?? 174,
    on: options.on !== false,
    trail: [],
    spin: options.spin || 0,
    angle: Math.random() * Math.PI * 2,
    hits: 0,
  };
}

export function velocityOf(p, dt = FIXED_DT) {
  return { vx: (p.x - p.px) / dt, vy: (p.y - p.py) / dt };
}

export function setVelocity(p, vx, vy, dt = FIXED_DT) {
  p.px = p.x - vx * dt;
  p.py = p.y - vy * dt;
}

export function makeConstraint(a, b, stiffness = 0.9) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return { a, b, rest: Math.hypot(dx, dy) || 1, stiffness, broken: false };
}

export class World {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.bodies = [];
    this.constraints = [];
    this.sparks = [];
    this.time = 0;
    this.collisionCount = 0;
    this.onCollision = null;
    this.shake = 0;
  }

  addBody(body) { this.bodies.push(body); return body; }

  removeBody(body) {
    this.bodies = this.bodies.filter((b) => b !== body);
    this.constraints = this.constraints.filter((c) => c.a !== body && c.b !== body);
  }

  bodyAt(x, y, pad = 6) {
    let best = null;
    let bestDist = Infinity;
    for (const b of this.bodies) {
      const d = Math.hypot(b.x - x, b.y - y) - b.radius;
      if (d < pad && d < bestDist) { best = b; bestDist = d; }
    }
    return best;
  }

  addConstraint(a, b, stiffness) {
    if (a === b) return null;
    const dupe = this.constraints.some((c) => (c.a === a && c.b === b) || (c.a === b && c.b === a));
    if (dupe) return null;
    const c = makeConstraint(a, b, stiffness);
    this.constraints.push(c);
    return c;
  }

  gravityAt(x, y) {
    let ax = 0;
    let ay = 0;
    for (const src of this.bodies) {
      if (src.kind !== 'planet' && src.kind !== 'well') continue;
      if (src.kind === 'well' && !src.on) continue;
      const dx = src.x - x;
      const dy = src.y - y;
      const soft = src.kind === 'well' ? 2600 : 1600;
      const d2 = dx * dx + dy * dy + soft;
      const dist = Math.sqrt(d2);
      // Field constant tuned so orbitalVelocity() in bodies.js gives
      // near-circular orbits: v^2 / r matches this pull at typical radii.
      let strength = (src.mass * 520) / d2;
      if (src.kind === 'well') {
        // Wells bite hard up close but their pull fades with distance,
        // so a toggled well reshapes nearby orbits without owning the map.
        strength *= 1.35 / (1 + dist / 210);
      }
      ax += (dx / dist) * strength;
      ay += (dy / dist) * strength;
    }
    return { ax, ay };
  }

  integrate(dt) {
    const h = dt / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s++) {
      for (const p of this.bodies) {
        if (p.pinned) { p.px = p.x; p.py = p.y; continue; }
        const g = this.gravityAt(p.x, p.y);
        const nx = p.x + (p.x - p.px) * 0.999 + g.ax * h * h;
        const ny = p.y + (p.y - p.py) * 0.999 + g.ay * h * h;
        p.px = p.x; p.py = p.y;
        p.x = nx; p.y = ny;
        p.angle += p.spin * h;
      }
      for (let pass = 0; pass < SOLVER_PASSES; pass++) {
        this.solveConstraints();
        this.solveCollisions();
      }
      this.keepInside();
    }
    this.time += dt;
    this.updateTrails();
    this.updateSparks(dt);
  }

  solveConstraints() {
    for (const c of this.constraints) {
      if (c.broken) continue;
      const dx = c.b.x - c.a.x;
      const dy = c.b.y - c.a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const diff = ((dist - c.rest) / dist) * c.stiffness;
      const wa = c.a.pinned ? 0 : 1;
      const wb = c.b.pinned ? 0 : 1;
      const total = wa + wb;
      if (total === 0) continue;
      c.a.x += dx * diff * (wa / total);
      c.a.y += dy * diff * (wa / total);
      c.b.x -= dx * diff * (wb / total);
      c.b.y -= dy * diff * (wb / total);
    }
  }

  solveCollisions() {
    const list = this.bodies;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = a.radius + b.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minDist * minDist || d2 === 0) continue;
        const dist = Math.sqrt(d2);
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = minDist - dist;
        const wa = a.pinned ? 0 : 1 / a.mass;
        const wb = b.pinned ? 0 : 1 / b.mass;
        const total = wa + wb;
        if (total === 0) continue;
        a.x -= nx * overlap * (wa / total);
        a.y -= ny * overlap * (wa / total);
        b.x += nx * overlap * (wb / total);
        b.y += ny * overlap * (wb / total);
        const speed = Math.abs((a.x - a.px) - (b.x - b.px)) + Math.abs((a.y - a.py) - (b.y - b.py));
        if (speed > 0.55) this.registerHit(a, b, (a.x + b.x) / 2, (a.y + b.y) / 2, speed);
      }
    }
  }

  registerHit(a, b, x, y, speed) {
    this.collisionCount++;
    a.hits++;
    b.hits++;
    this.shake = Math.min(9, this.shake + speed * 1.4);
    for (let k = 0; k < 7; k++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = 0.6 + Math.random() * 2.4;
      this.sparks.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 1 });
    }
    if (this.onCollision) this.onCollision(a, b, speed);
  }

  keepInside() {
    for (const p of this.bodies) {
      if (p.pinned) continue;
      if (p.x < p.radius) { p.x = p.radius; p.px = p.x + (p.x - p.px) * 0.4; }
      if (p.x > this.width - p.radius) { p.x = this.width - p.radius; p.px = p.x + (p.x - p.px) * 0.4; }
      if (p.y < p.radius + 46) { p.y = p.radius + 46; p.py = p.y + (p.y - p.py) * 0.4; }
      if (p.y > this.height - p.radius) { p.y = this.height - p.radius; p.py = p.y + (p.y - p.py) * 0.4; }
    }
  }

  updateTrails() {
    for (const p of this.bodies) {
      if (p.kind !== 'rocket' && p.kind !== 'asteroid') continue;
      p.trail.push({ x: p.x, y: p.y });
      const cap = p.kind === 'rocket' ? 46 : 22;
      while (p.trail.length > cap) p.trail.shift();
      if (p.kind === 'rocket') this.emitExhaust(p);
    }
  }

  emitExhaust(p) {
    const vx = p.x - p.px;
    const vy = p.y - p.py;
    const speed = Math.hypot(vx, vy);
    if (speed < 0.4) return;
    const nx = vx / speed;
    const ny = vy / speed;
    // Two exhaust puffs per step, spat backwards from the rocket's tail.
    for (let k = 0; k < 2; k++) {
      const jitter = (Math.random() - 0.5) * 0.7;
      this.sparks.push({
        x: p.x - nx * 13 + jitter * 4,
        y: p.y - ny * 13 - jitter * 4,
        vx: -nx * (1 + Math.random()) + jitter,
        vy: -ny * (1 + Math.random()) - jitter,
        life: 0.55 + Math.random() * 0.3,
      });
    }
    if (this.sparks.length > 420) this.sparks.splice(0, this.sparks.length - 420);
  }

  updateSparks(dt) {
    for (const s of this.sparks) {
      s.x += s.vx;
      s.y += s.vy;
      s.life -= dt * 2.4;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
    this.shake *= 0.88;
  }

  tetherLength() {
    let total = 0;
    for (const c of this.constraints) {
      if (!c.broken) total += Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y);
    }
    return total;
  }
}
