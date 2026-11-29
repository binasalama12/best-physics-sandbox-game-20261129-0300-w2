// Preset scenes, challenge definitions, and a seeded RNG for staged shots.

import { makePlanet, makeWell, makeAsteroid, makeRocket, makeNode, orbitalVelocity } from './bodies.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function loadOrbitalSystem(world, W, H) {
  const cx = W / 2;
  const cy = H / 2 + 16;
  const planet = world.addBody(makePlanet(cx, cy, 38));
  const rng = mulberry32(7);
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2 + rng() * 0.5;
    const r = 120 + i * 26 + rng() * 14;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r * 0.82;
    const v = orbitalVelocity(cx, cy, x, y, planet.mass, 0.92);
    world.addBody(makeAsteroid(x, y, v.vx, v.vy, 9 + rng() * 8));
  }
  const moonBase = world.addBody(makeNode(cx - 210, cy - 120));
  const moonTip = world.addBody(makeNode(cx - 160, cy - 150));
  world.addConstraint(moonBase, moonTip, 0.9);
  return planet;
}

export function loadSlingshotRange(world, W, H) {
  const p1 = world.addBody(makePlanet(430, 300, 30));
  const p2 = world.addBody(makePlanet(880, 520, 34));
  world.addBody(makeWell(660, 640));
  const rocket = world.addBody(makeRocket(210, 610, 118, -64));
  // Target ring of tethered nodes near the second planet.
  const nodes = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    nodes.push(world.addBody(makeNode(p2.x + Math.cos(ang) * 92, p2.y + Math.sin(ang) * 92)));
  }
  for (let i = 0; i < nodes.length; i++) {
    world.addConstraint(nodes[i], nodes[(i + 1) % nodes.length], 0.85);
  }
  return { p1, p2, rocket };
}

export function loadDebrisField(world, W, H, seed = 3) {
  const planet = world.addBody(makePlanet(W / 2, H / 2 + 10, 32));
  const rng = mulberry32(seed * 977 + 11);
  for (let i = 0; i < 26; i++) {
    const x = 170 + rng() * (W - 340);
    const y = 110 + rng() * (H - 220);
    if (Math.hypot(x - planet.x, y - planet.y) < 90) continue;
    const v = orbitalVelocity(planet.x, planet.y, x, y, planet.mass, 0.55 + rng() * 0.5);
    world.addBody(makeAsteroid(x, y, v.vx * (rng() > 0.5 ? 1 : -1), v.vy, 7 + rng() * 11));
  }
  return planet;
}

export function loadSpaceStation(world, W, H) {
  const cx = W / 2;
  const cy = H / 2 + 14;
  const planet = world.addBody(makePlanet(cx, cy, 30));
  const ring = [];
  const count = 10;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    const x = cx + Math.cos(ang) * 168;
    const y = cy + Math.sin(ang) * 132;
    const v = orbitalVelocity(cx, cy, x, y, planet.mass, 0.85);
    ring.push(world.addBody(makeNode(x, y, v.vx, v.vy)));
  }
  for (let i = 0; i < count; i++) {
    world.addConstraint(ring[i], ring[(i + 1) % count], 0.92);
    if (i % 2 === 0) world.addConstraint(ring[i], ring[(i + 2) % count], 0.6);
  }
  // Docking arm hanging off the ring.
  const armA = world.addBody(makeNode(cx + 230, cy - 40, 0, 20));
  const armB = world.addBody(makeNode(cx + 268, cy - 6, 0, 20));
  world.addConstraint(ring[1], armA, 0.9);
  world.addConstraint(armA, armB, 0.9);
  return planet;
}

export const PRESETS = {
  orbital: { label: 'Orbital System', load: loadOrbitalSystem },
  range: { label: 'Slingshot Range', load: loadSlingshotRange },
  debris: { label: 'Debris Field', load: loadDebrisField },
  station: { label: 'Space Station', load: loadSpaceStation },
};

export const CHALLENGES = {
  ace: {
    label: 'Slingshot Ace',
    goal: 'Launch a rocket and fly it past 2 different planets.',
    preset: 'range',
  },
  truss: {
    label: 'Truss Master',
    goal: 'Build tethers totalling 400px that hold together for 5 seconds.',
    preset: 'station',
  },
  demo: {
    label: 'Demolition',
    goal: 'Crash 5 asteroids into a planet or another body.',
    preset: 'debris',
  },
};

export function makeStars(count, W, H, seed = 42) {
  const rng = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({ x: rng() * W, y: rng() * H, r: 0.5 + rng() * 1.6, tw: rng() * Math.PI * 2 });
  }
  return stars;
}
