// Embergrid — game orchestration: screens, campaign flow, turn order,
// player input resolution, enemy activations, animation timing and rendering.
// Rules live in combat.js, decisions in ai.js, drawing in render-*.js and
// ui-panels.js; this file wires them together and owns the mutable state.

import {
  COMBO_GAIN, COMBO_MAX, PLAYER_SQUAD, TILE, ULTIMATE, UPGRADES, VIEW_H, VIEW_W,
  clamp, key, manhattan, tileCenter,
} from './config.js';
import { MAPS, terrainChar } from './maps.js';
import { createUnit, enemyMods, modsFromUpgrades, resetUnitIds } from './units.js';
import {
  aoeVictims, effectiveRange, facingToward, initiativeOrder, legalTargets,
  missReason, moveRange, previewAttack, rangeTiles, unitAt,
} from './combat.js';
import { planEnemyTurn } from './ai.js';
import { SoundBank } from './audio.js';
import { drawBackdrop, drawBoard } from './render-board.js';
import { drawUnits } from './render-units.js';
import { drawEndScreen, drawHowTo, drawIntro, drawPromptBar, drawSidePanel, drawTitle, drawTopBar } from './ui-panels.js';
import { clampCursor, createInput, tileAtPoint } from './input.js';
import { addFloat, burst, drawEffects, launchProjectile, sparkleRise, updateEffects } from './effects.js';
import { stageShot } from './shots.js';

const SAVE_KEY = 'embergrid.save.v1';
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
let rngState = (Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296)) >>> 0;
function rng() {
  rngState = (rngState * 1664525 + 1013904223) >>> 0;
  return rngState / 4294967296;
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const sound = new SoundBank();

function loadSave() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (raw) return { unlocked: 0, upgrades: [], difficulty: 'normal', wins: 0, ...JSON.parse(raw) };
  } catch { /* storage unavailable: play session-only */ }
  return { unlocked: 0, upgrades: [], difficulty: 'normal', wins: 0 };
}

const state = {
  screen: 'title',
  save: loadSave(),
  difficulty: 'normal',
  mapIndex: 0,
  map: MAPS[0],
  units: [],
  orderUnits: [],
  turnIdx: -1,
  round: 1,
  activeUnit: null,
  phase: 'idle', // move | action | target | anim | ai | over
  targetMode: null, // attack | ability
  moveTiles: new Map(),
  overlays: {},
  targetableIds: new Set(),
  hover: null,
  hoverUnit: null,
  hoverPath: null,
  cursor: { x: 4, y: 4 },
  mouse: { x: -100, y: -100 },
  preview: null,
  combo: 0,
  canAttack: false,
  canAbility: false,
  canUndo: false,
  canUltimate: false,
  moved: false,
  preMove: null,
  telegraphs: [],
  log: [],
  floats: [],
  particles: [],
  projectiles: [],
  buttons: [],
  prompt: '',
  upgrades: [],
  upgradeChoices: [],
  stats: freshStats(),
  shake: 0,
  busy: false,
  soundOn: true,
  time: 0,
};
state.difficulty = state.save.difficulty === 'hard' ? 'hard' : 'normal';

function freshStats() {
  return { rounds: 0, kills: 0, lost: 0, flanks: 0, ultimates: 0 };
}

function persist() {
  state.save.difficulty = state.difficulty;
  try { window.localStorage.setItem(SAVE_KEY, JSON.stringify(state.save)); } catch { /* ignore */ }
}

function announce(message) {
  if (statusEl) statusEl.textContent = message;
}

