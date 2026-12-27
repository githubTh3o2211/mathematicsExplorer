import katex from 'katex';
import { describe, expect, it } from 'vitest';
import { loadAll } from '../../src/content/load';
import type { Aufgabe } from '../../src/content/schema';
import { latexZuText } from '../../src/formula-editor/latex';
import { abgeschrieben, bereinige, erfuellt, pruefeFormel, pruefePunkte, pruefeText, pruefeZahl } from '../../src/learning/pruefen';
import { fn, startwerte, type Param, type SimDefinition } from '../../src/visualizations/types';
import { kompiliere, lies, variablen, wertVon } from '../../src/mathe/ausdruck';
import { ladeSim, simIds } from '../../src/visualizations';
import { WERKZEUGE } from '../../src/visualizations/katalog';

const { themen, faecher, stufen, glossar, lernpfade } = loadAll('content');
const beweise = new Set(themen.flatMap((t) => t.beweise.map((b) => b.id))), ids = new Set(themen.map((t) => t.id)), werkzeuge = new Set(WERKZEUGE.map((w) => w.id));
/** Alle Texte eines Objekts mit ihrem Pfad */
function* texte(o: unknown, pfad = ''): Generator<[string, string]> { if (typeof o === 'string') yield [pfad, o]; else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) yield* texte(v, `${pfad}/${k}`); }
/** Sammelt alle Fehler, damit ein Lauf die ganze Liste zeigt */
const sammle = (mache: (melde: (m: string) => void) => void) => { const f: string[] = []; mache((m) => f.push(m)); expect(f).toEqual([]); };

describe('Umfang', () => {
  it('deckt jede Stufe und jedes Fachgebiet ab', () => {
    expect(stufen).toHaveLength(5); for (const s of stufen) expect(themen.filter((t) => t.stufe === s.nr).length, s.titel).toBeGreaterThan(5);
    for (const f of faecher) expect(themen.filter((t) => t.fach === f.id).length, f.titel).toBeGreaterThan(3);
    expect(glossar.length).toBeGreaterThan(100); expect(lernpfade.length).toBeGreaterThan(10);
  });
  it('enthält die verlangten Beweise', () => { for (const b of ['pythagoras', 'binomische-formeln-herleiten', 'thales', 'hauptsatz', 'grenzwert-eindeutig', 'lineare-abbildung-kern', 'bolzano-weierstrass', 'rolle', 'mittelwertsatz']) expect(beweise.has(b), b).toBe(true); });
  it('nutzt jede Aufgabenart', () => { const da = new Set(themen.flatMap((t) => t.aufgaben.map((a) => a.art))); expect([...da].sort()).toEqual(['formel', 'konstruktion', 'ordnen', 'punkt', 'schritte', 'text', 'wahl', 'zahl']); });
  it('hat zu jedem Eintrag im Katalog ein Werkzeug und umgekehrt', () => expect([...simIds].sort()).toEqual([...werkzeuge].sort()));
});

describe('Verweise und Formeln', () => {
  it('alle Verweise haben ein Ziel', () => sammle((melde) => {
    for (const t of themen) { for (const w of t.werkzeuge) if (!werkzeuge.has(w)) melde(`${t.id}: Werkzeug ${w}`); for (const [p, s] of texte(t)) for (const m of s.matchAll(/\]\((\w+):([\w-]+)\)/g)) if (!({ thema: ids, werkzeug: werkzeuge, beweis: beweise } as Record<string, Set<string>>)[m[1]]?.has(m[2])) melde(`${t.id}${p}: ${m[0]}`); }
  }));
  it('jede Formel lässt sich setzen', () => sammle((melde) => {
    const setze = (wo: string, q: string) => { try { katex.renderToString(q, { throwOnError: true, strict: (code: string) => (code === 'unicodeTextInMathMode' ? 'ignore' : 'warn') }); } catch (e) { melde(`${wo}: ${q.slice(0, 80)} → ${(e as Error).message.slice(0, 120)}`); } };
    for (const t of [...themen, { id: 'glossar', g: glossar }]) for (const [p, s] of texte(t)) { if (/\/(latex)$/.test(p)) setze(t.id + p, s); else if (!/\/(url|ergebnis|null|graph)$/.test(p)) { if ((s.match(/(?<!\\)\$/g)?.length ?? 0) % 2) melde(`${t.id}${p}: ungerade Zahl von $`); for (const m of s.matchAll(/(?<!\\)\$((?:\\\$|[^$])+)\$/g)) setze(t.id + p, m[1]); } }
  }));
});

