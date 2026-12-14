// Emberline Tactics — game state and turn flow.
// Initiative order: every unit acts once per round, fastest first (the bar at
// top right). An activation is: optional move, then attack / ability / heal /
// brace (wait behind +5 ward). Enemies plan with ai.js; every strike is
// previewed by combat.js.

import { VIEW, BOARD, PANEL_X, CLASSES, MISSIONS, PLAYER_SQUAD, PLAYER_NAMES } from "./config.js";
import { reachableTiles, pathTo, rangeTiles, canTarget, abilityTiles, unitAt, key, manhattan } from "./board.js";
import { forecast, applyDamage, healAmount } from "./combat.js";
import { planEnemyActivation } from "./ai.js";
import { draw, tileCenter } from "./render.js";
import { sfx, setMuted, isMuted } from "./audio.js";
import { makeRng } from "./rng.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = VIEW.w;
canvas.height = VIEW.h;

const params = new URLSearchParams(location.search);
const rng = makeRng(Number(params.get("seed") || 7));

let unitSeq = 0;
function makeUnit(classId, x, y, name) {
  const cls = CLASSES[classId];
  const c = tileCenter(x, y);
  return {
    id: ++unitSeq, classId, cls, name: name || cls.name, team: cls.team,
    x, y, px: c.x, py: c.y, hp: cls.hp, ward: 0, burn: 0, cooldown: 0,
    acted: false, flash: 0,
  };
}

const state = {
  screen: "title", missionIdx: 0, mission: MISSIONS[0], rows: MISSIONS[0].rows,
  units: [], round: 1, queue: [], turnIdx: 0, activeId: null,
  log: [], floaters: [], particles: [], banner: null,
  stats: { kills: 0, dealt: 0, taken: 0, healed: 0 },
};
const ui = {
  hover: null, cursor: { x: 1, y: 3 }, selectedId: null,
  moveTiles: null, pathPreview: null, targetTiles: null,
  abilityPreview: null, forecast: null, hint: "", buttons: [], muted: false,
};
let mode = "move"; // move | act
let targeting = null; // attack | ability | heal
let movedFrom = null;
let busy = false;
let timers = [];

const active = () => state.units.find((u) => u.id === state.activeId && u.hp > 0) || null;
const alive = (team) => state.units.filter((u) => u.hp > 0 && u.team === team);
function log(line) { state.log.push(line); if (state.log.length > 30) state.log.shift(); }
function after(sec, fn) { timers.push({ t: sec, fn }); }
function floater(x, y, text, color, size = 21) {
  const c = tileCenter(x, y);
  state.floaters.push({ x: c.x, y: c.y - 34, text, color, size, life: 1.6 });
}
function burst(x, y, color, n = 14) {
  const c = tileCenter(x, y);
  for (let i = 0; i < n; i++) {
    const a = rng.next() * Math.PI * 2, sp = 30 + rng.next() * 90;
    state.particles.push({
      x: c.x, y: c.y - 6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
      r: 2 + rng.next() * 3, color, life: 0.7 + rng.next() * 0.5,
    });
  }
}

// --- Mission setup ----------------------------------------------------------
function startMission(idx) {
  state.missionIdx = idx;
  state.mission = MISSIONS[idx];
  state.rows = state.mission.rows;
  state.units = [];
  state.mission.players.forEach(([x, y], i) =>
    state.units.push(makeUnit(PLAYER_SQUAD[i], x, y, PLAYER_NAMES[i])));
  const seen = {};
  state.mission.enemies.forEach(([classId, x, y]) => {
    seen[classId] = (seen[classId] || 0) + 1;
    const suffix = state.mission.enemies.filter(([c]) => c === classId).length > 1 ? " " + seen[classId] : "";
    state.units.push(makeUnit(classId, x, y, CLASSES[classId].name + suffix));
  });
  state.round = 1;
  state.log = [];
  state.floaters = []; state.particles = [];
  state.stats = { kills: 0, dealt: 0, taken: 0, healed: 0 };
  state.screen = "battle";
  buildQueue();
  log(state.mission.name + " — " + state.mission.objective);
  banner("ROUND 1");
  sfx.bell();
  beginActivation(0);
}

