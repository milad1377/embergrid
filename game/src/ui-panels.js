// Embergrid — all interface chrome: top bar, side panel (turn order, unit
// card, damage preview, combo meter, actions, battle log), prompt strip and
// the title / how-to / intro / upgrade / end screens. Buttons are drawn and
// registered into state.buttons each frame; main.js resolves clicks by id.

import { BOARD_X, BOARD_Y, CLASSES, COLORS, COMBO_MAX, PANEL_W, PANEL_X, TILE, ULTIMATE, UPGRADES, VIEW_H, VIEW_W } from './config.js';
import { MAPS } from './maps.js';
import { terrainAt } from './combat.js';
import { statusText } from './units.js';
import { drawUnit, roundRect } from './render-units.js';

export function wrapText(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

function card(ctx, x, y, w, h, edge = COLORS.panelEdge) {
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

export function addButton(ctx, state, x, y, w, h, id, label, opts = {}) {
  const enabled = opts.enabled !== false;
  const hovered = enabled && state.mouse &&
    state.mouse.x >= x && state.mouse.x <= x + w &&
    state.mouse.y >= y && state.mouse.y <= y + h;
  const hot = opts.hot && enabled;
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  if (!enabled) { grad.addColorStop(0, '#35313a'); grad.addColorStop(1, '#2a2730'); }
  else if (hot) { grad.addColorStop(0, '#ff9a3c'); grad.addColorStop(1, '#d65a1e'); }
  else if (opts.primary) { grad.addColorStop(0, '#2e7fc2'); grad.addColorStop(1, '#1d5a8f'); }
  else { grad.addColorStop(0, hovered ? '#55463a' : '#463a31'); grad.addColorStop(1, hovered ? '#463830' : '#382e28'); }
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = hot ? '#ffd24f' : hovered ? '#c9973f' : '#6b5638';
  ctx.lineWidth = hot ? 2.6 : 1.6;
  ctx.stroke();
  if (hot) {
    ctx.save();
    ctx.shadowColor = '#ff9a3c';
    ctx.shadowBlur = 16;
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = enabled ? '#fff6e6' : '#7d7668';
  ctx.font = `800 ${opts.fontSize || 16}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lines = label.split('\n');
  lines.forEach((line, i) => {
    ctx.fillText(line, x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * ((opts.fontSize || 16) + 3));
  });
  if (enabled) state.buttons.push({ x, y, w, h, id });
  return hovered;
}

function sectionLabel(ctx, x, y, text) {
  ctx.fillStyle = COLORS.gold;
  ctx.font = '900 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

export function drawTopBar(ctx, state) {
  ctx.fillStyle = 'rgba(16,12,20,0.88)';
  ctx.fillRect(0, 0, VIEW_W, 78);
  ctx.fillStyle = '#6b5638';
  ctx.fillRect(0, 78, VIEW_W, 2);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '900 34px Georgia, serif';
  ctx.fillStyle = COLORS.emberHot;
  ctx.fillText('EMBER', 28, 34);
  const w = ctx.measureText('EMBER').width;
  ctx.fillStyle = COLORS.ink;
  ctx.fillText('GRID', 28 + w, 34);
  ctx.font = '700 12.5px system-ui, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('turn-based squad tactics · flank · combo · EMBERFALL', 30, 62);

  if (state.screen === 'battle' || state.screen === 'intro') {
    const map = MAPS[state.mapIndex];
    ctx.textAlign = 'center';
    ctx.font = '800 19px Georgia, serif';
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(map.name, 640, 28);
    ctx.font = '700 12.5px system-ui, sans-serif';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(`${map.subtitle} · ${state.difficulty === 'hard' ? 'HARD' : 'NORMAL'} · Round ${Math.max(1, state.round)}`, 640, 54);
  }
  addButton(ctx, state, 928, 16, 104, 46, 'sound', state.soundOn ? '♪ Sound On' : '♪ Muted', { fontSize: 14 });
  addButton(ctx, state, 1042, 16, 104, 46, 'restart', '↻ Restart', { fontSize: 14 });
  addButton(ctx, state, 1156, 16, 100, 46, 'title', '⌂ Title', { fontSize: 14 });
}

function drawTurnOrder(ctx, state, x, y, w) {
  sectionLabel(ctx, x, y + 8, 'TURN ORDER — initiative');
  const order = state.orderUnits || [];
  const chipW = Math.min(54, (w - 8) / Math.max(1, order.length) - 4);
  order.forEach((unit, i) => {
    const cx = x + i * (chipW + 4);
    const cy = y + 20;
    const active = state.activeUnit === unit;
    ctx.fillStyle = active ? '#5a3d1e' : 'rgba(42,34,40,0.95)';
    roundRect(ctx, cx, cy, chipW, 44, 8);
    ctx.fill();
    ctx.strokeStyle = active ? '#ffd24f' : unit.team === 'player' ? COLORS.player : COLORS.enemy;
    ctx.lineWidth = active ? 2.6 : 1.4;
    ctx.stroke();
    ctx.globalAlpha = unit.alive ? (unit.acted && !active ? 0.45 : 1) : 0.3;
    ctx.fillStyle = CLASSES[unit.cls].body;
    ctx.beginPath();
    ctx.arc(cx + chipW / 2, cy + 15, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = unit.cls === 'cleric' ? '#5a4517' : '#fff';
    ctx.font = '900 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(unit.icon, cx + chipW / 2, cy + 15.5);
    // mini HP
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(cx + 5, cy + 31, chipW - 10, 5);
    ctx.fillStyle = unit.hp / unit.maxHp > 0.35 ? '#63d96b' : '#ff5a4e';
    ctx.fillRect(cx + 5, cy + 31, (chipW - 10) * Math.max(0, unit.hp / unit.maxHp), 5);
    if (!unit.alive) {
      ctx.strokeStyle = '#ff5a4e';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx + 8, cy + 6); ctx.lineTo(cx + chipW - 8, cy + 38);
      ctx.moveTo(cx + chipW - 8, cy + 6); ctx.lineTo(cx + 8, cy + 38);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (i < order.length - 1) {
      ctx.fillStyle = COLORS.faint;
      ctx.font = '900 11px system-ui, sans-serif';
      ctx.fillText('›', cx + chipW + 2, cy + 22);
    }
  });
}

function drawUnitCard(ctx, state, x, y, w) {
  const unit = state.hoverUnit || state.activeUnit;
  card(ctx, x, y, w, 112);
  if (!unit) {
    ctx.fillStyle = COLORS.dim;
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Hover a unit to inspect it.', x + 16, y + 30);
    return;
  }
  const c = CLASSES[unit.cls];
  ctx.fillStyle = c.body;
  ctx.beginPath();
  ctx.arc(x + 40, y + 42, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = unit.team === 'player' ? COLORS.player : COLORS.enemy;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = unit.cls === 'cleric' ? '#5a4517' : '#fff';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(unit.icon, x + 40, y + 43);
  ctx.font = '700 10.5px system-ui, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(unit.team === 'player' ? 'HERO' : unit.boss ? 'BOSS' : 'ENEMY', x + 40, y + 82);

  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.ink;
  ctx.font = '800 21px Georgia, serif';
  ctx.fillText(`${unit.name} — ${unit.label}`, x + 80, y + 24);
  // HP bar
  const barX = x + 80;
  const barW = w - 96;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, barX, y + 38, barW, 15, 6);
  ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#63d96b' : frac > 0.25 ? '#f2b64f' : '#ff5a4e';
  if (frac > 0) { roundRect(ctx, barX, y + 38, barW * frac, 15, 6); ctx.fill(); }
  ctx.fillStyle = '#fff';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`HP ${unit.hp} / ${unit.maxHp}`, barX + barW / 2, y + 46);
  ctx.textAlign = 'left';
  ctx.font = '700 13.5px system-ui, sans-serif';
  ctx.fillStyle = COLORS.ink;
  const rangeTxt = unit.range[0] === unit.range[1] ? `${unit.range[0]}` : `${unit.range[0]}–${unit.range[1]}`;
  ctx.fillText(`Move ${unit.move}    Damage ${unit.dmg}    Range ${rangeTxt}    Hit ${unit.hit}%`, x + 80, y + 68);
  ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.fillStyle = unit.cd > 0 ? COLORS.faint : COLORS.gold;
  const cdTxt = unit.cd > 0 ? ` (ready in ${unit.cd})` : ' (READY)';
  ctx.fillText(`★ ${unit.ability.name}${cdTxt} — ${unit.ability.blurb}`, x + 80, y + 88, w - 96);
  const status = statusText(unit);
  if (status) {
    ctx.fillStyle = '#ffd24f';
    ctx.font = '800 11.5px system-ui, sans-serif';
    ctx.fillText(status, x + 80, y + 104);
  }
}

function drawPreviewCard(ctx, state, x, y, w) {
  card(ctx, x, y, w, 148, state.preview ? '#a8231c' : COLORS.panelEdge);
  const p = state.preview;
  if (p) {
    sectionLabel(ctx, x + 14, y + 16, p.ability ? 'ABILITY PREVIEW' : 'ATTACK PREVIEW');
    ctx.fillStyle = COLORS.ink;
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${p.attacker.name}  →  ${p.defender.name} (${p.defender.label})`, x + 14, y + 38);
    // Big numbers.
    const stats = [
      [`${p.hit}%`, 'HIT CHANCE', p.hit >= 75 ? COLORS.good : p.hit >= 50 ? COLORS.gold : COLORS.bad],
      [`${p.dmg}`, 'DAMAGE', COLORS.ink],
      [`${p.crit}%`, 'CRIT ×1.5', COLORS.emberHot],
    ];
    stats.forEach(([value, label, color], i) => {
      const sx = x + 14 + i * 128;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      roundRect(ctx, sx, y + 52, 118, 48, 9);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.font = '900 27px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(value, sx + 59, y + 70);
      ctx.font = '800 10px system-ui, sans-serif';
      ctx.fillStyle = COLORS.dim;
      ctx.fillText(label, sx + 59, y + 90);
    });
    if (p.flank) {
      ctx.fillStyle = '#ffd24f';
      ctx.font = '900 15px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('⚔ FLANK! +Combo', x + 404, y + 64);
    }
    if (p.lethal) {
      ctx.fillStyle = COLORS.bad;
      ctx.font = '900 15px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('☠ LETHAL', x + 404, y + 86);
    }
    ctx.font = '600 12.5px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const reasonText = p.reasons.map((r) => {
      const bits = [];
      if (r.hit) bits.push(`${r.hit > 0 ? '+' : ''}${r.hit}%`);
      if (r.dmg) bits.push(`${r.dmg > 0 ? '+' : ''}${r.dmg} dmg`);
      return r.label + (bits.length ? ' (' + bits.join(', ') + ')' : '');
    }).join('  ·  ');
    ctx.fillStyle = p.flank ? '#ffd24f' : COLORS.dim;
    wrapText(ctx, reasonText, w - 28).slice(0, 2).forEach((line, i) =>
      ctx.fillText(line, x + 14, y + 116 + i * 17));
    return;
  }

  // No preview: terrain / phase guidance.
  sectionLabel(ctx, x + 14, y + 16, 'TACTICAL READOUT');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  if (state.hover && state.map) {
    const terr = terrainAt(state.map, state.hover.x, state.hover.y);
    ctx.fillStyle = COLORS.ink;
    ctx.font = '800 17px Georgia, serif';
    ctx.fillText(terr.name, x + 14, y + 40);
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillStyle = COLORS.dim;
    wrapText(ctx, terr.blurb, w - 28).slice(0, 2).forEach((line, i) =>
      ctx.fillText(line, x + 14, y + 62 + i * 18));
  } else {
    ctx.fillStyle = COLORS.ink;
    ctx.font = '800 16px Georgia, serif';
    ctx.fillText(state.map ? MAPS[state.mapIndex].objective : '', x + 14, y + 40);
  }
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = COLORS.dim;
  const tips = [
    'Blue tiles = movement · Red tiles = attack range',
    'Flank from behind or pincer with an ally: +4 dmg, +Combo',
    'Forest −20% to be hit · Hill +10% hit, +1 ranged range',
  ];
  tips.forEach((tip, i) => ctx.fillText('• ' + tip, x + 14, y + 96 + i * 18));
}

