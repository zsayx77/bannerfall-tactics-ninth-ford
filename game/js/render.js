// render.js — canvas painting: terrain, unit silhouettes, range overlays.
import { TILE, COLS, ROWS, TERRAIN, key } from './terrain.js';
import { CLASSES } from './units.js';

function seeded(x, y, n) { let h = (x * 374761393 + y * 668265263 + n * 974634) >>> 0; h = (h ^ (h >> 13)) * 1274126177 >>> 0; return ((h ^ (h >> 16)) % 1000) / 1000; }

export function drawTerrain(ctx, map, time) {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const t = TERRAIN[map[y][x]] || TERRAIN['.'];
    const px = x * TILE, py = y * TILE;
    ctx.fillStyle = (x + y) % 2 ? t.color : t.dark;
    ctx.fillRect(px, py, TILE, TILE);
    // speckles so the meadow never looks flat
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    for (let i = 0; i < 3; i++) ctx.fillRect(px + seeded(x, y, i) * 62 + 4, py + seeded(y, x, i + 7) * 62 + 4, 3, 3);
    const kind = map[y][x];
    if (kind === 'F') drawPines(ctx, px, py, x, y);
    else if (kind === 'H') drawHill(ctx, px, py);
    else if (kind === 'R') drawRiver(ctx, px, py, time, x, y);
    else if (kind === '=') drawBridge(ctx, px, py);
    else if (kind === 'T') drawFort(ctx, px, py);
    else if (kind === 'V') drawVillage(ctx, px, py);
    else if (kind === 'S') drawShoal(ctx, px, py, x, y);
    ctx.strokeStyle = 'rgba(20,30,18,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  }
}
function drawPines(ctx, px, py, x, y) {
  for (const [ox, oy, s] of [[18, 44, 1], [38, 30, 1.25], [54, 48, 0.9]]) {
    const cx = px + ox + seeded(x, y, ox) * 6 - 3, base = py + oy + 14;
    ctx.fillStyle = '#5b4028'; ctx.fillRect(cx - 2, base - 8, 4, 8);
    ctx.fillStyle = '#1e4d2e';
    for (let i = 0; i < 3; i++) {
      const w = (15 - i * 3.5) * s, top = base - 12 - i * 11 * s;
      ctx.beginPath(); ctx.moveTo(cx - w, top + 13 * s); ctx.lineTo(cx, top); ctx.lineTo(cx + w, top + 13 * s); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(190,242,200,0.5)';
    ctx.beginPath(); ctx.arc(cx, base - 38 * s, 2.2, 0, 7); ctx.fill();
  }
}
function drawHill(ctx, px, py) {
  ctx.fillStyle = '#8a744c';
  ctx.beginPath(); ctx.moveTo(px + 6, py + 58); ctx.lineTo(px + 36, py + 16); ctx.lineTo(px + 66, py + 58); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c9b183';
  ctx.beginPath(); ctx.moveTo(px + 24, py + 58); ctx.lineTo(px + 36, py + 16); ctx.lineTo(px + 48, py + 58); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff7e0';
  ctx.beginPath(); ctx.moveTo(px + 30, py + 27); ctx.lineTo(px + 36, py + 16); ctx.lineTo(px + 42, py + 27); ctx.lineTo(px + 36, py + 31); ctx.closePath(); ctx.fill();
}
function drawRiver(ctx, px, py, time, x, y) {
  const g = ctx.createLinearGradient(px, py, px + TILE, py);
  g.addColorStop(0, '#2f6f96'); g.addColorStop(0.5, '#4b97c2'); g.addColorStop(1, '#2f6f96');
  ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(220,245,255,0.55)'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const wy = py + 14 + i * 22 + Math.sin(time / 500 + x + i) * 2;
    ctx.beginPath();
    for (let s = 0; s <= 4; s++) ctx.lineTo(px + 6 + s * 15, wy + Math.sin(s * 1.7 + time / 350 + y) * 3);
    ctx.stroke();
  }
}
function drawBridge(ctx, px, py) {
  ctx.fillStyle = '#3d7ea6'; ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = '#a67c52';
  for (let i = 0; i < 5; i++) ctx.fillRect(px + 4, py + 6 + i * 13, TILE - 8, 10);
  ctx.fillStyle = '#7c5a38';
  ctx.fillRect(px + 2, py + 2, 6, TILE - 4); ctx.fillRect(px + TILE - 8, py + 2, 6, TILE - 4);
}
function drawFort(ctx, px, py) {
  ctx.fillStyle = '#8d8271'; ctx.fillRect(px + 8, py + 22, 56, 40);
  ctx.fillStyle = '#6f6455';
  for (let i = 0; i < 4; i++) ctx.fillRect(px + 8 + i * 15, py + 12, 10, 12);
  ctx.fillStyle = '#4a4034'; ctx.fillRect(px + 30, py + 38, 13, 24);
  ctx.fillStyle = '#e8b64c'; ctx.fillRect(px + 34, py + 2, 2, 14);
  ctx.beginPath(); ctx.moveTo(px + 36, py + 2); ctx.lineTo(px + 52, py + 6); ctx.lineTo(px + 36, py + 11); ctx.closePath();
  ctx.fillStyle = '#0f766e'; ctx.fill();
}
function drawVillage(ctx, px, py) {
  ctx.fillStyle = '#e7d8b8'; ctx.fillRect(px + 14, py + 34, 30, 24);
  ctx.fillStyle = '#9a4a2f';
  ctx.beginPath(); ctx.moveTo(px + 10, py + 36); ctx.lineTo(px + 29, py + 18); ctx.lineTo(px + 48, py + 36); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5b4028'; ctx.fillRect(px + 25, py + 44, 8, 14);
  ctx.fillStyle = '#fde68a'; ctx.fillRect(px + 17, py + 40, 6, 6); ctx.fillRect(px + 36, py + 40, 6, 6);
  ctx.fillStyle = '#d9c9a3'; ctx.fillRect(px + 46, py + 44, 16, 14);
  ctx.fillStyle = '#7c3f2a';
  ctx.beginPath(); ctx.moveTo(px + 44, py + 45); ctx.lineTo(px + 54, py + 34); ctx.lineTo(px + 64, py + 45); ctx.closePath(); ctx.fill();
}
function drawShoal(ctx, px, py, x, y) {
  ctx.strokeStyle = 'rgba(146,110,52,0.6)'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.arc(px + 16 + seeded(x, y, i) * 40, py + 18 + i * 18, 8, 0.2, 2.6); ctx.stroke();
  }
}

