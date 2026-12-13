// Embergrid entry point (Node 22+, standard library only).
//
// The playable game is the static site in game/ — plain HTML and ES modules a
// browser loads offline, no build step and no network. This program packages
// it for judging: it copies game/ and screenshots/ into the output directory
// (/output in the grader, or $MAKEFUN_OUTPUT_DIR locally) and writes
// dossier.json there using the vendored make.fun library, applying the same
// size caps the scorer enforces so an oversized entry fails here first.
//
//   mkdir -p /tmp/out && MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
//   node serve.ts   # play locally at http://localhost:8080

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// Scorer caps: dossier text budget, at most 4 screenshots of 256 KiB each,
// and generous file-count / total-size / path-length limits for game/.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`Embergrid packaged: game/ + screenshots/ + dossier.json -> ${outDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`Embergrid packaging refused: ${err.message}`);
    console.error('Fix the item above (screenshot size/count and game/ size are the usual culprits) and re-run.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
