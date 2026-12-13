// Embergrid — unit creation. A unit is a plain object; all rules that mutate
// units live in combat.js / main.js, rendering reads them in render-units.js.

import { CLASSES, PLAYER_NAMES, tileCenter } from './config.js';

let nextId = 1;

const ENEMY_NAMES = {
  brute: ['Ghor', 'Marda', 'Kett', 'Varg'],
  sniper: ['Ilya', 'Nox', 'Pell'],
  hexer: ['Vesper', 'Morra', 'Sibyl'],
  acolyte: ['Brother Ash', 'Sister Cinder', 'Fen'],
  boss: ['The Ashen Warlord'],
};
const nameCounters = {};

/**
 * Build one unit. `mods` carries campaign upgrades (player) and difficulty
 * scaling (enemy): { hp, move, dmg, cdCut, evade }.
 */
export function createUnit(cls, x, y, mods = {}) {
  const base = CLASSES[cls];
  const isPlayer = base.team === 'player';
  let name;
  if (isPlayer) {
    name = PLAYER_NAMES[cls];
  } else {
    const pool = ENEMY_NAMES[cls] || [base.label];
    const i = nameCounters[cls] || 0;
    nameCounters[cls] = i + 1;
    name = pool[i % pool.length];
  }
  const maxHp = base.hp + (mods.hp || 0);
  const [px, py] = tileCenter(x, y);
  return {
    id: nextId++,
    cls,
    label: base.label,
    icon: base.icon,
    name,
    team: base.team,
    x, y, px, py,
    hp: maxHp,
    maxHp,
    move: base.move + (mods.move || 0),
    dmg: base.dmg + (mods.dmg || 0),
    hit: base.hit + (mods.hit || 0),
    range: base.range.slice(),
    speed: base.speed,
    ability: base.ability,
    cd: 0,
    cdCut: mods.cdCut || 0,
    evadeBonus: mods.evade || 0,
    facing: isPlayer ? 'N' : 'S',
    alive: true,
    acted: false,
    stun: 0,
    weaken: 0,
    shieldReady: cls === 'knight',
    boss: cls === 'boss',
    enraged: false,
    flash: 0,
    lunge: 0,
    lungeDir: [0, 0],
    seed: Math.random() * Math.PI * 2,
  };
}

export function resetUnitIds() {
  nextId = 1;
  for (const k of Object.keys(nameCounters)) delete nameCounters[k];
}

/** Campaign upgrade ids -> numeric modifiers for the player squad. */
export function modsFromUpgrades(upgrades) {
  const mods = { hp: 0, move: 0, dmg: 0, cdCut: 0, evade: 0, comboStart: 0 };
  for (const id of upgrades) {
    if (id === 'vitality') mods.hp += 7;
    else if (id === 'swift') mods.move += 1;
    else if (id === 'keen') mods.dmg += 2;
    else if (id === 'focus') mods.cdCut += 1;
    else if (id === 'combo') mods.comboStart += 40;
    else if (id === 'ward') mods.evade += 8;
  }
  return mods;
}

/** Enemy scaling for the chosen difficulty. Normal is tuned to be winnable
 *  on a first attempt with decent positioning; Hard is a real step up. */
export function enemyMods(difficulty, mapIndex) {
  if (difficulty === 'hard') return { hp: 6 + mapIndex, dmg: 2, hit: 5 };
  return { hp: 0, dmg: 0, hit: 0 };
}

export function statusText(unit) {
  const parts = [];
  if (unit.stun > 0) parts.push('STUNNED');
  if (unit.weaken > 0) parts.push('WEAKENED -3 DMG');
  if (unit.cls === 'knight' && unit.shieldReady) parts.push('SHIELD READY');
  if (unit.boss && unit.enraged) parts.push('ENRAGED');
  if (unit.cd > 0) parts.push(unit.ability.name.toUpperCase() + ' CD ' + unit.cd);
  return parts.join('  ·  ');
}
