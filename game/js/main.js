// Boot, game loop, HUD wiring, challenge tracking, and ?shot= staging.

import { World, FIXED_DT } from './engine.js';
import { drawScene } from './render.js';
import { ToolController } from './tools.js';
import { Synth } from './audio.js';
import { PRESETS, CHALLENGES, makeStars, loadSpaceStation } from './scenes.js';
import { makeRocket } from './bodies.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;

const world = new World(W, H);
const stars = makeStars(150, W, H, 42);
const audio = new Synth();

const state = {
  paused: false,
  tool: 'tether',
  aim: null,
  tetherFirst: null,
  mouse: { x: 0, y: 0 },
  challenge: null,
  challengeDone: false,
  acePassed: new Set(),
  demoHits: 0,
  trussHold: 0,
  fps: 60,
};

const els = {
  bodies: document.getElementById('statBodies'),
  fps: document.getElementById('statFps'),
  mode: document.getElementById('statMode'),
  banner: document.getElementById('banner'),
  bigTitle: document.getElementById('bigTitle'),
  info: document.getElementById('challengeInfo'),
  progressBar: document.getElementById('progressBar'),
  progressText: document.getElementById('progressText'),
};

function clearWorld() {
  world.bodies = [];
  world.constraints = [];
  world.sparks = [];
  world.collisionCount = 0;
  state.acePassed = new Set();
  state.demoHits = 0;
  state.trussHold = 0;
  state.challengeDone = false;
}

function loadPreset(name) {
  clearWorld();
  PRESETS[name].load(world, W, H);
  refreshHud();
}

function showBanner(title, sub) {
  els.banner.innerHTML = `${title}<small>${sub}</small>`;
  els.banner.classList.remove('hidden');
  setTimeout(() => els.banner.classList.add('hidden'), 4200);
}

function completeChallenge() {
  if (state.challengeDone || !state.challenge) return;
  state.challengeDone = true;
  audio.win();
  const c = CHALLENGES[state.challenge];
  showBanner(`Challenge Complete: ${c.label}`, 'Nice flying, engineer. Try another challenge or keep building.');
}

function setProgress(frac, text) {
  els.progressBar.style.width = `${Math.round(Math.min(1, Math.max(0, frac)) * 100)}%`;
  els.progressText.textContent = `Progress: ${text}`;
}

function trackChallenges(dt) {
  if (!state.challenge || state.challengeDone) return;
  if (state.challenge === 'ace') {
    const planets = world.bodies.filter((b) => b.kind === 'planet');
    for (const r of world.bodies) {
      if (r.kind !== 'rocket') continue;
      if (!r.passedPlanets) r.passedPlanets = new Set();
      for (const p of planets) {
        if (Math.hypot(r.x - p.x, r.y - p.y) < p.radius + 90) r.passedPlanets.add(p);
      }
      state.acePassed = r.passedPlanets;
    }
    setProgress(state.acePassed.size / 2, `planets passed ${state.acePassed.size} / 2`);
    if (state.acePassed.size >= 2) completeChallenge();
  } else if (state.challenge === 'truss') {
    const len = world.tetherLength();
    if (len >= 400) state.trussHold += dt; else state.trussHold = 0;
    setProgress(Math.min(len / 400, state.trussHold / 5 + len / 800), `tether ${Math.round(len)} / 400px · held ${state.trussHold.toFixed(1)} / 5s`);
    if (state.trussHold >= 5) completeChallenge();
  } else if (state.challenge === 'demo') {
    setProgress(state.demoHits / 5, `asteroid impacts ${state.demoHits} / 5`);
    if (state.demoHits >= 5) completeChallenge();
  }
}

world.onCollision = (a, b, speed) => {
  if (speed > 1.1) audio.crash();
  if (state.challenge === 'demo' && !state.challengeDone) {
    const asteroidInvolved = a.kind === 'asteroid' || b.kind === 'asteroid';
    const otherKind = a.kind === 'asteroid' ? b.kind : a.kind;
    if (asteroidInvolved && otherKind !== 'asteroid') state.demoHits++;
    else if (asteroidInvolved) state.demoHits++;
  }
};

