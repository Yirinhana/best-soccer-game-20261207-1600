// Moonkick — the entry point the platform runs.
//
// One job: stage the playable game and its screenshots into the output
// directory, then write the dossier there. The scoring side rebuilds that
// dossier from the same files and compares it byte for byte, so the gate
// limits handed to the builder below are this bounty's own numbers and
// are passed along exactly as they stand.

import { chmodSync, cpSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as kit from './vendor/makefun-game.ts';

const home = dirname(fileURLToPath(import.meta.url));
const stage = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// This bounty's gate limits, in the shape the dossier builder expects.
const gateLimits = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

// The gate also weighs the finished dossier itself, at one and a half MiB.
const dossierCeiling = 1572864;

// The stage is handed to us as a mount point: it already exists and is
// not ours to remove, rename or rebuild, so just make sure it is there
// and copy the two payload directories across as they are.
mkdirSync(stage, { recursive: true });
cpSync(join(home, 'game'), join(stage, 'game'), { recursive: true });
cpSync(join(home, 'screenshots'), join(stage, 'screenshots'), { recursive: true });

// Copies keep the read-only modes of the mounted source tree, so walk
// what we just staged and put plain readable modes back on it —
// directories 0755, files 0644 — for the scoring side to read freely.
function restoreModes(dir) {
  chmodSync(dir, 0o755);
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      restoreModes(path);
    } else {
      chmodSync(path, 0o644);
    }
  }
}
restoreModes(join(stage, 'game'));
restoreModes(join(stage, 'screenshots'));

const dossierBytes = kit.buildDossier(stage, gateLimits);
if (dossierBytes.byteLength > dossierCeiling) {
  throw new Error(
    `dossier came to ${dossierBytes.byteLength} bytes, over the ${dossierCeiling} the gate allows`,
  );
}
writeFileSync(join(stage, 'dossier.json'), dossierBytes);
chmodSync(join(stage, 'dossier.json'), 0o644);

console.log(`Moonkick staged into ${stage} — dossier.json written, ${dossierBytes.byteLength} bytes.`);
