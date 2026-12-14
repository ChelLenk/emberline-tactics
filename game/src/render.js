// Rendering: the board, terrain, distinct class silhouettes, range overlays
// that never hide the board, the initiative turn-order bar, forecast panel,
// combat log and end screens. Canvas 2D, no images.

import { VIEW, BOARD, PANEL_X, TERRAIN, MISSIONS } from "./config.js";
import { terrainChar, key } from "./board.js";

const INK = "#f2ead8";
const DIM = "#b9ac8f";
const GOLD = "#e8b34b";

export const tileCenter = (x, y) => ({
  x: BOARD.x + x * BOARD.tile + BOARD.tile / 2,
  y: BOARD.y + y * BOARD.tile + BOARD.tile / 2,
});

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size = 15, color = INK, align = "left", weight = 600) {
  ctx.font = weight + " " + size + "px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxW, size = 14, color = DIM, lh = 18) {
  ctx.font = "600 " + size + "px Georgia, serif";
  const words = str.split(" ");
  let line = "", yy = y;
  for (const w of words) {
    if (ctx.measureText(line + " " + w).width > maxW && line) {
      text(ctx, line, x, yy, size, color); line = w; yy += lh;
    } else line = line ? line + " " + w : w;
  }
  if (line) text(ctx, line, x, yy, size, color);
  return yy;
}

// --- Terrain ---------------------------------------------------------------
function drawTerrain(ctx, state, time) {
  for (let y = 0; y < BOARD.rows; y++) {
    for (let x = 0; x < BOARD.cols; x++) {
      const ch = terrainChar(state.rows, x, y);
      const t = TERRAIN[ch];
      const px = BOARD.x + x * BOARD.tile, py = BOARD.y + y * BOARD.tile;
      ctx.fillStyle = (x + y) % 2 ? t.color : shade(t.color, 8);
      ctx.fillRect(px, py, BOARD.tile, BOARD.tile);
      ctx.strokeStyle = "rgba(0,0,0,0.28)";
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, BOARD.tile - 1, BOARD.tile - 1);
      const c = tileCenter(x, y);
      if (ch === ".") {
        // Deterministic grass tufts, stones and ember motes so plain tiles
        // read as a lived-in battlefield, not flat colour.
        const seed = (x * 37 + y * 91) % 13;
        ctx.strokeStyle = "rgba(140,190,110,0.55)"; ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const gx = px + 12 + ((seed * 17 + i * 19) % 40), gy = py + 46 - ((seed * 11 + i * 13) % 26);
          ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 9);
          ctx.moveTo(gx + 4, gy); ctx.lineTo(gx + 6, gy - 11); ctx.stroke();
        }
        if (seed % 4 === 0) {
          ctx.fillStyle = "rgba(190,185,170,0.5)";
          ctx.beginPath(); ctx.ellipse(px + 18 + seed * 3, py + 20 + seed * 2, 6, 4, 0.4, 0, Math.PI * 2); ctx.fill();
        }
        if (seed % 5 === 0) {
          ctx.fillStyle = "rgba(255,150,60,0.8)";
          ctx.beginPath(); ctx.arc(px + 44, py + 16 + (seed % 3) * 6, 2, 0, Math.PI * 2); ctx.fill();
        }
      }
      if (ch === "F") drawTree(ctx, c.x - 12, c.y + 8, 0.9), drawTree(ctx, c.x + 13, c.y + 12, 0.7), drawTree(ctx, c.x + 2, c.y - 6, 0.8);
      if (ch === "H") {
        ctx.fillStyle = "rgba(0,0,0,0.22)";
        ctx.beginPath(); ctx.moveTo(px + 8, py + 52); ctx.lineTo(c.x, py + 12); ctx.lineTo(px + 56, py + 52); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#e8dcc0";
        ctx.beginPath(); ctx.moveTo(c.x - 8, py + 24); ctx.lineTo(c.x, py + 12); ctx.lineTo(c.x + 8, py + 24); ctx.lineTo(c.x + 3, py + 21); ctx.lineTo(c.x - 3, py + 25); ctx.closePath(); ctx.fill();
      }
      if (ch === "~") {
        ctx.strokeStyle = "rgba(180,220,255,0.5)"; ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const wy = py + 16 + i * 16 + Math.sin(time / 600 + x + i) * 2;
          ctx.beginPath(); ctx.moveTo(px + 8, wy);
          ctx.quadraticCurveTo(px + 22, wy - 5, px + 36, wy);
          ctx.quadraticCurveTo(px + 48, wy + 5, px + 56, wy); ctx.stroke();
        }
      }
      if (ch === "B") {
        ctx.fillStyle = "#8a6a40"; ctx.fillRect(px, py + 10, BOARD.tile, 44);
        ctx.strokeStyle = "rgba(0,0,0,0.35)";
        for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(px + i * 11, py + 10); ctx.lineTo(px + i * 11, py + 54); ctx.stroke(); }
        ctx.fillStyle = "#5c4426"; ctx.fillRect(px, py + 8, BOARD.tile, 5); ctx.fillRect(px, py + 51, BOARD.tile, 5);
      }
      if (ch === "#") {
        ctx.fillStyle = "#6a6b74"; ctx.fillRect(px + 6, py + 14, 52, 40);
        ctx.fillStyle = "#7d7e88"; ctx.fillRect(px + 6, py + 14, 52, 10);
        ctx.strokeStyle = "rgba(0,0,0,0.4)";
        ctx.strokeRect(px + 6.5, py + 14.5, 51, 39);
        ctx.beginPath(); ctx.moveTo(px + 6, py + 34); ctx.lineTo(px + 58, py + 34);
        ctx.moveTo(px + 24, py + 14); ctx.lineTo(px + 24, py + 34); ctx.moveTo(px + 42, py + 34); ctx.lineTo(px + 42, py + 54); ctx.stroke();
      }
      if (ch === "S") {
        ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(c.x, c.y, 17, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = GOLD;
        ctx.beginPath(); ctx.moveTo(c.x, c.y - 13); ctx.lineTo(c.x + 4, c.y - 3); ctx.lineTo(c.x + 13, c.y);
        ctx.lineTo(c.x + 4, c.y + 3); ctx.lineTo(c.x, c.y + 13); ctx.lineTo(c.x - 4, c.y + 3);
        ctx.lineTo(c.x - 13, c.y); ctx.lineTo(c.x - 4, c.y - 3); ctx.closePath(); ctx.fill();
      }
    }
  }
  ctx.strokeStyle = "#0e0c08"; ctx.lineWidth = 3;
  ctx.strokeRect(BOARD.x - 1.5, BOARD.y - 1.5, BOARD.cols * BOARD.tile + 3, BOARD.rows * BOARD.tile + 3);
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, (n >> 16) + amt));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 255) + amt));
  const b = Math.min(255, Math.max(0, (n & 255) + amt));
  return "rgb(" + r + "," + g + "," + b + ")";
}