function logLine(text) {
  state.log.push(text);
  if (state.log.length > 30) state.log.shift();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// --- Campaign / battle setup ---------------------------------------------

function newCampaign() {
  state.upgrades = [];
  state.stats = freshStats();
  state.mapIndex = 0;
  sound.select();
  startIntro(0);
}

function continueCampaign() {
  state.upgrades = (state.save.upgrades || []).slice();
  state.stats = freshStats();
  startIntro(Math.min(MAPS.length - 1, state.save.unlocked || 0));
}

function startIntro(mapIndex) {
  state.mapIndex = mapIndex;
  state.map = MAPS[mapIndex];
  state.screen = 'intro';
  state.phase = 'idle';
  announce(`${state.map.name}. ${state.map.objective}`);
}

function startBattle(mapIndex) {
  state.mapIndex = mapIndex;
  state.map = MAPS[mapIndex];
  resetUnitIds();
  const mods = modsFromUpgrades(state.upgrades);
  state.playerDmgBonus = mods.dmg;
  state.units = [];
  PLAYER_SQUAD.forEach((cls, i) => {
    const [x, y] = state.map.playerSpawns[i];
    state.units.push(createUnit(cls, x, y, mods));
  });
  const eMods = enemyMods(state.difficulty, mapIndex);
  for (const [cls, x, y] of state.map.enemies) {
    state.units.push(createUnit(cls, x, y, cls === 'boss' && state.difficulty !== 'hard' ? {} : eMods));
  }
  state.combo = Math.min(COMBO_MAX, mods.comboStart || 0);
  state.round = 1;
  state.turnIdx = -1;
  state.telegraphs = [];
  state.floats = [];
  state.particles = [];
  state.projectiles = [];
  state.log = [];
  state.screen = 'battle';
  state.busy = false;
  state.orderUnits = initiativeOrder(state.units);
  logLine(`⚔ ${state.map.name} — ${state.map.objective}`);
  logLine('Blue tiles move · hover a foe for the damage preview.');
  announce(`Battle started: ${state.map.name}`);
  nextTurn();
}

function checkBattleEnd() {
  const heroesAlive = state.units.some((u) => u.alive && u.team === 'player');
  const foesAlive = state.units.some((u) => u.alive && u.team === 'enemy');
  if (heroesAlive && foesAlive) return false;
  state.phase = 'over';
  state.activeUnit = null;
  state.overlays = {};
  state.preview = null;
  state.stats.rounds = state.round;
  if (!heroesAlive) {
    state.screen = 'defeat';
    sound.defeat();
    announce('Defeat. The squad has fallen.');
  } else if (state.mapIndex >= MAPS.length - 1) {
    state.screen = 'campaignWin';
    state.save.unlocked = MAPS.length - 1;
    state.save.wins = (state.save.wins || 0) + 1;
    persist();
    sound.victory();
    announce('Campaign complete. The Embergrid is free.');
  } else {
    state.screen = 'upgrade';
    state.save.unlocked = Math.max(state.save.unlocked || 0, state.mapIndex + 1);
    state.save.upgrades = state.upgrades.slice();
    persist();
    state.upgradeChoices = pickUpgradeChoices();
    sound.victory();
    announce('Victory. Choose an upgrade.');
  }
  return true;
}

function pickUpgradeChoices() {
  const owned = new Set(state.upgrades);
  const pool = UPGRADES.filter((u) =>
    !(owned.has(u.id) && ['swift', 'focus', 'combo', 'ward'].includes(u.id)));
  const choices = [];
  const copy = pool.slice();
  while (choices.length < 3 && copy.length) {
    const i = Math.floor(rng() * copy.length);
    choices.push(copy.splice(i, 1)[0]);
  }
  return choices;
}

// --- Turn flow -------------------------------------------------------------

async function nextTurn() {
  if (checkBattleEnd()) return;
  state.turnIdx += 1;
  if (state.turnIdx >= state.orderUnits.length) {
    state.turnIdx = 0;
    state.round += 1;
    for (const u of state.units) {
      u.acted = false;
      if (u.cls === 'knight') u.shieldReady = true;
    }
    state.orderUnits = initiativeOrder(state.units);
    logLine(`— Round ${state.round} —`);
  }
  const unit = state.orderUnits[state.turnIdx];
  if (!unit || !unit.alive) { nextTurn(); return; }
  state.activeUnit = unit;
  state.moved = false;
  state.preMove = null;
  state.targetMode = null;
  state.preview = null;
  if (unit.cd > 0) unit.cd -= 1;

  // Boss telegraphs erupt at the start of his turn: heroes had a full round
  // of activations to step out of the marked zone.
  if (unit.boss && state.telegraphs.length) {
    await detonateTelegraphs(unit);
    if (checkBattleEnd()) return;
    if (!unit.alive) { endActivation(unit); return; }
  }
  // Shrine blessing.
  if (terrainChar(state.map, unit.x, unit.y) === 'S' && unit.hp < unit.maxHp) {
    unit.hp = Math.min(unit.maxHp, unit.hp + 3);
    addFloat(state, unit.px, unit.py - 44, '+3 shrine', '#a8ffb0', 17);
    sparkleRise(state, unit.px, unit.py, '#ffe6a8', 10);
  }
  if (unit.stun > 0) {
    unit.stun -= 1;
    addFloat(state, unit.px, unit.py - 48, '★ STUNNED — turn skipped', '#ffd24f', 18);
    logLine(`★ ${unit.name} is stunned and loses the turn.`);
    sound.miss();
    await sleep(650);
    endActivation(unit);
    return;
  }

  if (unit.team === 'player') {
    state.phase = 'move';
    state.cursor = { x: unit.x, y: unit.y };
    sound.turn();
    refreshTactical();
    announce(`${unit.name}, ${unit.label}. Your move.`);
  } else {
    state.phase = 'ai';
    refreshTactical();
    await sleep(420);
    await runEnemyActivation(unit);
  }
}

function endActivation(unit) {
  unit.acted = true;
  if (unit.weaken > 0) unit.weaken -= 1;
  state.targetMode = null;
  state.preview = null;
  state.overlays = {};
  state.targetableIds = new Set();
  if (!checkBattleEnd()) nextTurn();
}

async function runEnemyActivation(unit) {
  const plan = planEnemyTurn(state.map, state.units, unit);
  if (plan.path.length) await animateMove(unit, plan.path);
  if (!unit.alive || checkBattleEnd()) return;
  const action = plan.action;
  if (action.type === 'attack' || action.type === 'ability') {
    const target = state.units.find((u) => u.id === action.targetId && u.alive);
    if (target) await resolveAttack(unit, target, action.type === 'ability');
  } else if (action.type === 'heal') {
    const target = state.units.find((u) => u.id === action.targetId && u.alive);
    if (target) await resolveHeal(unit, target);
  } else if (action.type === 'telegraph') {
    await resolveTelegraph(unit, action.tile[0], action.tile[1]);
  } else {
    addFloat(state, unit.px, unit.py - 46, 'waits', '#b8ab90', 15);
    await sleep(320);
  }
  endActivation(unit);
}

// --- Movement & combat resolution -------------------------------------------

function animateMove(unit, path) {
  return new Promise(async (resolve) => {
    for (const [nx, ny] of path) {
      unit.facing = facingToward(unit.x, unit.y, nx, ny);
      const [tx, ty] = tileCenter(nx, ny);
      const sx = unit.px;
      const sy = unit.py;
      const start = performance.now();
      const dur = 135;
      await new Promise((done) => {
        const stepFn = (now) => {
          const k = Math.min(1, (now - start) / dur);
          unit.px = sx + (tx - sx) * k;
          unit.py = sy + (ty - sy) * k - Math.sin(k * Math.PI) * 5;
          if (k < 1) requestAnimationFrame(stepFn);
          else done();
        };
        requestAnimationFrame(stepFn);
      });
      unit.x = nx;
      unit.y = ny;
      unit.px = tx;
      unit.py = ty;
      sound.step();
    }
    resolve();
  });
}

function gainCombo(amount, unit) {
  if (unit.team !== 'player' || amount <= 0) return;
  const before = state.combo;
  state.combo = Math.min(COMBO_MAX, state.combo + amount);
  if (before < COMBO_MAX && state.combo >= COMBO_MAX) {
    sound.combo();
    addFloat(state, 343, 150, '🔥 COMBO FULL — EMBERFALL READY!', '#ffd24f', 23);
    logLine('🔥 Combo full! EMBERFALL is ready (free action).');
  }
}

function applyDamage(target, rawDamage, opts = {}) {
  let dmg = rawDamage;
  let blocked = false;
  if (target.cls === 'knight' && target.shieldReady && !opts.ignoreShield) {
    dmg = Math.ceil(dmg / 2);
    target.shieldReady = false;
    blocked = true;
  }
  target.hp = Math.max(0, target.hp - dmg);
  target.flash = 0.4;
  if (target.boss && !target.enraged && target.alive && target.hp > 0 && target.hp <= target.maxHp / 2) {
    target.enraged = true;
    target.move += 1;
    addFloat(state, target.px, target.py - 66, '☠ THE WARLORD ENRAGES!', '#ff5a4e', 24);
    logLine('☠ The Ashen Warlord enrages: +1 move, +3 damage!');
    state.shake = Math.max(state.shake, 7);
    sound.telegraph();
  }
  if (target.hp <= 0 && target.alive) {
    target.alive = false;
    burst(state, target.px, target.py - 8, target.team === 'player' ? '#57c7ff' : '#ff7a3c', 30, 190);
    addFloat(state, target.px, target.py - 52, target.boss ? '☠ WARLORD SLAIN!' : '☠ ' + target.name + ' falls!', '#ffd24f', 20);
    logLine(`☠ ${target.name} (${target.label}) is defeated.`);
    sound.death();
    if (target.team === 'enemy') state.stats.kills += 1;
    else state.stats.lost += 1;
    if (target.boss) state.telegraphs = [];
  }
  return { dmg, blocked, killed: !target.alive };
}

async function resolveAttack(attacker, defender, useAbility) {
  const ability = useAbility ? attacker.ability : null;
  const preview = previewAttack(state.map, state.units, attacker, defender,
    ability ? { ability, dmgBonus: state.playerDmgBonus || 0 } : {});
  attacker.facing = facingToward(attacker.x, attacker.y, defender.x, defender.y);
  const dist = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  if (useAbility) attacker.cd = Math.max(1, ability.cd - (attacker.cdCut || 0));

  // Launch visual.
  if (dist <= 1) {
    attacker.lunge = 1;
    attacker.lungeDir = [Math.sign(defender.x - attacker.x), Math.sign(defender.y - attacker.y)];
    sound.swing();
    await sleep(210);
  } else {
    const kind = attacker.cls === 'archer' || attacker.cls === 'sniper' ? 'arrow'
      : attacker.ability.kind === 'hex' && useAbility ? 'hex' : 'magic';
    if (kind === 'arrow') sound.bow(); else sound.magic();
    await new Promise((done) =>
      launchProjectile(state, attacker.px, attacker.py - 24, defender.px, defender.py - 18, kind, done));
  }

  const roll = rng() * 100;
  if (roll >= preview.hit) {
    addFloat(state, defender.px, defender.py - 52, missReason(preview), '#cfd8e3', 18);
    logLine(`${attacker.name} attacks ${defender.name} — ${missReason(preview).toLowerCase()} (${preview.hit}% to hit)`);
    sound.miss();
    burst(state, defender.px + 18, defender.py - 10, '#cfd8e3', 6, 80);
    await sleep(430);
    return;
  }
  const crit = rng() * 100 < preview.crit;
  const raw = crit ? Math.round(preview.dmg * 1.5) : preview.dmg;
  const result = applyDamage(defender, raw);
  burst(state, defender.px, defender.py - 14, crit ? '#ffd24f' : '#ff8a76', crit ? 26 : 15, crit ? 210 : 150);
  if (result.blocked) {
    addFloat(state, defender.px, defender.py - 72, '⛨ SHIELD BLOCK!', '#9fd8ff', 17);
    sound.block();
  }
  addFloat(state, defender.px, defender.py - 52,
    crit ? `CRIT −${result.dmg}` : `−${result.dmg}`,
    crit ? '#ffd24f' : '#ffffff', crit ? 30 : 24);
  if (preview.flank && attacker.team === 'player') {
    addFloat(state, attacker.px, attacker.py - 56, '⚔ FLANK!', '#ffd24f', 18);
    state.stats.flanks += 1;
  }
  logLine(`${attacker.name} ${ability ? 'uses ' + ability.name + ' on' : 'hits'} ${defender.name} for ${result.dmg}` +
    `${crit ? ' (CRIT)' : ''}${result.blocked ? ' (shield halved it)' : ''}${preview.flank ? ' — flank!' : '.'}`);
  if (crit) { sound.crit(); state.shake = Math.max(state.shake, 6); }
  else sound.hit();

  if (ability && defender.alive) {
    if (ability.kind === 'stun') {
      defender.stun = 1;
      addFloat(state, defender.px, defender.py - 76, '★ STUNNED', '#ffd24f', 17);
      logLine(`★ ${defender.name} is stunned.`);
    } else if (ability.kind === 'hex') {
      defender.weaken = 1;
      addFloat(state, defender.px, defender.py - 76, '▼ WEAKENED −3 DMG', '#e0aaff', 16);
      logLine(`▼ ${defender.name} is weakened.`);
    }
  }
  gainCombo(COMBO_GAIN.hit + (preview.flank ? COMBO_GAIN.flank : preview.support ? COMBO_GAIN.support : 0) +
    (crit ? COMBO_GAIN.crit : 0) + (result.killed ? COMBO_GAIN.kill : 0), attacker);
  await sleep(520);
}

async function resolveHeal(healer, target) {
  const ability = healer.ability;
  healer.cd = Math.max(1, ability.cd - (healer.cdCut || 0));
  healer.facing = facingToward(healer.x, healer.y, target.x, target.y);
  sound.heal();
  sparkleRise(state, target.px, target.py, '#a8ffb0', 24);
  const healed = Math.min(ability.heal, target.maxHp - target.hp);
  target.hp += healed;
  const cleansed = target.stun > 0 || target.weaken > 0;
  target.stun = 0;
  target.weaken = 0;
  addFloat(state, target.px, target.py - 52, `+${healed} HP${cleansed ? ' · cleansed' : ''}`, '#a8ffb0', 21);
  logLine(`✚ ${healer.name} mends ${target.name} for ${healed}${cleansed ? ' and cleanses status' : ''}.`);
  await sleep(560);
}

async function resolveAoE(mage, cx, cy) {
  const ability = mage.ability;
  mage.cd = Math.max(1, ability.cd - (mage.cdCut || 0));
  mage.facing = facingToward(mage.x, mage.y, cx, cy);
  const [tx, ty] = tileCenter(cx, cy);
  sound.magic();
  await new Promise((done) => launchProjectile(state, mage.px, mage.py - 30, tx, ty, 'magic', done));
  sound.nova();
  state.shake = Math.max(state.shake, 8);
  burst(state, tx, ty, '#ff9a3c', 44, 260);
  burst(state, tx, ty, '#ffd24f', 26, 190);
  const victims = aoeVictims(state.units, mage.team, cx, cy);
  let dmg = ability.dmg + (mage.team === 'player' ? (state.playerDmgBonus || 0) : 0);
  if (mage.weaken > 0) dmg = Math.max(1, dmg - 3);
  for (const victim of victims) {
    const result = applyDamage(victim, dmg);
    addFloat(state, victim.px, victim.py - 52, `−${result.dmg}`, '#ffb03a', 24);
    gainCombo(COMBO_GAIN.hit + (result.killed ? COMBO_GAIN.kill : 0), mage);
  }
  logLine(`🔥 ${mage.name}'s Ember Nova hits ${victims.length} ${victims.length === 1 ? 'enemy' : 'enemies'} for ${dmg}.`);
  await sleep(620);
}

async function resolveTelegraph(boss, cx, cy) {
  boss.cd = Math.max(1, boss.ability.cd - (boss.cdCut || 0));
  boss.facing = facingToward(boss.x, boss.y, cx, cy);
  state.telegraphs.push({ x: cx, y: cy, dmg: boss.ability.dmg });
  sound.telegraph();
  const [tx, ty] = tileCenter(cx, cy);
  addFloat(state, tx, ty - 40, '⚠ PYRE CALL — MOVE OUT!', '#ff6b5e', 21);
  logLine('⚠ The Warlord marks a burning zone — it erupts at the start of his next turn!');
  await sleep(650);
}

async function detonateTelegraphs(boss) {
  const zones = state.telegraphs;
  state.telegraphs = [];
  for (const zone of zones) {
    const [tx, ty] = tileCenter(zone.x, zone.y);
    sound.nova();
    state.shake = Math.max(state.shake, 9);
    burst(state, tx, ty, '#ff7a3c', 50, 280);
    const victims = state.units.filter((u) => u.alive && u.team === 'player' &&
      Math.abs(u.x - zone.x) <= 1 && Math.abs(u.y - zone.y) <= 1);
    for (const victim of victims) {
      const result = applyDamage(victim, zone.dmg);
      addFloat(state, victim.px, victim.py - 52, `🔥 −${result.dmg}`, '#ff8a76', 24);
    }
    logLine(victims.length
      ? `🔥 The marked zone erupts on ${victims.map((v) => v.name).join(', ')}!`
      : '🔥 The marked zone erupts on empty ground — well dodged.');
    await sleep(680);
  }
}

async function resolveUltimate() {
  if (state.combo < COMBO_MAX || state.busy) return;
  const unit = state.activeUnit;
  if (!unit || unit.team !== 'player') return;
  state.busy = true;
  state.combo = 0;
  state.stats.ultimates += 1;
  sound.ultimate();
  addFloat(state, 343, 150, '🔥 EMBERFALL! 🔥', '#ffd24f', 34);
  logLine('🔥 EMBERFALL rains on every enemy!');
  const foes = state.units.filter((u) => u.alive && u.team === 'enemy');
  await Promise.all(foes.map((foe, i) => new Promise((done) => {
    setTimeout(() => launchProjectile(state, foe.px - 130, foe.py - 300, foe.px, foe.py - 10, 'meteor', done), i * 110);
  })));
  state.shake = Math.max(state.shake, 10);
  for (const foe of foes) {
    if (!foe.alive) continue;
    const result = applyDamage(foe, ULTIMATE.dmg, { ignoreShield: true });
    burst(state, foe.px, foe.py - 12, '#ffb03a', 24, 220);
    addFloat(state, foe.px, foe.py - 52, `−${result.dmg}`, '#ffd24f', 25);
  }
  await sleep(620);
  state.busy = false;
  if (!checkBattleEnd()) refreshTactical();
}

// --- Tactical overlays / prompts ---------------------------------------------

function refreshTactical() {
  const unit = state.activeUnit;
  state.overlays = {};
  state.targetableIds = new Set();
  state.preview = null;
  state.hoverPath = null;
  state.canAttack = false;
  state.canAbility = false;
  state.canUndo = false;
  state.canUltimate = false;
  if (state.screen !== 'battle' || !unit || !unit.alive) {
    state.prompt = '';
    return;
  }
  const playerPhase = unit.team === 'player' && ['move', 'action', 'target'].includes(state.phase);
  state.canUltimate = playerPhase && state.combo >= COMBO_MAX && !state.busy;
  if (unit.team === 'enemy') {
    state.prompt = `☠ ${unit.name} (${unit.label}) is moving…`;
    return;
  }
  if (!playerPhase) {
    state.prompt = '';
    return;
  }

  const basicTargets = legalTargets(state.map, state.units, unit, false);
  state.canAttack = basicTargets.length > 0;
  if (unit.cd === 0) {
    if (unit.ability.kind === 'aoe') state.canAbility = true;
    else state.canAbility = legalTargets(state.map, state.units, unit, true).length > 0;
  }
  state.canUndo = state.moved && state.phase !== 'target';

  if (state.phase === 'move') {
    state.moveTiles = moveRange(state.map, state.units, unit);
    state.overlays.move = state.moveTiles;
    for (const t of basicTargets) state.targetableIds.add(t.id);
    if (state.hover) {
      const dest = state.moveTiles.get(key(state.hover.x, state.hover.y));
      if (dest && dest.path.length) state.hoverPath = dest.path;
    }
    state.prompt = `▶ ${unit.name}: click a blue tile to move` +
      (state.canAttack ? ', or click a marked foe to attack now' : '') +
      (state.canAbility ? ` · ★ ${unit.ability.name} ready` : '') + '.';
  } else if (state.phase === 'action') {
    for (const t of basicTargets) state.targetableIds.add(t.id);
    const [min, max] = effectiveRange(state.map, unit, unit.range);
    state.overlays.attack = rangeTiles(unit.x, unit.y, min, max);
    state.prompt = `▶ ${unit.name}: Attack [1]${unit.cd === 0 ? `, ${unit.ability.name} [2]` : ` (${unit.ability.name} CD ${unit.cd})`}, Undo [U] or Wait [3].`;
  } else if (state.phase === 'target') {
    const useAbility = state.targetMode === 'ability';
    if (useAbility && unit.ability.kind === 'aoe') {
      const [min, max] = effectiveRange(state.map, unit, unit.ability.range);
      state.overlays.attack = rangeTiles(unit.x, unit.y, min, max);
      if (state.hover && manhattan(unit.x, unit.y, state.hover.x, state.hover.y) >= min &&
          manhattan(unit.x, unit.y, state.hover.x, state.hover.y) <= max) {
        state.overlays.aoe = rangeTiles(state.hover.x, state.hover.y, 0, 0)
          .concat([[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]
            .map(([dx, dy]) => [state.hover.x + dx, state.hover.y + dy])
            .filter(([x, y]) => x >= 0 && y >= 0 && x < 9 && y < 9));
        const victims = aoeVictims(state.units, unit.team, state.hover.x, state.hover.y);
        state.prompt = `🔥 Ember Nova: ${victims.length} ${victims.length === 1 ? 'enemy' : 'enemies'} in the blast — click to detonate, Esc to cancel.`;
      } else {
        state.prompt = '🔥 Ember Nova: choose a centre tile in range. Esc cancels.';
      }
    } else if (useAbility && unit.ability.kind === 'heal') {
      const targets = legalTargets(state.map, state.units, unit, true);
      for (const t of targets) state.targetableIds.add(t.id);
      state.overlays.heal = targets.map((t) => [t.x, t.y]);
      state.prompt = `✚ ${unit.ability.name}: click an ally to heal ${unit.ability.heal} and cleanse. Esc cancels.`;
    } else {
      const targets = legalTargets(state.map, state.units, unit, useAbility);
      for (const t of targets) state.targetableIds.add(t.id);
      const pair = useAbility ? unit.ability.range : unit.range;
      const [min, max] = effectiveRange(state.map, unit, pair);
      state.overlays.attack = rangeTiles(unit.x, unit.y, min, max);
      state.prompt = useAbility
        ? `★ ${unit.ability.name}: click a marked foe. Esc cancels.`
        : '⚔ Attack: hover a foe for the preview, click to strike. Esc cancels.';
    }
  }

  // Hover preview (attack or damaging ability).
  if (state.hoverUnit && state.hoverUnit.alive && state.hoverUnit.team === 'enemy') {
    const useAbility = state.phase === 'target' && state.targetMode === 'ability' &&
      ['stun', 'pierce', 'hex'].includes(unit.ability.kind);
    const targets = legalTargets(state.map, state.units, unit, useAbility);
    if (targets.includes(state.hoverUnit)) {
      state.preview = previewAttack(state.map, state.units, unit, state.hoverUnit,
        useAbility ? { ability: unit.ability, dmgBonus: state.playerDmgBonus || 0 } : {});
    }
  }
}

// --- Player actions -----------------------------------------------------------

async function playerMoveTo(dest) {
  const unit = state.activeUnit;
  state.busy = true;
  state.phase = 'anim';
  state.preMove = { x: unit.x, y: unit.y, facing: unit.facing };
  state.overlays = {};
  state.hoverPath = null;
  await animateMove(unit, dest.path);
  state.moved = true;
  state.phase = 'action';
  state.busy = false;
  refreshTactical();
}

function playerUndo() {
  const unit = state.activeUnit;
  if (!unit || !state.moved || !state.preMove || state.busy) return;
  unit.x = state.preMove.x;
  unit.y = state.preMove.y;
  unit.facing = state.preMove.facing;
  const [px, py] = tileCenter(unit.x, unit.y);
  unit.px = px;
  unit.py = py;
  state.moved = false;
  state.preMove = null;
  state.phase = 'move';
  state.targetMode = null;
  sound.select();
  refreshTactical();
}

async function playerActOnTarget(target, useAbility) {
  const unit = state.activeUnit;
  state.busy = true;
  state.phase = 'anim';
  state.overlays = {};
  state.targetableIds = new Set();
  state.preview = null;
  if (useAbility && unit.ability.kind === 'heal') await resolveHeal(unit, target);
  else await resolveAttack(unit, target, useAbility);
  state.busy = false;
  endActivation(unit);
}

async function playerAoE(cx, cy) {
  const unit = state.activeUnit;
  state.busy = true;
  state.phase = 'anim';
  state.overlays = {};
  await resolveAoE(unit, cx, cy);
  state.busy = false;
  endActivation(unit);
}

function playerWait() {
  const unit = state.activeUnit;
  if (!unit || state.busy) return;
  addFloat(state, unit.px, unit.py - 46, '⛺ waits', '#b8ab90', 16);
  logLine(`${unit.name} waits.`);
  sound.click();
  endActivation(unit);
}

function setTargetMode(mode) {
  const unit = state.activeUnit;
  if (!unit || state.busy) return;
  if (mode === 'attack' && !state.canAttack) return;
  if (mode === 'ability' && !state.canAbility) return;
  state.phase = 'target';
  state.targetMode = mode;
  sound.select();
  refreshTactical();
}

function cancelTargeting() {
  if (state.phase !== 'target') return;
  state.phase = state.moved ? 'action' : 'move';
  state.targetMode = null;
  sound.click();
  refreshTactical();
}

function handleTileClick(tile) {
  const unit = state.activeUnit;
  if (state.screen !== 'battle' || !unit || unit.team !== 'player' || state.busy) return;
  if (!['move', 'action', 'target'].includes(state.phase)) return;
  const clicked = unitAt(state.units, tile.x, tile.y);

  if (state.phase === 'target') {
    const useAbility = state.targetMode === 'ability';
    if (useAbility && unit.ability.kind === 'aoe') {
      const [min, max] = effectiveRange(state.map, unit, unit.ability.range);
      const d = manhattan(unit.x, unit.y, tile.x, tile.y);
      if (d >= min && d <= max) { playerAoE(tile.x, tile.y); return; }
    } else if (clicked && legalTargets(state.map, state.units, unit, useAbility).includes(clicked)) {
      playerActOnTarget(clicked, useAbility);
      return;
    }
    if (clicked === unit) cancelTargeting();
    return;
  }

  // Direct attack from move/action phase.
  if (clicked && clicked.team === 'enemy' &&
      legalTargets(state.map, state.units, unit, false).includes(clicked)) {
    playerActOnTarget(clicked, false);
    return;
  }
  if (state.phase === 'move') {
    const dest = state.moveTiles.get(key(tile.x, tile.y));
    if (dest && dest.path.length) { playerMoveTo(dest); return; }
    if (clicked === unit) {
      // Clicking yourself = stay put and choose an action.
      state.moved = true;
      state.preMove = { x: unit.x, y: unit.y, facing: unit.facing };
      state.phase = 'action';
      sound.select();
      refreshTactical();
    }
  }
}

// --- Buttons / screens ---------------------------------------------------------

function handleButton(id) {
  sound.ensure();
  if (id === 'sound') {
    state.soundOn = !state.soundOn;
    sound.enabled = state.soundOn;
    if (state.soundOn) sound.click();
    return;
  }
  if (id === 'title') { state.screen = 'title'; state.phase = 'idle'; sound.click(); return; }
  if (id === 'restart') {
    if (state.screen === 'battle' || state.screen === 'intro' || state.screen === 'defeat') {
      startBattle(state.mapIndex);
    } else newCampaign();
    return;
  }
  if (state.screen === 'title') {
    if (id === 'new') newCampaign();
    else if (id === 'continue') continueCampaign();
    else if (id === 'howto') { state.screen = 'howto'; sound.click(); }
    else if (id === 'difficulty') {
      state.difficulty = state.difficulty === 'hard' ? 'normal' : 'hard';
      persist();
      sound.select();
    } else if (id.startsWith('map:')) {
      const idx = Number(id.slice(4));
      state.upgrades = (state.save.upgrades || []).slice();
      state.stats = freshStats();
      startIntro(idx);
    }
    return;
  }
  if (state.screen === 'howto' && id === 'back') { state.screen = 'title'; sound.click(); return; }
  if (state.screen === 'intro' && id === 'deploy') { sound.select(); startBattle(state.mapIndex); return; }
  if (state.screen === 'upgrade' && id.startsWith('upgrade:')) {
    const upgradeId = id.slice(8);
    state.upgrades.push(upgradeId);
    state.save.upgrades = state.upgrades.slice();
    persist();
    const found = UPGRADES.find((u) => u.id === upgradeId);
    logLine(`★ Upgrade chosen: ${found ? found.name : upgradeId}`);
    sound.combo();
    startIntro(state.mapIndex + 1);
    return;
  }
  if (state.screen === 'defeat' && id === 'retry') { startBattle(state.mapIndex); return; }
  if (state.screen === 'campaignWin' && id === 'new') { newCampaign(); return; }
  if (state.screen === 'battle') {
    if (id === 'attack') setTargetMode('attack');
    else if (id === 'ability') setTargetMode('ability');
    else if (id === 'undo') playerUndo();
    else if (id === 'wait') playerWait();
    else if (id === 'ultimate') resolveUltimate();
  }
}

createInput(canvas, {
  onMove(point) {
    state.mouse = point;
    if (state.screen !== 'battle') return;
    const tile = tileAtPoint(point);
    const changed = JSON.stringify(tile) !== JSON.stringify(state.hover);
    state.hover = tile;
    state.hoverUnit = tile ? unitAt(state.units, tile.x, tile.y) : null;
    if (changed && !state.busy) refreshTactical();
  },
  onPress(point) {
    state.mouse = point;
    sound.ensure();
    const button = state.buttons.slice().reverse().find((b) =>
      point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h);
    if (button) { handleButton(button.id); return; }
    const tile = tileAtPoint(point);
    if (tile) {
      state.cursor = { ...tile };
      handleTileClick(tile);
    }
  },
  onLeave() {
    state.mouse = { x: -100, y: -100 };
    state.hover = null;
    state.hoverUnit = null;
    if (!state.busy) refreshTactical();
  },
  onKey(action) {
    sound.ensure();
    if (state.screen === 'title' && action === 'confirm') {
      if (state.save.unlocked > 0) continueCampaign(); else newCampaign();
      return;
    }
    if (state.screen === 'intro' && action === 'confirm') { startBattle(state.mapIndex); return; }
    if (state.screen === 'howto' && (action === 'cancel' || action === 'confirm')) {
      state.screen = 'title';
      return;
    }
    if (state.screen !== 'battle') return;
    if (action === 'attack') setTargetMode('attack');
    else if (action === 'ability') setTargetMode('ability');
    else if (action === 'wait') playerWait();
    else if (action === 'undo') playerUndo();
    else if (action === 'cancel') cancelTargeting();
    else if (action === 'confirm') {
      state.hover = { ...state.cursor };
      state.hoverUnit = unitAt(state.units, state.cursor.x, state.cursor.y);
      handleTileClick({ ...state.cursor });
    } else if (['up', 'down', 'left', 'right'].includes(action)) {
      if (action === 'up') state.cursor.y -= 1;
      if (action === 'down') state.cursor.y += 1;
      if (action === 'left') state.cursor.x -= 1;
      if (action === 'right') state.cursor.x += 1;
      clampCursor(state.cursor);
      state.hover = { ...state.cursor };
      state.hoverUnit = unitAt(state.units, state.cursor.x, state.cursor.y);
      if (!state.busy) refreshTactical();
    }
  },
});

// --- Rendering ------------------------------------------------------------------

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function render() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H) * dpr;
  const offsetX = (window.innerWidth * dpr - VIEW_W * scale) / 2;
  const offsetY = (window.innerHeight * dpr - VIEW_H * scale) / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#100c14';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  if (state.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  state.buttons = [];
  drawBackdrop(ctx, state.time);

  if (state.screen === 'battle') {
    drawBoard(ctx, state, state.time);
    drawUnits(ctx, state, state.time);
    drawEffects(ctx, state);
    drawTopBar(ctx, state);
    drawSidePanel(ctx, state);
    drawPromptBar(ctx, state);
  } else if (state.screen === 'title') {
    drawTitle(ctx, state, state.time, createUnit);
    drawEffects(ctx, state);
  } else if (state.screen === 'howto') {
    drawTopBar(ctx, state);
    drawHowTo(ctx, state);
  } else if (state.screen === 'intro') {
    drawTopBar(ctx, state);
    drawIntro(ctx, state);
  } else {
    drawTopBar(ctx, state);
    drawEndScreen(ctx, state, state.time);
    drawEffects(ctx, state);
  }
}

let lastNow = performance.now();
let shotFrames = 0;
function frame(now) {
  // Exposed for debugging and automated playtests.
window.__embergrid = state;
requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  state.time += dt;
  state.shake = Math.max(0, state.shake - dt * 26);
  for (const unit of state.units) {
    unit.flash = Math.max(0, unit.flash - dt);
    unit.lunge = Math.max(0, unit.lunge - dt * 4.2);
  }
  updateEffects(state, dt);
  render();
  if (shotName) {
    shotFrames += 1;
    if (shotFrames >= 3) window.__shotReady = true;
  }
}

// Screenshot staging (deterministic mid-game scenes) or normal boot.
if (shotName) {
  stageShot(shotName, state, {
    startBattle,
    refreshTactical,
    logLine,
    addFloat: (x, y, text, color, size) => addFloat(state, x, y, text, color, size),
    burst: (x, y, color, n, s) => burst(state, x, y, color, n, s),
    tileCenter,
    previewAttack,
    unitAt,
    moveRange,
    rangeTiles,
    effectiveRange,
  });
} else {
  announce('Embergrid. Press Enter or click New Campaign to play.');
}
// Exposed for debugging and automated playtests.
window.__embergrid = state;
requestAnimationFrame(frame);
