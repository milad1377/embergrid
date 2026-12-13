// Embergrid — unit rendering. Each class has a distinct silhouette drawn from
// canvas paths (helm+shield, hood+bow, pointed hat+staff, halo, horns, mask,
// crowned warlord), a team ring, HP bar, name pill and class badge, so the
// board reads at a glance even shrunk to thumbnail size.

import { BOARD_Y, CLASSES, COLORS, TILE } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBody(ctx, unit, s) {
  const c = CLASSES[unit.cls];
  const bulky = unit.cls === 'brute' || unit.boss;
  const w = (bulky ? 21 : 16) * s;
  // Cloak / torso.
  const grad = ctx.createLinearGradient(0, -18 * s, 0, 24 * s);
  grad.addColorStop(0, c.body);
  grad.addColorStop(1, shade(c.body, -38));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-w, 24 * s);
  ctx.quadraticCurveTo(-w - 3 * s, 2 * s, -11 * s, -12 * s);
  ctx.lineTo(11 * s, -12 * s);
  ctx.quadraticCurveTo(w + 3 * s, 2 * s, w, 24 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.6 * s;
  ctx.stroke();
  // Belt + chest trim.
  ctx.fillStyle = c.accent;
  ctx.fillRect(-w + 3 * s, 12 * s, (w - 3 * s) * 2, 3.4 * s);
  ctx.fillStyle = c.trim;
  ctx.beginPath();
  ctx.moveTo(-6 * s, -12 * s);
  ctx.lineTo(6 * s, -12 * s);
  ctx.lineTo(0, 2 * s);
  ctx.closePath();
  ctx.fill();
  // Head.
  ctx.fillStyle = unit.team === 'player' ? '#f0c49a' : '#c9a184';
  ctx.beginPath();
  ctx.arc(0, -20 * s, 10.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.2 * s;
  ctx.stroke();
  // Eyes.
  ctx.fillStyle = '#221a14';
  ctx.beginPath();
  ctx.arc(-3.6 * s, -20 * s, 1.5 * s, 0, Math.PI * 2);
  ctx.arc(3.6 * s, -20 * s, 1.5 * s, 0, Math.PI * 2);
  ctx.fill();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amt));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}

