// main.js — game state, initiative turn order, input and the campaign loop.
import { TILE, COLS, ROWS, TERRAIN, terrainAt, key } from './terrain.js';
import { CLASSES, makeUnit, classLabel } from './units.js';
import { MISSIONS } from './missions.js';
import { reachableTiles, rangeTiles, targetsFrom, unitAt, inRange, alliesInRange } from './board.js';
import { forecast, rollHit } from './combat.js';
import { planEnemyTurn } from './ai.js';
import { drawTerrain, drawOverlays, drawUnit, drawFloaters, drawBlast } from './render.js';
import { sfx, toggleSound } from './audio.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
let rngState = Number(params.get('seed') || 20261213) >>> 0;
function rng() { rngState = (rngState * 1664525 + 1013904223) >>> 0; return rngState / 4294967296; }

const state = {
  mission: 0, map: [], units: [], order: [], turnIdx: 0, round: 1, score: 0,
  selected: null, moveTiles: null, rangeOverlay: null, pathPreview: null,
  cursor: { x: 2, y: 4 }, hover: null, moved: false, undoPos: null,
  abilityMode: null, busy: false, over: false, floaters: [], blast: null,
  campaign: [], log: [],
};
const active = () => state.order[state.turnIdx] || null;
const alive = side => state.units.filter(u => u.hp > 0 && (!side || u.side === side));

function logLine(text) { state.log.unshift(text); state.log = state.log.slice(0, 7); renderPanels(); }
function toast(text, ms = 1400) {
  const el = $('toast'); el.textContent = text; el.style.opacity = 1;
  setTimeout(() => el.style.opacity = 0, ms);
}
function floater(unit, text, color) { state.floaters.push({ x: unit.x, y: unit.y, text, color, rise: 0 }); }

// ---------- mission setup ----------
function startMission(index, keepParty = false) {
  const mission = MISSIONS[index];
  state.mission = index; state.map = mission.map; state.round = 1; state.over = false;
  state.busy = false; state.abilityMode = null; state.blast = null; state.floaters = [];
  const veterans = keepParty ? Object.fromEntries(alive('player').map(u => [u.name, u])) : {};
  state.units = [
    ...mission.player.map(([cls, name, x, y]) => {
      const old = veterans[name];
      const u = makeUnit(cls, name, 'player', x, y, old ? { hp: (old.level - 1) * 3, atk: old.level - 1, level: old.level } : {});
      if (old) u.xp = old.xp;
      return u;
    }),
    ...mission.enemy.map(([cls, name, x, y]) => makeUnit(cls, name, 'enemy', x, y,
      { boss: cls === 'warlord', hp: index * 2, atk: index > 1 ? 1 : 0 })),
  ];
  $('mission-name').textContent = mission.name;
  $('objective').textContent = mission.objective;
  $('campaign-progress').textContent = 'Campaign ' + MISSIONS.map((_, i) => i < index ? '◆' : i === index ? '◈' : '◇').join('') + ' · 3 missions · survivors gain XP';
  state.log = [mission.intro];
  beginRound();
}
function initiativeOrder() {
  return alive().sort((a, b) => b.spd - a.spd || (a.side === 'player' ? -1 : 1) || a.id - b.id);
}
function beginRound() {
  for (const u of alive()) {
    u.done = false; u.guard = 0; u.braced = false; u.volley = false; u.movedTiles = 0;
    if (state.map[u.y][u.x] === 'T' && state.round > 1) {
      u.hp = Math.min(u.maxHp, u.hp + 4); floater(u, '+4 fort', '#a3e635');
    }
  }
  state.order = initiativeOrder();
  state.turnIdx = 0;
  $('round-num').textContent = state.round;
  startTurn();
}
function startTurn() {
  if (checkEnd()) return;
  while (state.turnIdx < state.order.length && active().hp <= 0) state.turnIdx++;
  if (state.turnIdx >= state.order.length) {
    state.round++; $('round-num').textContent = state.round;
    logLine('— Round ' + state.round + ' begins. Initiative reshuffles by speed. —');
    beginRound(); return;
  }
  const unit = active();
  state.selected = unit; state.moved = false; state.undoPos = null; state.abilityMode = null;
  state.cursor = { x: unit.x, y: unit.y };
  refreshOverlays();
  $('phase-ribbon').textContent = unit.side === 'player'
    ? '⚑ Your move — ' + unit.name + ' the ' + classLabel(unit)
    : '☠ Enemy turn — ' + unit.name + ' the ' + classLabel(unit);
  renderPanels();
  if (unit.side === 'enemy' && !state.over) {
    state.busy = true;
    setTimeout(() => enemyAct(unit), 650);
  } else state.busy = false;
}
function refreshOverlays() {
  const unit = active();
  if (!unit || unit.side !== 'player') { state.moveTiles = null; state.rangeOverlay = null; return; }
  state.moveTiles = state.moved ? null : reachableTiles(state.map, state.units, unit);
  state.rangeOverlay = rangeTiles(unit);
}
function endTurn() {
  const unit = active();
  if (unit) unit.done = true;
  state.turnIdx++; state.pathPreview = null;
  startTurn();
}

