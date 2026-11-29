// Canvas renderer: starfield, glowing bodies, orange tethers, trails, sparks.

const ACCENT = '#2dd4bf';

export function drawScene(ctx, world, stars, state) {
  const W = world.width;
  const H = world.height;
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  const grad = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, W * 0.75);
  grad.addColorStop(0, '#0a2e35');
  grad.addColorStop(0.55, '#06222b');
  grad.addColorStop(1, '#030f16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  if (world.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }

  drawStars(ctx, stars, world.time);
  drawWellFields(ctx, world);
  drawTrails(ctx, world);
  drawTethers(ctx, world);
  for (const body of world.bodies) drawBody(ctx, body, world.time);
  drawSparks(ctx, world);
  if (state.aim) drawAim(ctx, state.aim);
  if (state.tetherFirst) drawTetherGhost(ctx, state);
  ctx.restore();
}

function drawStars(ctx, stars, time) {
  for (const s of stars) {
    const a = 0.35 + 0.4 * Math.abs(Math.sin(time * 0.7 + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#c8fff6';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawWellFields(ctx, world) {
  for (const b of world.bodies) {
    if (b.kind !== 'well') continue;
    const pulse = 1 + 0.12 * Math.sin(world.time * 3 + (b.pulse || 0));
    ctx.strokeStyle = b.on ? 'rgba(45,212,191,0.5)' : 'rgba(120,140,140,0.3)';
    ctx.lineWidth = 2;
    for (let r = 30; r <= 78; r += 24) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, r * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawTrails(ctx, world) {
  for (const b of world.bodies) {
    if (!b.trail || b.trail.length < 2) continue;
    ctx.lineWidth = b.kind === 'rocket' ? 3 : 2;
    for (let i = 1; i < b.trail.length; i++) {
      const t = i / b.trail.length;
      ctx.strokeStyle = b.kind === 'rocket'
        ? `rgba(94,234,212,${t * 0.8})`
        : `rgba(251,191,36,${t * 0.4})`;
      ctx.beginPath();
      ctx.moveTo(b.trail[i - 1].x, b.trail[i - 1].y);
      ctx.lineTo(b.trail[i].x, b.trail[i].y);
      ctx.stroke();
    }
  }
}

function drawTethers(ctx, world) {
  for (const c of world.constraints) {
    if (c.broken) continue;
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#f97316';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(c.a.x, c.a.y);
    ctx.lineTo(c.b.x, c.b.y);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffedd5';
    ctx.beginPath();
    ctx.arc((c.a.x + c.b.x) / 2, (c.a.y + c.b.y) / 2, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBody(ctx, b, time) {
  ctx.save();
  ctx.translate(b.x, b.y);
  if (b.kind === 'planet') {
    const g = ctx.createRadialGradient(-b.radius * 0.35, -b.radius * 0.35, 4, 0, 0, b.radius * 1.25);
    g.addColorStop(0, '#99f6e4');
    g.addColorStop(0.45, '#14b8a6');
    g.addColorStop(1, '#134e4a');
    ctx.fillStyle = g;
    ctx.shadowColor = ACCENT;
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(204,251,241,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, b.radius * 1.45, b.radius * 0.42, -0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(4,47,46,0.35)';
    ctx.beginPath();
    ctx.arc(b.radius * 0.3, b.radius * 0.15, b.radius * 0.22, 0, Math.PI * 2);
    ctx.arc(-b.radius * 0.25, -b.radius * 0.3, b.radius * 0.15, 0, Math.PI * 2);
    ctx.fill();
    // Faint influence ring: shows how far this planet's pull stays strong.
    ctx.strokeStyle = 'rgba(94,234,212,0.16)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 9]);
    ctx.beginPath();
    ctx.arc(0, 0, b.radius + 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (b.kind === 'well') {
    ctx.fillStyle = b.on ? '#0d9488' : '#3f5252';
    ctx.shadowColor = ACCENT;
    ctx.shadowBlur = b.on ? 18 : 0;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ccfbf1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius * 0.55, time * 2, time * 2 + 4.2);
    ctx.stroke();
    ctx.fillStyle = b.on ? '#99f6e4' : '#8aa3a3';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.on ? 'WELL ON' : 'WELL OFF', 0, b.radius + 16);
    ctx.textAlign = 'left';
  } else if (b.kind === 'asteroid') {
    ctx.rotate(b.angle);
    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.6;
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    const jag = b.jagged || [];
    for (let i = 0; i < jag.length; i++) {
      const ang = (i / jag.length) * Math.PI * 2;
      const r = b.radius * jag[i];
      if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
      else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (b.kind === 'rocket') {
    const vx = b.x - b.px;
    const vy = b.y - b.py;
    if (Math.hypot(vx, vy) > 0.05) b.heading = Math.atan2(vy, vx);
    ctx.rotate(b.heading || 0);
    // Exhaust flame.
    ctx.fillStyle = 'rgba(251,146,60,0.85)';
    ctx.beginPath();
    ctx.moveTo(-11, -4);
    ctx.lineTo(-20 - Math.random() * 7, 0);
    ctx.lineTo(-11, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f0fdfa';
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 1.6;
    ctx.shadowColor = ACCENT;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(-9, -7);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-9, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0f766e';
    ctx.beginPath();
    ctx.arc(4, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#5eead4';
    ctx.strokeStyle = '#f0fdfa';
    ctx.lineWidth = 1.4;
    ctx.shadowColor = ACCENT;
    ctx.shadowBlur = 9;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawSparks(ctx, world) {
  for (const s of world.sparks) {
    ctx.globalAlpha = Math.max(0, s.life);
    ctx.fillStyle = '#fdba74';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawAim(ctx, aim) {
  ctx.strokeStyle = '#5eead4';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(aim.x0, aim.y0);
  ctx.lineTo(aim.x1, aim.y1);
  ctx.stroke();
  ctx.setLineDash([]);
  const power = Math.hypot(aim.x1 - aim.x0, aim.y1 - aim.y0);
  ctx.fillStyle = '#f0fdfa';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(`Power ${Math.round(power)}`, aim.x1 + 10, aim.y1 - 8);
}

function drawTetherGhost(ctx, state) {
  ctx.strokeStyle = 'rgba(251,146,60,0.6)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(state.tetherFirst.x, state.tetherFirst.y);
  ctx.lineTo(state.mouse.x, state.mouse.y);
  ctx.stroke();
  ctx.setLineDash([]);
}
