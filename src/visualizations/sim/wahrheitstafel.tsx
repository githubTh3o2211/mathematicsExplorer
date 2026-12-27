import { useMemo, useState, type CSSProperties } from 'react';
import { F } from '../Canvas2D';
import type { Messwert, SimDefinition, SimProps } from '../types';

type Op = '&' | '|' | '^' | '->' | '<->';
export type Formel = { t: 'v'; n: string } | { t: 'k'; w: boolean } | { t: '!'; a: Formel } | { t: Op; a: Formel; b: Formel };
/** Bindungsstärke: ! vor & vor ^ vor | vor -> vor <-> */
const STAERKE: Record<Op, number> = { '<->': 1, '->': 2, '|': 3, '^': 4, '&': 5 };
const ZEICHEN: Record<Op, string> = { '<->': '↔', '->': '→', '|': '∨', '^': '⊕', '&': '∧' };
const MAX_VAR = 5;

function zerlege(q: string): string[] {
  const s = q.replace(/\bnicht\b/gi, '!').replace(/\bund\b/gi, '&').replace(/\boder\b/gi, '|').replace(/[¬~]/g, '!').replace(/∧|&&/g, '&').replace(/∨|\|\|/g, '|').replace(/⊕/g, '^').replace(/↔|⇔|<=>/g, '<->').replace(/→|⇒|=>/g, '->'), aus: string[] = [];
  for (let i = 0; i < s.length;) {
    if (/\s/.test(s[i])) { i++; continue; }
    const z = ['<->', '->'].find((k) => s.startsWith(k, i)) ?? s[i];
    if (!/^(<->|->|[!&|^()A-Za-z01])$/.test(z)) throw new Error(`Das Zeichen „${z}“ verstehe ich nicht.`);
    aus.push(/[a-z]/.test(z) ? z.toUpperCase() : z); i += z.length;
  }
  return aus;
}
const zeige = (t: string) => ZEICHEN[t as Op] ?? (t === '!' ? '¬' : t);
/** Liest eine aussagenlogische Formel. Wirft bei Tippfehlern eine verständliche Meldung. */
export function liesFormel(q: string): Formel {
  if (q.length > 160) throw new Error('Die Formel ist zu lang, höchstens 160 Zeichen.');
  const t = zerlege(q); let i = 0;
  const atom = (): Formel => {
    const z = t[i++];
    if (z === undefined) throw new Error(i > 1 ? `Nach „${zeige(t[i - 2])}“ fehlt noch etwas.` : 'Hier fehlt noch eine Formel.');
    if (z === '!') return { t: '!', a: atom() };
    if (z === '(') { const a = binaer(1); if (t[i] !== ')') throw new Error(t[i] ? `Vor „${zeige(t[i])}“ fehlt ein Verknüpfungszeichen.` : 'Eine Klammer ist nicht geschlossen.'); i++; return a; }
    if (z === ')') throw new Error(t[i - 2] === '(' ? 'Die Klammer ist leer.' : i === 1 ? 'Die Formel beginnt mit einer schließenden Klammer.' : `Vor „)“ fehlt eine Aussage.`);
    if (z === '0' || z === '1') return { t: 'k', w: z === '1' };
    if (/^[A-Z]$/.test(z)) return { t: 'v', n: z };
    throw new Error(`Vor „${zeige(z)}“ fehlt eine Aussage.`);
  };
  const binaer = (min: number): Formel => {
    let a = atom();
    while (t[i] in STAERKE && STAERKE[t[i] as Op] >= min) { const o = t[i++] as Op, s = STAERKE[o]; a = { t: o, a, b: binaer(o === '->' ? s : s + 1) }; }
    return a;
  };
  const f = binaer(1);
  if (i < t.length) throw new Error(t[i] === ')' ? 'Eine schließende Klammer ist zu viel.' : `Vor „${zeige(t[i])}“ fehlt ein Verknüpfungszeichen.`);
  const v = variablen(f); if (v.length > MAX_VAR) throw new Error(`Höchstens ${MAX_VAR} verschiedene Buchstaben, es sind ${v.length}.`);
  return f;
}
export function variablen(f: Formel, m = new Set<string>()): string[] { const g = (x: Formel) => { if (x.t === 'v') m.add(x.n); else if (x.t === '!') g(x.a); else if (x.t !== 'k') { g(x.a); g(x.b); } }; g(f); return [...m].sort(); }
export function werteAus(f: Formel, v: Record<string, boolean>): boolean {
  switch (f.t) { case 'v': return v[f.n]; case 'k': return f.w; case '!': return !werteAus(f.a, v); case '&': return werteAus(f.a, v) && werteAus(f.b, v); case '|': return werteAus(f.a, v) || werteAus(f.b, v); case '^': return werteAus(f.a, v) !== werteAus(f.b, v); case '->': return !werteAus(f.a, v) || werteAus(f.b, v); default: return werteAus(f.a, v) === werteAus(f.b, v); }
}
export function formelText(f: Formel): string {
  if (f.t === 'v') return f.n; if (f.t === 'k') return f.w ? '1' : '0';
  const k = (x: Formel, min: number) => (x.t in STAERKE && STAERKE[x.t as Op] < min ? `(${formelText(x)})` : formelText(x));
  if (f.t === '!') return `¬${k(f.a, 9)}`;
  const s = STAERKE[f.t]; return `${k(f.a, f.t === '->' ? s + 1 : s)} ${ZEICHEN[f.t]} ${k(f.b, f.t === '->' ? s : s + 1)}`;
}
/** Alle zusammengesetzten Teilformeln von innen nach außen, jede nur einmal */
export function teilformeln(f: Formel): Formel[] { const m = new Map<string, Formel>(), g = (x: Formel) => { if (x.t === 'v' || x.t === 'k') return; g(x.a); if (x.t !== '!') g(x.b); const t = formelText(x); if (!m.has(t)) m.set(t, x); }; g(f); return [...m.values()]; }
/** Alle Belegungen, beginnend mit lauter wahr */
export const belegungen = (v: string[]) => Array.from({ length: 2 ** v.length }, (_, i) => Object.fromEntries(v.map((n, j) => [n, !((i >> (v.length - 1 - j)) & 1)])));