const tools = new ToolController(world, canvas, {
  audio,
  onToolChange(name) {
    state.tool = name;
    els.mode.textContent = `Tool: ${name[0].toUpperCase()}${name.slice(1)}`;
    document.querySelectorAll('#toolbar .tool').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tool === name);
    });
  },
  onTogglePause() { togglePause(); },
  onChange() { refreshHud(); },
  onBuild() { refreshHud(); },
  onLaunch() { refreshHud(); },
});

// Sync render state from the tool controller every frame.
function syncState() {
  state.aim = tools.aim;
  state.tetherFirst = tools.tetherFirst;
  state.mouse = tools.mouse;
}

function refreshHud() {
  els.bodies.textContent = `Bodies ${world.bodies.length}`;
}

function togglePause() {
  state.paused = !state.paused;
  document.getElementById('btnPause').textContent = state.paused ? 'Resume' : 'Pause';
}

document.querySelectorAll('#toolbar .tool').forEach((btn) => {
  btn.addEventListener('click', () => tools.setTool(btn.dataset.tool));
});
document.querySelectorAll('.preset').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.challenge = null;
    loadPreset(btn.dataset.preset);
  });
});
document.querySelectorAll('.challenge').forEach((btn) => {
  btn.addEventListener('click', () => startChallenge(btn.dataset.challenge));
});
document.getElementById('btnPause').addEventListener('click', togglePause);
document.getElementById('btnReset').addEventListener('click', () => {
  if (state.challenge) startChallenge(state.challenge);
  else loadPreset('orbital');
});
document.getElementById('btnSound').addEventListener('click', (e) => {
  audio.muted = !audio.muted;
  e.target.textContent = audio.muted ? 'Sound: Off' : 'Sound: On';
});

function startChallenge(key) {
  state.challenge = key;
  state.challengeDone = false;
  const c = CHALLENGES[key];
  loadPreset(c.preset);
  els.info.textContent = `${c.label}: ${c.goal}`;
  document.querySelectorAll('.challenge').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.challenge === key);
  });
  setProgress(0, 'just started');
}

// ---- Screenshot staging -------------------------------------------------

function stageShot(mode) {
  const params = new URLSearchParams(location.search);
  const seed = parseInt(params.get('seed') || '1', 10) || 1;
  void seed;
  if (mode === 'cover') {
    loadPreset('orbital');
    els.bigTitle.classList.remove('hidden');
    stepFrames(50);
  } else if (mode === 'flight') {
    loadPreset('range');
    stepFrames(46);
  } else if (mode === 'build') {
    loadPreset('station');
    stepFrames(30);
  } else if (mode === 'collapse') {
    clearWorld();
    loadSpaceStation(world, W, H);
    // Cut a third of the ring constraints so the structure sags and falls.
    world.constraints.forEach((c, i) => { if (i % 3 === 0) c.broken = true; });
    const debris = makeRocket(300, 200, 60, 30);
    world.addBody(debris);
    stepFrames(85);
  }
}

function stepFrames(n) {
  for (let i = 0; i < n; i++) world.integrate(FIXED_DT);
}

// ---- Main loop ----------------------------------------------------------

let last = performance.now();
let acc = 0;
let fpsFrames = 0;
let fpsTime = 0;

function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  fpsFrames++;
  fpsTime += elapsed;
  if (fpsTime >= 0.5) {
    state.fps = Math.round(fpsFrames / fpsTime);
    fpsFrames = 0;
    fpsTime = 0;
    els.fps.textContent = `FPS ${state.fps}`;
  }
  if (!state.paused) {
    acc += elapsed;
    while (acc >= FIXED_DT) {
      world.integrate(FIXED_DT);
      trackChallenges(FIXED_DT);
      acc -= FIXED_DT;
    }
  }
  syncState();
  drawScene(ctx, world, stars, state);
  refreshHud();
  requestAnimationFrame(frame);
}

const shotMode = new URLSearchParams(location.search).get('shot');
if (shotMode) {
  stageShot(shotMode);
  drawScene(ctx, world, stars, state);
  refreshHud();
} else {
  loadPreset('orbital');
}
requestAnimationFrame(frame);
