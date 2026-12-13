// terrain.js — tile kinds, their movement cost, defence and hit modifiers.
export const TILE = 68, COLS = 12, ROWS = 9;
export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, def: 0, hit: 0, color: '#86a860', dark: '#77975a', note: 'Open ground. No bonus.' },
  'F': { name: 'Pine Forest', cost: 2, def: 2, hit: -10, color: '#4d7a45', dark: '#40683a', note: '+2 DEF, attackers −10 hit. Costs 2 to enter.' },
  'H': { name: 'High Hill', cost: 2, def: 1, hit: 10, color: '#b09a68', dark: '#9c8557', note: '+1 DEF and +10 hit from the high ground.' },
  'R': { name: 'River', cost: 99, def: 0, hit: 0, color: '#3d7ea6', dark: '#336e91', note: 'Impassable — cross at the ford or bridge.' },
  '=': { name: 'Ford / Bridge', cost: 1, def: 0, hit: 0, color: '#c2a878', dark: '#ad9465', note: 'The crossing. Everyone funnels here.' },
  'T': { name: 'Old Fort', cost: 1, def: 3, hit: 0, color: '#9a8f7d', dark: '#857a68', note: '+3 DEF and restores 4 HP each round.' },
  'V': { name: 'Village', cost: 1, def: 1, hit: 0, color: '#a8906a', dark: '#937c5a', note: '+1 DEF. Villagers cheer the banner.' },
  'S': { name: 'Sand / Shoal', cost: 2, def: 0, hit: -5, color: '#d8c08a', dark: '#c6ad74', note: 'Loose footing: costs 2, −5 hit.' },
};
export function terrainAt(map, x, y) { return TERRAIN[map[y]?.[x]] || TERRAIN['.']; }
export function inBounds(x, y) { return x >= 0 && y >= 0 && x < COLS && y < ROWS; }
export function manhattan(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
export function key(x, y) { return x + ',' + y; }
