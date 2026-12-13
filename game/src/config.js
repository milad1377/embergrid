// Embergrid — shared constants: board geometry, terrain rules, class roster, palette.
// Every other module reads its numbers from here so balance lives in exactly one place.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const COLS = 9;
export const ROWS = 9;
export const TILE = 70;
export const BOARD_X = 28;
export const BOARD_Y = 92;
export const PANEL_X = 688;
export const PANEL_W = 564;

export const COLORS = {
  ink: '#f4ead8',
  dim: '#b8ab90',
  faint: '#8a7d63',
  gold: '#f2b64f',
  ember: '#ff7a3c',
  emberHot: '#ffb03a',
  panel: 'rgba(24,20,28,0.92)',
  panelEdge: '#4a3b2c',
  card: 'rgba(42,34,40,0.95)',
  player: '#57c7ff',
  playerDeep: '#1d6fb8',
  enemy: '#ff5a4e',
  enemyDeep: '#a8231c',
  good: '#7ee08a',
  bad: '#ff6b5e',
  moveFill: 'rgba(87,199,255,0.30)',
  moveEdge: 'rgba(160,225,255,0.95)',
  atkFill: 'rgba(255,90,78,0.26)',
  atkEdge: 'rgba(255,140,120,0.95)',
  aoeFill: 'rgba(255,150,50,0.42)',
  healFill: 'rgba(126,224,138,0.30)',
};

export const TERRAIN = {
  '.': { name: 'Emberfield', cost: 1, evade: 0, hitBonus: 0, blocks: false,
         blurb: 'Open ground. No bonus, no cover.' },
  'r': { name: 'Old Road', cost: 1, evade: 0, hitBonus: 0, blocks: false,
         blurb: 'A worn road across the field.' },
  'F': { name: 'Ashwood', cost: 2, evade: 20, hitBonus: 0, blocks: false,
         blurb: 'Forest cover: attackers suffer -20% hit. Costs 2 to enter.' },
  'H': { name: 'High Ground', cost: 2, evade: 0, hitBonus: 10, blocks: false,
         blurb: 'Hill: +10% hit and +1 range for ranged attacks. Costs 2 to enter.' },
  'W': { name: 'River', cost: Infinity, evade: 0, hitBonus: 0, blocks: true,
         blurb: 'Deep water. Impassable — find a bridge.' },
  'B': { name: 'Bridge', cost: 1, evade: 0, hitBonus: 0, blocks: false,
         blurb: 'A narrow crossing. Whoever holds it holds the map.' },
  '#': { name: 'Ruined Wall', cost: Infinity, evade: 0, hitBonus: 0, blocks: true,
         blurb: 'Broken masonry. Impassable.' },
  'S': { name: 'Shrine', cost: 1, evade: 10, hitBonus: 0, blocks: false,
         blurb: 'Sacred ground: heals 3 HP at the start of your turn, -10% to be hit.' },
  'L': { name: 'Ember Crack', cost: Infinity, evade: 0, hitBonus: 0, blocks: true,
         blurb: 'Molten fissure. Impassable.' },
};

