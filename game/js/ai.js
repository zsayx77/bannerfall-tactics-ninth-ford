// ai.js — enemy planning: seek cover, focus the wounded, punish the exposed.
import { reachableTiles, targetsFrom } from './board.js';
import { forecast } from './combat.js';
import { terrainAt } from './terrain.js';

// Score one (destination, target) plan the way a raider captain would:
// expected damage and kills first, then cover, then not dying to a counter.
export function scorePlan(map, unit, dest, target) {
  const ghost = { ...unit, x: dest.x, y: dest.y, movedTiles: dest.path.length - 1 };
  const f = forecast(map, ghost, target);
  let score = f.dmg * (f.hit / 100) * 10;
  if (f.lethal) score += 90;
  if (target.cls === 'cleric' || target.cls === 'mage' || target.cls === 'archer') score += 14;
  score += terrainAt(map, dest.x, dest.y).def * 6;
  score -= f.counterDmg * (f.counterHit / 100) * 4;
  if (target.hp <= target.maxHp * 0.4) score += 18; // finish the wounded
  return score;
}
// Returns { dest, target } — target null means advance toward the banner.
export function planEnemyTurn(map, units, unit) {
  const reach = reachableTiles(map, units, unit);
  let best = null;
  for (const dest of reach.values()) {
    for (const target of targetsFrom(units, unit, dest.x, dest.y)) {
      const score = scorePlan(map, unit, dest, target);
      if (!best || score > best.score) best = { dest, target, score };
    }
  }
  if (best) return best;
  // No shot: advance on the nearest banner unit, preferring cover.
  const foes = units.filter(u => u.hp > 0 && u.side !== unit.side);
  let bestDest = null, bestScore = -Infinity;
  for (const dest of reach.values()) {
    const nearest = Math.min(...foes.map(f => Math.abs(f.x - dest.x) + Math.abs(f.y - dest.y)));
    const score = -nearest * 10 + terrainAt(map, dest.x, dest.y).def * 5 - dest.cost;
    if (score > bestScore) { bestScore = score; bestDest = dest; }
  }
  return { dest: bestDest, target: null, score: bestScore };
}
