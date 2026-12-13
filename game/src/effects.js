// Embergrid — transient visual effects: floating combat text, particles and
// arcing projectiles. Effects are plain objects in arrays on the game state;
// updateEffects advances them, drawEffects paints them above the units.

export function addFloat(state, x, y, text, color = '#ffffff', size = 21) {
  state.floats.push({ x, y, text, color, size, t: 0, life: 1.35 });
}

export function burst(state, x, y, color, count = 16, speed = 150) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 60,
      t: 0,
      life: 0.45 + Math.random() * 0.55,
      color,
      size: 2 + Math.random() * 3.6,
      grav: 320,
    });
  }
}

export function sparkleRise(state, x, y, color = '#a8ffb0', count = 18) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x: x + (Math.random() - 0.5) * 44,
      y: y + 18 - Math.random() * 12,
      vx: (Math.random() - 0.5) * 26,
      vy: -55 - Math.random() * 65,
      t: 0,
      life: 0.7 + Math.random() * 0.6,
      color,
      size: 2 + Math.random() * 3,
      grav: -40,
    });
  }
}

/** A projectile that arcs from (x0,y0) to (x1,y1); onDone fires on arrival. */
export function launchProjectile(state, x0, y0, x1, y1, kind, onDone) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  state.projectiles.push({
    x0, y0, x1, y1, kind, onDone,
    t: 0,
    dur: Math.max(0.22, Math.min(0.55, dist / 900)),
    arc: Math.min(90, dist * 0.28),
  });
}

export function updateEffects(state, dt) {
  for (const f of state.floats) { f.t += dt; f.y -= dt * 42; }
  state.floats = state.floats.filter((f) => f.t < f.life);
  for (const p of state.particles) {
    p.t += dt;
    p.vy += p.grav * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  state.particles = state.particles.filter((p) => p.t < p.life);
  const arrived = [];
  for (const pr of state.projectiles) {
    pr.t += dt;
    if (pr.t >= pr.dur) arrived.push(pr);
    else if (pr.kind === 'magic' || pr.kind === 'meteor') {
      const pos = projectilePos(pr);
      state.particles.push({
        x: pos[0], y: pos[1], vx: (Math.random() - 0.5) * 30, vy: 24,
        t: 0, life: 0.34, color: pr.kind === 'meteor' ? '#ffb03a' : '#c99aff',
        size: 2.6, grav: 0,
      });
    }
  }
  state.projectiles = state.projectiles.filter((pr) => pr.t < pr.dur);
  for (const pr of arrived) if (pr.onDone) pr.onDone();
}

export function projectilePos(pr) {
  const k = Math.min(1, pr.t / pr.dur);
  const x = pr.x0 + (pr.x1 - pr.x0) * k;
  const y = pr.y0 + (pr.y1 - pr.y0) * k - Math.sin(k * Math.PI) * pr.arc;
  return [x, y, k];
}

export function drawEffects(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const pr of state.projectiles) {
    const [x, y] = projectilePos(pr);
    const [nx, ny] = projectilePos({ ...pr, t: Math.min(pr.dur, pr.t + 0.016) });
    const angle = Math.atan2(ny - y, nx - x);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (pr.kind === 'arrow') {
      ctx.strokeStyle = '#e8dcc0';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(11, 0); ctx.stroke();
      ctx.fillStyle = '#d7e2ec';
      ctx.beginPath();
      ctx.moveTo(17, 0); ctx.lineTo(8, -4.4); ctx.lineTo(8, 4.4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d64541';
      ctx.beginPath();
      ctx.moveTo(-15, 0); ctx.lineTo(-21, -5); ctx.lineTo(-18, 0); ctx.lineTo(-21, 5);
      ctx.closePath(); ctx.fill();
    } else {
      const color = pr.kind === 'meteor' ? '#ffb03a' : pr.kind === 'hex' ? '#c44dff' : '#ff9a3c';
      ctx.shadowColor = color;
      ctx.shadowBlur = 18;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, pr.kind === 'meteor' ? 10 : 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath();
      ctx.arc(2, -2, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of state.floats) {
    const alpha = f.t < 0.12 ? f.t / 0.12 : Math.max(0, 1 - (f.t - f.life * 0.55) / (f.life * 0.45));
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.font = `900 ${f.size}px system-ui, sans-serif`;
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = 'rgba(12,8,10,0.88)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}
