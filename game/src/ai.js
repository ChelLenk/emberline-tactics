// Enemy AI: for each reachable tile, score the best attack (or ability) from
// there; otherwise advance toward the nearest player, preferring cover.
// Shades hunt the back line, brutes walk at the nearest foe, casters splash
// clustered players. The score is expected damage, with kill and safety terms.

import { reachableTiles, canTarget, abilityTiles, unitAt, terrainAt, manhattan } from "./board.js";
import { forecast } from "./combat.js";

function attackScore(state, unit, from, target, scale) {
  const f = forecast(state, unit, target, from, scale);
  let score = f.dmg * (f.hit / 100) * 10;
  if (f.lethal) score += 400;
  score += (1 - target.hp / target.cls.hp) * 60; // finish wounded units
  if (target.cls.range[1] >= 3 || target.classId === "mender" || target.classId === "ember") score += 35;
  if (f.counter) score -= f.counter.dmg * (f.counter.hit / 100) * 6;
  return score;
}

export function planEnemyActivation(state, unit) {
  const reach = reachableTiles(state, unit);
  const players = state.units.filter((u) => u.hp > 0 && u.team === "player");
  if (!players.length) return { dest: { x: unit.x, y: unit.y }, path: [{ x: unit.x, y: unit.y }], action: null };
  let best = null;

  for (const node of reach.values()) {
    const from = { x: node.x, y: node.y };
    const tile = terrainAt(state.rows, from.x, from.y);
    const coverBonus = tile.def * 14 + tile.evade * 0.7 + (tile.atk ? 18 : 0) + (tile.heal ? 20 : 0);
    // Plain attack from here.
    for (const target of players) {
      if (!canTarget(state, unit, from, target)) continue;
      const score = attackScore(state, unit, from, target, 1) + coverBonus - node.cost * 2;
      if (!best || score > best.score) best = { score, dest: from, action: { kind: "attack", targetId: target.id } };
    }
    // Ability from here, when off cooldown and it beats a plain attack.
    if (unit.cooldown <= 0) {
      const kind = unit.cls.ability.kind;
      if (kind === "cleave") {
        const hit = abilityTiles(kind, from, from).map((t) => unitAt(state.units, t.x, t.y))
          .filter((u) => u && u.team === "player");
        if (hit.length >= 2) {
          const score = hit.reduce((s, t) => s + attackScore(state, unit, from, t, 0.7), 0) + coverBonus;
          if (!best || score > best.score) best = { score, dest: from, action: { kind: "ability", target: from } };
        }
      } else if (kind === "volley" || kind === "firestorm") {
        for (const target of players) {
          if (!canTarget(state, unit, from, target)) continue;
          const hit = abilityTiles(kind, from, target).map((t) => unitAt(state.units, t.x, t.y))
            .filter((u) => u && u.team === "player");
          if (hit.length >= 2 || (hit.length === 1 && kind === "firestorm")) {
            const score = hit.reduce((s, t) => s + attackScore(state, unit, from, t, kind === "volley" ? 0.6 : 0.8), 0) + coverBonus;
            if (!best || score > best.score) best = { score, dest: from, action: { kind: "ability", target: { x: target.x, y: target.y } } };
          }
        }
      } else if (kind === "pierce") {
        for (const target of players) {
          if (!canTarget(state, unit, from, target)) continue;
          const hit = abilityTiles(kind, from, target).map((t) => unitAt(state.units, t.x, t.y))
            .filter((u) => u && u.team === "player");
          if (hit.length >= 2) {
            const score = hit.reduce((s, t) => s + attackScore(state, unit, from, t, 0.85), 0) + coverBonus;
            if (!best || score > best.score) best = { score, dest: from, action: { kind: "ability", target: { x: target.x, y: target.y } } };
          }
        }
      }
    }
  }
  if (best) return { dest: best.dest, action: best.action, reach };

  // No attack in reach: advance. Shades prefer soft targets, others nearest.
  const soft = unit.classId === "shade"
    ? [...players].sort((a, b) => a.cls.def - b.cls.def)[0] : null;
  let bestMove = null;
  for (const node of reach.values()) {
    const from = { x: node.x, y: node.y };
    const tile = terrainAt(state.rows, from.x, from.y);
    const nearest = Math.min(...players.map((p) => manhattan(from, p)));
    let score = -nearest * 22 + tile.def * 14 + tile.evade * 0.7 + (tile.atk ? 16 : 0);
    if (soft) score -= manhattan(from, soft) * 10;
    // Ranged units keep their distance once close enough to shoot next turn.
    if (unit.cls.range[0] >= 2 && nearest < 2) score -= 90;
    if (!bestMove || score > bestMove.score) bestMove = { score, dest: from };
  }
  return { dest: bestMove.dest, action: null, reach };
}
