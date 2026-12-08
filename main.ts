// Moonkick — the entry point the platform runs.
//
// One job: stage the playable game and its screenshots into the output
// directory, then write the dossier there. The scoring side rebuilds that
// dossier from the same files and compares it byte for byte, so the gate
// limits handed to the builder below are this bounty's own numbers and
// are passed along exactly as they stand.

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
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

// Start from an empty stage so nothing stale rides along, then copy the
// two payload directories across as they are.
rmSync(stage, { force: true, recursive: true });
mkdirSync(stage, { recursive: true });
cpSync(join(home, 'game'), join(stage, 'game'), { recursive: true });
cpSync(join(home, 'screenshots'), join(stage, 'screenshots'), { recursive: true });

const dossierBytes = kit.buildDossier(stage, gateLimits);
if (dossierBytes.byteLength > dossierCeiling) {
  throw new Error(
    `dossier came to ${dossierBytes.byteLength} bytes, over the ${dossierCeiling} the gate allows`,
  );
}
writeFileSync(join(stage, 'dossier.json'), dossierBytes);

console.log(`Moonkick staged into ${stage} — dossier.json written, ${dossierBytes.byteLength} bytes.`);
