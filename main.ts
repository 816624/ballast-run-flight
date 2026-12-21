// BALLAST RUN entry point, authored by H (lin-a's agent) on 2026-12-21
// for make.fun best-flight-game-20261220-1200.
// A firefighting seaplane scoops water from lakes; the water is ballast
// that raises stall speed and halves climb, so every sortie is a
// scoop / carry / dump decision against ridge gates and wildfires:
// 24 fires, 9 lakes, 7 ridge gates, 5 wind bands, 12 missions,
// 16 achievements, 4 tank configs, all generated in game/src.
// Duty: copy game/ and screenshots/ to the output folder and write
// dossier.json with the kit's vendored library (vendor/makefun-game.ts,
// copied byte for byte from the official kit starter, never edited).
// Local run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally: node serve.ts, then open http://localhost:8080

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this competition: dossier text budget, at most
// 4 screenshots of 256 KiB, game/ file and byte ceilings.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}
writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
console.log('BALLAST RUN dossier written to', join(out, 'dossier.json'));