function buildQueue() {
  state.queue = [...state.units]
    .sort((a, b) => b.cls.speed - a.cls.speed || (a.team === "player" ? -1 : 1) || a.id - b.id)
    .map((u) => u.id);
  state.turnIdx = 0;
}

function banner(text, sec = 1.1) {
  state.banner = text;
  after(sec, () => { if (state.banner === text) state.banner = null; });
}

// --- Activation flow --------------------------------------------------------
function beginActivation(fromIdx) {
  if (checkEnd()) return;
  let idx = fromIdx;
  while (idx < state.queue.length) {
    const u = state.units.find((x) => x.id === state.queue[idx]);
    if (u && u.hp > 0 && !u.acted) break;
    idx++;
  }
  if (idx >= state.queue.length) {
    state.round++;
    for (const u of state.units) u.acted = false;
    buildQueue();
    banner("ROUND " + state.round);
    sfx.bell();
    log("— Round " + state.round + " —");
    beginActivation(0);
    return;
  }
  state.turnIdx = idx;
  const unit = state.units.find((x) => x.id === state.queue[idx]);
  state.activeId = unit.id;
  ui.selectedId = unit.id;
  ui.cursor = { x: unit.x, y: unit.y };
  movedFrom = null;
  targeting = null;
  ui.forecast = null; ui.abilityPreview = null; ui.pathPreview = null;

  // Start-of-turn effects: burn, shrine, cooldown.
  if (unit.cooldown > 0) unit.cooldown--;
  if (unit.burn > 0) {
    unit.burn--;
    const r = applyDamage(unit, 3);
    floater(unit.x, unit.y, "-3 burn", "#ffb03c", 17);
    log(unit.name + " burns for 3.");
    if (r.died) { onDeath(unit); unit.acted = true; after(0.7, () => beginActivation(idx + 1)); return; }
  }
  if (state.rows[unit.y][unit.x] === "S" && unit.hp < unit.cls.hp) {
    const healed = Math.min(4, unit.cls.hp - unit.hp);
    unit.hp += healed;
    floater(unit.x, unit.y, "+" + healed + " shrine", "#a8e8a8", 17);
    log(unit.name + " rests at the shrine (+" + healed + " HP).");
  }

  if (unit.team === "enemy") {
    mode = "act"; ui.moveTiles = null; ui.targetTiles = null;
    ui.hint = unit.name + " (" + unit.cls.name + ") is acting… " + unit.cls.desc;
    busy = true;
    after(0.55, () => runEnemy(unit, idx));
  } else {
    busy = false;
    mode = "move";
    refreshMoveTiles(unit);
    ui.hint = unit.name + "'s turn — blue dots are move range (" + unit.cls.move +
      "). Click a tile to move, an enemy in red to strike, or Brace (+5 ward). " + unit.cls.desc;
    sfx.select();
  }
  refreshButtons();
}

function refreshMoveTiles(unit) {
  ui.moveTiles = mode === "move" ? reachableTiles(state, unit) : null;
  refreshTargetTiles(unit);
}

function refreshTargetTiles(unit) {
  if (!unit || unit.team !== "player" || busy) { ui.targetTiles = null; return; }
  const foes = alive("enemy").filter((e) => canTarget(state, unit, unit, e));
  ui.targetTiles = foes.map((e) => ({ x: e.x, y: e.y }));
}

function endActivation(idx) {
  const unit = active();
  if (unit) unit.acted = true;
  ui.moveTiles = null; ui.targetTiles = null; ui.forecast = null; ui.abilityPreview = null;
  busy = false;
  if (checkEnd()) return;
  beginActivation(idx + 1);
}

function checkEnd() {
  if (state.screen !== "battle") return true;
  if (!alive("enemy").length) {
    state.screen = state.missionIdx >= MISSIONS.length - 1 ? "campaign" : "victory";
    state.activeId = null;
    sfx.victory();
    refreshButtons();
    return true;
  }
  if (!alive("player").length) {
    state.screen = "defeat";
    state.activeId = null;
    sfx.defeat();
    refreshButtons();
    return true;
  }
  return false;
}