// ---------- combat ----------
function gainXp(unit, amount) {
  if (unit.side !== 'player') return;
  unit.xp += amount;
  if (unit.xp >= 100) {
    unit.xp -= 100; unit.level++; unit.maxHp += 3; unit.hp += 3; unit.atk += 1;
    floater(unit, 'LEVEL UP!', '#ffd34d'); logLine(unit.name + ' reaches level ' + unit.level + ' (+3 HP, +1 ATK).');
  }
}
function applyStrike(attacker, defender, bonus = 0) {
  const f = forecast(state.map, attacker, defender);
  if (rollHit(f.hit, rng)) {
    const dmg = f.dmg + bonus;
    defender.hp -= dmg; sfx.hit();
    floater(defender, '-' + dmg, defender.side === 'player' ? '#fca5a5' : '#fde68a');
    logLine(attacker.name + ' hits ' + defender.name + ' for ' + dmg + ' (' + f.hit + '% to hit, ' + f.terrainNote + ').');
    if (defender.hp <= 0) {
      defender.hp = 0; sfx.die(); floater(defender, 'FALLEN', '#ffffff');
      logLine(defender.name + ' the ' + classLabel(defender) + ' falls!');
      state.score += defender.side === 'enemy' ? (defender.boss ? 300 : 100) : 0;
      gainXp(attacker, defender.boss ? 80 : 45);
    } else gainXp(attacker, 18);
    return dmg;
  }
  sfx.miss(); floater(defender, 'MISS', '#e2e8f0');
  logLine(attacker.name + ' misses ' + defender.name + ' — ' + f.hit + '% was not enough against ' + f.terrainNote + ' cover.');
  return 0;
}
function resolveAttack(attacker, defender) {
  state.busy = true;
  // A braced spearman strikes first when attacked in reach.
  if (defender.braced && defender.hp > 0 && inRange(defender, attacker)) {
    logLine(defender.name + ' was braced — the counter strikes first!');
    applyStrike(defender, attacker, 4);
    defender.braced = false;
    if (attacker.hp <= 0) { setTimeout(finishAction, 550); return; }
  }
  const f = forecast(state.map, attacker, defender);
  applyStrike(attacker, defender);
  if (defender.hp > 0 && f.counterDmg > 0) {
    setTimeout(() => { if (attacker.hp > 0) applyStrike(defender, attacker); setTimeout(finishAction, 500); }, 520);
  } else setTimeout(finishAction, 550);
  renderPanels();
}
function finishAction() {
  state.busy = false;
  if (!checkEnd()) endTurn();
  renderPanels();
}
function checkEnd() {
  if (state.over) return true;
  const bossDown = state.units.some(u => u.boss && u.hp <= 0);
  const enemiesLeft = alive('enemy').length, playersLeft = alive('player').length;
  const mission = MISSIONS[state.mission];
  const won = enemiesLeft === 0 || (state.mission === 1 && bossDown);
  if (won) {
    state.over = true; state.score += Math.max(0, 600 - state.round * 40) + playersLeft * 50;
    sfx.win(); showVictory(playersLeft);
    return true;
  }
  if (playersLeft === 0) {
    state.over = true; sfx.lose();
    showOverlay('☠ THE BANNER FALLS', '<p>Every banner unit is down on ' + mission.name + '.</p><p>Score <b>' + state.score + '</b> · reached round ' + state.round + '.</p><p>Tip: forest and fort tiles cut incoming damage; kill bowmen and hexers first.</p>',
      [['↻ Try the mission again', () => { hideOverlay(); startMission(state.mission); }]]);
    return true;
  }
  return false;
}
function showVictory(playersLeft) {
  const last = state.mission >= MISSIONS.length - 1;
  const stars = playersLeft >= 6 ? '★★★' : playersLeft >= 4 ? '★★☆' : '★☆☆';
  const survivors = alive('player').map(u => u.name + ' Lv' + u.level + ' (' + u.hp + ' HP)').join(' · ');
  showOverlay(last ? '⚑ THE BANNER STANDS' : '⚑ VICTORY',
    '<p style="font-size:30px;color:#e8b64c">' + stars + '</p>' +
    '<p>' + MISSIONS[state.mission].name + ' complete in ' + state.round + ' rounds. Score <b>' + state.score + '</b>.</p>' +
    '<p>Survivors: ' + survivors + '</p>' +
    (last ? '<p>The Ninth Ford is free. The banner flies at dawn.</p>' : '<p>Survivors keep their levels. The next map is harder — terrain will matter more.</p>'),
    last ? [['↻ Play the campaign again', () => { hideOverlay(); state.score = 0; startMission(0); }]]
         : [['▶ Next mission', () => { hideOverlay(); startMission(state.mission + 1, true); }],
            ['↻ Replay mission', () => { hideOverlay(); startMission(state.mission); }]]);
  toast('VICTORY ' + stars, 2200);
}