// Class roster. range is [min, max] in Manhattan tiles; ability describes the
// signature move each class spends its action on instead of a basic attack.
export const CLASSES = {
  knight: {
    label: 'Knight', icon: 'K', team: 'player', hp: 36, move: 4, dmg: 9, hit: 92,
    range: [1, 1], speed: 6, body: '#3f7fd1', trim: '#cfe6ff', accent: '#f2b64f',
    role: 'Frontline wall. Shield Block halves the first hit each round.',
    ability: { name: 'Shield Slam', cd: 3, kind: 'stun', range: [1, 1], dmg: 7, hit: 95,
               blurb: 'Slam an adjacent foe for 7 and Stun it (skips its next turn).' },
  },
  archer: {
    label: 'Archer', icon: 'A', team: 'player', hp: 23, move: 4, dmg: 8, hit: 88,
    range: [2, 4], speed: 9, body: '#2e9e6b', trim: '#d8ffd9', accent: '#ffe08a',
    role: 'Longbow sniper. Dead zone: cannot shoot adjacent foes.',
    ability: { name: 'Piercing Shot', cd: 3, kind: 'pierce', range: [2, 5], dmg: 12, hit: 92,
               blurb: 'A heavy arrow for 12 that ignores forest cover.' },
  },
  mage: {
    label: 'Mage', icon: 'M', team: 'player', hp: 21, move: 3, dmg: 8, hit: 86,
    range: [2, 3], speed: 5, body: '#8a4fd1', trim: '#ead9ff', accent: '#ff9a3c',
    role: 'Ember channeler. Fragile, but deletes clustered enemies.',
    ability: { name: 'Ember Nova', cd: 3, kind: 'aoe', range: [1, 3], dmg: 9, hit: 100,
               blurb: 'Detonate a 3x3 area for 9 damage to every enemy inside.' },
  },
  cleric: {
    label: 'Cleric', icon: 'C', team: 'player', hp: 25, move: 4, dmg: 6, hit: 88,
    range: [1, 2], speed: 7, body: '#e8e2d2', trim: '#ffffff', accent: '#f2b64f',
    role: 'Field medic. Keeps the squad standing through long fights.',
    ability: { name: 'Radiant Mend', cd: 2, kind: 'heal', range: [0, 3], dmg: 0, hit: 100, heal: 14,
               blurb: 'Heal an ally for 14 and cleanse Stun and Weaken.' },
  },
  brute: {
    label: 'Brute', icon: 'B', team: 'enemy', hp: 30, move: 3, dmg: 10, hit: 85,
    range: [1, 1], speed: 4, body: '#8c3a2e', trim: '#ffd9c9', accent: '#5a1f16',
    role: 'Horned raider. Slow, hits like a falling gate.',
    ability: { name: 'Crush', cd: 3, kind: 'stun', range: [1, 1], dmg: 8, hit: 88,
               blurb: 'Crushing blow that can stun.' },
  },
  sniper: {
    label: 'Sniper', icon: 'S', team: 'enemy', hp: 20, move: 4, dmg: 8, hit: 86,
    range: [2, 5], speed: 8, body: '#4c4a63', trim: '#d9d4ff', accent: '#ff5a4e',
    role: 'Ashen marksman. Punishes anyone standing in the open.',
    ability: { name: 'Deadeye', cd: 3, kind: 'pierce', range: [2, 5], dmg: 12, hit: 90,
               blurb: 'Cover-ignoring shot.' },
  },
  hexer: {
    label: 'Hexer', icon: 'X', team: 'enemy', hp: 21, move: 3, dmg: 7, hit: 86,
    range: [2, 3], speed: 6, body: '#5e2a63', trim: '#f3d1ff', accent: '#c44dff',
    role: 'Curse-slinger. Weakens your damage dealers.',
    ability: { name: 'Wither Hex', cd: 2, kind: 'hex', range: [2, 3], dmg: 5, hit: 90,
               blurb: 'Damage and Weaken (-3 damage) for a round.' },
  },
  acolyte: {
    label: 'Acolyte', icon: 'Y', team: 'enemy', hp: 23, move: 4, dmg: 6, hit: 86,
    range: [1, 2], speed: 7, body: '#6e6250', trim: '#fff3d6', accent: '#ff5a4e',
    role: 'Cult healer. Kill it first or the fight never ends.',
    ability: { name: 'Dark Mend', cd: 2, kind: 'heal', range: [0, 3], dmg: 0, hit: 100, heal: 12,
               blurb: 'Heal an ally for 12.' },
  },
  boss: {
    label: 'Ashen Warlord', icon: 'W', team: 'enemy', hp: 72, move: 3, dmg: 12, hit: 88,
    range: [1, 1], speed: 5, body: '#3a2c33', trim: '#ffd9a0', accent: '#ff7a3c',
    role: 'Telegraphs a burning 3x3 zone one turn ahead. Below half HP he enrages.',
    ability: { name: 'Pyre Call', cd: 2, kind: 'telegraph', range: [0, 4], dmg: 14, hit: 100,
               blurb: 'Mark a 3x3 zone; it erupts for 14 at the start of his next turn.' },
  },
};

export const PLAYER_SQUAD = ['knight', 'archer', 'mage', 'cleric'];
export const PLAYER_NAMES = { knight: 'Bram', archer: 'Wren', mage: 'Sella', cleric: 'Odile' };

export const COMBO_MAX = 100;
export const COMBO_GAIN = { flank: 26, support: 14, kill: 12, crit: 10, hit: 4 };
export const ULTIMATE = { name: 'EMBERFALL', dmg: 13,
  blurb: 'Rain fire on every enemy for 13 damage. Free action, needs a full Combo meter.' };

export const UPGRADES = [
  { id: 'vitality', name: 'Ember Vitality', icon: '+HP',
    blurb: 'Every hero gains +7 max HP for the rest of the campaign.' },
  { id: 'swift', name: 'Swift Boots', icon: '+MV',
    blurb: 'Every hero gains +1 movement.' },
  { id: 'keen', name: 'Keen Edges', icon: '+DMG',
    blurb: 'Every hero deals +2 damage with attacks and abilities.' },
  { id: 'focus', name: 'Battle Focus', icon: '-CD',
    blurb: 'Ability cooldowns are 1 turn shorter (minimum 1).' },
  { id: 'combo', name: 'Opening Gambit', icon: 'CMB',
    blurb: 'Start every battle with 40 Combo already banked.' },
  { id: 'ward', name: 'Shrine Ward', icon: 'EVA',
    blurb: 'Your heroes are 8% harder to hit, everywhere.' },
];

export const DIRS = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
export const key = (x, y) => x + ',' + y;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const tileCenter = (x, y) => [BOARD_X + x * TILE + TILE / 2, BOARD_Y + y * TILE + TILE / 2];
