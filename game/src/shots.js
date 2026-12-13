// Embergrid — deterministic screenshot scenes behind ?shot=cover|battle|
// combo|boss. Each stages a real mid-battle state through the same startBattle
// path a player uses, then repositions units, sets HP/combo/overlays and a
// hover preview, so the frame shows genuine game UI rather than mock art.

import { initiativeOrder } from './combat.js';

function place(state, api, cls, occurrence, x, y, hp, facing) {
  const matches = state.units.filter((u) => u.cls === cls);
  const unit = matches[occurrence] || matches[0];
  if (!unit) return null;
  unit.x = x;
  unit.y = y;
  const [px, py] = api.tileCenter(x, y);
  unit.px = px;
  unit.py = py;
  if (hp != null) unit.hp = hp;
  if (facing) unit.facing = facing;
  unit.acted = false;
  return unit;
}

function finish(state, api, active, hoverUnit, prompt) {
  state.orderUnits = initiativeOrder(state.units);
  state.activeUnit = active;
  state.turnIdx = state.orderUnits.indexOf(active);
  state.cursor = { x: active.x, y: active.y };
  if (hoverUnit) {
    state.hover = { x: hoverUnit.x, y: hoverUnit.y };
    state.hoverUnit = hoverUnit;
  }
  api.refreshTactical();
  if (prompt) state.prompt = prompt;
  state.mouse = { x: -100, y: -100 };
}