// ---------- enemy AI turn ----------
function enemyAct(unit) {
  if (state.over || unit.hp <= 0) { state.busy = false; endTurn(); return; }
  const plan = planEnemyTurn(state.map, state.units, unit);
  animateMove(unit, plan.dest, () => {
    if (plan.target && plan.target.hp > 0 && inRange(unit, plan.target)) resolveAttack(unit, plan.target);
    else { logLine(unit.name + ' advances through the ' + terrainAt(state.map, unit.x, unit.y).name + '.'); setTimeout(finishAction, 350); }
  });
}
function animateMove(unit, dest, done) {
  if (!dest || (dest.x === unit.x && dest.y === unit.y)) { done(); return; }
  const path = dest.path.slice(1);
  unit.movedTiles = path.length;
  sfx.move();
  let step = 0;
  const tick = () => {
    if (step >= path.length) { unit.x = dest.x; unit.y = dest.y; unit.px = dest.x; unit.py = dest.y; done(); return; }
    const from = { x: unit.px, y: unit.py }, to = path[step++];
    const t0 = performance.now();
    const slide = now => {
      const t = Math.min(1, (now - t0) / 130);
      unit.px = from.x + (to.x - from.x) * t;
      unit.py = from.y + (to.y - from.y) * t;
      if (t < 1) requestAnimationFrame(slide); else tick();
    };
    requestAnimationFrame(slide);
  };
  tick();
}