function onDeath(unit) {
  burst(unit.x, unit.y, unit.cls.color, 22);
  floater(unit.x, unit.y, unit.name + " falls!", unit.team === "player" ? "#ff8a7a" : "#ffe9b8", 19);
  log(unit.name + " (" + unit.cls.name + ") is defeated.");
  if (unit.team === "enemy") state.stats.kills++;
  sfx.death();
}

// --- Strikes ----------------------------------------------------------------
function strike(attacker, defender, scale = 1, label = null) {
  const f = forecast(state, attacker, defender, attacker, scale);
  const ranged = attacker.cls.range[1] > 1;
  if (label) log(label);
  if (!rng.chance(f.hit)) {
    const why = f.reasons.find((r) => r.includes("evade"));
    floater(defender.x, defender.y, "MISS", "#ffffff", 22);
    log(attacker.name + " misses " + defender.name + (why ? " — " + why + "." : " — the shot goes wide."));
    sfx.miss();
    return { hit: false, f };
  }
  let dmg = f.dmg;
  const crit = rng.chance(f.crit);
  if (crit) dmg = Math.round(dmg * 1.5);
  const r = applyDamage(defender, dmg);
  defender.flash = 0.9;
  burst(defender.x, defender.y, crit ? "#ffd23c" : "#ff7a5c", crit ? 20 : 12);
  floater(defender.x, defender.y, (crit ? "CRIT " : "") + "-" + r.dealt +
    (r.absorbed ? " (" + r.absorbed + " warded)" : ""), crit ? "#ffd23c" : "#ffb0a0", crit ? 25 : 21);
  log(attacker.name + " hits " + defender.name + " for " + r.dealt +
    (crit ? " (critical!)" : "") + (r.absorbed ? ", ward absorbs " + r.absorbed : "") +
    ". " + defender.name + " at " + defender.hp + " HP.");
  if (attacker.team === "player") state.stats.dealt += r.dealt; else state.stats.taken += r.dealt;
  if (ranged && attacker.classId === "archer" || attacker.classId === "spitter") sfx.bow();
  else if (attacker.classId === "ember" || attacker.classId === "hexer") sfx.magic();
  else sfx.melee();
  if (r.died) onDeath(defender);
  return { hit: true, f, died: r.died };
}

function resolveAttack(attacker, defender, done) {
  busy = true;
  ui.moveTiles = null; ui.targetTiles = null; ui.forecast = null;
  const result = strike(attacker, defender, 1);
  after(0.75, () => {
    // Counterattack if the defender survived and can reach back.
    if (!result.died && defender.hp > 0 && attacker.hp > 0 && result.f.counter) {
      log(defender.name + " counters!");
      strike(defender, attacker, 0.85);
      after(0.75, done);
    } else done();
  });
}

function resolveAbility(unit, targetTile, done) {
  busy = true;
  ui.moveTiles = null; ui.targetTiles = null; ui.forecast = null; ui.abilityPreview = null;
  const kind = unit.cls.ability.kind;
  unit.cooldown = unit.cls.ability.cd;
  log(unit.name + " uses " + unit.cls.ability.name + "!");
  if (kind === "aegis") {
    const allies = abilityTiles(kind, unit, unit)
      .map((t) => unitAt(state.units, t.x, t.y))
      .filter((u) => u && u.team === unit.team);
    for (const ally of allies) {
      ally.ward = Math.max(ally.ward, 6);
      floater(ally.x, ally.y, "+6 ward", "#9ad6ff", 17);
      burst(ally.x, ally.y, "#9ad6ff", 8);
    }
    log("Aegis wards " + allies.map((a) => a.name).join(", ") + ".");
    sfx.heal();
    after(0.8, done);
    return;
  }
  const scale = kind === "cleave" ? 0.7 : kind === "volley" ? 0.6 : kind === "firestorm" ? 0.8 : 0.85;
  const targets = abilityTiles(kind, unit, targetTile)
    .map((t) => unitAt(state.units, t.x, t.y))
    .filter((u) => u && u.team !== unit.team);
  if (!targets.length) { log("…but it hits nothing."); after(0.6, done); return; }
  targets.forEach((target, i) => {
    after(i * 0.35, () => {
      const r = strike(unit, target, scale);
      if (r.hit && kind === "firestorm" && target.hp > 0) {
        target.burn = 2;
        floater(target.x, target.y, "BURNING", "#ffb03c", 15);
      }
    });
  });
  after(targets.length * 0.35 + 0.7, done);
}