function drawTree(ctx, x, y, s) {
  ctx.fillStyle = "#4a3520";
  ctx.fillRect(x - 2 * s, y - 6 * s, 4 * s, 8 * s);
  ctx.fillStyle = "#1e4630";
  ctx.beginPath(); ctx.moveTo(x, y - 30 * s); ctx.lineTo(x + 13 * s, y - 4 * s); ctx.lineTo(x - 13 * s, y - 4 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#2a5c3e";
  ctx.beginPath(); ctx.moveTo(x, y - 34 * s); ctx.lineTo(x + 9 * s, y - 14 * s); ctx.lineTo(x - 9 * s, y - 14 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(232,106,60,0.85)";
  ctx.beginPath(); ctx.arc(x + 5 * s, y - 16 * s, 2.2 * s, 0, Math.PI * 2); ctx.fill();
}

// --- Unit silhouettes: one readable shape per class -------------------------
export function drawUnitArt(ctx, classId, color, dark, cx, cy, s = 1, flip = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(flip * s, s);
  ctx.lineJoin = "round";
  const body = (w, h, col) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-w, 16); ctx.quadraticCurveTo(-w, -h, 0, -h - 4);
    ctx.quadraticCurveTo(w, -h, w, 16); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.45)"; ctx.lineWidth = 2; ctx.stroke();
  };
  const head = (y = -16, r = 7, skin = "#e8c39a") => {
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.4)"; ctx.lineWidth = 1.5; ctx.stroke();
  };
  if (classId === "blade") {
    body(11, 8, color); head();
    ctx.fillStyle = dark; ctx.fillRect(-7, -24, 14, 5); // helm band
    ctx.fillStyle = "#cfd6dd"; // sword up
    ctx.beginPath(); ctx.moveTo(13, 8); ctx.lineTo(24, -20); ctx.lineTo(27, -18); ctx.lineTo(17, 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = dark; // shield
    ctx.beginPath(); ctx.moveTo(-20, -8); ctx.lineTo(-9, -12); ctx.lineTo(-9, 6); ctx.quadraticCurveTo(-14, 15, -20, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(-14.5, -1, 3, 0, Math.PI * 2); ctx.fill();
  } else if (classId === "lancer") {
    body(10, 8, color); head();
    ctx.strokeStyle = "#8a6a40"; ctx.lineWidth = 4; // long pike diagonal
    ctx.beginPath(); ctx.moveTo(-16, 16); ctx.lineTo(26, -26); ctx.stroke();
    ctx.fillStyle = "#cfd6dd";
    ctx.beginPath(); ctx.moveTo(26, -26); ctx.lineTo(33, -32); ctx.lineTo(30, -20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = color; // pennant
    ctx.beginPath(); ctx.moveTo(18, -18); ctx.lineTo(30, -14); ctx.lineTo(19, -9); ctx.closePath(); ctx.fill();
  } else if (classId === "archer") {
    body(10, 8, color); head();
    ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, -19, 8, Math.PI, 0); ctx.fill(); // hood
    ctx.strokeStyle = "#8a6a40"; ctx.lineWidth = 4; // bow arc
    ctx.beginPath(); ctx.arc(14, -2, 17, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(19, -18); ctx.lineTo(10, -2); ctx.lineTo(19, 14); ctx.stroke();
    ctx.strokeStyle = "#e8dcc0"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(2, -2); ctx.lineTo(26, -2); ctx.stroke();
  } else if (classId === "ember") {
    body(12, 10, color); head(-17);
    ctx.fillStyle = dark; // pointed hat
    ctx.beginPath(); ctx.moveTo(-11, -20); ctx.lineTo(4, -38); ctx.lineTo(11, -20); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#5c4426"; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(15, 16); ctx.lineTo(19, -18); ctx.stroke();
    ctx.fillStyle = "#ffb03c"; // flame orb
    ctx.beginPath(); ctx.moveTo(19, -34); ctx.quadraticCurveTo(28, -22, 19, -15);
    ctx.quadraticCurveTo(10, -22, 19, -34); ctx.fill();
    ctx.fillStyle = "#fff0b0"; ctx.beginPath(); ctx.arc(19, -21, 3.5, 0, Math.PI * 2); ctx.fill();
  } else if (classId === "mender") {
    body(11, 9, color); head();
    ctx.fillStyle = GOLD; ctx.fillRect(-8, -26, 16, 4); // circlet
    ctx.strokeStyle = "#8a6a40"; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(15, 16); ctx.lineTo(15, -20); ctx.stroke();
    ctx.fillStyle = GOLD; // bell + cross
    ctx.beginPath(); ctx.arc(15, -23, 6, Math.PI, 0); ctx.fill(); ctx.fillRect(9, -23, 12, 3);
    ctx.fillRect(-3, -8, 6, 16); ctx.fillRect(-8, -3, 16, 6);
  } else if (classId === "husk") {
    body(12, 6, color);
    ctx.fillStyle = "#d8d2c4"; ctx.beginPath(); ctx.arc(2, -13, 8, 0, Math.PI * 2); ctx.fill(); // skull
    ctx.fillStyle = "#1a1620";
    ctx.beginPath(); ctx.arc(-1, -14, 2.4, 0, Math.PI * 2); ctx.arc(6, -14, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#d8d2c4"; ctx.lineWidth = 3; // claws
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(sx * 12, 2 + i * 4); ctx.lineTo(sx * (21 + i * 2), 8 + i * 4); ctx.stroke();
    }
  } else if (classId === "spitter") {
    ctx.fillStyle = color; // bulbous body
    ctx.beginPath(); ctx.ellipse(0, 2, 16, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.45)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = dark; ctx.beginPath(); ctx.ellipse(0, 8, 10, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e8f0b0"; // eyes on stalks
    for (const sx of [-8, 8]) {
      ctx.strokeStyle = dark; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(sx, -10); ctx.lineTo(sx * 1.4, -22); ctx.stroke();
      ctx.beginPath(); ctx.arc(sx * 1.4, -24, 4.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#2c3a14"; ctx.beginPath(); ctx.ellipse(0, -4, 6, 4, 0, 0, Math.PI * 2); ctx.fill(); // mouth
  } else if (classId === "brute") {
    body(17, 12, color);
    ctx.fillStyle = "#c99a76"; ctx.beginPath(); ctx.arc(0, -17, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#e8dcc0"; ctx.lineWidth = 5; // horns
    ctx.beginPath(); ctx.arc(-13, -20, 8, 2.6, 4.4); ctx.stroke();
    ctx.beginPath(); ctx.arc(13, -20, 8, -1.3, 0.5); ctx.stroke();
    ctx.fillStyle = dark; ctx.fillRect(-17, -6, 34, 7); // chest strap
    ctx.strokeStyle = "#5c4426"; ctx.lineWidth = 5; // maul
    ctx.beginPath(); ctx.moveTo(16, 14); ctx.lineTo(27, -12); ctx.stroke();
    ctx.fillStyle = "#6a6b74"; ctx.fillRect(18, -26, 18, 15);
    ctx.strokeStyle = "rgba(0,0,0,0.4)"; ctx.lineWidth = 2; ctx.strokeRect(18, -26, 18, 15);
  } else if (classId === "shade") {
    ctx.fillStyle = color; // hooded cloak, pointed
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.quadraticCurveTo(15, -14, 12, 17);
    ctx.lineTo(4, 11); ctx.lineTo(-2, 17); ctx.lineTo(-9, 11); ctx.lineTo(-13, 17);
    ctx.quadraticCurveTo(-14, -16, 0, -34); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.45)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#14101e"; ctx.beginPath(); ctx.ellipse(0, -17, 7, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#b8a8ff";
    ctx.beginPath(); ctx.arc(-3, -18, 1.8, 0, Math.PI * 2); ctx.arc(3, -18, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#cfd6dd"; // glass knife
    ctx.beginPath(); ctx.moveTo(13, 4); ctx.lineTo(27, -6); ctx.lineTo(15, 10); ctx.closePath(); ctx.fill();
  } else if (classId === "hexer") {
    body(11, 9, color); head(-16, 7, "#d8b8c8");
    ctx.fillStyle = dark; // crescent hat
    ctx.beginPath(); ctx.arc(0, -24, 12, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(0, -30); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ff8fc0"; ctx.beginPath(); ctx.arc(17, -14, 7, 0, Math.PI * 2); ctx.fill(); // orb
    ctx.fillStyle = "#ffd8ea"; ctx.beginPath(); ctx.arc(15, -17, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(8, 6); ctx.lineTo(14, -8); ctx.stroke();
  } else if (classId === "warden") {
    // A walking bell: flared bronze body, clapper, ember core.
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-8, -26); ctx.quadraticCurveTo(-14, -6, -19, 14);
    ctx.lineTo(19, 14); ctx.quadraticCurveTo(14, -6, 8, -26);
    ctx.quadraticCurveTo(0, -32, -8, -26); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = dark; ctx.fillRect(-19, 10, 38, 6);
    ctx.fillStyle = "#5c4426"; ctx.fillRect(-3, -38, 6, 9);
    ctx.beginPath(); ctx.arc(0, -39, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#2c1c08"; // dark mouth of the bell
    ctx.beginPath(); ctx.ellipse(0, -2, 8, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffb03c"; // ember clapper-eye
    ctx.beginPath(); ctx.arc(0, -2, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff0b0"; ctx.beginPath(); ctx.arc(-1.5, -4, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 4; // tolling arm + hammer
    ctx.beginPath(); ctx.moveTo(15, 2); ctx.lineTo(28, -14); ctx.stroke();
    ctx.fillStyle = "#6a6b74"; ctx.fillRect(23, -24, 13, 11);
    ctx.strokeStyle = "rgba(0,0,0,0.4)"; ctx.lineWidth = 1.5; ctx.strokeRect(23, -24, 13, 11);
  }
  ctx.restore();
}

function drawUnits(ctx, state, ui, time) {
  const sorted = [...state.units].filter((u) => u.hp > 0).sort((a, b) => a.y - b.y);
  for (const u of sorted) {
    const px = u.px ?? tileCenter(u.x, u.y).x;
    const py = u.py ?? tileCenter(u.x, u.y).y;
    const bob = state.activeId === u.id ? Math.sin(time / 220) * 2.5 : 0;
    // team ring + shadow
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath(); ctx.ellipse(px, py + 20, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = u.team === "player" ? "#57c8ff" : "#ff5a4e";
    ctx.lineWidth = state.activeId === u.id ? 4 : 2.5;
    ctx.beginPath(); ctx.ellipse(px, py + 20, 21, 7, 0, 0, Math.PI * 2); ctx.stroke();
    if (u.acted && state.activeId !== u.id) ctx.globalAlpha = 0.55;
    if (u.flash > 0) {
      ctx.fillStyle = "rgba(255,80,60," + Math.min(0.55, u.flash) + ")";
      ctx.beginPath(); ctx.arc(px, py, 27, 0, Math.PI * 2); ctx.fill();
    }
    drawUnitArt(ctx, u.classId, u.cls.color, u.cls.dark, px, py + bob, 1, u.team === "player" ? 1 : -1);
    ctx.globalAlpha = 1;
    // name + HP bar
    text(ctx, u.name, px, py - 40 + bob, 12, u.team === "player" ? "#cfeaff" : "#ffc9c2", "center", 700);
    const w = 44, frac = Math.max(0, u.hp / u.cls.hp);
    ctx.fillStyle = "rgba(0,0,0,0.65)"; ctx.fillRect(px - w / 2 - 1, py + 27, w + 2, 8);
    ctx.fillStyle = frac > 0.5 ? "#69d66f" : frac > 0.25 ? "#e8b34b" : "#ff5a4e";
    ctx.fillRect(px - w / 2, py + 28, w * frac, 6);
    if (u.ward > 0) { ctx.fillStyle = "#9ad6ff"; ctx.fillRect(px - w / 2, py + 28, Math.min(w, u.ward * 3), 3); }
    text(ctx, u.hp + "", px + w / 2 + 4, py + 35, 11, INK, "left", 700);
    if (u.burn > 0) text(ctx, "BURN", px - w / 2, py + 47, 10, "#ffb03c", "left", 800);
    if (u.cooldown > 0 && u.team === "player") text(ctx, "CD " + u.cooldown, px + 8, py + 47, 10, DIM, "left", 700);
  }
}

// --- Overlays ---------------------------------------------------------------
function drawOverlays(ctx, state, ui, time) {
  const tileRect = (x, y, fill, stroke) => {
    const px = BOARD.x + x * BOARD.tile, py = BOARD.y + y * BOARD.tile;
    if (fill) { ctx.fillStyle = fill; ctx.fillRect(px + 2, py + 2, BOARD.tile - 4, BOARD.tile - 4); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2.5; ctx.strokeRect(px + 2.5, py + 2.5, BOARD.tile - 5, BOARD.tile - 5); }
  };
  if (ui.moveTiles) {
    for (const node of ui.moveTiles.values()) {
      const c = tileCenter(node.x, node.y);
      ctx.fillStyle = "rgba(87,200,255,0.20)";
      ctx.fillRect(BOARD.x + node.x * BOARD.tile + 2, BOARD.y + node.y * BOARD.tile + 2, BOARD.tile - 4, BOARD.tile - 4);
      ctx.fillStyle = "rgba(160,225,255,0.95)";
      ctx.beginPath(); ctx.arc(c.x, c.y + 22, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (ui.pathPreview && ui.pathPreview.length > 1) {
    ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 3; ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ui.pathPreview.forEach((p, i) => {
      const c = tileCenter(p.x, p.y);
      if (i === 0) ctx.moveTo(c.x, c.y + 22); else ctx.lineTo(c.x, c.y + 22);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  if (ui.targetTiles) {
    for (const t of ui.targetTiles) tileRect(t.x, t.y, "rgba(255,70,50,0.16)", "rgba(255,90,70,0.95)");
  }
  if (ui.abilityPreview) {
    for (const t of ui.abilityPreview) tileRect(t.x, t.y, "rgba(255,176,60,0.30)", "#ffb03c");
  }
  if (ui.cursor) {
    const px = BOARD.x + ui.cursor.x * BOARD.tile, py = BOARD.y + ui.cursor.y * BOARD.tile;
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5;
    const L = 14;
    for (const [cx, cy, dx, dy] of [[px, py, 1, 1], [px + 64, py, -1, 1], [px, py + 64, 1, -1], [px + 64, py + 64, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(cx + dx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * L); ctx.stroke();
    }
  }
  const active = state.units.find((u) => u.id === state.activeId && u.hp > 0);
  if (active) {
    const c = tileCenter(active.x, active.y);
    const pulse = 3 + Math.sin(time / 200) * 1.5;
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
    ctx.strokeRect(BOARD.x + active.x * BOARD.tile + pulse, BOARD.y + active.y * BOARD.tile + pulse,
      BOARD.tile - pulse * 2, BOARD.tile - pulse * 2);
  }
}

// --- Side panel -------------------------------------------------------------
function drawPanel(ctx, state, ui) {
  const x = PANEL_X, w = VIEW.w - PANEL_X - 24;
  ctx.fillStyle = "rgba(24,20,14,0.92)";
  rr(ctx, x - 12, 92, w + 24, 540, 12); ctx.fill();
  ctx.strokeStyle = "rgba(232,179,75,0.4)"; ctx.lineWidth = 1.5; ctx.stroke();

  // Turn order: initiative queue, active first.
  text(ctx, "TURN ORDER  ·  Round " + state.round, x, 122, 15, GOLD, "left", 800);
  const queue = state.queue.map((id) => state.units.find((u) => u.id === id)).filter((u) => u && u.hp > 0);
  const ordered = [...queue.slice(state.turnIdx), ...queue.slice(0, state.turnIdx)];
  ordered.slice(0, 9).forEach((u, i) => {
    const cx = x + 26 + i * 52, cy = 156;
    const isActive = u.id === state.activeId;
    ctx.fillStyle = isActive ? "rgba(232,179,75,0.30)" : "rgba(255,255,255,0.06)";
    rr(ctx, cx - 24, cy - 26, 48, 56, 8); ctx.fill();
    ctx.strokeStyle = isActive ? GOLD : u.team === "player" ? "rgba(87,200,255,0.6)" : "rgba(255,90,78,0.6)";
    ctx.lineWidth = isActive ? 3 : 1.5; ctx.stroke();
    if (u.acted && !isActive) ctx.globalAlpha = 0.45;
    drawUnitArt(ctx, u.classId, u.cls.color, u.cls.dark, cx, cy + 2, 0.62, u.team === "player" ? 1 : -1);
    ctx.globalAlpha = 1;
    text(ctx, u.name.slice(0, 6), cx, cy + 42, 10.5, isActive ? GOLD : DIM, "center", 700);
  });

  // Selected / active unit card.
  const sel = state.units.find((u) => u.id === (ui.selectedId || state.activeId)) ||
    state.units.find((u) => u.hp > 0);
  let y = 226;
  if (sel) {
    ctx.fillStyle = "rgba(255,255,255,0.05)";
    rr(ctx, x, y - 18, w, 104, 10); ctx.fill();
    drawUnitArt(ctx, sel.classId, sel.cls.color, sel.cls.dark, x + 36, y + 34, 1.05, sel.team === "player" ? 1 : -1);
    text(ctx, sel.name + " — " + sel.cls.name, x + 74, y + 6, 20, INK, "left", 800);
    text(ctx, sel.cls.weapon + "  ·  " + (sel.team === "player" ? "Your squad" : "Enemy"), x + 74, y + 26, 13, DIM);
    const stats = "HP " + sel.hp + "/" + sel.cls.hp + (sel.ward ? " (+" + sel.ward + " ward)" : "") +
      "   ATK " + sel.cls.atk + "   DEF " + sel.cls.def + "   MOVE " + sel.cls.move +
      "   RANGE " + sel.cls.range[0] + (sel.cls.range[1] > sel.cls.range[0] ? "-" + sel.cls.range[1] : "");
    text(ctx, stats, x + 74, y + 48, 14.5, "#ffe9b8", "left", 700);
    const terr = TERRAIN[terrainChar(state.rows, sel.x, sel.y)];
    text(ctx, "On " + terr.name + (terr.def ? " (+" + terr.def + " def, +" + terr.evade + "% evade)" : "") +
      (terr.atk ? " (+" + terr.atk + " atk)" : "") + (terr.heal ? " (heals " + terr.heal + "/turn)" : ""),
      x + 74, y + 68, 13, "#a8d8a8");
    text(ctx, "✦ " + sel.cls.ability.name + (sel.cooldown > 0 ? " (ready in " + sel.cooldown + ")" : " — READY") +
      ": " + sel.cls.ability.desc, x + 14, y + 84, 12.5, "#ffb03c");
    y += 104;
  }

  // Forecast box: damage preview before committing (criterion: feel).
  if (ui.forecast) {
    const { attacker, defender, f, label } = ui.forecast;
    ctx.fillStyle = "rgba(120,40,24,0.35)";
    rr(ctx, x, y + 2, w, 98, 10); ctx.fill();
    ctx.strokeStyle = "rgba(255,120,80,0.7)"; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, (label || "FORECAST") + ":  " + attacker.name + " → " + defender.name, x + 14, y + 26, 16, "#ffd8c8", "left", 800);
    text(ctx, f.dmg + " damage · " + f.hit + "% hit · " + f.crit + "% crit" +
      (f.lethal ? " · LETHAL" : " · leaves " + Math.max(0, defender.hp + defender.ward - f.dmg) + " HP"),
      x + 14, y + 50, 16, INK, "left", 700);
    const sub = (f.reasons.length ? f.reasons.join(" · ") : "no terrain or flank modifiers") +
      (f.counter ? "  |  Counter: " + f.counter.dmg + " dmg, " + f.counter.hit + "% hit" : "  |  No counter");
    wrap(ctx, sub, x + 14, y + 72, w - 28, 12.5, DIM, 16);
    y += 108;
  } else if (ui.hint) {
    y = wrap(ctx, ui.hint, x + 2, y + 24, w - 4, 14.5, "#ffe9b8", 20) + 8;
  }

  // Buttons (built by main, drawn here).
  for (const b of ui.buttons || []) {
    ctx.fillStyle = b.enabled ? (b.hot ? "#8a6420" : "rgba(232,179,75,0.16)") : "rgba(255,255,255,0.04)";
    rr(ctx, b.x, b.y, b.w, b.h, 9); ctx.fill();
    ctx.strokeStyle = b.enabled ? GOLD : "rgba(255,255,255,0.15)";
    ctx.lineWidth = b.hot ? 2.5 : 1.5; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 6, 15, b.enabled ? INK : "#6a6250", "center", 800);
  }

  // Combat log.
  const logY = 532;
  text(ctx, "BATTLE LOG", x, logY, 13, GOLD, "left", 800);
  state.log.slice(-5).forEach((line, i) => {
    text(ctx, "· " + line, x, logY + 20 + i * 18, 13, i === Math.min(4, state.log.length - 1) ? INK : DIM);
  });
}

function drawHeader(ctx, state, ui) {
  ctx.fillStyle = "rgba(16,13,9,0.95)";
  ctx.fillRect(0, 0, VIEW.w, 88);
  ctx.fillStyle = GOLD; ctx.fillRect(0, 88, VIEW.w, 2);
  text(ctx, "EMBERLINE TACTICS", 34, 40, 30, GOLD, "left", 800);
  text(ctx, state.mission.name + "   ·   Round " + state.round, 34, 68, 16, INK, "left", 700);
  const foes = state.units.filter((u) => u.team === "enemy" && u.hp > 0).length;
  const squad = state.units.filter((u) => u.team === "player" && u.hp > 0).length;
  text(ctx, "Squad " + squad + "/5    Enemies left " + foes, 470, 40, 17, "#cfeaff", "left", 800);
  wrap(ctx, "Objective: " + state.mission.objective, 470, 66, 520, 13.5, DIM, 17);
  text(ctx, ui.muted ? "M: sound off" : "M: sound on", VIEW.w - 30, 40, 13, DIM, "right");
  text(ctx, "Click / WASD+Enter · Tab unit · Esc cancel", VIEW.w - 30, 64, 13, DIM, "right");
  // Terrain legend under the board.
  const legend = [["F", "Emberwood +2def"], ["H", "High +2atk"], ["S", "Shrine heals"], ["~", "River blocks"], ["#", "Wall blocks shots"]];
  legend.forEach(([ch, label], i) => {
    const lx = 34 + i * 148;
    ctx.fillStyle = TERRAIN[ch].color; ctx.fillRect(lx, 646, 20, 20);
    ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.strokeRect(lx + 0.5, 646.5, 19, 19);
    text(ctx, label, lx + 26, 661, 12.5, DIM);
  });
  text(ctx, "Blue dots = move range · red outline = attack range · flank an enemy for +hit/+dmg",
    34, 692, 13.5, "#a8c8e8");
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  ctx.fillStyle = "rgba(10,8,5,0.72)";
  ctx.fillRect(0, 300, 752, 92);
  ctx.fillStyle = GOLD; ctx.fillRect(0, 300, 752, 2); ctx.fillRect(0, 390, 752, 2);
  text(ctx, state.banner, 376, 360, 44, INK, "center", 800);
}

function drawFloaters(ctx, state) {
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    text(ctx, f.text, f.x, f.y, f.size || 20, f.color, "center", 800);
  }
  ctx.globalAlpha = 1;
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawEndScreen(ctx, state, ui) {
  const won = state.screen === "victory" || state.screen === "campaign";
  ctx.fillStyle = "rgba(10,8,5,0.90)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const cx = VIEW.w / 2;
  text(ctx, state.screen === "campaign" ? "THE NINTH BELL RINGS" : won ? "MISSION COMPLETE" : "THE SQUAD HAS FALLEN",
    cx, 190, 52, won ? GOLD : "#ff8a7a", "center", 800);
  text(ctx, state.mission.name + "  ·  finished in round " + state.round, cx, 232, 20, INK, "center", 700);
  const s = state.stats;
  const lines = [
    "Enemies defeated: " + s.kills + "      Damage dealt: " + s.dealt + "      Damage taken: " + s.taken,
    "Healing done: " + s.healed + "      Squad standing: " +
      state.units.filter((u) => u.team === "player" && u.hp > 0).length + "/5",
  ];
  lines.forEach((l, i) => text(ctx, l, cx, 286 + i * 32, 19, "#ffe9b8", "center", 700));
  // Survivors / fallen parade.
  state.units.filter((u) => u.team === "player").forEach((u, i) => {
    const ux = cx - 220 + i * 110;
    if (u.hp <= 0) ctx.globalAlpha = 0.3;
    drawUnitArt(ctx, u.classId, u.cls.color, u.cls.dark, ux, 400, 1.5, 1);
    ctx.globalAlpha = 1;
    text(ctx, u.name, ux, 448, 15, INK, "center", 700);
    text(ctx, u.hp > 0 ? u.hp + " HP" : "fallen", ux, 470, 13, u.hp > 0 ? "#a8d8a8" : "#ff8a7a", "center", 700);
  });
  if (state.screen === "campaign") {
    text(ctx, "All five missions cleared. The emberline holds.", cx, 522, 19, DIM, "center", 700);
  } else if (won && state.missionIdx < MISSIONS.length - 1) {
    text(ctx, "Next: " + MISSIONS[state.missionIdx + 1].name, cx, 522, 19, DIM, "center", 700);
  }
  for (const b of ui.buttons || []) {
    ctx.fillStyle = b.hot ? "#8a6420" : "rgba(232,179,75,0.18)";
    rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 7, 18, INK, "center", 800);
  }
}

function drawTitle(ctx, state, ui, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, "#1c2418"); grad.addColorStop(0.6, "#2c2416"); grad.addColorStop(1, "#171208");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // A readable mini-board behind the title: the real mission-2 map, dimmed.
  ctx.globalAlpha = 0.3;
  ctx.save(); ctx.translate(272, 0);
  drawTerrain(ctx, state, time);
  drawUnits(ctx, state, ui, time);
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "rgba(10,8,5,0.78)"; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const cx = VIEW.w / 2;
  // Dark panel behind the title block so text never fights board units.
  ctx.fillStyle = "rgba(10,8,5,0.55)";
  rr(ctx, cx - 470, 104, 940, 330, 18); ctx.fill();
  ctx.strokeStyle = "rgba(232,179,75,0.35)"; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, "EMBERLINE", cx, 196, 84, GOLD, "center", 800);
  text(ctx, "T A C T I C S", cx, 254, 44, INK, "center", 800);
  text(ctx, "Five bells against the ash. Grid tactics where terrain, flanking", cx, 300, 20, "#ffe9b8", "center", 700);
  text(ctx, "and the turn order decide — every shot previewed before it flies.", cx, 326, 20, "#ffe9b8", "center", 700);
  const how = [
    "Move on blue dots, strike red outlines. Forest and hills give cover; high ground adds attack.",
    "Allies beside an enemy flank it: +10% hit and +1 damage each. Watch the initiative bar (top right).",
    "Each unit: move, then attack / ability / heal / brace (+5 ward). Five missions; the map ends when the enemy falls.",
  ];
  how.forEach((l, i) => text(ctx, l, cx, 370 + i * 26, 16.5, DIM, "center", 600));
  for (const b of ui.buttons || []) {
    ctx.fillStyle = b.hot ? "#8a6420" : "rgba(232,179,75,0.20)";
    rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 6, b.hot ? 20 : 17.5, INK, "center", 800);
  }
  text(ctx, "Mouse or WASD/arrows + Enter · Tab cycles · Esc cancels · M mutes", cx, 620, 15, DIM, "center");
}

export function draw(ctx, state, ui, time) {
  ctx.fillStyle = "#14110b";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  if (state.screen === "title") { drawTitle(ctx, state, ui, time); return; }
  drawTerrain(ctx, state, time);
  drawOverlays(ctx, state, ui, time);
  drawUnits(ctx, state, ui, time);
  drawHeader(ctx, state, ui);
  drawPanel(ctx, state, ui);
  drawFloaters(ctx, state);
  drawBanner(ctx, state);
  if (state.screen !== "battle") drawEndScreen(ctx, state, ui);
}

export { key };