// ---------- player actions ----------
function playerMoveTo(tile) {
  const unit = active();
  state.undoPos = { x: unit.x, y: unit.y };
  state.busy = true;
  animateMove(unit, tile, () => {
    state.moved = true; state.busy = false;
    refreshOverlays(); renderPanels();
    const foes = targetsFrom(state.units, unit, unit.x, unit.y);
    if (foes.length) logLine(unit.name + ' can strike ' + foes.map(f => f.name).join(', ') + ' — click a red-outlined enemy, use an ability, or Wait.');
  });
}
function useAbility() {
  const unit = active();
  if (!unit || unit.side !== 'player' || state.busy || state.over) return;
  const cls = unit.cls;
  if (cls === 'knight') { unit.guard = 4; sfx.select(); logLine(unit.name + ' raises Shield Wall (+4 DEF).'); finishAction(); }
  else if (cls === 'spearman') { unit.braced = true; sfx.select(); logLine(unit.name + ' braces the spear — counter strikes first.'); finishAction(); }
  else if (cls === 'archer') { unit.volley = true; sfx.select(); logLine(unit.name + ' nocks a Long Volley: range 2–4, no counter. Pick a target.'); refreshOverlays(); renderPanels(); }
  else if (cls === 'mage') { state.abilityMode = 'burst'; toast('✦ Ember Burst — click an enemy', 1100); renderPanels(); }
  else if (cls === 'cleric') { state.abilityMode = 'mend'; toast('✚ Mend — click a wounded ally', 1100); renderPanels(); }
  else if (cls === 'cavalry') toast(unit.movedTiles >= 3 ? '♘ Charge ready: +5 damage!' : '♘ Move 3+ tiles to Charge (+5)', 1300);
}
function emberBurst(mage, target) {
  state.blast = { x: target.x, y: target.y };
  sfx.hit();
  const victims = alive('enemy').filter(u => Math.abs(u.x - target.x) + Math.abs(u.y - target.y) <= 1);
  for (const v of victims) {
    v.hp -= 7; floater(v, '-7 ✦', '#f0abfc');
    if (v.hp <= 0) { v.hp = 0; state.score += v.boss ? 300 : 100; logLine(v.name + ' is consumed by the Ember Burst!'); }
  }
  logLine(mage.name + '’s Ember Burst scorches ' + victims.map(v => v.name).join(', ') + ' for 7.');
  gainXp(mage, 30);
  setTimeout(() => { state.blast = null; finishAction(); }, 750);
}
function mend(cleric, ally) {
  const healed = Math.min(12, ally.maxHp - ally.hp);
  ally.hp += healed; sfx.heal(); floater(ally, '+' + healed, '#86efac');
  logLine(cleric.name + ' mends ' + ally.name + ' for ' + healed + ' HP.');
  gainXp(cleric, 25);
  setTimeout(finishAction, 450);
}

function handleTile(x, y) {
  if (state.busy || state.over) return;
  const unit = active();
  if (!unit || unit.side !== 'player') return;
  state.cursor = { x, y };
  const clicked = unitAt(state.units, x, y);
  if (state.abilityMode === 'burst' && clicked && clicked.side === 'enemy' &&
      Math.abs(clicked.x - unit.x) + Math.abs(clicked.y - unit.y) <= 2) { emberBurst(unit, clicked); return; }
  if (state.abilityMode === 'mend' && clicked && clicked.side === 'player' &&
      Math.abs(clicked.x - unit.x) + Math.abs(clicked.y - unit.y) <= 2) { mend(unit, clicked); return; }
  if (clicked && clicked.side === 'enemy') {
    if (inRange(unit, clicked)) { showForecast(unit, clicked); resolveAttack(unit, clicked); }
    else { state.selected = clicked; logLine(clicked.name + ' is out of ' + unit.name + '’s range (' + unit.minR + '–' + (unit.volley ? 4 : unit.maxR) + '). Move closer — blue tiles show how far.'); renderPanels(); }
    return;
  }
  if (clicked && clicked.side === 'player' && clicked.id !== unit.id) {
    state.selected = clicked; sfx.select(); renderPanels(); return;
  }
  const tile = state.moveTiles && state.moveTiles.get(key(x, y));
  if (tile && !(x === unit.x && y === unit.y)) playerMoveTo(tile);
}