// Blue movement tiles + red weapon-range outline: readable, never hiding units.
export function drawOverlays(ctx, state, time) {
  const pulse = 0.5 + Math.sin(time / 280) * 0.14;
  if (state.moveTiles) {
    ctx.fillStyle = `rgba(56,150,248,${pulse * 0.34})`;
    for (const t of state.moveTiles.values()) ctx.fillRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = 'rgba(147,210,255,0.9)'; ctx.lineWidth = 1.5;
    for (const t of state.moveTiles.values()) ctx.strokeRect(t.x * TILE + 2.5, t.y * TILE + 2.5, TILE - 5, TILE - 5);
  }
  if (state.rangeOverlay) {
    ctx.strokeStyle = 'rgba(248,80,80,0.95)'; ctx.lineWidth = 3;
    for (const t of state.rangeOverlay) {
      const px = t.x * TILE, py = t.y * TILE, c = 13;
      ctx.beginPath();
      ctx.moveTo(px + 3, py + 3 + c); ctx.lineTo(px + 3, py + 3); ctx.lineTo(px + 3 + c, py + 3);
      ctx.moveTo(px + TILE - 3 - c, py + 3); ctx.lineTo(px + TILE - 3, py + 3); ctx.lineTo(px + TILE - 3, py + 3 + c);
      ctx.moveTo(px + TILE - 3, py + TILE - 3 - c); ctx.lineTo(px + TILE - 3, py + TILE - 3); ctx.lineTo(px + TILE - 3 - c, py + TILE - 3);
      ctx.moveTo(px + 3 + c, py + TILE - 3); ctx.lineTo(px + 3, py + TILE - 3); ctx.lineTo(px + 3, py + TILE - 3 - c);
      ctx.stroke();
    }
  }
  if (state.pathPreview && state.pathPreview.length > 1) {
    ctx.strokeStyle = '#fff7cc'; ctx.lineWidth = 4; ctx.setLineDash([2, 7]); ctx.lineCap = 'round';
    ctx.beginPath();
    state.pathPreview.forEach((p, i) => {
      const cx = p.x * TILE + TILE / 2, cy = p.y * TILE + TILE / 2;
      i ? ctx.lineTo(cx, cy) : ctx.moveTo(cx, cy);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  if (state.cursor) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
    ctx.strokeRect(state.cursor.x * TILE + 1.5, state.cursor.y * TILE + 1.5, TILE - 3, TILE - 3);
  }
}

// Distinct silhouettes per class: shield, bow, horse, pointed hat, cross, spear.
export function drawUnit(ctx, unit, time, isActive, isSelected) {
  const cx = unit.px * TILE + TILE / 2, cy = unit.py * TILE + TILE / 2;
  const player = unit.side === 'player';
  const bob = isActive ? Math.sin(time / 220) * 2.5 : 0;
  // ground ring: teal banner vs raider red; gold when active
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 24, 9, 0, 0, 7);
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx, cy + 23, 23, 8.5, 0, 0, 7);
  ctx.strokeStyle = isActive ? '#ffd34d' : player ? '#2dd4bf' : '#f87171';
  ctx.lineWidth = isActive ? 4 : 3; ctx.stroke();
  if (isSelected) {
    ctx.beginPath(); ctx.ellipse(cx, cy + 23, 28, 11, 0, 0, 7);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2; ctx.stroke();
  }
  const body = player ? '#145e63' : '#7f1d2d';
  const trim = player ? '#e8b64c' : '#fca5a5';
  const skin = '#f2c79b';
  ctx.save(); ctx.translate(cx, cy + bob);
  if (unit.done && !isActive) ctx.globalAlpha = 0.55;
  if (unit.cls === 'cavalry') drawHorse(ctx, body, trim);
  // torso
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.moveTo(-11, 20); ctx.lineTo(-8, -4); ctx.lineTo(8, -4); ctx.lineTo(11, 20); ctx.closePath(); ctx.fill();
  ctx.fillStyle = trim; ctx.fillRect(-8, 8, 16, 3.5);
  // head + class headgear
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0, -13, 8.5, 0, 7); ctx.fill();
  drawHeadgear(ctx, unit.cls, player, trim);
  drawWeapon(ctx, unit.cls, trim);
  if (unit.boss) { ctx.fillStyle = '#ffd34d'; ctx.font = 'bold 15px Georgia'; ctx.textAlign = 'center'; ctx.fillText('♛', 0, -30); }
  ctx.restore();
  // name + HP bar always readable at a glance
  ctx.font = 'bold 11px Georgia'; ctx.textAlign = 'center';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.strokeText(unit.name, cx, cy - 30 + bob);
  ctx.fillStyle = '#fff'; ctx.fillText(unit.name, cx, cy - 30 + bob);
  const w = 44, frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(cx - w / 2 - 1, cy + 23, w + 2, 8);
  ctx.fillStyle = frac > 0.5 ? '#4ade80' : frac > 0.25 ? '#fbbf24' : '#ef4444';
  ctx.fillRect(cx - w / 2, cy + 24, w * frac, 6);
  ctx.font = 'bold 9.5px Georgia'; ctx.fillStyle = '#fff';
  ctx.fillText(unit.hp + '/' + unit.maxHp, cx, cy + 30.5);
  if (unit.guard) { ctx.font = '13px Georgia'; ctx.fillText('🛡', cx + 22, cy - 12); }
  if (unit.braced) { ctx.font = '13px Georgia'; ctx.fillText('⚓', cx + 22, cy - 12); }
}
function drawHorse(ctx, body, trim) {
  ctx.fillStyle = '#6b4a2f';
  ctx.beginPath(); ctx.ellipse(0, 16, 22, 10, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(14, 12); ctx.lineTo(27, -2); ctx.lineTo(33, 2); ctx.lineTo(22, 16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3f2a18';
  ctx.fillRect(-18, 20, 5, 12); ctx.fillRect(10, 20, 5, 12);
  ctx.beginPath(); ctx.moveTo(-21, 10); ctx.quadraticCurveTo(-30, 20, -25, 30); ctx.lineTo(-19, 22); ctx.closePath(); ctx.fill();
  ctx.fillStyle = trim; ctx.fillRect(-9, 4, 18, 6);
}
function drawHeadgear(ctx, cls, player, trim) {
  if (cls === 'knight' || cls === 'brute' || cls === 'warlord') {
    ctx.fillStyle = player ? '#cbd5e1' : '#57534e';
    ctx.beginPath(); ctx.arc(0, -14, 9.5, Math.PI, 0); ctx.fill(); ctx.fillRect(-9.5, -14, 19, 4);
    ctx.fillStyle = player ? '#0f766e' : '#dc2626'; ctx.fillRect(-2, -29, 4, 9);
  } else if (cls === 'mage' || cls === 'hexer') {
    ctx.fillStyle = player ? '#6d28d9' : '#86198f';
    ctx.beginPath(); ctx.moveTo(-11, -17); ctx.lineTo(3, -38); ctx.lineTo(11, -17); ctx.closePath(); ctx.fill();
    ctx.fillRect(-13, -19, 26, 4);
    ctx.fillStyle = '#fde68a'; ctx.font = '11px Georgia'; ctx.textAlign = 'center'; ctx.fillText('✦', 0, -22);
  } else if (cls === 'archer' || cls === 'bowman') {
    ctx.fillStyle = player ? '#166534' : '#7c2d12';
    ctx.beginPath(); ctx.arc(0, -15, 9.5, Math.PI, 0); ctx.fill();
    ctx.beginPath(); ctx.moveTo(6, -22); ctx.lineTo(17, -30); ctx.lineTo(9, -18); ctx.closePath(); ctx.fill();
  } else if (cls === 'cleric') {
    ctx.fillStyle = '#fdf6e3'; ctx.beginPath(); ctx.arc(0, -15, 10, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#e8b64c'; ctx.fillRect(-1.5, -27, 3, 9); ctx.fillRect(-4.5, -24, 9, 3);
  } else {
    ctx.fillStyle = trim; ctx.fillRect(-9, -21, 18, 4.5);
  }
}
function drawWeapon(ctx, cls, trim) {
  ctx.strokeStyle = '#e7e5e4'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  if (cls === 'archer' || cls === 'bowman') {
    ctx.strokeStyle = '#a67c52'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(17, 2, 16, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(22, -13); ctx.lineTo(22, 17); ctx.stroke();
    ctx.strokeStyle = '#e7e5e4'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(6, 2); ctx.lineTo(27, 2); ctx.stroke();
  } else if (cls === 'mage' || cls === 'hexer') {
    ctx.strokeStyle = '#7c5a38'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(14, 20); ctx.lineTo(18, -16); ctx.stroke();
    ctx.fillStyle = cls === 'mage' ? '#67e8f9' : '#f0abfc';
    ctx.beginPath(); ctx.arc(18, -20, 6, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(16, -22, 2, 0, 7); ctx.fill();
  } else if (cls === 'cleric') {
    ctx.strokeStyle = '#e8b64c'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(15, 20); ctx.lineTo(15, -14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -8); ctx.lineTo(22, -8); ctx.stroke();
  } else if (cls === 'spearman' || cls === 'raider') {
    ctx.strokeStyle = '#a67c52'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(15, 22); ctx.lineTo(19, -24); ctx.stroke();
    ctx.fillStyle = '#e7e5e4';
    ctx.beginPath(); ctx.moveTo(19, -33); ctx.lineTo(15, -22); ctx.lineTo(23, -22); ctx.closePath(); ctx.fill();
  } else {
    // sword + shield
    ctx.beginPath(); ctx.moveTo(13, 6); ctx.lineTo(24, -14); ctx.stroke();
    ctx.strokeStyle = trim; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(9, 1); ctx.lineTo(17, 9); ctx.stroke();
    ctx.fillStyle = cls === 'knight' ? '#0f766e' : '#991b1b';
    ctx.beginPath(); ctx.moveTo(-19, -6); ctx.lineTo(-7, -6); ctx.lineTo(-7, 8); ctx.quadraticCurveTo(-13, 17, -19, 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = trim; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = trim; ctx.font = 'bold 11px Georgia'; ctx.textAlign = 'center'; ctx.fillText('⚑', -13, 6);
  }
}
export function drawFloaters(ctx, floaters) {
  ctx.textAlign = 'center';
  for (const f of floaters) {
    ctx.font = 'bold 21px Georgia';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    const x = f.x * TILE + TILE / 2, y = f.y * TILE + 18 - f.rise;
    ctx.globalAlpha = Math.max(0, 1 - f.rise / 56);
    ctx.strokeText(f.text, x, y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, x, y);
    ctx.globalAlpha = 1;
  }
}
export function drawBlast(ctx, blast, time) {
  if (!blast) return;
  const cx = blast.x * TILE + TILE / 2, cy = blast.y * TILE + TILE / 2;
  const r = 26 + Math.sin(time / 90) * 5;
  const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r + 26);
  g.addColorStop(0, 'rgba(255,240,180,0.95)'); g.addColorStop(0.45, 'rgba(249,115,22,0.75)'); g.addColorStop(1, 'rgba(220,38,38,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r + 26, 0, 7); ctx.fill();
  ctx.font = '30px Georgia'; ctx.textAlign = 'center'; ctx.fillText('✦', cx, cy + 10);
}
export { key };