function drawComboAndActions(ctx, state, x, y, w) {
  // Combo meter.
  sectionLabel(ctx, x, y + 8, 'COMBO METER');
  ctx.fillStyle = COLORS.dim;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.floor(state.combo)} / ${COMBO_MAX}`, x + w, y + 8);
  const meterW = w - 196;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y + 18, meterW, 26, 8);
  ctx.fill();
  const frac = Math.min(1, state.combo / COMBO_MAX);
  if (frac > 0) {
    const grad = ctx.createLinearGradient(x, y, x + meterW, y);
    grad.addColorStop(0, '#d65a1e');
    grad.addColorStop(1, '#ffd24f');
    ctx.fillStyle = grad;
    roundRect(ctx, x + 2, y + 20, (meterW - 4) * frac, 22, 6);
    ctx.fill();
  }
  for (let i = 1; i < 4; i++) {
    ctx.fillStyle = 'rgba(20,14,10,0.65)';
    ctx.fillRect(x + (meterW / 4) * i - 1, y + 18, 2, 26);
  }
  const ultReady = state.combo >= COMBO_MAX && state.canUltimate;
  addButton(ctx, state, x + meterW + 12, y + 14, 184, 36, 'ultimate',
    ultReady ? `🔥 ${ULTIMATE.name}!` : `🔥 ${ULTIMATE.name}`,
    { enabled: ultReady, hot: ultReady, fontSize: 15 });

  // Action buttons.
  const by = y + 56;
  const bw = (w - 18) / 4;
  const a = state.activeUnit;
  const playerTurn = a && a.team === 'player' && ['move', 'action', 'target'].includes(state.phase);
  addButton(ctx, state, x, by, bw, 52, 'attack',
    `⚔ Attack\n[1] rng ${a ? a.range[0] + '–' + a.range[1] : ''}`,
    { enabled: playerTurn && state.canAttack, primary: state.targetMode === 'attack', fontSize: 14 });
  addButton(ctx, state, x + bw + 6, by, bw, 52, 'ability',
    a ? `★ ${a.ability.name}\n[2] ${a.cd > 0 ? 'CD ' + a.cd : 'READY'}` : '★ Ability',
    { enabled: playerTurn && state.canAbility, primary: state.targetMode === 'ability', fontSize: 13 });
  addButton(ctx, state, x + (bw + 6) * 2, by, bw, 52, 'undo', '↩ Undo move\n[U]',
    { enabled: playerTurn && state.canUndo, fontSize: 14 });
  addButton(ctx, state, x + (bw + 6) * 3, by, bw, 52, 'wait', '⛺ Wait\n[3] end turn',
    { enabled: playerTurn, fontSize: 14 });
}

function drawLog(ctx, state, x, y, w) {
  card(ctx, x, y, w, 74);
  sectionLabel(ctx, x + 14, y + 14, 'BATTLE LOG');
  ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const lines = (state.log || []).slice(-3);
  lines.forEach((line, i) => {
    ctx.fillStyle = i === lines.length - 1 ? COLORS.ink : COLORS.dim;
    ctx.fillText(line, x + 14, y + 34 + i * 16, w - 28);
  });
}

export function drawSidePanel(ctx, state) {
  const x = PANEL_X;
  const w = PANEL_W;
  let y = BOARD_Y - 10;
  card(ctx, x, y, w, 56);
  const map = MAPS[state.mapIndex];
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.ink;
  ctx.font = '800 18px Georgia, serif';
  ctx.fillText(map.name, x + 16, y + 19);
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(map.objective, x + 16, y + 41);
  const foes = state.units.filter((u) => u.alive && u.team === 'enemy').length;
  const heroes = state.units.filter((u) => u.alive && u.team === 'player').length;
  ctx.textAlign = 'right';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillStyle = COLORS.player;
  ctx.fillText(`Heroes ${heroes}`, x + w - 16, y + 19);
  ctx.fillStyle = COLORS.enemy;
  ctx.fillText(`Enemies ${foes}`, x + w - 16, y + 41);
  y += 64;
  drawTurnOrder(ctx, state, x, y, w);
  y += 72;
  drawUnitCard(ctx, state, x, y, w);
  y += 120;
  drawPreviewCard(ctx, state, x, y, w);
  y += 156;
  drawComboAndActions(ctx, state, x, y, w);
  y += 118;
  drawLog(ctx, state, x, y, w);
}

export function drawPromptBar(ctx, state) {
  const y = BOARD_Y + 9 * TILE + 22;
  card(ctx, BOARD_X - 10, y, VIEW_W - 36, 52, '#8a6a3c');
  ctx.fillStyle = '#ffd24f';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.prompt || '', BOARD_X + 8, y + 26);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Click / tap tiles · 1 Attack · 2 Ability · 3 Wait · U Undo · Esc Cancel · Arrows + Enter', VIEW_W - 36, y + 26);
}

// ---- Full screens -------------------------------------------------------

let showcaseCache = null;
function showcaseUnits(createUnitFn) {
  if (!showcaseCache) {
    showcaseCache = ['knight', 'archer', 'mage', 'cleric'].map((cls) => {
      const u = createUnitFn(cls, 0, 0, {});
      u.acted = false;
      return u;
    });
  }
  return showcaseCache;
}

export function drawTitle(ctx, state, time, createUnitFn) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 92px Georgia, serif';
  ctx.fillStyle = COLORS.emberHot;
  ctx.shadowColor = 'rgba(255,122,60,0.55)';
  ctx.shadowBlur = 34;
  ctx.fillText('EMBERGRID', VIEW_W / 2, 138);
  ctx.shadowBlur = 0;
  ctx.font = 'italic 600 21px Georgia, serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('Four heroes. Five battlefields. Every angle matters.', VIEW_W / 2, 196);

  // Squad showcase on a stone plinth.
  ctx.fillStyle = 'rgba(24,20,28,0.75)';
  roundRect(ctx, 290, 232, 700, 168, 16);
  ctx.fill();
  ctx.strokeStyle = '#6b5638';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  const heroes = showcaseUnits(createUnitFn);
  heroes.forEach((unit, i) => {
    unit.px = 410 + i * 155;
    unit.py = 318;
    unit.hp = unit.maxHp;
    drawUnit(ctx, unit, { time, minimal: true });
    ctx.fillStyle = COLORS.dim;
    ctx.font = '600 12.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(CLASSES[unit.cls].role.split('.')[0] + '.', unit.px, 382);
  });

  const bx = VIEW_W / 2 - 170;
  let by = 424;
  if (state.save && state.save.unlocked > 0) {
    addButton(ctx, state, bx, by, 340, 54, 'continue',
      `▶ Continue — Map ${Math.min(5, state.save.unlocked + 1)}: ${MAPS[Math.min(4, state.save.unlocked)].name}`,
      { primary: true, fontSize: 16 });
    by += 66;
  }
  addButton(ctx, state, bx, by, 340, 54, 'new', '⚔ New Campaign', { primary: !(state.save && state.save.unlocked > 0), fontSize: 18 });
  by += 66;
  addButton(ctx, state, bx, by, 164, 50, 'howto', '📖 How to Play', { fontSize: 15 });
  addButton(ctx, state, bx + 176, by, 164, 50, 'difficulty',
    state.difficulty === 'hard' ? '☠ HARD' : '● NORMAL',
    { hot: state.difficulty === 'hard', fontSize: 15 });
  by += 64;
  // Map select (unlocked maps replayable).
  ctx.fillStyle = COLORS.dim;
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText('CAMPAIGN MAPS', VIEW_W / 2, by + 4);
  by += 18;
  MAPS.forEach((map, i) => {
    const unlocked = i <= (state.save ? state.save.unlocked : 0);
    addButton(ctx, state, 240 + i * 164, by, 152, 56, 'map:' + i,
      unlocked ? `${i + 1}. ${map.name}` : `🔒 Map ${i + 1}`,
      { enabled: unlocked, fontSize: 13.5 });
  });
  ctx.fillStyle = COLORS.faint;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('Mouse / touch · Keyboard: 1/2/3 actions, U undo, arrows + Enter · Progress saves in your browser',
    VIEW_W / 2, VIEW_H - 34);
}

export function drawHowTo(ctx, state) {
  card(ctx, 190, 104, 900, 592);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.ink;
  ctx.font = '900 34px Georgia, serif';
  ctx.fillText('How to Play', VIEW_W / 2, 146);
  const cols = [
    ['YOUR TURN', [
      'Units act in initiative order (top bar).',
      'Click a blue tile to move — you can Undo',
      'before acting. Then Attack, use your',
      'Ability, or Wait. Hover any foe to see',
      'hit %, damage and crit BEFORE you commit.',
    ]],
    ['POSITIONING WINS', [
      'FLANK: strike from behind, or pincer with',
      'an ally opposite: +4 damage, +15% hit.',
      'Ally adjacent to your target: +2 damage.',
      'Forest: −20% to be hit. Hill: +10% hit',
      'and +1 range. Rivers need bridges.',
    ]],
    ['COMBO & EMBERFALL', [
      'Flanks, support hits, crits and kills fill',
      'the Combo meter. At 100, unleash',
      'EMBERFALL: 13 damage to every enemy,',
      'free — it does not spend your action.',
    ]],
    ['THE SQUAD', [
      'Bram, Knight — Shield Block halves the',
      'first hit each round. Shield Slam stuns.',
      'Wren, Archer — range 2–4, dead zone up',
      'close. Piercing Shot ignores cover.',
      'Sella, Mage — Ember Nova: 3×3 blast.',
      'Odile, Cleric — Radiant Mend heals 14',
      'and cleanses stun/weaken.',
    ]],
    ['DANGER SIGNS', [
      'Red X zones erupt next turn — move out!',
      'The Ashen Warlord enrages below half HP.',
      'Kill Acolytes first: they heal their side.',
      'Win a map, pick 1 of 3 upgrades, push on.',
    ]],
    ['CONTROLS', [
      'Click / tap: move, target, confirm.',
      '1 Attack · 2 Ability · 3 Wait · U Undo',
      'Esc: cancel targeting. Arrow keys move',
      'the gold cursor, Enter confirms.',
    ]],
  ];
  cols.forEach(([title, lines], i) => {
    const cx = 238 + (i % 3) * 292;
    const cy = 196 + Math.floor(i / 3) * 216;
    sectionLabel(ctx, cx, cy, title);
    ctx.font = '600 14.5px system-ui, sans-serif';
    ctx.fillStyle = COLORS.ink;
    ctx.textAlign = 'left';
    lines.forEach((line, j) => ctx.fillText(line, cx, cy + 28 + j * 21));
  });
  addButton(ctx, state, VIEW_W / 2 - 110, 626, 220, 50, 'back', '← Back', { primary: true, fontSize: 16 });
}

export function drawIntro(ctx, state) {
  const map = MAPS[state.mapIndex];
  card(ctx, 290, 150, 700, 500);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.gold;
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.fillText(map.subtitle.toUpperCase() + '  ·  ' + (state.difficulty === 'hard' ? 'HARD' : 'NORMAL'), VIEW_W / 2, 192);
  ctx.fillStyle = COLORS.ink;
  ctx.font = '900 46px Georgia, serif';
  ctx.fillText(map.name, VIEW_W / 2, 238);
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillStyle = COLORS.dim;
  wrapText(ctx, map.intro, 600).forEach((line, i) =>
    ctx.fillText(line, VIEW_W / 2, 292 + i * 25));
  ctx.fillStyle = COLORS.ink;
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText('🎯 ' + map.objective, VIEW_W / 2, 392);
  ctx.fillStyle = '#ffd24f';
  ctx.font = 'italic 600 15.5px Georgia, serif';
  wrapText(ctx, 'Tip: ' + map.tip, 600).forEach((line, i) =>
    ctx.fillText(line, VIEW_W / 2, 428 + i * 23));
  // Enemy roster.
  const counts = {};
  for (const [cls] of map.enemies) counts[cls] = (counts[cls] || 0) + 1;
  const roster = Object.entries(counts)
    .map(([cls, n]) => `${CLASSES[cls].label} ×${n}`).join('   ·   ');
  ctx.fillStyle = COLORS.enemy;
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('Enemy force:  ' + roster, VIEW_W / 2, 492);
  if (state.upgrades.length) {
    ctx.fillStyle = COLORS.good;
    ctx.font = '700 13.5px system-ui, sans-serif';
    const names = state.upgrades.map((id) => (UPGRADES.find((u) => u.id === id) || {}).name).join(' · ');
    ctx.fillText('Upgrades: ' + names, VIEW_W / 2, 522);
  }
  addButton(ctx, state, VIEW_W / 2 - 150, 548, 300, 58, 'deploy', '⚔ Deploy Squad', { primary: true, hot: true, fontSize: 19 });
}

export function drawEndScreen(ctx, state, time) {
  const kind = state.screen; // 'upgrade' | 'defeat' | 'campaignWin'
  card(ctx, 240, 118, 800, 564);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const stats = state.stats;
  if (kind === 'defeat') {
    ctx.fillStyle = COLORS.bad;
    ctx.font = '900 52px Georgia, serif';
    ctx.fillText('The Squad Has Fallen', VIEW_W / 2, 188);
    ctx.fillStyle = COLORS.dim;
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillText(`${MAPS[state.mapIndex].name} holds — this time. Reposition, use cover, flank harder.`, VIEW_W / 2, 238);
  } else if (kind === 'campaignWin') {
    ctx.fillStyle = COLORS.gold;
    ctx.font = '900 54px Georgia, serif';
    ctx.shadowColor = 'rgba(255,176,58,0.6)';
    ctx.shadowBlur = 26;
    ctx.fillText('🏆 THE EMBERGRID IS FREE', VIEW_W / 2, 188);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.dim;
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillText('The Ashen Warlord is ash. Bram, Wren, Sella and Odile walk home at dawn.', VIEW_W / 2, 240);
  } else {
    ctx.fillStyle = COLORS.gold;
    ctx.font = '900 52px Georgia, serif';
    ctx.fillText('⚔ Victory!', VIEW_W / 2, 182);
    ctx.fillStyle = COLORS.dim;
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillText(`${MAPS[state.mapIndex].name} is yours. Choose one upgrade for the road ahead:`, VIEW_W / 2, 230);
  }

  // Stats strip.
  const statItems = [
    [`${stats.rounds}`, 'ROUNDS'],
    [`${stats.kills}`, 'ENEMIES FELLED'],
    [`${stats.lost}`, 'HEROES LOST'],
    [`${stats.flanks}`, 'FLANK STRIKES'],
    [`${stats.ultimates}`, 'EMBERFALLS'],
  ];
  statItems.forEach(([value, label], i) => {
    const sx = 330 + i * 126;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    roundRect(ctx, sx, 268, 116, 64, 10);
    ctx.fill();
    ctx.fillStyle = COLORS.ink;
    ctx.font = '900 28px system-ui, sans-serif';
    ctx.fillText(value, sx + 58, 292);
    ctx.fillStyle = COLORS.dim;
    ctx.font = '800 10px system-ui, sans-serif';
    ctx.fillText(label, sx + 58, 318);
  });

  if (kind === 'upgrade') {
    state.upgradeChoices.forEach((upgrade, i) => {
      const cx = 300 + i * 240;
      const hovered = state.mouse && state.mouse.x >= cx && state.mouse.x <= cx + 220 &&
        state.mouse.y >= 362 && state.mouse.y <= 362 + 196;
      ctx.fillStyle = hovered ? '#4a3826' : 'rgba(42,34,40,0.95)';
      roundRect(ctx, cx, 362, 220, 196, 14);
      ctx.fill();
      ctx.strokeStyle = hovered ? '#ffd24f' : '#8a6a3c';
      ctx.lineWidth = hovered ? 3 : 1.8;
      ctx.stroke();
      ctx.fillStyle = COLORS.emberHot;
      ctx.font = '900 30px Georgia, serif';
      ctx.fillText(upgrade.icon, cx + 110, 404);
      ctx.fillStyle = COLORS.ink;
      ctx.font = '800 19px Georgia, serif';
      ctx.fillText(upgrade.name, cx + 110, 442);
      ctx.font = '600 13.5px system-ui, sans-serif';
      ctx.fillStyle = COLORS.dim;
      wrapText(ctx, upgrade.blurb, 188).forEach((line, j) =>
        ctx.fillText(line, cx + 110, 474 + j * 19));
      state.buttons.push({ x: cx, y: 362, w: 220, h: 196, id: 'upgrade:' + upgrade.id });
    });
    ctx.fillStyle = COLORS.faint;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('Your squad heals fully between maps. Upgrades stack for the whole campaign.', VIEW_W / 2, 592);
  } else if (kind === 'defeat') {
    addButton(ctx, state, VIEW_W / 2 - 260, 420, 240, 58, 'retry', '↻ Retry Map', { primary: true, fontSize: 18 });
    addButton(ctx, state, VIEW_W / 2 + 20, 420, 240, 58, 'title', '⌂ Title', { fontSize: 18 });
    ctx.fillStyle = COLORS.faint;
    ctx.font = '600 13.5px system-ui, sans-serif';
    ctx.fillText('Tip: end turns in forest, strike from behind, and save EMBERFALL for clusters.', VIEW_W / 2, 530);
  } else {
    addButton(ctx, state, VIEW_W / 2 - 260, 420, 240, 58, 'new', '⚔ New Campaign', { primary: true, fontSize: 17 });
    addButton(ctx, state, VIEW_W / 2 + 20, 420, 240, 58, 'title', '⌂ Title', { fontSize: 18 });
    ctx.fillStyle = COLORS.faint;
    ctx.font = '600 13.5px system-ui, sans-serif';
    ctx.fillText(state.difficulty === 'hard'
      ? 'Conquered on HARD. The grid remembers your name.'
      : 'Try HARD from the title screen for a sterner war.', VIEW_W / 2, 530);
  }
}