// ---------- panels ----------
function showForecast(attacker, defender) {
  const f = forecast(state.map, attacker, defender);
  $('forecast-body').innerHTML =
    '<div class="forecast-vs"><span>' + attacker.name + ' ' + CLASSES[attacker.cls].glyph + '</span><span class="arrow">➶</span><span>' + defender.name + ' ' + CLASSES[defender.cls].glyph + '</span></div>' +
    '<div><span class="big-dmg">' + f.dmg + ' dmg</span> · <b>' + f.hit + '%</b> to hit' + (f.lethal ? ' · <b style="color:#f87171">LETHAL</b>' : '') + '</div>' +
    '<div>' + defender.name + ' HP ' + defender.hp + ' → ' + Math.max(0, defender.hp - f.dmg) + ' on ' + f.terrainNote + '</div>' +
    '<div>' + (f.counterDmg ? 'Counter: <b>' + f.counterDmg + ' dmg</b> at ' + f.counterHit + '%' : 'No counterattack' + (attacker.volley ? ' (Long Volley)' : ' — out of their range')) + '</div>';
}
function renderPanels() {
  $('score-num').textContent = state.score;
  $('round-num').textContent = state.round;
  $('turn-order').innerHTML = state.order.filter(u => u.hp > 0).map(u =>
    '<li class="' + u.side + (u === active() ? ' active' : '') + (u.done ? ' done' : '') + '">' +
    '<span class="dot">' + CLASSES[u.cls].glyph + '</span>' + u.name + ' <small>' + u.spd + '</small></li>').join('');
  const unit = state.selected || active();
  if (unit) {
    const c = CLASSES[unit.cls];
    $('unit-name').innerHTML = c.glyph + ' ' + unit.name + ' — ' + c.label + (unit.boss ? ' ♛ BOSS' : '') +
      ' <span style="color:#93a7cc;font-size:12px">' + (unit.side === 'player' ? '⚑ Banner · Lv' + unit.level + ' · XP ' + unit.xp + '/100' : '☠ Raider') + '</span>';
    $('unit-body').innerHTML =
      '<div class="hpbar"><i style="width:' + Math.max(0, unit.hp / unit.maxHp * 100) + '%"></i></div>' +
      '<div class="stat-grid">' +
      '<div><b>' + unit.hp + '/' + unit.maxHp + '</b><span>HP</span></div>' +
      '<div><b>' + unit.atk + '</b><span>ATK</span></div>' +
      '<div><b>' + (unit.def + (unit.guard || 0)) + '</b><span>DEF</span></div>' +
      '<div><b>' + unit.mov + '</b><span>MOVE</span></div>' +
      '<div><b>' + unit.minR + '–' + (unit.volley ? 4 : unit.maxR) + '</b><span>RANGE</span></div>' +
      '<div><b>' + unit.spd + '</b><span>SPEED</span></div>' +
      '<div><b>' + terrainAt(state.map, unit.x, unit.y).name.split(' ')[0] + '</b><span>GROUND</span></div>' +
      '<div><b>' + (unit === active() ? 'NOW' : unit.done ? 'DONE' : 'WAIT') + '</b><span>TURN</span></div></div>' +
      (unit.side === 'player' ? '' : '<div>Defeat ' + (unit.boss ? 'the warlord to end the mission.' : 'every raider to win.') + '</div>');
    const isTurn = unit === active() && unit.side === 'player' && !state.over;
    $('ability-row').innerHTML = isTurn && c.ability !== '—'
      ? '<button class="ability" id="ability-btn">✦ ' + c.ability + ' — ' + c.abilityText + '</button>' : '';
    const btn = $('ability-btn');
    if (btn) btn.onclick = useAbility;
  }
  $('battle-log').innerHTML = state.log.map(l => '<li>' + l + '</li>').join('');
}

