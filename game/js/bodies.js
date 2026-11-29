// Body factories: planets, gravity wells, asteroids, rockets, frame nodes.

import { makeParticle } from './engine.js';

export function makePlanet(x, y, radius = 34) {
  const p = makeParticle(x, y, { radius, mass: 26000, pinned: true, kind: 'planet', hue: 174 });
  p.ringPhase = Math.random() * Math.PI * 2;
  return p;
}

export function makeWell(x, y) {
  const p = makeParticle(x, y, { radius: 20, mass: 15000, pinned: true, kind: 'well', hue: 190 });
  p.on = true;
  p.pulse = Math.random() * Math.PI * 2;
  return p;
}

export function makeAsteroid(x, y, vx = 0, vy = 0, radius = 13) {
  const p = makeParticle(x, y, { radius, mass: radius * 0.14, kind: 'asteroid', hue: 36, vx, vy });
  p.spin = (Math.random() - 0.5) * 2.2;
  p.jagged = [];
  const points = 9;
  for (let i = 0; i < points; i++) p.jagged.push(0.78 + Math.random() * 0.4);
  return p;
}

export function makeRocket(x, y, vx = 0, vy = 0) {
  const p = makeParticle(x, y, { radius: 11, mass: 0.8, kind: 'rocket', hue: 174, vx, vy });
  p.heading = Math.atan2(vy, vx);
  p.fuel = 1;
  p.passedPlanets = new Set();
  return p;
}

export function makeNode(x, y, vx = 0, vy = 0) {
  return makeParticle(x, y, { radius: 8, mass: 0.7, kind: 'node', hue: 174, vx, vy });
}

export function orbitalVelocity(cx, cy, x, y, centralMass, scale = 1) {
  const dx = x - cx;
  const dy = y - cy;
  const r = Math.hypot(dx, dy) || 1;
  const speed = Math.sqrt(centralMass / (r + 40)) * 26 * scale;
  return { vx: (-dy / r) * speed, vy: (dx / r) * speed };
}
