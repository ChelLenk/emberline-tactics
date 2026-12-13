// Combat maths: the forecast the player sees before committing, and why.
// Positioning matters here: high ground adds attack, forest/hill add defence
// and evade, and allies beside the defender flank for hit and damage.

import { terrainAt, manhattan } from "./board.js";

export function flankCount(state, attacker, defender) {
  return state.units.filter((u) =>
    u.hp > 0 && u.team === attacker.team && u.id !== attacker.id &&
    manhattan(u, defender) === 1).length;
}

// Forecast one strike. `from` is the tile the attacker strikes from (it may
// differ from attacker.x/y while previewing a move). Returns every modifier
// as a readable reason so the UI can explain a miss before it happens.
export function forecast(state, attacker, defender, from = attacker, scale = 1) {
  const atkTile = terrainAt(state.rows, from.x, from.y);
  const defTile = terrainAt(state.rows, defender.x, defender.y);
  const flanks = flankCount(state, attacker, defender);
  const reasons = [];
  let atk = attacker.cls.atk;
  if (atkTile.atk) { atk += atkTile.atk; reasons.push("high ground +" + atkTile.atk + " atk"); }
  if (flanks) reasons.push("flanked x" + flanks + " (+" + flanks * 10 + "% hit, +" + flanks + " dmg)");
  if (defTile.def) reasons.push(defTile.name + " +" + defTile.def + " def");
  if (defTile.evade) reasons.push(defTile.name + " +" + defTile.evade + "% evade");
  if (defender.ward > 0) reasons.push("ward absorbs " + defender.ward);
  const raw = Math.max(1, atk + flanks - defender.cls.def - defTile.def);
  const dmg = Math.max(1, Math.round(raw * scale));
  const hit = Math.max(35, Math.min(100, 92 + flanks * 10 - defTile.evade));
  const crit = flanks >= 2 ? 25 : 10;
  return {
    dmg, hit, crit, flanks, reasons,
    lethal: dmg >= defender.hp + defender.ward,
    counter: canCounter(state, defender, attacker, from)
      ? counterForecast(state, defender, attacker, from) : null,
  };
}

export function canCounter(state, defender, attacker, attackerFrom) {
  if (defender.hp <= 0) return false;
  const d = Math.abs(attackerFrom.x - defender.x) + Math.abs(attackerFrom.y - defender.y);
  const [lo, hi] = defender.cls.range;
  return d >= lo && d <= hi;
}

function counterForecast(state, defender, attacker, attackerFrom) {
  const defTile = terrainAt(state.rows, attackerFrom.x, attackerFrom.y);
  const dmg = Math.max(1, defender.cls.atk - attacker.cls.def - defTile.def);
  const hit = Math.max(35, Math.min(100, 88 - defTile.evade));
  return { dmg, hit, lethal: dmg >= attacker.hp + attacker.ward };
}

// Apply damage through ward first. Returns what actually landed.
export function applyDamage(unit, amount) {
  const absorbed = Math.min(unit.ward, amount);
  unit.ward -= absorbed;
  const dealt = amount - absorbed;
  unit.hp = Math.max(0, unit.hp - dealt);
  return { absorbed, dealt, died: unit.hp === 0 };
}

export function healAmount(mender) {
  return 8 + Math.floor(mender.cls.atk / 2);
}
