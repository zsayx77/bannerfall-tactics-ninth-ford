// units.js — the six banner classes and their enemy counterparts.
export const CLASSES = {
  knight:   { label: 'Knight',   glyph: '♞', hp: 30, atk: 11, def: 6, spd: 5, mov: 4, minR: 1, maxR: 1, ability: 'Shield Wall', abilityText: '+4 DEF until next round', color: '#38bdf8' },
  archer:   { label: 'Archer',   glyph: '➶', hp: 20, atk: 10, def: 3, spd: 9, mov: 5, minR: 2, maxR: 3, ability: 'Long Volley', abilityText: 'Range 2–4 this turn, no counter', color: '#4ade80' },
  cavalry:  { label: 'Cavalry',  glyph: '♘', hp: 26, atk: 12, def: 4, spd: 11, mov: 7, minR: 1, maxR: 1, ability: 'Charge', abilityText: '+5 damage after moving 3+ tiles', color: '#fbbf24' },
  mage:     { label: 'Storm Mage', glyph: '✦', hp: 18, atk: 13, def: 2, spd: 7, mov: 4, minR: 1, maxR: 2, ability: 'Ember Burst', abilityText: 'Hits target and neighbours for 7', color: '#c084fc' },
  cleric:   { label: 'Cleric',   glyph: '✚', hp: 21, atk: 7, def: 3, spd: 8, mov: 5, minR: 1, maxR: 2, ability: 'Mend', abilityText: 'Heal an ally in range for 12', color: '#f9a8d4' },
  spearman: { label: 'Spearman', glyph: '♟', hp: 27, atk: 10, def: 5, spd: 6, mov: 5, minR: 1, maxR: 1, ability: 'Brace', abilityText: 'Counterattack strikes first, +4', color: '#2dd4bf' },
  raider:   { label: 'Raider',   glyph: '♟', hp: 22, atk: 10, def: 3, spd: 7, mov: 5, minR: 1, maxR: 1, ability: '—', abilityText: '', color: '#f87171' },
  bowman:   { label: 'Bowman',   glyph: '➶', hp: 18, atk: 9, def: 2, spd: 8, mov: 5, minR: 2, maxR: 3, ability: '—', abilityText: '', color: '#fb923c' },
  brute:    { label: 'Brute',    glyph: '♞', hp: 36, atk: 13, def: 5, spd: 4, mov: 4, minR: 1, maxR: 1, ability: '—', abilityText: '', color: '#ef4444' },
  hexer:    { label: 'Hexer',    glyph: '✦', hp: 17, atk: 12, def: 2, spd: 8, mov: 4, minR: 1, maxR: 2, ability: '—', abilityText: '', color: '#e879f9' },
  warlord:  { label: 'Warlord',  glyph: '♜', hp: 44, atk: 14, def: 7, spd: 6, mov: 5, minR: 1, maxR: 1, ability: '—', abilityText: '', color: '#dc2626' },
};
let nextId = 1;
export function makeUnit(cls, name, side, x, y, bonus = {}) {
  const base = CLASSES[cls];
  const hp = base.hp + (bonus.hp || 0);
  return { id: nextId++, cls, name, side, x, y, px: x, py: y, hp, maxHp: hp,
    atk: base.atk + (bonus.atk || 0), def: base.def + (bonus.def || 0),
    spd: base.spd, mov: base.mov, minR: base.minR, maxR: base.maxR,
    level: bonus.level || 1, xp: 0, done: false, guard: 0, braced: false,
    volley: false, movedTiles: 0, boss: !!bonus.boss };
}
export function classLabel(unit) { return CLASSES[unit.cls].label; }
export function isAlive(unit) { return unit.hp > 0; }
