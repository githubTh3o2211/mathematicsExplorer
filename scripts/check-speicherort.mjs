// Prüft den Speicherort: Lage des Projekts, Verknüpfungen nach außen und Verweise auf C: in Projektdateien.
// Mit --seit <Datei> werden zusätzlich Dateien auf C: gelistet, die seitdem in typischen Werkzeugordnern geändert wurden.
import { lstatSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const wurzel = realpathSync.native(fileURLToPath(new URL('..', import.meta.url)));
let fehler = 0;
const melde = (ok, text) => { console.log(`${ok ? 'OK    ' : 'FEHLER'} ${text}`); if (!ok) fehler++; };

melde(wurzel[0].toUpperCase() !== 'C', `Projektordner: ${wurzel}`);
const links = [], verweise = [];
let dateien = 0, groesse = 0;
const text = /\.(ts|tsx|mts|js|mjs|cjs|json|ya?ml|css|html|md|ps1|svg)$|(^|[\\/])(Dockerfile|\.npmrc|\.gitignore|\.dockerignore)$/i;
// Dokumente nennen C: bewusst. Dieses Skript, der Seitentest und .cache enthalten keine Konfiguration.
const ausnahme = /^(documentation|node_modules|\.cache|\.claude)[\\/]|\.md$|check-speicherort\.mjs$/;
const lauf = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f), s = lstatSync(p), r = relative(wurzel, p);
    if (s.isSymbolicLink()) { const ziel = realpathSync.native(p); if (relative(wurzel, ziel).startsWith('..') || /^[a-z]:/i.test(relative(wurzel, ziel))) links.push(`${r} -> ${ziel}`); continue; }
    if (s.isDirectory()) { lauf(p); continue; }
    dateien++; groesse += s.size;
    if (text.test(p) && !ausnahme.test(r) && s.size < 3e6) readFileSync(p, 'utf8').split('\n').forEach((z, i) => { if (/\bC:[\\/]{1,2}[\w%$.~]|%APPDATA%|%LOCALAPPDATA%|%USERPROFILE%|AppData[\\/]/i.test(z)) verweise.push(`${r}:${i + 1}  ${z.trim().slice(0, 120)}`); });
  }
};
lauf(wurzel);
console.log(`       ${dateien} Dateien, ${(groesse / 1e6).toFixed(0)} MB`);
melde(!links.length, `Verknüpfungen aus dem Projekt hinaus: ${links.length}`); links.forEach((l) => console.log('       ' + l));
melde(!verweise.length, `Verweise auf C: in Quelltext und Konfiguration: ${verweise.length}`); verweise.forEach((l) => console.log('       ' + l));

const i = process.argv.indexOf('--seit');
if (i > 0) {
  const seit = statSync(resolve(process.argv[i + 1])).mtimeMs, h = homedir(), a = join(h, 'AppData');
  const orte = [join(a, 'Local', 'npm-cache'), join(a, 'Roaming', 'npm'), join(a, 'Local', 'ms-playwright'), join(a, 'Local', 'node'), join(a, 'Local', 'vite'), join(a, 'Local', 'NVIDIA', 'DXCache'), join(a, 'Local', 'D3DSCache'), join(a, 'Local', 'Temp'), join(h, '.npm'), join(h, '.npmrc'), join(h, '.node_repl_history'), join(h, '.vite'), join(h, '.cache'), join(a, 'Local', 'Google', 'Chrome', 'User Data')];
  console.log(`\nAuf C: geändert seit ${new Date(seit).toLocaleString('de-DE')}`);
  for (const o of orte) {
    const treffer = [];
    const g = (p) => { try { const s = lstatSync(p); if (s.isSymbolicLink()) return; if (s.isDirectory()) readdirSync(p).forEach((f) => g(join(p, f))); else if (s.mtimeMs > seit) treffer.push(p); } catch { /* gesperrt oder gelöscht */ } };
    g(o);
    console.log(`${String(treffer.length).padStart(6)}  ${o}`);
    const gruppen = new Map(); for (const t of treffer) { const k = relative(o, t).split(/[\\/]/).slice(0, 2).join('/'); gruppen.set(k, (gruppen.get(k) ?? 0) + 1); }
    [...gruppen].slice(0, 25).forEach(([k, n]) => console.log(`          ${n} x ${k}`));
  }
}
process.exitCode = fehler ? 1 : 0;