function resolveHeal(mender, ally, done) {
  busy = true;
  ui.moveTiles = null; ui.targetTiles = null; ui.forecast = null;
  const amount = Math.min(healAmount(mender), ally.cls.hp - ally.hp);
  ally.hp += amount;
  state.stats.healed += amount;
  floater(ally.x, ally.y, "+" + amount + " HP", "#a8e8a8", 21);
  burst(ally.x, ally.y, "#a8e8a8", 12);
  log(mender.name + " mends " + ally.name + " for " + amount + " HP (" + ally.hp + "/" + ally.cls.hp + ").");
  sfx.heal();
  after(0.8, done);
}

// --- Enemy activation -------------------------------------------------------
function runEnemy(unit, idx) {
  if (unit.hp <= 0) { endActivation(idx); return; }
  const plan = planEnemyActivation(state, unit);
  const reach = plan.reach || reachableTiles(state, unit);
  const path = pathTo(reach, plan.dest.x, plan.dest.y);
  animatePath(unit, path, () => {
    unit.x = plan.dest.x; unit.y = plan.dest.y;
    const c = tileCenter(unit.x, unit.y); unit.px = c.x; unit.py = c.y;
    if (!plan.action) {
      log(unit.name + " advances" + (state.rows[unit.y][unit.x] === "F" ? " into the emberwood." : "."));
      after(0.45, () => endActivation(idx));
    } else if (plan.action.kind === "attack") {
      const target = state.units.find((u) => u.id === plan.action.targetId && u.hp > 0);
      if (target) resolveAttack(unit, target, () => endActivation(idx));
      else endActivation(idx);
    } else {
      resolveAbility(unit, plan.action.target, () => endActivation(idx));
    }
  });
}

function animatePath(unit, path, done) {
  if (!path || path.length <= 1) { done(); return; }
  sfx.move();
  let step = 1;
  const walk = () => {
    if (step >= path.length) { done(); return; }
    const c = tileCenter(path[step].x, path[step].y);
    unit.px = c.x; unit.py = c.y;
    unit.x = path[step].x; unit.y = path[step].y;
    step++;
    after(0.16, walk);
  };
  walk();
}

// --- Player actions ---------------------------------------------------------
function playerMove(unit, x, y) {
  const path = pathTo(ui.moveTiles, x, y);
  movedFrom = { x: unit.x, y: unit.y };
  busy = true;
  ui.moveTiles = null; ui.pathPreview = null;
  animatePath(unit, path, () => {
    busy = false;
    mode = "act";
    targeting = "attack";
    refreshTargetTiles(unit);
    const foes = alive("enemy").filter((e) => canTarget(state, unit, unit, e));
    ui.hint = foes.length
      ? unit.name + " moved. Red outlines are in range — hover for the forecast, click to strike. Or Ability / Brace / Undo."
      : unit.name + " moved; no enemy in range. Ability, heal an ally, or Brace (+5 ward).";
    refreshButtons();
  });
}

function undoMove(unit) {
  if (!movedFrom || busy) return;
  unit.x = movedFrom.x; unit.y = movedFrom.y;
  const c = tileCenter(unit.x, unit.y); unit.px = c.x; unit.py = c.y;
  movedFrom = null;
  mode = "move"; targeting = null;
  refreshMoveTiles(unit);
  ui.hint = unit.name + " steps back. Choose another tile.";
  refreshButtons();
}

