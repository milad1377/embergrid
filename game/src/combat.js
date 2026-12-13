// Embergrid — pure combat rules: movement ranges (Dijkstra over terrain costs),
// attack previews with a full reason breakdown, flanking/support detection.
// Nothing here draws or mutates game state, so the preview the player sees is
// computed by exactly the code that resolves the attack.

import { COLS, ROWS, DIRS, TERRAIN, clamp, inBoard, key, manhattan } from './config.js';
import { terrainChar } from './maps.js';

export function terrainAt(map, x, y) {
  return TERRAIN[terrainChar(map, x, y)];
}

export function unitAt(units, x, y) {
  return units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function facingVector(unit) {
  return DIRS[unit.facing];
}

/** Direction name from (ax,ay) toward (bx,by), dominant axis. */
export function facingToward(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'E' : 'W';
  return dy >= 0 ? 'S' : 'N';
}

/**
 * Every tile `unit` can reach this turn: Map key -> { x, y, cost, path }.
 * Terrain costs apply (forest/hill cost 2); occupied tiles block passage for
 * enemies and can be passed through (not stopped on) for allies.
 */
export function moveRange(map, units, unit) {
  const result = new Map();
  const best = new Map();
  const startK = key(unit.x, unit.y);
  best.set(startK, 0);
  const queue = [{ x: unit.x, y: unit.y, cost: 0, path: [] }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > (best.get(key(cur.x, cur.y)) ?? Infinity)) continue;
    const occupant = unitAt(units, cur.x, cur.y);
    if (!occupant || occupant === unit) {
      result.set(key(cur.x, cur.y), { x: cur.x, y: cur.y, cost: cur.cost, path: cur.path });
    }
    for (const [dx, dy] of Object.values(DIRS)) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBoard(nx, ny)) continue;
      const terr = terrainAt(map, nx, ny);
      if (terr.blocks) continue;
      const occ = unitAt(units, nx, ny);
      if (occ && occ.team !== unit.team) continue; // cannot pass through foes
      const cost = cur.cost + terr.cost;
      if (cost > unit.move) continue;
      if (cost < (best.get(key(nx, ny)) ?? Infinity)) {
        best.set(key(nx, ny), cost);
        queue.push({ x: nx, y: ny, cost, path: [...cur.path, [nx, ny]] });
      }
    }
  }
  return result;
}

/** Effective [min,max] range for an attack/ability from the unit's tile.
 *  Standing on a hill stretches ranged (max > 1) attacks by one tile. */
export function effectiveRange(map, unit, rangePair) {
  let [min, max] = rangePair;
  if (max > 1 && terrainChar(map, unit.x, unit.y) === 'H') max += 1;
  return [min, max];
}

/** All board tiles inside a Manhattan range ring around (x,y). */
export function rangeTiles(x, y, min, max) {
  const tiles = [];
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const d = manhattan(x, y, tx, ty);
      if (d >= min && d <= max) tiles.push([tx, ty]);
    }
  }
  return tiles;
}

/**
 * Is `attacker` flanking `defender`? True when striking from behind the
 * defender's facing, or when an ally of the attacker stands on the exact
 * opposite side of the defender (a pincer). Support = any ally adjacent.
 */
export function flankInfo(units, attacker, defender) {
  const [fx, fy] = facingVector(defender);
  const behindX = defender.x - fx;
  const behindY = defender.y - fy;
  const fromBehind = attacker.x === behindX && attacker.y === behindY;
  const dx = Math.sign(attacker.x - defender.x);
  const dy = Math.sign(attacker.y - defender.y);
  const pincerAlly = units.some((u) =>
    u.alive && u.team === attacker.team && u !== attacker &&
    u.x === defender.x - dx && u.y === defender.y - dy &&
    (dx === 0 || dy === 0));
  const supporters = units.filter((u) =>
    u.alive && u.team === attacker.team && u !== attacker &&
    manhattan(u.x, u.y, defender.x, defender.y) === 1);
  return {
    flank: fromBehind || pincerAlly,
    fromBehind,
    pincer: pincerAlly && !fromBehind,
    support: supporters.length > 0,
    supporters,
  };
}

/**
 * Full preview of an attack (or damaging ability) before committing.
 * Returns hit chance, damage, crit chance and the human-readable reasons
 * behind every modifier — the same list explains a miss after the roll.
 */
