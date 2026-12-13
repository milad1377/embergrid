// Embergrid — utility-based enemy AI. For every reachable destination it
// scores every legal action (expected damage, kill value, focus on the
// weakest reachable hero, cover, high ground, retreat when badly hurt) and
// plays the best plan. The boss additionally hunts for telegraph zones that
// catch clustered heroes.

import { manhattan } from './config.js';
import { aoeVictims, effectiveRange, legalTargets, moveRange, previewAttack, terrainAt } from './combat.js';

function scoreAttack(map, units, unit, target, useAbility) {
  const p = previewAttack(map, units, unit, target,
    useAbility ? { ability: unit.ability } : {});
  let score = (p.dmg * p.hit) / 100 * 2.2;
  if (p.lethal) score += 34;                       // finish kills
  score += (1 - target.hp / target.maxHp) * 12;    // focus the weakest
  if (target.cls === 'cleric') score += 5;         // healers are priority
  if (target.cls === 'mage') score += 3;
  if (p.flank) score += 6;
  if (useAbility && unit.ability.kind === 'stun' && !p.lethal) score += 7;
  if (useAbility && unit.ability.kind === 'hex') score += 6;
  if (useAbility && unit.ability.kind === 'pierce') score += 3;
  return score;
}

function positionScore(map, units, unit, x, y) {
  const terr = terrainAt(map, x, y);
  let score = terr.evade * 0.14;                   // prefer cover
  if (terr.hitBonus) score += 2.2;                 // prefer high ground
  const foes = units.filter((u) => u.alive && u.team !== unit.team);
  const nearest = Math.min(...foes.map((f) => manhattan(x, y, f.x, f.y)));
  const hurt = unit.hp / unit.maxHp < 0.32;
  if (hurt) score += nearest * 2.4;                // retreat when low
  if (unit.range[1] > 1) {
    // Ranged units keep their distance: sweet spot is 3 tiles.
    score -= Math.abs(nearest - 3) * 1.1;
    if (nearest === 1) score -= 6;
  }
  return score;
}

/**
 * Decide one enemy activation. Returns { path, dest:[x,y], action } where
 * action is { type:'attack'|'ability', targetId } | { type:'heal', targetId }
 * | { type:'telegraph', tile:[x,y] } | { type:'wait' }.
 */
export function planEnemyTurn(map, units, unit) {
  const reach = moveRange(map, units, unit);
  const homeX = unit.x;
  const homeY = unit.y;
  let best = null;

  const consider = (dest, action, score) => {
    if (!best || score > best.score) best = { dest, action, score };
  };

  for (const dest of reach.values()) {
    unit.x = dest.x;
    unit.y = dest.y;
    const pos = positionScore(map, units, unit, dest.x, dest.y);

    // Healing comes first for acolytes when an ally is meaningfully hurt.
    if (unit.ability.kind === 'heal' && unit.cd === 0) {
      for (const ally of legalTargets(map, units, unit, true)) {
        const missing = ally.maxHp - ally.hp;
        if (missing >= 7) {
          consider(dest, { type: 'heal', targetId: ally.id },
            pos + 16 + missing * 0.9 + (ally.boss ? 14 : 0));
        }
      }
    }

    // Boss telegraph: hunt the 3x3 that catches the most heroes.
    if (unit.ability.kind === 'telegraph' && unit.cd === 0) {
      const [, maxR] = effectiveRange(map, unit, unit.ability.range);
      for (let cy = 0; cy < 9; cy++) {
        for (let cx = 0; cx < 9; cx++) {
          if (manhattan(unit.x, unit.y, cx, cy) > maxR) continue;
          const victims = aoeVictims(units, unit.team, cx, cy);
          if (!victims.length) continue;
          const value = victims.reduce((s, v) =>
            s + 15 + (v.hp <= unit.ability.dmg ? 22 : 0), 0);
          consider(dest, { type: 'telegraph', tile: [cx, cy] }, pos + value);
        }
      }
    }

    // Basic attacks and offensive abilities from this destination.
    for (const target of legalTargets(map, units, unit, false)) {
      consider(dest, { type: 'attack', targetId: target.id },
        pos + scoreAttack(map, units, unit, target, false));
    }
    if (unit.cd === 0 && ['stun', 'pierce', 'hex'].includes(unit.ability.kind)) {
      for (const target of legalTargets(map, units, unit, true)) {
        consider(dest, { type: 'ability', targetId: target.id },
          pos + scoreAttack(map, units, unit, target, true) + 1.5);
      }
    }

    // No shot from here: advance toward the nearest hero (or hold cover).
    const foes = units.filter((u) => u.alive && u.team !== unit.team);
    const nearest = Math.min(...foes.map((f) => manhattan(dest.x, dest.y, f.x, f.y)));
    const hurt = unit.hp / unit.maxHp < 0.32;
    consider(dest, { type: 'wait' },
      pos + (hurt ? nearest * 1.6 : -nearest * 2.6) + (dest.cost === 0 ? 0.4 : 0));
  }

  unit.x = homeX;
  unit.y = homeY;
  if (!best) return { path: [], dest: [homeX, homeY], action: { type: 'wait' } };
  return { path: best.dest.path, dest: [best.dest.x, best.dest.y], action: best.action };
}
