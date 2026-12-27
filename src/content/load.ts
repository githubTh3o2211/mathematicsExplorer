import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import { Bildungsstufe, Fach, GlossarEintrag, Lernpfad, Thema } from './schema.ts';

/** Liest und prüft Inhalte. Läuft nur in Node (Build, Dev-Server, Tests), nie im Browser. */
export function parseYaml<T extends z.ZodType>(file: string, schema: T): z.output<T> {
  let roh: unknown;
  try { roh = parse(readFileSync(file, 'utf8')); } catch (e) { throw new Error(`YAML-Fehler in ${file}\n${(e as Error).message}`); }
  const result = schema.safeParse(roh);
  if (!result.success) throw new Error(`Inhaltsfehler in ${file}\n${z.prettifyError(result.error)}`);
  return result.data;
}
export const themenDateien = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory())
  .flatMap((d) => readdirSync(join(dir, d.name)).filter((f) => f.endsWith('.yaml')).map((f) => join(dir, d.name, f)));

export function loadAll(dir: string) {
  const faecher = parseYaml(join(dir, 'faecher.yaml'), z.array(Fach)), stufen = parseYaml(join(dir, 'stufen.yaml'), z.array(Bildungsstufe));
  const glossar = parseYaml(join(dir, 'glossar.yaml'), z.array(GlossarEintrag)), lernpfade = parseYaml(join(dir, 'lernpfade.yaml'), z.array(Lernpfad));
  const order = new Map(faecher.map((b, i) => [b.id, i])), themen = themenDateien(dir).map((f) => parseYaml(f, Thema));
  themen.sort((a, b) => a.stufe - b.stufe || (order.get(a.fach) ?? 99) - (order.get(b.fach) ?? 99) || a.grad - b.grad || a.titel.localeCompare(b.titel, 'de'));

  const ids = new Set(themen.map((t) => t.id)), fehler: string[] = [], beweise = new Set<string>();
  if (ids.size !== themen.length) fehler.push('Doppelte Themen-ID');
  for (const t of themen) {
    if (!order.has(t.fach)) fehler.push(`${t.id}: unbekanntes Fachgebiet "${t.fach}"`);
    for (const v of t.verbindungen) if (!ids.has(v.zu)) fehler.push(`${t.id}: Verbindung zu unbekanntem Thema "${v.zu}"`);
    for (const e of t.experimente) if (e.werkzeug && !t.werkzeuge.includes(e.werkzeug)) fehler.push(`${t.id}: Experiment "${e.titel}" nutzt ein Werkzeug, das nicht unter werkzeuge steht`);
    for (const b of t.beweise) { if (beweise.has(b.id)) fehler.push(`${t.id}: Beweis-ID "${b.id}" doppelt`); beweise.add(b.id); }
    for (const a of t.aufgaben) if (a.art === 'wahl' && a.antworten.filter((q) => q.richtig).length !== 1) fehler.push(`${t.id}: "${a.aufgabe.slice(0, 40)}" braucht genau eine richtige Antwort`);
  }
  for (const g of glossar) if (g.thema && !ids.has(g.thema)) fehler.push(`Glossar "${g.begriff}": unbekanntes Thema "${g.thema}"`);
  for (const l of lernpfade) for (const t of l.themen) if (!ids.has(t)) fehler.push(`Lernpfad "${l.id}": unbekanntes Thema "${t}"`);
  if (fehler.length) throw new Error('Inhaltsfehler:\n' + fehler.join('\n'));
  return { faecher, stufen, themen, glossar, lernpfade };
}