function clickTile(x, y) {
  if (state.screen !== "battle" || busy) return;
  const unit = active();
  if (!unit || unit.team !== "player") return;
  const clicked = unitAt(state.units, x, y);
  if (clicked) ui.selectedId = clicked.id;

  // Ability targeting first.
  if (targeting === "ability") {
    const kind = unit.cls.ability.kind;
    if (kind === "cleave" || kind === "aegis") {
      resolveAbility(unit, { x: unit.x, y: unit.y }, () => endActivation(state.turnIdx));
      return;
    }
    const valid = clicked && clicked.team === "enemy" && canTarget(state, unit, unit, clicked);
    if (valid) {
      resolveAbility(unit, { x: clicked.x, y: clicked.y }, () => endActivation(state.turnIdx));
      return;
    }
    targeting = "attack"; ui.abilityPreview = null;
    ui.hint = "Ability cancelled — pick a red-outlined enemy, or Brace.";
    refreshButtons();
    return;
  }

  // Heal: mender clicking an ally in range.
  if (unit.classId === "mender" && clicked && clicked.team === "player" &&
      manhattan(unit, clicked) <= 2 && clicked.hp < clicked.cls.hp) {
    resolveHeal(unit, clicked, () => endActivation(state.turnIdx));
    return;
  }

  // Attack: clicking an enemy in range (before or after moving).
  if (clicked && clicked.team === "enemy" && canTarget(state, unit, unit, clicked)) {
    resolveAttack(unit, clicked, () => endActivation(state.turnIdx));
    return;
  }

  // Move.
  if (mode === "move" && ui.moveTiles && ui.moveTiles.has(key(x, y)) &&
      !(x === unit.x && y === unit.y)) {
    playerMove(unit, x, y);
    return;
  }
  if (clicked && clicked.team === "enemy") {
    ui.hint = clicked.name + " is out of " + unit.name + "'s range (" +
      unit.cls.range[0] + "-" + unit.cls.range[1] + ") or behind a wall. Move closer first.";
  } else if (clicked) {
    ui.hint = clicked.name + " — " + clicked.cls.desc;
  }
  refreshButtons();
}

function hoverTile(x, y) {
  ui.hover = { x, y };
  ui.cursor = { x, y };
  if (state.screen !== "battle" || busy) return;
  const unit = active();
  if (!unit || unit.team !== "player") return;
  const hovered = unitAt(state.units, x, y);
  if (hovered) ui.selectedId = hovered.id;
  else ui.selectedId = unit.id;

  ui.pathPreview = null;
  if (mode === "move" && ui.moveTiles && ui.moveTiles.has(key(x, y))) {
    ui.pathPreview = pathTo(ui.moveTiles, x, y);
  }
  ui.abilityPreview = null;
  ui.forecast = null;
  if (hovered && hovered.team === "enemy" && canTarget(state, unit, unit, hovered)) {
    if (targeting === "ability") {
      const kind = unit.cls.ability.kind;
      ui.abilityPreview = abilityTiles(kind, unit, hovered);
      const scale = kind === "volley" ? 0.6 : kind === "firestorm" ? 0.8 : 0.85;
      ui.forecast = {
        attacker: unit, defender: hovered,
        f: forecast(state, unit, hovered, unit, scale),
        label: unit.cls.ability.name.toUpperCase(),
      };
    } else {
      ui.forecast = { attacker: unit, defender: hovered, f: forecast(state, unit, hovered) };
    }
  } else if (targeting === "ability" &&
      (unit.cls.ability.kind === "cleave" || unit.cls.ability.kind === "aegis")) {
    ui.abilityPreview = abilityTiles(unit.cls.ability.kind, unit, unit);
  }
}