/** Zahlenwert einer LaTeX-Formel oder null, wenn Variablen, Wörter oder unbekannte Zeichen vorkommen */
function zahlwert(q: string): number | null {
  if (!q.trim() || /\\(text|vec|begin|to|lim|infty|dots|ldots|cdots|int|sum|prod|pm|mp|overline|operatorname|in|quad|mid|Rightarrow|equiv|mathbb|mathrm|circ|binom|frac\{d|sim|langle|det|dim|bmod|pmod|sigma|varphi|Phi|deg|colon|sphericalangle|angle|parallel|notin|subset|cup|cap|neq|bar|hat|tilde|max|min|gcd|Gamma|zeta|gamma)|[;:|!'<>]|_|\\pi\(|\d\s*\\frac|^\s*e\s*$|\d\s*,\s*\d/.test(q.replace(/\{,\}/g, ''))) return null;
  try { const a = lies(latexZuText(q)); if (variablen(a).size) return null; const w = wertVon(a); return Number.isFinite(w) ? w : null; } catch { return null; }
}
describe('Rechnungen in den Texten', () => {
  let geprueft = 0;
  /** Absichtliche Widersprüche, Rechnen modulo n und Runden auf Tausender */
  const gewollt = new Set(['0 = -4', '1 = 0', '2 \\cdot 2 = 0', '4\\,638 \\approx 5\\,000']);
  it('beide Seiten jeder reinen Zahlengleichung stimmen überein', () => sammle((melde) => {
    const pruefe = (wo: string, q: string) => {
      if (gewollt.has(q)) return;
      const teile = q.split(/(=|\\approx)/); let vorher: number | null = null, zeichen = '';
      for (const t of teile) { if (t === '=' || t === '\\approx') { zeichen = t; continue; } const w = zahlwert(t); if (w !== null && vorher !== null) { geprueft++; const d = Math.abs(w - vorher), g = Math.max(1e-12, Math.abs(vorher)); if (zeichen === '=' ? d > 1e-9 * Math.max(1, g) : d > 0.03 * g && d > 0.006) melde(`${wo}: ${q.slice(0, 110)} → ${vorher} ${zeichen} ${w}`); } vorher = w; }
    };
    for (const t of themen) for (const [p, s] of texte(t)) { if (/\/latex$/.test(p)) pruefe(t.id + p, s); else for (const m of s.matchAll(/(?<!\\)\$((?:\\\$|[^$])+)\$/g)) if (!/fehler|irrtum|antworten/.test(p)) pruefe(t.id + p, m[1]); }
  }));
  it('und es wurden wirklich viele geprüft', () => expect(geprueft).toBeGreaterThan(400));
});

describe('Aufgaben', () => {
  const alle = themen.flatMap((t) => t.aufgaben.map((a, i): [string, Aufgabe] => [`${t.id}-${i}`, a]));
  it('die Musterantwort wird angenommen', () => sammle((melde) => {
    for (const [id, a] of alle) {
      const zahl = (e: string, o: { toleranz?: number; einheit?: string }, wo = '') => { try { const w = wertVon(lies(e)); if (!Number.isFinite(w)) return melde(`${id}${wo}: ${e} ergibt ${w}`); const s = String(Number(w.toPrecision(12))); if (!/e/.test(s) && Math.abs(Number(s) - w) < 1e-13 * Math.max(1, Math.abs(w)) && !pruefeZahl(s.replace('.', ','), e, o).ok) melde(`${id}${wo}: „${s}“ wird bei ${e} abgelehnt`); if (o.toleranz && !pruefeZahl(String(w).replace('.', ','), e, o).ok) melde(`${id}${wo}: Dezimalwert von ${e} abgelehnt`); if (Math.abs(w * 1e4 - Math.round(w * 1e4)) > 1e-6 && !o.toleranz && !/sqrt|pi|\/|e/.test(e)) melde(`${id}${wo}: krummer Wert ohne Toleranz: ${e}`); } catch (x) { melde(`${id}${wo}: ${e} → ${(x as Error).message}`); } };
      if (a.art === 'zahl') zahl(a.ergebnis, a);
      if (a.art === 'schritte') a.teile.forEach((t, i) => zahl(t.ergebnis, t, ` Teil ${i + 1}`));
      if (a.art === 'formel') { try { if (!pruefeFormel(a.ergebnis, a.ergebnis).ok) melde(`${id}: Formel ${a.ergebnis} abgelehnt`); if (abgeschrieben(lies(bereinige(a.ergebnis)), a.aufgabe)) melde(`${id}: Das Ergebnis ${a.ergebnis} steht schon in der Aufgabe`); } catch (x) { melde(`${id}: ${(x as Error).message}`); } }
      if (a.art === 'text') for (const w of a.akzeptiert) if (!pruefeText(w, a.akzeptiert).ok) melde(`${id}: „${w}“ abgelehnt`);
      if (a.art === 'ordnen' && new Set(a.teile).size !== a.teile.length) melde(`${id}: gleiche Teile`);
      if (a.art === 'punkt') { if (!pruefePunkte(a.ziele, a.ziele).ok) melde(`${id}: Ziele abgelehnt`); for (const [x, y] of a.ziele) { if (x < a.x[0] || x > a.x[1] || y < a.y[0] || y > a.y[1]) melde(`${id}: Ziel (${x}|${y}) außerhalb`); if (![x, y].every(Number.isInteger)) melde(`${id}: Ziel (${x}|${y}) nicht auf dem Raster`); } if (a.graph && !Number.isFinite([-1, 0, 1, 2, 3].map(fn(a.graph)).find(Number.isFinite) ?? NaN)) melde(`${id}: Graph ${a.graph}`); }
    }
  }));
  it('jede Konstruktion ist auf dem Raster lösbar und nicht schon gelöst', () => sammle((melde) => {
    for (const [id, a] of alle) {
      if (a.art !== 'konstruktion') continue;
      for (const s of a.strecken) if (![...s].every((c) => a.punkte[c])) melde(`${id}: Strecke ${s}`);
      if (erfuellt(a, a.punkte).every(Boolean)) melde(`${id}: schon am Anfang gelöst`);
      const raster = (b: [number, number]) => Array.from({ length: Math.round((b[1] - b[0]) * 2) + 1 }, (_, i) => b[0] + i / 2), X = raster(a.x), Y = raster(a.y), v: Record<string, number> = {}; for (const [n, [x, y]] of Object.entries(a.punkte)) { v[`x_${n}`] = x; v[`y_${n}`] = y; }
      const bed = a.bedingungen.map((b) => kompiliere(lies(b.null))), suche = (i: number): boolean => { if (i === a.beweglich.length) return bed.every((f) => Math.abs(f(v)) < 1e-6); for (const x of X) for (const y of Y) { v[`x_${a.beweglich[i]}`] = x; v[`y_${a.beweglich[i]}`] = y; if (suche(i + 1)) return true; } return false; };
      if (!suche(0)) melde(`${id}: keine Lösung auf dem Raster`);
    }
  }));
});

const defs = new Map<string, SimDefinition>(await Promise.all(simIds.map(async (id): Promise<[string, SimDefinition]> => [id, (await ladeSim(id))!])));
/** Ein Schlüssel darf mehrfach vorkommen, wenn immer nur einer der Regler sichtbar ist */
const sichtbar = (d: SimDefinition, k: string, w: Record<string, unknown>) => d.params.filter((x) => x.key === k && (!x.wenn || x.wenn(w)));
const passt = (p: Param, v: unknown): string | null => p.typ === 'eingabe' && p.leer && v === '' ? null : p.typ === 'regler' ? (typeof v !== 'number' ? 'keine Zahl' : v < p.min - 1e-9 || v > p.max + 1e-9 ? `${v} außerhalb ${p.min}..${p.max}` : null) : p.typ === 'schalter' ? (typeof v === 'boolean' ? null : 'kein Schalter') : p.typ === 'auswahl' ? (p.optionen.some((o) => o.wert === v) ? null : `Option ${JSON.stringify(v)} gibt es nicht`) : typeof v !== 'string' ? 'kein Text' : p.pruefe?.(v) ?? null;
const rechnet = (d: SimDefinition, w: Record<string, unknown>): string | null => { try { for (const m of d.werte?.(w) ?? []) if (/NaN|undefined|Infinity|\[object/.test(`${m.label} ${m.wert}`)) return `Messwert ${m.label}: ${m.wert}`; for (const s of d.schritte?.(w) ?? []) if (/NaN|undefined|\[object/.test(s.titel + s.text)) return `Schritt ${s.titel}: ${s.text}`; return null; } catch (e) { return (e as Error).message; } };

describe('Werkzeuge', () => {
  it('Startwerte liegen im erlaubten Bereich und lassen sich berechnen', () => sammle((melde) => { for (const [id, d] of defs) { if (!d.modell || !d.Ansicht) melde(`${id}: unvollständig`); for (const p of d.params) { const f = passt(p, p.start); if (f) melde(`${id}.${p.key}: ${f}`); } for (const k of new Set(d.params.map((p) => p.key))) if (sichtbar(d, k, startwerte(d)).length > 1) melde(`${id}: ${k} doppelt sichtbar`); const r = rechnet(d, startwerte(d)); if (r) melde(`${id}: ${r}`); } }));
  it('alle Randwerte und Optionen lassen sich berechnen', () => sammle((melde) => { for (const [id, d] of defs) for (const p of d.params) { const w = p.typ === 'regler' ? [p.min, p.max] : p.typ === 'auswahl' ? p.optionen.map((o) => o.wert) : p.typ === 'schalter' ? [true, false] : p.vorschlaege ?? []; for (const v of w) { const r = rechnet(d, { ...startwerte(d), [p.key]: v }); if (r) melde(`${id} ${p.key}=${v}: ${r}`); } } }));
  it('jedes Experiment stellt nur Regler, die es gibt und die man sieht', () => sammle((melde) => {
    for (const t of themen) for (const e of t.experimente) {
      const id = e.werkzeug ?? t.werkzeuge[0], d = defs.get(id); if (!d) { melde(`${t.id}: ${id}`); continue; } const w = { ...startwerte(d), ...e.werte };
      for (const [k, v] of Object.entries(e.werte)) { const p = sichtbar(d, k, w)[0] ?? d.params.find((x) => x.key === k); if (!p) { if (k !== 'schritt') melde(`${t.id} „${e.titel}“: ${id} kennt ${k} nicht`); continue; } const f = passt(p, v); if (f) melde(`${t.id} „${e.titel}“: ${id}.${k} ${f}`); else if (p.wenn && !p.wenn(w) && v !== p.start) melde(`${t.id} „${e.titel}“: ${id}.${k} wirkt hier nicht`); }
      const r = rechnet(d, w); if (r) melde(`${t.id} „${e.titel}“: ${r}`);
    }
  }));
});
