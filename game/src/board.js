// Board geometry: terrain lookup, movement range (Dijkstra over terrain cost),
// attack-range tiles, and line of sight. Pure functions over the mission rows.

import { BOARD, TERRAIN } from "./config.js";

export const key = (x, y) => x + "," + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < BOARD.cols && y < BOARD.rows;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function terrainAt(rows, x, y) {
  if (!inBounds(x, y)) return TERRAIN["#"];
  return TERRAIN[rows[y][x]] || TERRAIN["."];
}
export function terrainChar(rows, x, y) {
  return inBounds(x, y) ? rows[y][x] : "#";
}
export const passable = (rows, x, y) => terrainAt(rows, x, y).cost < 99;

export function unitAt(units, x, y) {
  return units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

// Every tile `unit` can end its move on, with the cheapest path to each.
// Enemies block passage; allies can be passed through but not stopped on.
export function reachableTiles(state, unit) {
  const { rows, units } = state;
  const cls = unit.cls;
  const best = new Map();
  const start = key(unit.x, unit.y);
  best.set(start, { x: unit.x, y: unit.y, cost: 0, prev: null });
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    const curNode = best.get(key(cur.x, cur.y));
    if (!curNode || cur.cost > curNode.cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny) || !passable(rows, nx, ny)) continue;
      const occ = unitAt(units, nx, ny);
      if (occ && occ.team !== unit.team) continue;
      const cost = cur.cost + terrainAt(rows, nx, ny).cost;
      if (cost > cls.move) continue;
      const k = key(nx, ny);
      if (!best.has(k) || cost < best.get(k).cost) {
        best.set(k, { x: nx, y: ny, cost, prev: key(cur.x, cur.y) });
        frontier.push({ x: nx, y: ny, cost });
      }
    }
  }
  // Cannot stop on another unit's tile.
  for (const [k, node] of [...best]) {
    const occ = unitAt(units, node.x, node.y);
    if (occ && occ.id !== unit.id) best.delete(k);
  }
  return best;
}

export function pathTo(reach, x, y) {
  const path = [];
  let k = key(x, y);
  while (k && reach.has(k)) {
    const node = reach.get(k);
    path.unshift({ x: node.x, y: node.y });
    k = node.prev;
  }
  return path;
}

// Tiles a unit standing at (x,y) could target with [min,max] Manhattan range.
export function rangeTiles(x, y, range) {
  const out = [];
  for (let ty = 0; ty < BOARD.rows; ty++) {
    for (let tx = 0; tx < BOARD.cols; tx++) {
      const d = Math.abs(tx - x) + Math.abs(ty - y);
      if (d >= range[0] && d <= range[1]) out.push({ x: tx, y: ty });
    }
  }
  return out;
}

// Walls block ranged shots; forest and hills do not (they give cover instead).
export function hasLineOfSight(rows, a, b) {
  let x = a.x, y = a.y;
  const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y);
  const sx = a.x < b.x ? 1 : -1, sy = a.y < b.y ? 1 : -1;
  let err = dx - dy, guard = 0;
  while (!(x === b.x && y === b.y) && guard++ < 40) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if (x === b.x && y === b.y) break;
    if (terrainChar(rows, x, y) === "#") return false;
  }
  return true;
}

export function canTarget(state, attacker, from, defender) {
  const d = Math.abs(defender.x - from.x) + Math.abs(defender.y - from.y);
  const [lo, hi] = attacker.cls.range;
  if (d < lo || d > hi) return false;
  if (hi > 1 && !hasLineOfSight(state.rows, from, defender)) return false;
  return true;
}

// Tiles hit by an ability aimed at `target` from `from`.
export function abilityTiles(kind, from, target) {
  if (kind === "cleave") {
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: from.x + dx, y: from.y + dy }))
      .filter((t) => inBounds(t.x, t.y));
  }
  if (kind === "pierce") {
    const dx = Math.sign(target.x - from.x), dy = Math.sign(target.y - from.y);
    const tiles = [{ x: target.x, y: target.y }];
    const behind = { x: target.x + dx, y: target.y + dy };
    if (inBounds(behind.x, behind.y)) tiles.push(behind);
    return tiles;
  }
  if (kind === "volley" || kind === "firestorm") {
    const tiles = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const t = { x: target.x + dx, y: target.y + dy };
      if (inBounds(t.x, t.y)) tiles.push(t);
    }
    return kind === "volley" ? tiles : tiles.filter((t) => Math.abs(t.x - target.x) + Math.abs(t.y - target.y) <= 1);
  }
  if (kind === "aegis") {
    return [{ x: from.x, y: from.y },
      ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: from.x + dx, y: from.y + dy }))]
      .filter((t) => inBounds(t.x, t.y));
  }
  return [{ x: target.x, y: target.y }];
}