const versuch = (q: string) => { try { return q.trim() ? liesFormel(q) : null; } catch { return null; } };
export const pruefe = (q: string) => { try { liesFormel(q); return null; } catch (e) { return (e as Error).message; } };
function analyse(p: any) {
  const f = versuch(String(p.formel)), g = f && versuch(String(p.zweite ?? '')); if (!f) return null;
  const v = variablen(f, new Set(g ? variablen(g) : [])), zeilen = belegungen(v), a = zeilen.map((z) => werteAus(f, z)), b = g ? zeilen.map((z) => werteAus(g, z)) : null;
  return { f, g, v, zeilen, a, b, wahr: a.filter(Boolean).length, anders: b ? a.findIndex((w, i) => w !== b[i]) : -1 };
}
const art = (wahr: number, n: number) => (wahr === n ? 'Tautologie, immer wahr' : wahr === 0 ? 'Widerspruch, nie wahr' : 'erfüllbar, nicht immer wahr');
const wf = (b: boolean) => (b ? 'w' : 'f');

function Ansicht({ p }: SimProps) {
  const r = useMemo(() => analyse(p), [p.formel, p.zweite]), [wahl, setWahl] = useState(0);
  if (!r) return <p className="leise">Die Tafel erscheint, sobald die erste Formel vollständig ist.</p>;
  const { f, g, v, zeilen } = r, i = Math.min(wahl, zeilen.length - 1), bel = zeilen[i], tf = formelText(f), spalten = teilformeln(f), sg = g ? teilformeln(g).filter((x) => !spalten.some((y) => formelText(y) === formelText(x)) || formelText(x) === formelText(g)) : [];
  if (!spalten.length) spalten.push(f); if (g && !sg.length) sg.push(g);
  const zelle: CSSProperties = { padding: '0.36rem 0.8rem', textAlign: 'center', whiteSpace: 'nowrap', borderBottom: `1px solid ${F.linie}` };
  const kopf = (x: Formel, haupt: boolean, farbe: string, erste: boolean, k: string) => <th key={k} scope="col" style={{ ...zelle, fontWeight: haupt ? 700 : 520, color: haupt ? farbe : F.leise, borderLeft: erste ? `2px solid ${F.leise}` : undefined }}>{formelText(x)}</th>;
  const wert = (x: Formel, z: Record<string, boolean>, haupt: boolean, erste: boolean, k: string) => { const w = werteAus(x, z); return <td key={k} style={{ ...zelle, color: w ? F.gruen : F.rot, fontWeight: haupt ? 750 : 520, background: haupt ? (w ? 'rgb(147 208 140 / 0.16)' : 'rgb(242 132 108 / 0.14)') : undefined, borderLeft: erste ? `2px solid ${F.leise}` : undefined }}>{wf(w)}</td>; };
  const urteil = r.wahr === zeilen.length ? 'ist immer wahr, eine Tautologie.' : r.wahr === 0 ? 'ist nie wahr, ein Widerspruch.' : `ist in ${r.wahr} von ${zeilen.length} Zeilen wahr.`;
  return (
    <div style={{ display: 'grid', gap: '1rem', minWidth: 0 }}>
      <div role="group" aria-label="Belegung" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
        {v.map((n, j) => <button key={n} type="button" className="knopf klein" aria-pressed={bel[n]} onClick={() => setWahl(i ^ (1 << (v.length - 1 - j)))}>{n} ist {bel[n] ? 'wahr' : 'falsch'}</button>)}
        <span aria-live="polite">Dann ist {tf} <strong style={{ color: r.a[i] ? F.gruen : F.rot }}>{r.a[i] ? 'wahr' : 'falsch'}</strong>{r.b && g ? <> und {formelText(g)} <strong style={{ color: r.b[i] ? F.gruen : F.rot }}>{r.b[i] ? 'wahr' : 'falsch'}</strong></> : null}.</span>
      </div>
      <div style={{ overflowX: 'auto', maxWidth: '100%' }} tabIndex={0} role="region" aria-label="Wahrheitstafel">
        <table style={{ borderCollapse: 'collapse', fontSize: '1.05rem', fontVariantNumeric: 'tabular-nums' }}>
          <thead><tr>{v.map((n) => <th key={n} scope="col" style={{ ...zelle, fontWeight: 700 }}>{n}</th>)}{spalten.map((x, j) => kopf(x, formelText(x) === tf, F.gelb, j === 0, `f${j}`))}{sg.map((x, j) => kopf(x, formelText(x) === formelText(g!), F.blau, j === 0, `g${j}`))}</tr></thead>
          <tbody>{zeilen.map((z, k) => <tr key={k} onClick={() => setWahl(k)} style={{ cursor: 'pointer', background: k === i ? 'rgb(245 185 74 / 0.16)' : undefined }}>{v.map((n) => <td key={n} style={{ ...zelle, color: z[n] ? F.text : F.leise }}>{wf(z[n])}</td>)}{spalten.map((x, j) => wert(x, z, formelText(x) === tf, j === 0, `f${j}`))}{sg.map((x, j) => wert(x, z, formelText(x) === formelText(g!), j === 0, `g${j}`))}</tr>)}</tbody>
        </table>
      </div>
      <p style={{ margin: 0 }}><strong style={{ color: F.gelb }}>{tf}</strong> {urteil}</p>
      {g && <p style={{ margin: 0 }}><strong style={{ color: F.blau }}>{formelText(g)}</strong> {r.anders < 0 ? 'hat in jeder Zeile denselben Wert. Beide Formeln sind äquivalent.' : `hat nicht immer denselben Wert, zum Beispiel für ${v.map((n) => `${n} = ${wf(zeilen[r.anders][n])}`).join(', ')}. Die Formeln sind nicht äquivalent.`}</p>}
    </div>
  );
}

