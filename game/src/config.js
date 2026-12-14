// Emberline Tactics — static data: board geometry, terrain, unit classes, missions.
// One job: every number and name the rest of the game reads lives here.

export const VIEW = { w: 1280, h: 720 };
export const BOARD = { cols: 11, rows: 8, tile: 64, x: 34, y: 104 };
export const PANEL_X = 762;

export const TERRAIN = {
  ".": { name: "Plain", cost: 1, def: 0, evade: 0, color: "#3d5a3a", edge: "#2c4429" },
  F: { name: "Emberwood", cost: 2, def: 2, evade: 20, color: "#274d33", edge: "#1b3824" },
  H: { name: "High ground", cost: 2, def: 1, evade: 10, atk: 2, color: "#6b5a3e", edge: "#4f422c" },
  "~": { name: "River", cost: 99, def: 0, evade: 0, color: "#24506e", edge: "#18384f" },
  B: { name: "Bridge", cost: 1, def: 0, evade: 0, color: "#7a5c38", edge: "#5c4426" },
  "#": { name: "Ruined wall", cost: 99, def: 0, evade: 0, color: "#55565e", edge: "#3a3b42" },
  S: { name: "Shrine", cost: 1, def: 1, evade: 5, heal: 4, color: "#7d6a35", edge: "#5c4e24" },
};

// range is [min, max] in Manhattan tiles. speed sets the initiative order.
export const CLASSES = {
  blade: {
    name: "Blade", team: "player", hp: 30, atk: 11, def: 4, move: 4, range: [1, 1], speed: 7,
    color: "#e8b34b", dark: "#8a6420", weapon: "Oathblade",
    ability: { name: "Cleave", cd: 3, kind: "cleave", desc: "Hit every adjacent enemy for 70% damage." },
    desc: "Front-line duelist. Holds bridges and shrines.",
  },
  lancer: {
    name: "Lancer", team: "player", hp: 26, atk: 10, def: 3, move: 5, range: [1, 2], speed: 8,
    color: "#57b8d6", dark: "#2b6d84", weapon: "Long pike",
    ability: { name: "Pierce", cd: 3, kind: "pierce", desc: "Strike through a target into the tile behind it." },
    desc: "Reach 2. Punishes enemies standing in a line.",
  },
  archer: {
    name: "Archer", team: "player", hp: 20, atk: 10, def: 1, move: 4, range: [2, 3], speed: 9,
    color: "#7ec850", dark: "#47742a", weapon: "Yew bow",
    ability: { name: "Volley", cd: 3, kind: "volley", desc: "Rain arrows on a 3x3 area at range 2-3 (60%)." },
    desc: "Range 2-3. Deadly from high ground, fragile up close.",
  },
  ember: {
    name: "Ember Mage", team: "player", hp: 19, atk: 12, def: 1, move: 4, range: [1, 2], speed: 6,
    color: "#e86a3c", dark: "#8f3a1c", weapon: "Cinder staff",
    ability: { name: "Firestorm", cd: 4, kind: "firestorm", desc: "Splash fire on a target and its neighbours; burns." },
    desc: "Splash damage and burn. Keep her behind the line.",
  },
  mender: {
    name: "Mender", team: "player", hp: 22, atk: 7, def: 2, move: 4, range: [1, 2], speed: 8,
    color: "#e8e3d5", dark: "#9a927c", weapon: "Bell staff",
    ability: { name: "Aegis", cd: 3, kind: "aegis", desc: "Shield yourself and adjacent allies (+6 ward)." },
    desc: "Heals allies at range 2 instead of attacking them.",
  },
  husk: {
    name: "Husk", team: "enemy", hp: 24, atk: 9, def: 2, move: 4, range: [1, 1], speed: 6,
    color: "#9b8fa8", dark: "#5d5468", weapon: "Claws",
    ability: { name: "Rend", cd: 3, kind: "cleave", desc: "Claw every adjacent foe." },
    desc: "Ashen foot-soldier. Comes in packs.",
  },
  spitter: {
    name: "Spitter", team: "enemy", hp: 18, atk: 9, def: 1, move: 4, range: [2, 3], speed: 7,
    color: "#a8c256", dark: "#63742f", weapon: "Acid spit",
    ability: { name: "Acid rain", cd: 3, kind: "volley", desc: "Splash acid over a 3x3 area." },
    desc: "Ranged pest. Hates high ground archers.",
  },
  brute: {
    name: "Brute", team: "enemy", hp: 42, atk: 13, def: 5, move: 3, range: [1, 1], speed: 4,
    color: "#b0563f", dark: "#6e3222", weapon: "Gate maul",
    ability: { name: "Slam", cd: 3, kind: "cleave", desc: "Maul every adjacent foe." },
    desc: "A walking gate. Slow, armoured, terrifying.",
  },
  shade: {
    name: "Shade", team: "enemy", hp: 20, atk: 11, def: 1, move: 6, range: [1, 1], speed: 11,
    color: "#6a5acd", dark: "#3c3270", weapon: "Glass knife",
    ability: { name: "Backstab", cd: 2, kind: "pierce", desc: "Strike through into the tile behind." },
    desc: "Fast flanker. Hunts your back line first.",
  },
  hexer: {
    name: "Hexer", team: "enemy", hp: 20, atk: 11, def: 1, move: 4, range: [1, 2], speed: 7,
    color: "#c2568f", dark: "#74304f", weapon: "Hex orb",
    ability: { name: "Wither", cd: 3, kind: "firestorm", desc: "Splash hexfire; burns." },
    desc: "Splash caster. Spread out or burn together.",
  },
  warden: {
    name: "Bell Warden", team: "enemy", hp: 36, atk: 12, def: 4, move: 3, range: [1, 2], speed: 5,
    color: "#d8a03c", dark: "#7a5514", weapon: "Tolling bell",
    ability: { name: "Toll", cd: 3, kind: "firestorm", desc: "The bell tolls: splash fire on a target and its neighbours; burns." },
    desc: "Armoured bell-keeper of the Ashen Court. Splashes clustered squads.",
  },
};

