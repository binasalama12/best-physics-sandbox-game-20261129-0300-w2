// Seven tools and all pointer / keyboard interaction.

import { makePlanet, makeWell, makeAsteroid, makeRocket, makeNode } from './bodies.js';
import { setVelocity } from './engine.js';

export const TOOL_NAMES = ['tether', 'planet', 'rocket', 'asteroid', 'well', 'grab', 'erase'];

export class ToolController {
  constructor(world, canvas, hooks) {
    this.world = world;
    this.canvas = canvas;
    this.hooks = hooks;
    this.tool = 'tether';
    this.tetherFirst = null;
    this.aim = null;
    this.grabbed = null;
    this.mouse = { x: 0, y: 0 };
    this.bind();
  }

  setTool(name) {
    this.tool = name;
    this.tetherFirst = null;
    this.aim = null;
    this.hooks.onToolChange(name);
  }

  pos(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (this.canvas.width / rect.width),
      y: (event.clientY - rect.top) * (this.canvas.height / rect.height),
    };
  }

  bind() {
    this.canvas.addEventListener('pointerdown', (e) => this.down(e));
    this.canvas.addEventListener('pointermove', (e) => this.move(e));
    this.canvas.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('keydown', (e) => {
      const idx = parseInt(e.key, 10);
      if (idx >= 1 && idx <= 7) this.setTool(TOOL_NAMES[idx - 1]);
      if (e.code === 'Space') { e.preventDefault(); this.hooks.onTogglePause(); }
    });
  }

  down(event) {
    const p = this.pos(event);
    this.mouse = p;
    const hit = this.world.bodyAt(p.x, p.y, 10);
    const audio = this.hooks.audio;
    switch (this.tool) {
      case 'tether': {
        const target = hit || this.world.addBody(makeNode(p.x, p.y));
        if (!this.tetherFirst) {
          this.tetherFirst = target;
        } else if (target !== this.tetherFirst) {
          if (this.world.addConstraint(this.tetherFirst, target, 0.9)) audio.attach();
          this.tetherFirst = null;
          this.hooks.onBuild();
        } else {
          this.tetherFirst = null;
        }
        break;
      }
      case 'planet':
        this.world.addBody(makePlanet(p.x, p.y));
        audio.place();
        break;
      case 'asteroid':
        this.world.addBody(makeAsteroid(p.x, p.y, (Math.random() - 0.5) * 40, (Math.random() - 0.5) * 40));
        audio.place();
        break;
      case 'well': {
        if (hit && hit.kind === 'well') {
          hit.on = !hit.on;
          audio.attach();
        } else {
          this.world.addBody(makeWell(p.x, p.y));
          audio.place();
        }
        break;
      }
      case 'rocket':
        this.aim = { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
        break;
      case 'grab':
        this.grabbed = hit;
        break;
      case 'erase':
        if (hit) { this.world.removeBody(hit); audio.attach(); }
        break;
      default:
        break;
    }
    this.hooks.onChange();
  }

  move(event) {
    const p = this.pos(event);
    this.mouse = p;
    if (this.aim) { this.aim.x1 = p.x; this.aim.y1 = p.y; }
    if (this.grabbed) {
      const g = this.grabbed;
      const vx = (p.x - g.x) * 6;
      const vy = (p.y - g.y) * 6;
      g.x = p.x; g.y = p.y;
      setVelocity(g, vx, vy);
    }
  }

  up(event) {
    if (this.aim) {
      const { x0, y0, x1, y1 } = this.aim;
      const dx = x0 - x1;
      const dy = y0 - y1;
      if (Math.hypot(dx, dy) > 14) {
        const rocket = this.world.addBody(makeRocket(x0, y0, dx * 1.9, dy * 1.9));
        rocket.launchedAt = this.world.time;
        this.hooks.audio.launch();
        this.hooks.onLaunch(rocket);
      }
      this.aim = null;
    }
    this.grabbed = null;
    this.hooks.onChange();
  }
}