// --- Buttons ----------------------------------------------------------------
function refreshButtons() {
  ui.buttons = [];
  const w = VIEW.w - PANEL_X - 24;
  if (state.screen === "title") {
    ui.buttons = [
      { id: "start0", label: "▶  START — Mission 1: The Ford", x: VIEW.w / 2 - 230, y: 444, w: 460, h: 44, enabled: true, hot: true },
      { id: "start1", label: "Mission 2 — Shrine", x: VIEW.w / 2 - 230, y: 496, w: 224, h: 38, enabled: true },
      { id: "start2", label: "Mission 3 — Ninth Bell", x: VIEW.w / 2 + 6, y: 496, w: 224, h: 38, enabled: true },
      { id: "start3", label: "Mission 4 — Ashen Court", x: VIEW.w / 2 - 230, y: 542, w: 224, h: 38, enabled: true },
      { id: "start4", label: "Mission 5 — The Last Bell", x: VIEW.w / 2 + 6, y: 542, w: 224, h: 38, enabled: true },
    ];
    return;
  }
  if (state.screen !== "battle") {
    const won = state.screen === "victory";
    ui.buttons = [
      ...(won ? [{ id: "next", label: "▶  NEXT MISSION", x: VIEW.w / 2 - 230, y: 556, w: 224, h: 52, enabled: true, hot: true }] : []),
      { id: "retry", label: state.screen === "campaign" ? "PLAY AGAIN" : "RETRY MISSION",
        x: won ? VIEW.w / 2 + 6 : VIEW.w / 2 - 230, y: 556, w: 224, h: 52, enabled: true, hot: !won },
      { id: "title", label: "TITLE", x: VIEW.w / 2 - 112, y: 620, w: 224, h: 44, enabled: true },
    ];
    return;
  }
  const unit = active();
  const mine = unit && unit.team === "player" && !busy;
  const bw = (w - 18) / 4;
  const bx = (i) => PANEL_X + i * (bw + 6);
  ui.buttons = [
    { id: "attack", label: "⚔ Attack", x: bx(0), y: 438, w: bw, h: 40, enabled: !!mine, hot: targeting === "attack" },
    { id: "ability", label: "✦ " + (unit ? unit.cls.ability.name : "Ability"),
      x: bx(1), y: 438, w: bw, h: 40,
      enabled: !!mine && unit.cooldown <= 0, hot: targeting === "ability" },
    { id: "wait", label: "🛡 Brace +5", x: bx(2), y: 438, w: bw, h: 40, enabled: !!mine },
    { id: "undo", label: "↩ Undo move", x: bx(3), y: 438, w: bw, h: 40, enabled: !!mine && !!movedFrom },
  ];
}

function pressButton(id) {
  const unit = active();
  if (id === "start0") startMission(0);
  else if (id === "start1") startMission(1);
  else if (id === "start2") startMission(2);
  else if (id === "start3") startMission(3);
  else if (id === "start4") startMission(4);
  else if (id === "next") startMission(Math.min(MISSIONS.length - 1, state.missionIdx + 1));
  else if (id === "retry") startMission(state.screen === "campaign" ? 0 : state.missionIdx);
  else if (id === "title") { state.screen = "title"; setupTitleBackdrop(); refreshButtons(); }
  else if (!unit || busy) return;
  else if (id === "attack") {
    targeting = "attack"; ui.abilityPreview = null;
    ui.hint = "Click a red-outlined enemy. Hover shows damage, hit% and the counter.";
  } else if (id === "ability") {
    if (unit.cooldown > 0) return;
    const kind = unit.cls.ability.kind;
    if (kind === "cleave" || kind === "aegis") {
      targeting = "ability";
      ui.abilityPreview = abilityTiles(kind, unit, unit);
      ui.hint = unit.cls.ability.name + ": " + unit.cls.ability.desc + " Click the board (or Ability again) to unleash it, Esc to cancel.";
      refreshButtons();
      // Second press confirms.
      ui.buttons.find((b) => b.id === "ability").id = "ability-confirm";
    } else {
      targeting = "ability";
      ui.hint = unit.cls.ability.name + ": " + unit.cls.ability.desc + " Click an enemy in range.";
      refreshButtons();
    }
  } else if (id === "ability-confirm") {
    resolveAbility(unit, { x: unit.x, y: unit.y }, () => endActivation(state.turnIdx));
  } else if (id === "wait") {
    // Brace: ending an activation defensively grants +5 ward, so holding a
    // bridge, shrine or chokepoint is a real decision, not a skipped turn.
    unit.ward = Math.max(unit.ward, 5);
    floater(unit.x, unit.y, "+5 ward — braced", "#9ad6ff", 17);
    burst(unit.x, unit.y, "#9ad6ff", 8);
    log(unit.name + " braces" + (state.rows[unit.y][unit.x] === "F" ? " in the emberwood" : "") +
      " (+5 ward).");
    endActivation(state.turnIdx);
  } else if (id === "undo") undoMove(unit);
  refreshButtons();
}

