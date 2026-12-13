// board.js — movement flood-fill (Dijkstra), weapon ranges and paths.
import { COLS, ROWS, inBounds, key, manhattan, terrainAt } from './terrain.js';

export function unitAt(units, x, y) { return units.find(u => u.hp > 0 && u.x === x && u.y === y); }

// Tiles a unit can reach this turn, with the cheapest path to each.
// Enemies block passage; allies may be passed but not stopped on.
export function reachableTiles(map, units, unit) {
  const dist = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const queue = [[0, unit.x, unit.y]];
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [d, x, y] = queue.shift();
    if (d !== dist.get(key(x, y))) continue;
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = terrainAt(map, nx, ny).cost;
      if (cost >= 99) continue;
      const nd = d + cost;
      if (nd > unit.mov) continue;
      if (nd < (dist.get(key(nx, ny)) ?? Infinity)) {
        dist.set(key(nx, ny), nd);
        prev.set(key(nx, ny), key(x, y));
        queue.push([nd, nx, ny]);
      }
    }
  }
  const tiles = new Map();
  for (const [k, d] of dist) {
    const [x, y] = k.split(',').map(Number);
    if (unitAt(units, x, y) && !(x === unit.x && y === unit.y)) continue;
    const path = [];
    let cur = k;
    while (cur) { const [px, py] = cur.split(',').map(Number); path.unshift({ x: px, y: py }); cur = prev.get(cur); }
    tiles.set(k, { x, y, cost: d, path });
  }
  return tiles;
}

// Every tile inside weapon range from a position (the red outline overlay).
export function rangeTiles(unit, fromX = unit.x, fromY = unit.y, maxR = null) {
  const hi = maxR ?? (unit.volley ? 4 : unit.maxR);
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - fromX) + Math.abs(y - fromY);
    if (d >= unit.minR && d <= hi) tiles.push({ x, y });
  }
  return tiles;
}
export function inRange(attacker, target, fromX = attacker.x, fromY = attacker.y) {
  const d = Math.abs(target.x - fromX) + Math.abs(target.y - fromY);
  const hi = attacker.volley ? 4 : attacker.maxR;
  return d >= attacker.minR && d <= hi;
}
export function targetsFrom(units, unit, x, y) {
  return units.filter(u => u.hp > 0 && u.side !== unit.side && inRange(unit, u, x, y));
}
export function alliesInRange(units, unit, x = unit.x, y = unit.y) {
  return units.filter(u => u.hp > 0 && u.side === unit.side && u.id !== unit.id &&
    Math.abs(u.x - x) + Math.abs(u.y - y) <= 2);
}
export { manhattan };