const sim: SimDefinition = {
  statisch: true, frei: true,
  params: [
    { typ: 'eingabe', key: 'formel', label: 'Formel', start: '(A -> B) & A -> B', hinweis: '! nicht, & und, | oder, -> folgt, <-> genau dann, ^ entweder oder', pruefe, vorschlaege: ['(A -> B) & A -> B', '!(A & B)', 'A | !A', 'A & !A', '(A -> B) & (B -> C) -> (A -> C)'] },
    { typ: 'eingabe', key: 'zweite', label: 'Zweite Formel zum Vergleich', start: '', leer: true, pruefe, vorschlaege: ['!A | !B', '!B -> !A', 'B -> A'] },
  ],
  werte: (p) => {
    const r = analyse(p); if (!r) return [];
    const m: Messwert[] = [{ label: 'Zeilen', wert: `${r.zeilen.length} = 2${'⁰¹²³⁴⁵'[r.v.length]}` }, { label: 'Wahr in', wert: `${r.wahr} von ${r.zeilen.length}` }, { label: 'Art', wert: art(r.wahr, r.zeilen.length) }];
    if (r.b) m.push({ label: 'Äquivalent zur zweiten', wert: r.anders < 0 ? 'ja' : 'nein' });
    return m;
  },
  modell: `Klassische Aussagenlogik: Jede Aussage ist wahr (w) oder falsch (f). Ohne Klammern bindet ¬ am stärksten, dann ∧, ⊕, ∨, →, ↔. Mehrere Pfeile → werden von rechts geklammert. Höchstens ${MAX_VAR} verschiedene Aussagen.`,
  hilfe: 'Klicke auf eine Zeile oder schalte die Aussagen über der Tafel um. Auch die Wörter nicht, und, oder sind erlaubt.',
  Ansicht,
};
export default sim;
