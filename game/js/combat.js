// combat.js — damage forecasts, hit chances, counters and resolution.
import { terrainAt } from './terrain.js';
import { inRange } from './board.js';

export function hitChance(map, attacker, defender) {
  const ground = terrainAt(map, attacker.x, attacker.y).hit + terrainAt(map, defender.x, defender.y).hit;
  const speedEdge = (attacker.spd - defender.spd) * 2;
  return Math.max(35, Math.min(98, 82 + ground + speedEdge));
}
export function strikeDamage(map, attacker, defender) {
  let dmg = attacker.atk - defender.def - terrainAt(map, defender.x, defender.y).def - (defender.guard || 0);
  if (attacker.cls === 'cavalry' && attacker.movedTiles >= 3) dmg += 5; // Charge
  if (attacker.cls === 'mage' || attacker.cls === 'hexer') dmg += 2;   // magic ignores some armour
  return Math.max(1, dmg);
}
// The forecast shown before committing: damage, hit %, and the counter.
export function forecast(map, attacker, defender) {
  const dmg = strikeDamage(map, attacker, defender);
  const hit = hitChance(map, attacker, defender);
  const canCounter = defender.hp - dmg > 0 && !attacker.volley && inRange(defender, attacker);
  return {
    dmg, hit, lethal: dmg >= defender.hp,
    counterDmg: canCounter ? strikeDamage(map, defender, attacker) : 0,
    counterHit: canCounter ? hitChance(map, defender, attacker) : 0,
    terrainNote: terrainAt(map, defender.x, defender.y).name,
  };
}
export function rollHit(chance, rng) { return rng() * 100 < chance; }