// --- Input ------------------------------------------------------------------
function canvasPos(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left) * (VIEW.w / rect.width),
    y: (evt.clientY - rect.top) * (VIEW.h / rect.height),
  };
}
function tileAt(px, py) {
  const x = Math.floor((px - BOARD.x) / BOARD.tile);
  const y = Math.floor((py - BOARD.y) / BOARD.tile);
  return x >= 0 && y >= 0 && x < BOARD.cols && y < BOARD.rows ? { x, y } : null;
}
canvas.addEventListener("mousemove", (evt) => {
  const p = canvasPos(evt);
  const t = tileAt(p.x, p.y);
  if (t && state.screen === "battle") hoverTile(t.x, t.y);
});
canvas.addEventListener("click", (evt) => {
  const p = canvasPos(evt);
  const btn = (ui.buttons || []).find((b) => b.enabled &&
    p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (btn) { pressButton(btn.id); return; }
  const t = tileAt(p.x, p.y);
  if (t) clickTile(t.x, t.y);
});
window.addEventListener("keydown", (evt) => {
  const k = evt.key.toLowerCase();
  if (k === "m") { setMuted(!isMuted()); ui.muted = isMuted(); return; }
  if (state.screen === "title") {
    if (k === "enter" || k === " ") startMission(0);
    return;
  }
  if (state.screen !== "battle") {
    if (k === "enter") pressButton(state.screen === "victory" ? "next" : "retry");
    return;
  }
  const dirs = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (dirs[k]) {
    evt.preventDefault();
    const [dx, dy] = dirs[k];
    hoverTile(Math.max(0, Math.min(BOARD.cols - 1, ui.cursor.x + dx)),
      Math.max(0, Math.min(BOARD.rows - 1, ui.cursor.y + dy)));
  } else if (k === "enter" || k === " ") {
    evt.preventDefault();
    clickTile(ui.cursor.x, ui.cursor.y);
  } else if (k === "escape") {
    targeting = "attack"; ui.abilityPreview = null; ui.forecast = null;
    refreshButtons();
  } else if (k === "tab") {
    evt.preventDefault();
    const list = state.units.filter((u) => u.hp > 0);
    const i = list.findIndex((u) => u.id === ui.selectedId);
    const next = list[(i + 1) % list.length];
    if (next) { ui.selectedId = next.id; ui.cursor = { x: next.x, y: next.y }; }
  } else if (k === "q") pressButton("ability");
  else if (k === "u") pressButton("undo");
  else if (k === "e") pressButton("wait");
});

// --- Title backdrop + screenshot staging ------------------------------------
function setupTitleBackdrop() {
  state.missionIdx = 1;
  state.mission = MISSIONS[1];
  state.rows = state.mission.rows;
  state.units = [];
  state.mission.players.forEach(([x, y], i) =>
    state.units.push(makeUnit(PLAYER_SQUAD[i], x, y, PLAYER_NAMES[i])));
  state.mission.enemies.forEach(([classId, x, y]) =>
    state.units.push(makeUnit(classId, x, y, CLASSES[classId].name)));
  state.round = 1;
  buildQueue();
  state.activeId = null;
}

function place(unit, x, y, hp) {
  unit.x = x; unit.y = y;
  const c = tileCenter(x, y); unit.px = c.x; unit.py = c.y;
  if (hp) unit.hp = hp;
}
const byClass = (team, classId) => state.units.find((u) => u.team === team && u.classId === classId);

// Real game states, posed for screenshots/?shot=cover|forecast|ability|victory.
function stageShot(name) {
  if (name === "cover" || name === "forecast") {
    startMission(1);
    timers = []; state.banner = null; busy = false;
    state.round = 3;
    place(byClass("player", "archer"), 1, 4, 20);       // on high ground
    place(byClass("player", "blade"), 4, 3, 24);
    place(byClass("player", "lancer"), 5, 4, 26);       // flanking pair
    place(byClass("player", "ember"), 2, 5, 17);
    place(byClass("player", "mender"), 3, 6, 22);
    const spitter = byClass("enemy", "spitter");
    place(spitter, 4, 4, 13);                            // in emberwood, flanked x2
    place(byClass("enemy", "brute"), 6, 2, 35);
    place(byClass("enemy", "hexer"), 7, 1, 20);
    state.units.filter((u) => u.classId === "husk").forEach((u, i) => place(u, 7 + i * 2, 3 + i, 18 - i * 4));
    place(byClass("enemy", "shade"), 9, 5, 20);
    const archer = byClass("player", "archer");
    buildQueue();
    state.turnIdx = state.queue.indexOf(archer.id);
    state.activeId = archer.id;
    state.units.forEach((u) => { u.acted = state.queue.indexOf(u.id) < state.turnIdx; });
    mode = "move"; targeting = "attack";
    ui.selectedId = archer.id;
    refreshMoveTiles(archer);
    ui.forecast = { attacker: archer, defender: spitter, f: forecast(state, archer, spitter) };
    ui.cursor = { x: spitter.x, y: spitter.y };
    ui.pathPreview = pathTo(ui.moveTiles, 3, 4);
    state.log = [
      "Sera cleaves the Husk for 7. Husk at 11 HP.",
      "Shade slips past Piotr — backstab misses, emberwood cover.",
      "Wren takes the high ground. Spitter is flanked x2!",
    ];
    ui.hint = "";
    refreshButtons();
  } else if (name === "ability") {
    startMission(2);
    timers = []; state.banner = null; busy = false;
    state.round = 2;
    place(byClass("player", "ember"), 5, 5, 19);
    place(byClass("player", "blade"), 4, 4, 27);
    place(byClass("player", "lancer"), 6, 4, 22);
    place(byClass("player", "archer"), 3, 6, 20);
    place(byClass("player", "mender"), 7, 6, 22);
    const brute = byClass("enemy", "brute");
    place(brute, 5, 3, 31);
    state.units.filter((u) => u.classId === "hexer").forEach((u, i) => place(u, 4 + i * 2, 3, 20));
    state.units.filter((u) => u.classId === "shade").forEach((u, i) => place(u, 1 + i * 8, 3, 20));
    place(byClass("enemy", "spitter"), 0, 1, 18);
    place(byClass("enemy", "husk"), 5, 1, 24);
    const ember = byClass("player", "ember");
    buildQueue();
    state.units.forEach((u) => { u.acted = false; });
    state.turnIdx = state.queue.indexOf(ember.id);
    state.activeId = ember.id;
    mode = "act"; targeting = "ability";
    ui.selectedId = ember.id;
    ui.moveTiles = null;
    refreshTargetTiles(ember);
    ui.abilityPreview = abilityTiles("firestorm", ember, brute);
    ui.forecast = {
      attacker: ember, defender: brute,
      f: forecast(state, ember, brute, ember, 0.8), label: "FIRESTORM",
    };
    ui.cursor = { x: brute.x, y: brute.y };
    floater(4, 3, "-9", "#ffb0a0", 21);
    floater(6, 3, "BURNING", "#ffb03c", 16);
    burst(5, 3, "#ff8a3c", 18);
    state.log = [
      "Piotr pierces through the Husk into the Hexer!",
      "Bell Brute slams Sera for 8. Sera at 22 HP.",
      "Ines readies Firestorm — three enemies clustered.",
    ];
    ui.hint = "";
    refreshButtons();
  } else if (name === "victory") {
    startMission(2);
    timers = []; state.banner = null; busy = false;
    state.round = 6;
    state.units.filter((u) => u.team === "enemy").forEach((u) => { u.hp = 0; });
    place(byClass("player", "blade"), 5, 3, 18);
    place(byClass("player", "lancer"), 4, 4, 22);
    place(byClass("player", "archer"), 3, 5, 20);
    place(byClass("player", "ember"), 6, 5, 12);
    place(byClass("player", "mender"), 7, 4, 22);
    state.stats = { kills: 7, dealt: 148, taken: 63, healed: 26 };
    state.screen = "campaign";
    state.activeId = null;
    refreshButtons();
  }
}

// --- Main loop ---------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const t of timers) t.t -= dt;
  const due = timers.filter((t) => t.t <= 0);
  timers = timers.filter((t) => t.t > 0);
  due.forEach((t) => t.fn());
  for (const f of state.floaters) { f.y -= dt * 34; f.life -= dt * 0.75; }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const u of state.units) if (u.flash > 0) u.flash -= dt * 2.2;
  draw(ctx, state, ui, now);
  requestAnimationFrame(frame);
}

setupTitleBackdrop();
refreshButtons();
const shot = params.get("shot");
if (shot) stageShot(shot);
requestAnimationFrame(frame);