// ---------- overlay / help ----------
function showOverlay(title, html, buttons) {
  const card = $('overlay-card');
  card.innerHTML = '<h2>' + title + '</h2>' + html + '<div id="overlay-btns"></div>';
  const row = card.querySelector('#overlay-btns');
  for (const [label, fn] of buttons) {
    const b = document.createElement('button'); b.textContent = label; b.onclick = fn; row.appendChild(b);
  }
  $('overlay').classList.remove('hidden');
}
function hideOverlay() { $('overlay').classList.add('hidden'); }
function showHelp() {
  showOverlay('⚑ How to play Bannerfall',
    '<div class="help-grid">' +
    '<p><b>Goal:</b> rout the raiders (or drop the warlord) across 3 missions. Lose if the whole banner falls.</p>' +
    '<p><b>Turn order:</b> units act one at a time by Speed — the panel top-right is the initiative queue. Fast cavalry and archers strike first.</p>' +
    '<p><b>Move &amp; range:</b> blue tiles = movement (terrain costs apply), red corners = weapon range. Hover an enemy for a damage forecast before committing.</p>' +
    '<p><b>Terrain:</b> forest +2 DEF, hill +1 DEF/+10 hit, fort +3 DEF and heals, river blocks all but the ford/bridge.</p>' +
    '<p><b>Abilities:</b> Shield Wall, Long Volley (2–4), Cavalry Charge (+5), Ember Burst (area), Mend (heal 12), Brace (counter first).</p>' +
    '<p><b>Keys:</b> arrows cursor · Enter confirm · Tab inspect next · Space wait · Esc cancel · H help.</p></div>',
    [['▶ Back to the battle', hideOverlay]]);
}

// ---------- input ----------
function tileFromEvent(e) {
  const r = canvas.getBoundingClientRect();
  return { x: Math.floor((e.clientX - r.left) / TILE), y: Math.floor((e.clientY - r.top) / TILE) };
}
canvas.addEventListener('click', e => { const t = tileFromEvent(e); if (t.x >= 0 && t.y >= 0 && t.x < COLS && t.y < ROWS) handleTile(t.x, t.y); });
canvas.addEventListener('mousemove', e => {
  const t = tileFromEvent(e);
  if (t.x < 0 || t.y < 0 || t.x >= COLS || t.y >= ROWS) return;
  state.hover = t; state.cursor = t;
  const unit = active();
  const tile = state.moveTiles && state.moveTiles.get(key(t.x, t.y));
  state.pathPreview = tile ? tile.path : null;
  const hovered = unitAt(state.units, t.x, t.y);
  const terrain = terrainAt(state.map, t.x, t.y);
  $('terrain-body').innerHTML = '<b>' + terrain.name + '</b> — ' + terrain.note +
    (tile ? '<br>Move cost to here: <b>' + tile.cost + '</b> of ' + (unit ? unit.mov : 0) : '');
  if (unit && unit.side === 'player' && hovered && hovered.side === 'enemy') showForecast(unit, hovered);
});
document.addEventListener('keydown', e => {
  if (e.key === 'h' || e.key === 'H') { showHelp(); return; }
  if (e.key === 'Escape') { state.abilityMode = null; hideOverlay(); renderPanels(); return; }
  if (e.key === ' ') { e.preventDefault(); if (!state.busy && active() && active().side === 'player') { logLine(active().name + ' waits.'); finishAction(); } return; }
  if (e.key === 'Tab') {
    e.preventDefault();
    const players = alive('player');
    const i = players.indexOf(state.selected);
    state.selected = players[(i + 1) % players.length]; renderPanels(); return;
  }
  const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (moves[e.key]) {
    e.preventDefault();
    state.cursor.x = Math.max(0, Math.min(COLS - 1, state.cursor.x + moves[e.key][0]));
    state.cursor.y = Math.max(0, Math.min(ROWS - 1, state.cursor.y + moves[e.key][1]));
    const tile = state.moveTiles && state.moveTiles.get(key(state.cursor.x, state.cursor.y));
    state.pathPreview = tile ? tile.path : null;
  }
  if (e.key === 'Enter') handleTile(state.cursor.x, state.cursor.y);
});
$('wait-btn').onclick = () => { if (!state.busy && active() && active().side === 'player' && !state.over) { logLine(active().name + ' waits and holds position.'); finishAction(); } };
$('undo-btn').onclick = () => {
  const unit = active();
  if (!unit || !state.moved || !state.undoPos || state.busy) return;
  unit.x = unit.px = state.undoPos.x; unit.y = unit.py = state.undoPos.y;
  state.moved = false; unit.movedTiles = 0; refreshOverlays(); renderPanels();
  logLine(unit.name + ' steps back. Move undone.');
};
$('help-btn').onclick = showHelp;
$('sound-btn').onclick = e => { e.target.textContent = toggleSound() ? '♪ Sound' : '♪ Muted'; };
$('restart-btn').onclick = () => { hideOverlay(); startMission(state.mission); };

