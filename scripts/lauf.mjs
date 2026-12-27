// Startet ein Werkzeug aus node_modules so, dass
//  1. temporäre Dateien und Caches im Projektordner statt auf C: landen,
//  2. das Arbeitsverzeichnis die echte Schreibweise hat (Vitest lädt sich bei „f:\“ statt „F:\“ doppelt und bricht ab).
// Aufruf: node scripts/lauf.mjs vitest run
import { spawn } from 'node:child_process';
import { mkdirSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const echt = realpathSync.native(fileURLToPath(new URL('..', import.meta.url)));
const wurzel = echt.charAt(0).toUpperCase() + echt.slice(1);
const cache = join(wurzel, '.cache'), tmp = join(cache, 'tmp');
mkdirSync(tmp, { recursive: true });

const werkzeuge = {
  vite: 'vite/bin/vite.js', tsc: 'typescript/bin/tsc', vitest: 'vitest/vitest.mjs', playwright: '@playwright/test/cli.js',
};
const [name, ...rest] = process.argv.slice(2);
if (!werkzeuge[name]) {
  console.error(`Unbekanntes Werkzeug: ${name}. Möglich sind ${Object.keys(werkzeuge).join(', ')}.`);
  process.exit(1);
}
const kind = spawn(process.execPath, [join(wurzel, 'node_modules', werkzeuge[name]), ...rest], {
  cwd: wurzel, stdio: 'inherit',
  env: { ...process.env, TEMP: tmp, TMP: tmp, TMPDIR: tmp, NODE_COMPILE_CACHE: join(cache, 'node-compile'), PLAYWRIGHT_BROWSERS_PATH: join(cache, 'playwright-browsers') },
});
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => kind.kill(s));
kind.on('exit', (code) => process.exit(code ?? 1));