export function stageShot(name, state, api) {
  state.upgrades = [];
  state.difficulty = 'normal';

  if (name === 'battle') {
    api.startBattle(2); // Hold the Bridge
    state.round = 4;
    state.combo = 38;
    const knight = place(state, api, 'knight', 0, 4, 4, 27, 'N');
    place(state, api, 'archer', 0, 2, 7, 23, 'N');
    place(state, api, 'mage', 0, 6, 7, 18, 'N');
    place(state, api, 'cleric', 0, 4, 6, 25, 'N');
    const brute = place(state, api, 'brute', 0, 4, 3, 19, 'N');
    place(state, api, 'brute', 1, 3, 2, 30, 'S');
    place(state, api, 'sniper', 0, 7, 1, 20, 'S');
    place(state, api, 'hexer', 0, 1, 2, 21, 'S');
    place(state, api, 'acolyte', 0, 5, 1, 16, 'S');
    place(state, api, 'sniper', 1, 1, 0, 20, 'S');
    state.phase = 'target';
    state.targetMode = 'attack';
    state.moved = true;
    state.log = [
      '⚔ Hold the Bridge — the warband breaks on Bram.',
      'Wren hits Sniper for 8 from the south hill.',
      '⚔ Bram slips behind the Brute on the bridge…',
    ];
    finish(state, api, knight, brute,
      '⚔ FLANK preview: +4 damage, +15% hit — click to strike, Esc cancels.');
    api.addFloat(brute.px, brute.py - 88, '⚔ FLANK!', '#ffd24f', 20);
    api.burst(brute.px, brute.py - 14, '#ffd24f', 14, 130);
    return;
  }

  if (name === 'combo') {
    api.startBattle(3); // The Forest Shrine
    state.round = 5;
    state.combo = 100;
    const knight = place(state, api, 'knight', 0, 4, 4, 24, 'N');
    place(state, api, 'archer', 0, 6, 6, 17, 'N');
    place(state, api, 'mage', 0, 5, 3, 21, 'W');
    place(state, api, 'cleric', 0, 4, 6, 25, 'N');
    const brute = place(state, api, 'brute', 0, 4, 3, 15, 'N');
    place(state, api, 'hexer', 0, 2, 2, 12, 'S');
    place(state, api, 'hexer', 1, 6, 2, 21, 'S');
    place(state, api, 'sniper', 0, 0, 0, 20, 'S');
    place(state, api, 'sniper', 1, 8, 0, 9, 'S');
    place(state, api, 'acolyte', 0, 4, 1, 23, 'S');
    state.phase = 'action';
    state.moved = true;
    state.log = [
      '⚔ Sella\'s Ember Nova scorches two Hexers.',
      '⚔ Bram flanks the Brute — Combo surges!',
      '🔥 Combo full! EMBERFALL is ready (free action).',
    ];
    finish(state, api, knight, brute,
      '🔥 COMBO FULL — EMBERFALL ready! Flank again or rain fire on everyone.');
    api.addFloat(343, 150, '🔥 COMBO FULL — EMBERFALL READY!', '#ffd24f', 23);
    api.addFloat(brute.px, brute.py - 88, '⚔ FLANK +26 COMBO', '#ffd24f', 18);
    return;
  }

  if (name === 'boss') {
    api.startBattle(4); // The Ashen Throne
    state.round = 6;
    state.combo = 74;
    const archer = place(state, api, 'archer', 0, 2, 7, 19, 'N');
    place(state, api, 'knight', 0, 3, 6, 22, 'N');
    place(state, api, 'mage', 0, 6, 7, 21, 'N');
    place(state, api, 'cleric', 0, 5, 7, 14, 'N');
    const boss = place(state, api, 'boss', 0, 4, 2, 34, 'S');
    boss.enraged = true;
    boss.move = 4;
    place(state, api, 'brute', 0, 3, 3, 18, 'S');
    place(state, api, 'brute', 1, 5, 3, 30, 'S');
    place(state, api, 'hexer', 0, 1, 1, 21, 'S');
    place(state, api, 'acolyte', 0, 7, 1, 11, 'S');
    state.telegraphs = [{ x: 4, y: 6, dmg: 14 }];
    state.phase = 'move';
    state.log = [
      '☠ The Ashen Warlord enrages: +1 move, +3 damage!',
      '⚠ The Warlord marks a burning zone — move out!',
      '▶ Wren to act: Bram and Odile are in the fire zone!',
    ];
    finish(state, api, archer, null,
      '⚠ PYRE CALL erupts next turn — get Bram and Odile out of the red zone!');
    state.hover = { x: 4, y: 6 };
    state.hoverUnit = null;
    const [tx, ty] = api.tileCenter(4, 6);
    api.addFloat(tx, ty - 46, '⚠ PYRE CALL — MOVE OUT!', '#ff6b5e', 21);
    api.burst(boss.px, boss.py - 20, '#ff7a3c', 18, 150);
    return;
  }

  // cover (default): Ember Ford mid-battle, Archer about to shoot.
  api.startBattle(0);
  state.round = 3;
  state.combo = 62;
  const archer = place(state, api, 'archer', 0, 2, 4, 23, 'E');
  place(state, api, 'knight', 0, 4, 3, 29, 'E');
  place(state, api, 'mage', 0, 1, 3, 21, 'E');
  place(state, api, 'cleric', 0, 2, 6, 25, 'E');
  const brute = place(state, api, 'brute', 0, 5, 3, 21, 'W');
  place(state, api, 'sniper', 0, 6, 4, 20, 'W');
  place(state, api, 'hexer', 0, 6, 6, 14, 'W');
  place(state, api, 'acolyte', 0, 7, 3, 23, 'W');
  state.phase = 'action';
  state.moved = true;
  state.log = [
    '⚔ Ember Ford — Bram holds the bridge.',
    'Sella hits Hexer for 8. Bram blocks a crushing blow.',
    '▶ Wren lines up a shot across the river…',
  ];
  finish(state, api, archer, brute,
    '▶ Wren: blue = movement, red = bow range — hover shows hit %, damage, crit.');
  // Show the move range alongside the attack range for the cover frame,
  // keeping the two overlays from muddying each other where they overlap.
  state.overlays.move = api.moveRange(state.map, state.units, archer);
  state.overlays.attack = (state.overlays.attack || [])
    .filter(([x, y]) => !state.overlays.move.has(x + ',' + y));
}