// ---------- screenshot staging (?shot=cover|burst|victory|help) ----------
function stageShot(kind) {
  if (kind === 'cover') {
    startMission(0);
    const place = (name, x, y, hp) => { const u = state.units.find(v => v.name === name); u.x = u.px = x; u.y = u.py = y; if (hp) u.hp = hp; return u; };
    place('Sera', 4, 1); place('Wren', 3, 3); place('Bram', 4, 4); place('Tomas', 4, 5, 21);
    place('Ilya', 2, 5); place('Mira', 2, 4);
    place('Ghor', 6, 3, 14); place('Ulg', 6, 4, 27); place('Skarn', 6, 6); place('Vex', 9, 3); place('Nyx', 8, 5); place('Pell', 7, 7);
    state.round = 3; state.score = 250;
    state.order = initiativeOrder();
    const wren = state.units.find(u => u.name === 'Wren');
    state.order = [wren, ...state.order.filter(u => u !== wren)];
    state.turnIdx = 0;
    for (const u of state.units) u.done = ['Sera'].includes(u.name);
    state.log = ['Bram holds the ford — Ulg’s counter glances off the bridge stones.',
      'Wren draws on Ulg from the pines: blue = move, red corners = bow range 2–3.',
      'Tomas braced at the crossing. Mira keeps the banner mended.'];
    startTurn();
    showForecast(wren, state.units.find(u => u.name === 'Ulg'));
    state.pathPreview = [{ x: 3, y: 3 }, { x: 3, y: 2 }, { x: 4, y: 2 }];
    state.cursor = { x: 6, y: 4 };
  } else if (kind === 'burst') {
    startMission(1);
    const place = (name, x, y, hp) => { const u = state.units.find(v => v.name === name); u.x = u.px = x; u.y = u.py = y; if (hp) u.hp = hp; return u; };
    place('Sera', 4, 4); place('Wren', 3, 5); place('Bram', 5, 5, 22); place('Tomas', 6, 5);
    place('Ilya', 5, 6); place('Mira', 4, 7);
    place('Ulg', 5, 3, 19); place('Brakka', 6, 2, 38); place('Ghor', 4, 3, 12);
    place('Nyx', 8, 3); place('Vex', 9, 2); place('Skarn', 3, 3); place('Rook', 2, 2);
    state.round = 4; state.score = 720;
    const ilya = state.units.find(u => u.name === 'Ilya');
    state.order = [ilya, ...initiativeOrder().filter(u => u !== ilya)];
    state.turnIdx = 0;
    state.blast = { x: 5, y: 3 };
    state.floaters = [{ x: 5, y: 3, text: '-7 ✦', color: '#f0abfc', rise: 14 },
                      { x: 4, y: 3, text: '-7 ✦', color: '#f0abfc', rise: 20 },
                      { x: 6, y: 2, text: 'BOSS', color: '#ffd34d', rise: 8 }];
    state.log = ['Ilya’s Ember Burst scorches Ulg and Ghor for 7 — area magic breaks the fort assault.',
      'Brakka must fall to end Mission 2. Bram holds the fort (+3 DEF, heals each round).',
      'Sera charged 4 tiles last round: +5 damage.'];
    startTurn();
    showForecast(ilya, state.units.find(u => u.name === 'Ulg'));
    state.cursor = { x: 5, y: 3 };
  } else if (kind === 'victory') {
    startMission(0);
    const place = (name, x, y, hp) => { const u = state.units.find(v => v.name === name); u.x = u.px = x; u.y = u.py = y; if (hp) u.hp = hp; return u; };
    place('Sera', 7, 3); place('Wren', 6, 2); place('Bram', 6, 4, 18); place('Tomas', 7, 5);
    place('Ilya', 5, 5); place('Mira', 5, 3);
    for (const u of alive('enemy')) u.hp = 0;
    state.round = 6; state.score = 850;
    state.order = initiativeOrder(); state.turnIdx = 0;
    state.log = ['The last raider falls at the ford. The village bells ring.'];
    renderPanels(); checkEnd();
  } else if (kind === 'dawn') {
    startMission(2);
    const place = (name, x, y, hp) => { const u = state.units.find(v => v.name === name); u.x = u.px = x; u.y = u.py = y; if (hp) u.hp = hp; return u; };
    place('Sera', 4, 4); place('Wren', 3, 5); place('Bram', 5, 5, 24); place('Tomas', 6, 5);
    place('Ilya', 8, 5); place('Mira', 5, 7);
    place('Brakka', 6, 2, 31); place('Ulg', 5, 3, 22); place('Ghor', 4, 3, 9);
    place('Skarn', 8, 3); place('Nyx', 8, 1); place('Vex', 2, 1); place('Rook', 9, 1); place('Pell', 7, 3);
    state.round = 5; state.score = 1180;
    const sera = state.units.find(u => u.name === 'Sera');
    sera.movedTiles = 4;
    state.order = [sera, ...initiativeOrder().filter(u => u !== sera)];
    state.turnIdx = 0;
    state.log = ['Sera charged across the shoals — +5 damage on Ghor, who is one strike from falling.',
      'Bram and Tomas hold the fort line. Ilya threatens the whole east flank.',
      'Final mission: drop Brakka and rout the host before the banner breaks.'];
    startTurn();
    sera.movedTiles = 4;
    showForecast(sera, state.units.find(u => u.name === 'Ghor'));
    state.cursor = { x: 4, y: 3 };
  }
}