export function previewAttack(map, units, attacker, defender, opts = {}) {
  const ability = opts.ability || null;
  const kind = ability ? ability.kind : 'basic';
  const baseDmg = (ability ? ability.dmg : attacker.dmg) +
    (attacker.team === 'player' && ability ? (opts.dmgBonus || 0) : 0);
  const reasons = [];
  let hit = ability ? ability.hit : attacker.hit;
  reasons.push({ label: 'Base accuracy', hit, dmg: 0 });

  const atkTerr = terrainAt(map, attacker.x, attacker.y);
  const defTerr = terrainAt(map, defender.x, defender.y);
  if (atkTerr.hitBonus) {
    hit += atkTerr.hitBonus;
    reasons.push({ label: 'High ground', hit: atkTerr.hitBonus, dmg: 0 });
  }
  const ignoresCover = kind === 'pierce';
  if (defTerr.evade && !ignoresCover) {
    hit -= defTerr.evade;
    reasons.push({ label: defTerr.name + ' cover', hit: -defTerr.evade, dmg: 0 });
  } else if (defTerr.evade && ignoresCover) {
    reasons.push({ label: 'Pierces ' + defTerr.name.toLowerCase() + ' cover', hit: 0, dmg: 0 });
  }
  if (defender.evadeBonus) {
    hit -= defender.evadeBonus;
    reasons.push({ label: 'Shrine Ward', hit: -defender.evadeBonus, dmg: 0 });
  }

  const flank = flankInfo(units, attacker, defender);
  let dmg = baseDmg;
  if (attacker.weaken > 0) {
    dmg -= 3;
    reasons.push({ label: 'Weakened', hit: 0, dmg: -3 });
  }
  if (flank.flank) {
    hit += 15;
    dmg += 4;
    reasons.push({
      label: flank.fromBehind ? 'FLANK — from behind!' : 'FLANK — pincer!',
      hit: 15, dmg: 4, hot: true,
    });
  } else if (flank.support) {
    dmg += 2;
    reasons.push({ label: 'Ally support adjacent', hit: 0, dmg: 2 });
  }
  if (defender.cls === 'knight' && defender.shieldReady) {
    reasons.push({ label: 'Shield Block will halve damage', hit: 0, dmg: 0, warn: true });
  }
  if (attacker.boss && attacker.enraged) {
    dmg += 3;
    reasons.push({ label: 'Enraged', hit: 0, dmg: 3 });
  }

  const crit = flank.flank ? 25 : 10;
  return {
    attacker, defender, ability, kind,
    hit: clamp(hit, 5, 100),
    dmg: Math.max(1, dmg),
    crit,
    flank: flank.flank,
    support: flank.support,
    reasons,
    lethal: Math.max(1, dmg) >= defender.hp &&
      !(defender.cls === 'knight' && defender.shieldReady),
  };
}

/** Why did that miss? Pick the biggest penalty in the preview, if any. */
export function missReason(preview) {
  const penalties = preview.reasons.filter((r) => r.hit < 0);
  if (penalties.length) {
    penalties.sort((a, b) => a.hit - b.hit);
    return 'Missed — ' + penalties[0].label.toLowerCase() + '!';
  }
  return 'Missed!';
}

/** Targets a unit may legally pick right now for basic attack or ability. */
export function legalTargets(map, units, unit, useAbility) {
  const ability = unit.ability;
  if (useAbility && ability.kind === 'heal') {
    const [min, max] = ability.range;
    return units.filter((u) => u.alive && u.team === unit.team &&
      manhattan(unit.x, unit.y, u.x, u.y) >= min &&
      manhattan(unit.x, unit.y, u.x, u.y) <= max);
  }
  if (useAbility && ability.kind === 'aoe') return []; // tile-targeted, not unit-targeted
  if (useAbility && ability.kind === 'telegraph') return []; // tile-targeted
  const pair = useAbility ? ability.range : unit.range;
  const [min, max] = effectiveRange(map, unit, pair);
  return units.filter((u) => u.alive && u.team !== unit.team &&
    manhattan(unit.x, unit.y, u.x, u.y) >= min &&
    manhattan(unit.x, unit.y, u.x, u.y) <= max);
}

/** Enemies caught in a 3x3 blast centred on (cx,cy), from `team`'s perspective. */
export function aoeVictims(units, team, cx, cy) {
  return units.filter((u) => u.alive && u.team !== team &&
    Math.abs(u.x - cx) <= 1 && Math.abs(u.y - cy) <= 1);
}

export function initiativeOrder(units) {
  return units.filter((u) => u.alive)
    .slice()
    .sort((a, b) => (b.speed - a.speed) || (a.team === b.team ? a.id - b.id : a.team === 'player' ? -1 : 1));
}
