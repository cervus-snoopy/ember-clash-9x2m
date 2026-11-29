// Ember Clash — Lantern Bridge Duel: the entrypoint. It hands the game in:
// copy game/ and screenshots/ from beside this file to /output and write
// /output/dossier.json with buildDossier from the vendored make.fun library.
// Node 22, standard library only. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The dossier caps below mirror the scorer's own: more than 4 screenshots or
// one over 256 KiB, more than 993 files in game/ or 48 MiB of game files, or
// a path under game/ over 1000 bytes, is refused. When buildDossier refuses,
// this file prints every refusal it can find (buildDossier itself stops at
// the first) and exits 1, so the failure is read locally, before a submit.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
// A re-run into the same output directory must not keep stale files from an
// earlier copy: clear the two trees first, then copy them fresh.
rmSync(join(out, 'game'), { recursive: true, force: true });
rmSync(join(out, 'screenshots'), { recursive: true, force: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

// ---- local refusal report (diagnostics only; the scorer does its own) ----

/** Walk a directory tree and return every entry's path relative to its root. */
function walkTree(root) {
  const entries = [];
  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop();
    const dir = rel === '' ? root : join(root, rel);
    let listing;
    try {
      listing = readdirSync(dir, { withFileTypes: true });
    } catch {
      entries.push({ path: rel, kind: 'unreadable' });
      continue;
    }
    for (const item of listing) {
      const path = rel === '' ? item.name : `${rel}/${item.name}`;
      if (item.isDirectory()) {
        entries.push({ path, kind: 'directory' });
        stack.push(path);
      } else if (item.isFile()) {
        entries.push({ path, kind: 'file', bytes: lstatSync(join(root, path)).size });
      } else {
        entries.push({ path, kind: 'other' });
      }
    }
  }
  return entries;
}

const fmt = (n) => n.toLocaleString('en-US');

/** Every refusal buildDossier would make of the copied tree, one line each. */
function findRefusals(dir, caps) {
  const found = [];
  const gameRoot = join(dir, 'game');
  const entries = walkTree(gameRoot);
  const files = entries.filter((e) => e.kind === 'file');
  if (!entries.some((e) => e.kind === 'directory' || e.kind === 'file')) {
    found.push('dossier: game/ is missing or not a directory (it holds the static files, its index.html at its root)');
  }
  for (const entry of entries) {
    if (Buffer.byteLength(entry.path) > caps.game_path_max_bytes) {
      found.push(`dossier cap: game/${entry.path} is a path of ${fmt(Buffer.byteLength(entry.path))} bytes (max ${fmt(caps.game_path_max_bytes)})`);
    }
    if (entry.kind === 'other') found.push(`dossier: game/${entry.path} is a symbolic link or special file (game/ holds plain files and directories only)`);
    if (entry.kind === 'unreadable') found.push(`dossier: game/${entry.path} cannot be read`);
  }
  if (entries.length > caps.game_max_files) {
    found.push(`dossier cap: game/ has ${fmt(entries.length)} files and directories (max ${fmt(caps.game_max_files)})`);
  }
  const totalBytes = files.reduce((sum, f) => sum + (f.bytes ?? 0), 0);
  if (totalBytes > caps.game_max_bytes) {
    found.push(`dossier cap: game/'s files come to ${fmt(totalBytes)} bytes (max ${fmt(caps.game_max_bytes)})`);
  }
  const index = files.find((f) => f.path === 'index.html');
  if (index === undefined) found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
  else if (index.bytes > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: game/index.html is ${fmt(index.bytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);

  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots.max, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots.max_bytes, DOSSIER_MAX_BYTES);
  let shots = [];
  try {
    shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  }
  if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max ${fmt(maxShots)}): ${shots.join(', ')}`);
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const path = join(shotsDir, name);
    const bytes = lstatSync(path).size;
    if (bytes > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${fmt(bytes)} bytes (max ${fmt(maxShotBytes)})`);
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
  }
  return found;
}

function refusalReport(dir, caps, err) {
  let found = [];
  try {
    found = findRefusals(dir, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words still follow.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