function drawGear(ctx, unit, s, time) {
  const c = CLASSES[unit.cls];
  ctx.lineCap = 'round';
  switch (unit.cls) {
    case 'knight': {
      // Helm + plume.
      ctx.fillStyle = '#b9c7d6';
      ctx.beginPath();
      ctx.arc(0, -22 * s, 11.5 * s, Math.PI, 0);
      ctx.lineTo(11.5 * s, -17 * s);
      ctx.lineTo(-11.5 * s, -17 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d64541';
      ctx.beginPath();
      ctx.moveTo(-2 * s, -33 * s);
      ctx.quadraticCurveTo(10 * s, -38 * s, 15 * s, -28 * s);
      ctx.quadraticCurveTo(6 * s, -29 * s, 2 * s, -30 * s);
      ctx.closePath();
      ctx.fill();
      // Tower shield with cross.
      ctx.fillStyle = '#2c5f9e';
      ctx.beginPath();
      ctx.moveTo(-24 * s, -8 * s);
      ctx.lineTo(-9 * s, -8 * s);
      ctx.lineTo(-9 * s, 12 * s);
      ctx.quadraticCurveTo(-16.5 * s, 22 * s, -24 * s, 12 * s);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#d9e8f7';
      ctx.lineWidth = 2 * s;
      ctx.stroke();
      ctx.fillStyle = '#f2b64f';
      ctx.fillRect(-18.4 * s, -5 * s, 3.6 * s, 17 * s);
      ctx.fillRect(-22.5 * s, 0, 11.8 * s, 3.6 * s);
      // Sword.
      ctx.strokeStyle = '#e8f2fb';
      ctx.lineWidth = 3.4 * s;
      ctx.beginPath();
      ctx.moveTo(15 * s, 8 * s);
      ctx.lineTo(26 * s, -14 * s);
      ctx.stroke();
      ctx.strokeStyle = '#8a6a3c';
      ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.moveTo(11 * s, 2 * s);
      ctx.lineTo(19 * s, 8 * s);
      ctx.stroke();
      break;
    }
    case 'archer':
    case 'sniper': {
      // Hood.
      ctx.fillStyle = c.body;
      ctx.beginPath();
      ctx.moveTo(-12 * s, -14 * s);
      ctx.quadraticCurveTo(-13 * s, -32 * s, 2 * s, -34 * s);
      ctx.quadraticCurveTo(14 * s, -30 * s, 12 * s, -14 * s);
      ctx.quadraticCurveTo(0, -20 * s, -12 * s, -14 * s);
      ctx.closePath();
      ctx.fill();
      if (unit.cls === 'archer') {
        ctx.fillStyle = '#ffe08a';
        ctx.beginPath();
        ctx.arc(9 * s, -31 * s, 2.6 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      // Bow.
      ctx.strokeStyle = '#7a5230';
      ctx.lineWidth = 3.2 * s;
      ctx.beginPath();
      ctx.arc(17 * s, -2 * s, 19 * s, -1.25, 1.25);
      ctx.stroke();
      const bx = 17 * s + Math.cos(1.25) * 19 * s;
      const by = 19 * s * Math.sin(1.25);
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 1.2 * s;
      ctx.beginPath();
      ctx.moveTo(bx, -2 * s - by);
      ctx.lineTo(bx, -2 * s + by);
      ctx.stroke();
      // Nocked arrow.
      ctx.strokeStyle = '#e8dcc0';
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.moveTo(2 * s, -2 * s);
      ctx.lineTo(27 * s, -2 * s);
      ctx.stroke();
      break;
    }
    case 'mage':
    case 'hexer': {
      if (unit.cls === 'mage') {
        // Tall pointed hat, bent tip.
        ctx.fillStyle = '#6d3fb0';
        ctx.beginPath();
        ctx.moveTo(-13 * s, -27 * s);
        ctx.lineTo(3 * s, -52 * s);
        ctx.quadraticCurveTo(12 * s, -46 * s, 10 * s, -40 * s);
        ctx.lineTo(13 * s, -27 * s);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#4e2a80';
        ctx.beginPath();
        ctx.ellipse(0, -27 * s, 15 * s, 4.4 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd24f';
        ctx.font = `bold ${11 * s}px Georgia, serif`;
        ctx.textAlign = 'center';
        ctx.fillText('★', 0, -33 * s);
      } else {
        // Horned hood.
        ctx.fillStyle = '#47204e';
        ctx.beginPath();
        ctx.moveTo(-12 * s, -13 * s);
        ctx.quadraticCurveTo(-14 * s, -34 * s, 0, -35 * s);
        ctx.quadraticCurveTo(14 * s, -34 * s, 12 * s, -13 * s);
        ctx.quadraticCurveTo(0, -20 * s, -12 * s, -13 * s);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#d8c8a8';
        ctx.lineWidth = 3.4 * s;
        for (const dir of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(dir * 10 * s, -30 * s);
          ctx.quadraticCurveTo(dir * 20 * s, -36 * s, dir * 19 * s, -24 * s);
          ctx.stroke();
        }
      }
      // Staff with glowing orb.
      ctx.strokeStyle = '#5e4426';
      ctx.lineWidth = 3.4 * s;
      ctx.beginPath();
      ctx.moveTo(19 * s, 22 * s);
      ctx.lineTo(23 * s, -26 * s);
      ctx.stroke();
      const orbColor = unit.cls === 'mage' ? '#ff9a3c' : '#c44dff';
      ctx.save();
      ctx.shadowColor = orbColor;
      ctx.shadowBlur = 12 * s;
      ctx.fillStyle = orbColor;
      ctx.beginPath();
      ctx.arc(23.5 * s, -30 * s, (5.6 + Math.sin(time * 4 + unit.seed) * 0.8) * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(21.8 * s, -32 * s, 1.8 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'cleric':
    case 'acolyte': {
      if (unit.cls === 'cleric') {
        ctx.strokeStyle = '#ffd24f';
        ctx.lineWidth = 3 * s;
        ctx.save();
        ctx.shadowColor = '#ffd24f';
        ctx.shadowBlur = 8 * s;
        ctx.beginPath();
        ctx.ellipse(0, -35 * s, 10 * s, 3.6 * s, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        // Cross staff.
        ctx.strokeStyle = '#8a6a3c';
        ctx.lineWidth = 3.2 * s;
        ctx.beginPath();
        ctx.moveTo(20 * s, 22 * s);
        ctx.lineTo(20 * s, -24 * s);
        ctx.stroke();
        ctx.strokeStyle = '#f2b64f';
        ctx.lineWidth = 3.6 * s;
        ctx.beginPath();
        ctx.moveTo(20 * s, -32 * s);
        ctx.lineTo(20 * s, -16 * s);
        ctx.moveTo(13 * s, -26 * s);
        ctx.lineTo(27 * s, -26 * s);
        ctx.stroke();
      } else {
        // Pale cult mask.
        ctx.fillStyle = '#e9e2d2';
        ctx.beginPath();
        ctx.ellipse(0, -20 * s, 9.5 * s, 12 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2a1214';
        ctx.beginPath();
        ctx.ellipse(-3.6 * s, -22 * s, 2 * s, 3 * s, 0, 0, Math.PI * 2);
        ctx.ellipse(3.6 * s, -22 * s, 2 * s, 3 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#a8231c';
        ctx.lineWidth = 1.8 * s;
        ctx.beginPath();
        ctx.moveTo(0, -17 * s);
        ctx.lineTo(0, -11 * s);
        ctx.stroke();
        // Censer.
        ctx.strokeStyle = '#8a6a3c';
        ctx.lineWidth = 2 * s;
        ctx.beginPath();
        ctx.moveTo(15 * s, 0);
        ctx.lineTo(23 * s, 12 * s);
        ctx.stroke();
        ctx.fillStyle = '#c9973f';
        ctx.beginPath();
        ctx.arc(24 * s, 16 * s, 5 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'brute': {
      // Horned helm.
      ctx.fillStyle = '#5d5b66';
      ctx.beginPath();
      ctx.arc(0, -22 * s, 12 * s, Math.PI, 0);
      ctx.lineTo(12 * s, -16 * s);
      ctx.lineTo(-12 * s, -16 * s);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#e3d5b8';
      ctx.lineWidth = 4.4 * s;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(dir * 11 * s, -27 * s);
        ctx.quadraticCurveTo(dir * 23 * s, -30 * s, dir * 24 * s, -18 * s);
        ctx.stroke();
      }
      // Greataxe.
      ctx.strokeStyle = '#5e4426';
      ctx.lineWidth = 4 * s;
      ctx.beginPath();
      ctx.moveTo(14 * s, 18 * s);
      ctx.lineTo(27 * s, -20 * s);
      ctx.stroke();
      ctx.fillStyle = '#c7d3de';
      ctx.beginPath();
      ctx.moveTo(27 * s, -24 * s);
      ctx.quadraticCurveTo(40 * s, -16 * s, 34 * s, -2 * s);
      ctx.quadraticCurveTo(29 * s, -10 * s, 25 * s, -10 * s);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'boss': {
      // Crown of horns.
      ctx.strokeStyle = '#e3d5b8';
      ctx.lineWidth = 5 * s;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(dir * 9 * s, -29 * s);
        ctx.quadraticCurveTo(dir * 24 * s, -38 * s, dir * 26 * s, -20 * s);
        ctx.stroke();
      }
      ctx.fillStyle = '#c9973f';
      ctx.beginPath();
      ctx.moveTo(-11 * s, -27 * s);
      ctx.lineTo(-11 * s, -36 * s);
      ctx.lineTo(-5 * s, -30 * s);
      ctx.lineTo(0, -39 * s);
      ctx.lineTo(5 * s, -30 * s);
      ctx.lineTo(11 * s, -36 * s);
      ctx.lineTo(11 * s, -27 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff5a4e';
      ctx.beginPath();
      ctx.arc(0, -31 * s, 2.8 * s, 0, Math.PI * 2);
      ctx.fill();
      // Ember core in the chest.
      ctx.save();
      ctx.shadowColor = '#ff7a3c';
      ctx.shadowBlur = 14 * s;
      ctx.fillStyle = '#ffb03a';
      ctx.beginPath();
      ctx.arc(0, 4 * s, 5.4 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // Massive axe.
      ctx.strokeStyle = '#4a3421';
      ctx.lineWidth = 4.6 * s;
      ctx.beginPath();
      ctx.moveTo(16 * s, 20 * s);
      ctx.lineTo(30 * s, -24 * s);
      ctx.stroke();
      ctx.fillStyle = '#d7e2ec';
      ctx.beginPath();
      ctx.moveTo(30 * s, -30 * s);
      ctx.quadraticCurveTo(46 * s, -20 * s, 38 * s, -2 * s);
      ctx.quadraticCurveTo(31 * s, -12 * s, 26 * s, -12 * s);
      ctx.closePath();
      ctx.fill();
      break;
    }
    default:
      break;
  }
}

/**
 * Draw one unit at its pixel position (unit.px/py is the tile centre).
 * opts: { active, targetable, hovered, time }
 */
export function drawUnit(ctx, unit, opts = {}) {
  const time = opts.time || 0;
  const s = unit.boss ? 1.22 : 1;
  const bob = Math.sin(time * 2.4 + unit.seed) * 1.6;
  const lungeX = unit.lungeDir[0] * unit.lunge * 16;
  const lungeY = unit.lungeDir[1] * unit.lunge * 16;
  const cx = unit.px + lungeX;
  const cy = unit.py + bob + lungeY;
  const teamColor = unit.team === 'player' ? COLORS.player : COLORS.enemy;

  // Ground shadow + team ring.
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(unit.px, unit.py + 26 * s, 24 * s, 8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = teamColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(unit.px, unit.py + 25 * s, 25 * s, 9.5 * s, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = unit.team === 'player' ? 'rgba(87,199,255,0.16)' : 'rgba(255,90,78,0.16)';
  ctx.beginPath();
  ctx.ellipse(unit.px, unit.py + 25 * s, 25 * s, 9.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  if (opts.active) {
    const pulse = 1 + Math.sin(time * 5) * 0.06;
    ctx.strokeStyle = '#ffd24f';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.ellipse(unit.px, unit.py + 25 * s, 30 * s * pulse, 12 * s * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Bouncing chevron.
    const chy = unit.py - 58 * s + Math.sin(time * 5) * 3.4;
    ctx.fillStyle = '#ffd24f';
    ctx.beginPath();
    ctx.moveTo(unit.px - 9, chy);
    ctx.lineTo(unit.px + 9, chy);
    ctx.lineTo(unit.px, chy + 11);
    ctx.closePath();
    ctx.fill();
  }
  if (opts.targetable) {
    const r = 30 + Math.sin(time * 6) * 2.4;
    ctx.strokeStyle = '#ff6b5e';
    ctx.lineWidth = 3;
    const x0 = unit.px - r;
    const y0 = unit.py - r - 8;
    const x1 = unit.px + r;
    const y1 = unit.py + r - 4;
    const len = 13;
    ctx.beginPath();
    for (const [x, y, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) {
      ctx.moveTo(x + dx * len, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + dy * len);
    }
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(cx, cy);
  if (unit.facing === 'W') ctx.scale(-1, 1);
  if (unit.acted && !opts.active) ctx.globalAlpha = 0.62;
  drawBody(ctx, unit, s);
  drawGear(ctx, unit, s, time);
  if (unit.flash > 0) {
    ctx.globalAlpha = Math.min(0.85, unit.flash * 2.4);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, -4 * s, 24 * s, 34 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // HP bar (skipped for the title-screen showcase).
  if (!opts.minimal) {
  const barW = unit.boss ? 66 : 54;
  const barX = unit.px - barW / 2;
  const barY = Math.max(BOARD_Y + 3, unit.py - (unit.boss ? 56 : 50));
  ctx.fillStyle = 'rgba(10,8,10,0.82)';
  roundRect(ctx, barX - 1.5, barY - 1.5, barW + 3, 11, 4);
  ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#63d96b' : frac > 0.25 ? '#f2b64f' : '#ff5a4e';
  if (frac > 0) {
    roundRect(ctx, barX, barY, barW * frac, 8, 3);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 9.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${unit.hp}/${unit.maxHp}`, unit.px, barY + 4.4);
  }

  // Name pill.
  ctx.font = '700 11px system-ui, sans-serif';
  const label = unit.boss ? unit.label : `${unit.name} · ${unit.label}`;
  const tw = ctx.measureText(label).width + 12;
  ctx.fillStyle = 'rgba(14,11,16,0.78)';
  roundRect(ctx, unit.px - tw / 2, unit.py + 31, tw, 16, 8);
  ctx.fill();
  ctx.strokeStyle = teamColor;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#f4ead8';
  ctx.fillText(label, unit.px, unit.py + 39.4);

  // Class badge.
  const bx = unit.px + 26 * s;
  const by = unit.py + 18;
  ctx.fillStyle = unit.team === 'player' ? COLORS.playerDeep : COLORS.enemyDeep;
  ctx.beginPath();
  ctx.arc(bx, by, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f4ead8';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 11px system-ui, sans-serif';
  ctx.fillText(unit.icon, bx, by + 0.6);

  // Status pips.
  const pips = opts.minimal ? [] : [];
  if (!opts.minimal && unit.stun > 0) pips.push(['★', '#ffd24f']);
  if (!opts.minimal && unit.weaken > 0) pips.push(['▼', '#c44dff']);
  if (!opts.minimal && unit.cls === 'knight' && unit.shieldReady) pips.push(['⛨', '#9fd8ff']);
  if (!opts.minimal && unit.boss && unit.enraged) pips.push(['!', '#ff5a4e']);
  pips.forEach(([glyph, color], i) => {
    const px = unit.px - 26 + i * 17;
    const py = unit.py - 34;
    ctx.fillStyle = 'rgba(14,11,16,0.85)';
    ctx.beginPath();
    ctx.arc(px, py, 8.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = '900 10px system-ui, sans-serif';
    ctx.fillText(glyph, px, py + 0.6);
  });

  if (unit.acted && !opts.active) {
    ctx.fillStyle = 'rgba(220,245,220,0.95)';
    ctx.font = '900 13px system-ui, sans-serif';
    ctx.fillText('✓', unit.px - 26 * s, unit.py + 19);
  }
}

export function drawUnits(ctx, state, time) {
  const sorted = state.units.filter((u) => u.alive).slice().sort((a, b) => a.py - b.py);
  for (const unit of sorted) {
    drawUnit(ctx, unit, {
      time,
      active: state.activeUnit === unit && state.screen === 'battle',
      targetable: state.targetableIds && state.targetableIds.has(unit.id),
      hovered: state.hoverUnit === unit,
    });
  }
}

export { roundRect, TILE };