export const PLAYER_SQUAD = ["blade", "lancer", "archer", "ember", "mender"];
export const PLAYER_NAMES = ["Sera", "Piotr", "Wren", "Ines", "Tomas"];

// Five missions, played in order. Terrain rows are 11 wide, 8 tall.
export const MISSIONS = [
  {
    name: "Mission 1 — The Ford",
    objective: "Defeat every enemy. Cross the bridge or hold it.",
    rows: [
      "....F~~..F.",
      ".F...~~....",
      "...H.BB..F.",
      "....F~~....",
      ".F....~~.H.",
      "....#~~....",
      "..F..~~..F.",
      "....S~~....",
    ],
    players: [[1, 2], [1, 4], [0, 3], [0, 5], [1, 6]],
    enemies: [["husk", 8, 2], ["husk", 9, 5], ["spitter", 10, 3], ["shade", 9, 1], ["husk", 8, 6]],
  },
  {
    name: "Mission 2 — Emberwood Shrine",
    objective: "Defeat every enemy. The shrine heals whoever holds it.",
    rows: [
      ".FF....FF..",
      ".F..##...F.",
      "....#S#....",
      "..F.....F..",
      ".H..FFF..H.",
      "....F.F....",
      "..F.....F..",
      ".FF..H..FF.",
    ],
    players: [[1, 6], [2, 7], [0, 7], [1, 5], [3, 7]],
    enemies: [["brute", 5, 1], ["hexer", 6, 0], ["husk", 3, 2], ["husk", 7, 2], ["shade", 9, 4], ["spitter", 10, 1]],
  },
  {
    name: "Mission 3 — The Ninth Bell",
    objective: "Defeat the Bell Brute and its court. This map ends the war.",
    rows: [
      "...#...#...",
      ".F.#.S.#.F.",
      "...##.##...",
      ".H.......H.",
      "....FFF....",
      ".F.......F.",
      "..H.....H..",
      "....S.S....",
    ],
    players: [[3, 7], [4, 6], [2, 7], [6, 6], [7, 7]],
    enemies: [["brute", 5, 2], ["hexer", 4, 0], ["hexer", 6, 0], ["shade", 1, 3], ["shade", 9, 3], ["spitter", 0, 1], ["husk", 5, 4]],
  },
  {
    name: "Mission 4 — The Ashen Court",
    objective: "Defeat the Bell Wardens and their court. Brace against the tolling.",
    rows: [
      ".F..#S#..F.",
      "....F.F....",
      ".H..F.F..H.",
      "..F..B..F..",
      "....~~~....",
      ".F..B.B..F.",
      "..H.....H..",
      "....S.S....",
    ],
    players: [[3, 7], [4, 6], [2, 7], [6, 6], [7, 7]],
    enemies: [["warden", 4, 1], ["warden", 6, 1], ["hexer", 5, 0], ["shade", 1, 2], ["shade", 9, 2], ["brute", 5, 3], ["spitter", 10, 4], ["husk", 0, 4]],
  },
  {
    name: "Mission 5 — The Last Bell",
    objective: "Defeat the Last Bell's court. Cross either bridge.",
    rows: [
      ".F.#.S.#.F.",
      ".H.F...F.H.",
      "..F.#.#.F..",
      ".H...B...H.",
      "~~~B~~~B~~~",
      ".F...F...F.",
      "..H..S..H..",
      "..F.....F..",
    ],
    players: [[3, 7], [4, 6], [2, 7], [6, 6], [7, 7]],
    enemies: [["warden", 4, 1], ["warden", 6, 1], ["hexer", 5, 0], ["hexer", 5, 2], ["brute", 5, 3], ["shade", 1, 3], ["shade", 9, 3], ["spitter", 0, 2], ["husk", 10, 2]],
  },
];
