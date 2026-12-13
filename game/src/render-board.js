// Embergrid — board rendering: backdrop, terrain tiles with hand-drawn detail
// (pines, waves, planks, brickwork, shrine runes, lava cracks) and the
// tactical overlays (move range, attack range, AoE, telegraphs, paths).
// Overlays are translucent with bright edges so the board always reads through.

import { BOARD_X, BOARD_Y, COLS, ROWS, TILE, VIEW_W, VIEW_H, COLORS, key } from './config.js';
import { terrainChar } from './maps.js';

// Deterministic per-tile hash so speckles never shimmer between frames.
function hash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export function drawBackdrop(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#17131f');
  g.addColorStop(0.55, '#211a24');
  g.addColorStop(1, '#2b1d1c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Drifting embers.
  for (let i = 0; i < 46; i++) {
    const speed = 9 + hash(i, 7) * 16;
    const x = (hash(i, 3) * VIEW_W + Math.sin(time * 0.4 + i) * 14) % VIEW_W;
    const y = VIEW_H - ((hash(i, 5) * VIEW_H + time * speed) % VIEW_H);
    const r = 1 + hash(i, 9) * 2.2;
    ctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(time * 1.3 + i * 1.7));
    ctx.fillStyle = i % 3 ? '#ffb03a' : '#ff7a3c';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const vignette = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 420, VIEW_W / 2, VIEW_H / 2, 980);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function tileRect(x, y) {
  return [BOARD_X + x * TILE, BOARD_Y + y * TILE, TILE, TILE];
}

function drawPine(ctx, cx, cy, s, tone) {
  ctx.fillStyle = '#4a3421';
  ctx.fillRect(cx - 2 * s, cy + 8 * s, 4 * s, 7 * s);
  ctx.fillStyle = tone;
  for (let i = 0; i < 3; i++) {
    const w = (15 - i * 3.4) * s;
    const top = cy - (16 - i * 8) * s;
    ctx.beginPath();
    ctx.moveTo(cx - w, top + 13 * s);
    ctx.lineTo(cx, top);
    ctx.lineTo(cx + w, top + 13 * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,176,58,0.75)';
  ctx.beginPath();
  ctx.arc(cx + 5 * s, cy + 2 * s, 1.7 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawTerrainTile(ctx, ch, x, y, time) {
  const [px, py] = tileRect(x, y);
  const checker = (x + y) % 2 === 0;
  let base = checker ? '#66684a' : '#5b5e42';
  if (ch === 'F') base = checker ? '#3d5a3c' : '#365236';
  if (ch === 'H') base = checker ? '#8a764f' : '#7d6b47';
  if (ch === 'r' || ch === 'B') base = checker ? '#8a7355' : '#7e694d';
  if (ch === 'S') base = checker ? '#7d7a68' : '#716e5e';
  if (ch === '#') base = '#4c4a52';
  if (ch === 'L') base = '#2e2226';
  ctx.fillStyle = base;
  ctx.fillRect(px, py, TILE, TILE);

  // Ground speckle.
  for (let i = 0; i < 7; i++) {
    const sx = px + 5 + hash(x, y, i) * (TILE - 10);
    const sy = py + 5 + hash(x, y, i + 20) * (TILE - 10);
    ctx.fillStyle = hash(x, y, i + 40) > 0.5 ? 'rgba(255,240,200,0.10)' : 'rgba(0,0,0,0.13)';
    ctx.beginPath();
    ctx.arc(sx, sy, 1.4 + hash(x, y, i + 60) * 2, 0, Math.PI * 2);
    ctx.fill();
  }

  if (ch === 'F') {
    drawPine(ctx, px + 20, py + 30, 1.05, '#27482e');
    drawPine(ctx, px + 48, py + 24, 0.9, '#2f5636');
    drawPine(ctx, px + 36, py + 50, 1.15, '#22402a');
  } else if (ch === 'H') {
    ctx.strokeStyle = 'rgba(60,44,24,0.55)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 2; i++) {
      const cy = py + 26 + i * 18;
      ctx.beginPath();
      ctx.moveTo(px + 14, cy + 8);
      ctx.lineTo(px + 35, cy - 8);
      ctx.lineTo(px + 56, cy + 8);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(90,78,60,0.9)';
    ctx.beginPath();
    ctx.ellipse(px + 52, py + 56, 9, 6, 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (ch === 'W' || ch === 'B') {
    const wg = ctx.createLinearGradient(px, py, px, py + TILE);
    wg.addColorStop(0, '#2a6d9e');
    wg.addColorStop(1, '#1d4e78');
    ctx.fillStyle = wg;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(190,230,255,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 20 + Math.sin(time * 2 + x * 1.3 + i) * 2;
      ctx.beginPath();
      for (let s = 0; s <= 4; s++) {
        const wx = px + 6 + s * 15;
        const yy = wy + Math.sin(time * 3 + s * 1.6 + y) * 2.4;
        if (s === 0) ctx.moveTo(wx, yy); else ctx.lineTo(wx, yy);
      }
      ctx.stroke();
    }
    if (ch === 'B') {
      ctx.fillStyle = '#9a7448';
      ctx.fillRect(px + 3, py + 8, TILE - 6, TILE - 16);
      ctx.fillStyle = '#7d5c36';
      for (let i = 0; i < 5; i++) ctx.fillRect(px + 6 + i * 13, py + 8, 3, TILE - 16);
      ctx.strokeStyle = '#5e4426';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(px + 2, py + 10); ctx.lineTo(px + TILE - 2, py + 10);
      ctx.moveTo(px + 2, py + TILE - 10); ctx.lineTo(px + TILE - 2, py + TILE - 10);
      ctx.stroke();
      ctx.fillStyle = '#4c3820';
      for (const [rx, ry] of [[8, 10], [TILE - 8, 10], [8, TILE - 10], [TILE - 8, TILE - 10]]) {
        ctx.beginPath(); ctx.arc(px + rx, py + ry, 3.4, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (ch === '#') {
    ctx.fillStyle = '#5d5b66';
    ctx.fillRect(px + 4, py + 10, TILE - 8, TILE - 16);
    ctx.fillStyle = '#6e6c78';
    ctx.fillRect(px + 4, py + 10, TILE - 8, 9);
    ctx.strokeStyle = 'rgba(20,18,26,0.65)';
    ctx.lineWidth = 2;
    for (let r = 0; r < 3; r++) {
      const ry = py + 24 + r * 14;
      ctx.beginPath(); ctx.moveTo(px + 4, ry); ctx.lineTo(px + TILE - 4, ry); ctx.stroke();
      for (let c = 0; c < 3; c++) {
        const cx = px + 18 + c * 18 + (r % 2) * 8;
        ctx.beginPath(); ctx.moveTo(cx, ry - 14); ctx.lineTo(cx, ry); ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(255,150,70,0.20)';
    ctx.fillRect(px + 4, py + 10, TILE - 8, 4);
  } else if (ch === 'S') {
    ctx.strokeStyle = 'rgba(242,182,79,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px + 35, py + 35, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,200,0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(px + 35, py + 35, 17, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + time * 0.25;
      ctx.fillStyle = '#ffe6a8';
      ctx.beginPath();
      ctx.arc(px + 35 + Math.cos(a) * 24, py + 35 + Math.sin(a) * 24, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f2b64f';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✚', px + 35, py + 36);
  } else if (ch === 'L') {
    ctx.strokeStyle = '#ff7a3c';
    ctx.lineWidth = 3.4;
    ctx.shadowColor = '#ff7a3c';
    ctx.shadowBlur = 9;
    ctx.beginPath();
    ctx.moveTo(px + 6, py + 52);
    ctx.lineTo(px + 24, py + 34);
    ctx.lineTo(px + 38, py + 42);
    ctx.lineTo(px + 56, py + 18);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 24, py + 34);
    ctx.lineTo(px + 30, py + 58);
    ctx.stroke();
    ctx.shadowBlur = 0;
  } else if (ch === 'r') {
    ctx.fillStyle = 'rgba(60,44,28,0.35)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(px + 12 + hash(x, y, i + 80) * 46, py + 12 + hash(x, y, i + 90) * 46,
        6, 3.4, hash(x, y, i) * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.strokeStyle = 'rgba(18,16,12,0.38)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function overlayTile(ctx, x, y, fill, edge, inset = 2) {
  const [px, py] = tileRect(x, y);
  ctx.fillStyle = fill;
  ctx.fillRect(px + inset, py + inset, TILE - inset * 2, TILE - inset * 2);
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2;
    ctx.strokeRect(px + inset + 1, py + inset + 1, TILE - inset * 2 - 2, TILE - inset * 2 - 2);
  }
}

export function drawBoard(ctx, state, time) {
  const map = state.map;
  // Frame.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#3d2c1e';
  ctx.fillRect(BOARD_X - 10, BOARD_Y - 10, COLS * TILE + 20, ROWS * TILE + 20);
  ctx.restore();
  ctx.strokeStyle = '#8a6a3c';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(BOARD_X - 10, BOARD_Y - 10, COLS * TILE + 20, ROWS * TILE + 20);
  for (const [cx, cy] of [[BOARD_X - 10, BOARD_Y - 10], [BOARD_X + COLS * TILE + 10, BOARD_Y - 10],
                          [BOARD_X - 10, BOARD_Y + ROWS * TILE + 10], [BOARD_X + COLS * TILE + 10, BOARD_Y + ROWS * TILE + 10]]) {
    ctx.fillStyle = '#c9973f';
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, terrainChar(map, x, y), x, y, time);
  }

  const ov = state.overlays || {};
  // Boss telegraph zones sit under everything tactical but scream the loudest.
  for (const zone of state.telegraphs || []) {
    const pulse = 0.30 + 0.16 * Math.sin(time * 6);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = zone.x + dx;
        const y = zone.y + dy;
        if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
        overlayTile(ctx, x, y, `rgba(255,60,30,${pulse})`, 'rgba(255,120,70,0.9)', 1);
        const [px, py] = tileRect(x, y);
        ctx.strokeStyle = 'rgba(255,210,160,0.75)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(px + 14, py + 14); ctx.lineTo(px + TILE - 14, py + TILE - 14);
        ctx.moveTo(px + TILE - 14, py + 14); ctx.lineTo(px + 14, py + TILE - 14);
        ctx.stroke();
      }
    }
    const [cx, cy] = tileRect(zone.x, zone.y);
    ctx.fillStyle = '#fff0d6';
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', cx + TILE / 2, cy + TILE / 2);
  }

  if (ov.move) {
    for (const tile of ov.move.values()) {
      overlayTile(ctx, tile.x, tile.y, COLORS.moveFill, null, 3);
      const [px, py] = tileRect(tile.x, tile.y);
      ctx.fillStyle = 'rgba(220,245,255,0.85)';
      ctx.beginPath();
      ctx.arc(px + TILE / 2, py + TILE / 2, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Bright perimeter where the move range ends.
    ctx.strokeStyle = COLORS.moveEdge;
    ctx.lineWidth = 2.6;
    for (const tile of ov.move.values()) {
      const [px, py] = tileRect(tile.x, tile.y);
      const sides = [[0, -1, px, py, px + TILE, py], [0, 1, px, py + TILE, px + TILE, py + TILE],
                     [-1, 0, px, py, px, py + TILE], [1, 0, px + TILE, py, px + TILE, py + TILE]];
      for (const [dx, dy, x1, y1, x2, y2] of sides) {
        if (!ov.move.has(key(tile.x + dx, tile.y + dy))) {
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        }
      }
    }
  }
  if (ov.attack) {
    for (const [x, y] of ov.attack) overlayTile(ctx, x, y, COLORS.atkFill, COLORS.atkEdge, 4);
  }
  if (ov.heal) {
    for (const [x, y] of ov.heal) overlayTile(ctx, x, y, COLORS.healFill, 'rgba(160,255,175,0.95)', 4);
  }
  if (ov.aoe) {
    for (const [x, y] of ov.aoe) overlayTile(ctx, x, y, COLORS.aoeFill, 'rgba(255,190,90,0.98)', 1);
  }

  // Hovered movement path.
  if (state.hoverPath && state.hoverPath.length && state.activeUnit) {
    const pts = [[state.activeUnit.x, state.activeUnit.y], ...state.hoverPath];
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3.4;
    ctx.setLineDash([2, 7]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      const cx = BOARD_X + x * TILE + TILE / 2;
      const cy = BOARD_Y + y * TILE + TILE / 2;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Preview line from attacker to hovered target.
  if (state.preview && state.activeUnit) {
    const a = state.activeUnit;
    const d = state.preview.defender;
    const ax = BOARD_X + a.x * TILE + TILE / 2;
    const ay = BOARD_Y + a.y * TILE + TILE / 2;
    const dx = BOARD_X + d.x * TILE + TILE / 2;
    const dy = BOARD_Y + d.y * TILE + TILE / 2;
    ctx.strokeStyle = state.preview.flank ? '#ffd24f' : 'rgba(255,120,100,0.95)';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(dx, dy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = state.preview.flank ? '#ffd24f' : '#ff8a76';
    ctx.beginPath();
    ctx.arc(dx, dy, 7 + Math.sin(time * 7) * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  if (state.hover && state.screen === 'battle') {
    const [px, py] = tileRect(state.hover.x, state.hover.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 2.6;
    ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
  }
  if (state.cursor && state.screen === 'battle') {
    const [px, py] = tileRect(state.cursor.x, state.cursor.y);
    ctx.strokeStyle = 'rgba(255,210,79,0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(px + 5, py + 5, TILE - 10, TILE - 10);
    ctx.setLineDash([]);
  }
}