// ---------- render loop ----------
function frame(time) {
  drawTerrain(ctx, state.map, time);
  drawOverlays(ctx, state, time);
  const sorted = alive().sort((a, b) => a.py - b.py);
  for (const unit of sorted) drawUnit(ctx, unit, time, unit === active() && !state.over, unit === state.selected);
  drawBlast(ctx, state.blast, time);
  for (const f of state.floaters) f.rise += 0.55;
  state.floaters = state.floaters.filter(f => f.rise < 56);
  drawFloaters(ctx, state.floaters);
  requestAnimationFrame(frame);
}
const shot = params.get('shot');
if (shot) stageShot(shot);
else {
  startMission(0);
  showOverlay('⚑ BANNERFALL',
    '<p><b>Tactics of the Ninth Ford</b> — a complete turn-based tactics campaign in your browser.</p>' +
    '<p>6 banner classes · initiative turn order · terrain that changes the plan · ' +
    'damage forecasts · abilities that combine · 3 missions · an AI that hunts your wounded.</p>' +
    '<p>' + MISSIONS[0].intro + '</p>',
    [['▶ Begin Mission 1', hideOverlay], ['? How to play', showHelp]]);
}
requestAnimationFrame(frame);

// Danger overlay (key D): every tile any living raider could strike next turn,
// so positioning against the whole enemy force is one glance, not guesswork.
function enemyThreatTiles() {
  const threatened = new Map();
  for (const foe of alive('enemy')) {
    for (const tile of rangeTiles(foe)) threatened.set(key(tile.x, tile.y), tile);
  }
  return [...threatened.values()];
}
document.addEventListener('keydown', e => {
  if (e.key !== 'd' && e.key !== 'D') return;
  if (state.rangeOverlay && state.threatShown) {
    state.threatShown = false;
    refreshOverlays();
    toast('Danger overlay off', 900);
  } else {
    state.threatShown = true;
    state.rangeOverlay = enemyThreatTiles();
    toast('☠ Red corners: tiles raiders can strike', 1400);
    logLine('Danger overlay: red corners mark every tile a raider can hit. Park fragile units outside them.');
  }
  renderPanels();
});
