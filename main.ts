// Emberline Tactics — hand-in program (Node 22, standard library only).
// The game is game/: a static canvas turn-based tactics game (initiative turn
// order, terrain cover, flanking, damage forecasts, five hero classes, six enemy kinds,
// brace, enemy AI, five missions) that plays offline in a desktop
// browser. This program copies game/ and screenshots/ to /output and writes
// /output/dossier.json with the vendored make.fun library, unchanged.
// Locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it:  node serve.ts   then open http://localhost:8080

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840, // the scorer's 160 KiB source-text cap
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('Emberline Tactics handed in: game/, screenshots/ and dossier.json written to', out);
} catch (err) {
  console.error('dossier refused:', err instanceof Error ? err.message : err);
  process.exit(1);
}
