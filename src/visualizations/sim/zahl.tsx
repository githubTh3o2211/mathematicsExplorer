import { useState } from 'react';
import { istPrim, primfaktoren, teiler } from '../../mathe/zahlen';
import { F } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';

const HOCH = '⁰¹²³⁴⁵⁶⁷⁸⁹', hoch = (n: number) => String(n).replace(/\d/g, (d) => HOCH[+d]), TIEF = '₀₁₂₃₄₅₆₇₈₉', tief = (n: number) => String(n).replace(/\d/g, (d) => TIEF[+d]);
const FARBEN = [F.gelb, F.blau, F.rot, F.gruen, F.violett];
const inBasis = (n: number, b: number) => n.toString(b).toUpperCase();
const zerlegung = (n: number) => (n < 2 ? 'keine' : primfaktoren(n).map(([p, k]) => p + (k > 1 ? hoch(k) : '')).join(' · '));

export interface Knoten { n: number; kinder: Knoten[] }
/** Faktorbaum. `klein`: immer den kleinsten Primfaktor abspalten, sonst in zwei möglichst gleich große Faktoren zerlegen */
export function faktorbaum(n: number, klein = false): Knoten {
  if (n < 4 || istPrim(n)) return { n, kinder: [] };
  const t = teiler(n), a = klein ? t[1] : t[Math.floor((t.length - 1) / 2)];
  return { n, kinder: [faktorbaum(a, klein), faktorbaum(n / a, klein)] };
}
function lege(k: Knoten) {
  const out: { n: number; x: number; y: number; prim: boolean; vx?: number; vy?: number }[] = []; let x = 0, tiefe = 0;
  const gehe = (q: Knoten, y: number): number => { tiefe = Math.max(tiefe, y); const i = out.push({ n: q.n, x: 0, y, prim: !q.kinder.length }) - 1; if (!q.kinder.length) out[i].x = x++; else { const von = out.length, xs = q.kinder.map((c) => gehe(c, y + 1)); out[i].x = (xs[0] + xs[1]) / 2; for (let j = von; j < out.length; j++) if (out[j].y === y + 1 && out[j].vx === undefined) { out[j].vx = out[i].x; out[j].vy = y; } } return out[i].x; };
  gehe(k, 0); return { knoten: out, breite: x, tiefe: tiefe + 1 };
}

function Teiler({ n }: { n: number }) {
  const paare = teiler(n).filter((a) => a * a <= n).map((a) => [a, n / a]), [wahl, setWahl] = useState(0), gemeinsam = n <= 120, k = Math.min(wahl, paare.length - 1);
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.1rem 1.4rem', alignItems: 'flex-end', justifyContent: 'center' }}>
      {paare.map(([a, b], i) => {
        // Kleine Zahlen: gleicher Maßstab, jedes Kästchen ist 1. Große Zahlen: jedes Rechteck passt in sein eigenes Feld.
        const e = gemeinsam ? Math.max(3, Math.min(26, 300 / Math.sqrt(n) / 1.6)) : 0, B = gemeinsam ? b * e : Math.max(3, 130 * Math.min(1, b / b)), H = gemeinsam ? a * e : Math.max(3, (130 * a) / b), an = i === k;
        return (
          <button key={a} type="button" onClick={() => setWahl(i)} aria-pressed={an} aria-label={`${a} mal ${b}`} style={{ background: 'none', border: 0, cursor: 'pointer', display: 'grid', justifyItems: 'center', gap: 6, padding: 4, maxWidth: '100%', minWidth: 60, minHeight: 44 }}>
            <svg viewBox={`-1 -1 ${B + 2} ${H + 2}`} width={B + 2} style={{ maxWidth: '100%', height: 'auto' }} aria-hidden><rect width={B} height={H} fill={an ? F.gelb : F.blau} fillOpacity={an ? 0.95 : 0.7} rx="1" />{gemeinsam && <path d={Array.from({ length: b - 1 }, (_, j) => `M${(j + 1) * e} 0V${H}`).join('') + Array.from({ length: a - 1 }, (_, j) => `M0 ${(j + 1) * e}H${B}`).join('')} stroke={F.grund} strokeWidth="1.2" />}</svg>
            <span style={{ fontSize: '1.15rem', fontWeight: 640, color: an ? F.gelb : F.text, whiteSpace: 'nowrap' }}>{a} · {b}</span>
          </button>
        );
      })}
    </div>
  );
}

function Baum({ n, klein }: { n: number; klein: boolean }) {
  const { knoten, breite, tiefe } = lege(faktorbaum(n, klein)), X = (x: number) => (x + 0.5) * 78, Y = (y: number) => 32 + y * 76;
  return (
    <svg viewBox={`0 0 ${breite * 78} ${tiefe * 76 - 10}`} style={{ width: '100%', maxWidth: Math.max(180, breite * 92), height: 'auto', maxHeight: '34rem' }} role="img" aria-label={`Faktorbaum: ${n} = ${zerlegung(n)}`}>
      {knoten.map((k, i) => k.vx !== undefined && <path key={i} d={`M${X(k.vx)} ${Y(k.vy!)}L${X(k.x)} ${Y(k.y)}`} stroke={F.leise} strokeWidth="2.5" />)}
      {knoten.map((k, i) => <g key={i}>{k.prim ? <circle cx={X(k.x)} cy={Y(k.y)} r="25" fill={n > 1 ? F.gruen : F.blau} /> : <rect x={X(k.x) - 31} y={Y(k.y) - 21} width="62" height="42" rx="10" fill={F.flaeche} stroke={F.leise} strokeWidth="2" />}<text x={X(k.x)} y={Y(k.y) + 7} textAnchor="middle" fontSize={k.n > 999 && k.prim ? 17 : 21} fontWeight="660" fill={k.prim ? F.grund : F.text} fontFamily='"Archivo Variable", system-ui, sans-serif'>{k.n}</text></g>)}
    </svg>
  );
}

function Stellen({ n, basis, setze }: { n: number; basis: number; setze: (n: number) => void }) {
  const z = inBasis(n, basis).split(''), L = z.length;
  const rest: [number, number, number][] = []; for (let m = n; m > 0; m = Math.floor(m / basis)) rest.push([m, Math.floor(m / basis), m % basis]);
  return (
    <div style={{ display: 'grid', gap: '1.1rem', justifyItems: 'center' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
        {z.map((d, i) => {
          const e = L - 1 - i, w = basis ** e, v = parseInt(d, basis), neu = n + (v === basis - 1 ? -v * w : w);
          return (
            <button key={e} type="button" disabled={neu < 1 || neu > 9999} onClick={() => setze(neu)} aria-label={`Stelle ${w}: Ziffer ${d}, weiterdrehen`} style={{ minWidth: 58, padding: '0.35rem 0.4rem', borderRadius: 10, border: `1px solid ${v ? FARBEN[e % 5] : F.linie}`, background: F.flaeche, cursor: 'pointer', display: 'grid', justifyItems: 'center', lineHeight: 1.25, color: F.text }}>
              <span style={{ color: F.leise, fontSize: '0.92rem' }}>{basis}{hoch(e)}</span><span style={{ fontSize: '2rem', fontWeight: 680, color: v ? FARBEN[e % 5] : F.leise }}>{d}</span><span style={{ color: F.leise, fontSize: '0.92rem' }}>{v} · {w}</span>
            </button>
          );
        })}
      </div>
      <p style={{ fontSize: '1.15rem', textAlign: 'center' }}>{z.map((d, i) => parseInt(d, basis) * basis ** (L - 1 - i)).filter(Boolean).join(' + ')} = <strong>{n}</strong></p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.8rem 2.4rem', justifyContent: 'center' }}>
        <div><p style={{ color: F.leise, marginBottom: 4 }}>Immer durch {basis} teilen, Reste von unten nach oben lesen</p>
          <table style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.05rem', borderCollapse: 'collapse', margin: '0 auto' }}><tbody>{rest.map(([m, q, r], i) => <tr key={i}><td style={{ textAlign: 'right' }}>{m} : {basis} =</td><td style={{ textAlign: 'right', padding: '0 0.6rem' }}>{q}</td><td style={{ color: F.leise }}>Rest</td><td style={{ paddingLeft: '0.5rem', fontWeight: 680, color: r ? FARBEN[i % 5] : F.leise }}>{r}{r > 9 ? ` = ${r.toString(basis).toUpperCase()}` : ''}</td></tr>)}</tbody></table></div>
      </div>
    </div>
  );
}

const N = (p: any) => Math.max(1, Math.min(9999, Math.round(p.n)));
function Ansicht({ p, setze }: SimProps) {
  const n = N(p), t = teiler(n), knopf = (d: number) => <button type="button" className="knopf" aria-label={d > 0 ? 'Nächste Zahl' : 'Vorige Zahl'} disabled={n + d < 1 || n + d > 9999} style={{ minWidth: 48, minHeight: 48, justifyContent: 'center', fontSize: '1.4rem', padding: 0 }} onClick={() => setze({ n: n + d })}>{d > 0 ? '+' : '−'}</button>;
  return (
    <div style={{ display: 'grid', gap: '1.2rem', justifyItems: 'center' }}>
      <div style={{ display: 'flex', gap: '1.1rem', alignItems: 'center' }}>{knopf(-1)}<div style={{ fontSize: '3rem', fontWeight: 680, lineHeight: 1, minWidth: '2.6ch', textAlign: 'center' }}>{n}</div>{knopf(1)}</div>
      {p.ansicht === 'teiler' && <><p style={{ fontSize: '1.1rem', textAlign: 'center' }}>{n === 1 ? 'Die 1 hat nur einen Teiler. Sie ist keine Primzahl.' : t.length === 2 ? `Nur ein Rechteck geht: ${n} ist eine Primzahl.` : `${Math.ceil(t.length / 2)} Rechtecke mit ${n} Kästchen. Ihre Seiten sind die Teiler.`}</p><Teiler key={n} n={n} /><p style={{ color: F.leise, textAlign: 'center' }}>Teiler: {t.join(', ')}</p></>}
      {p.ansicht === 'faktorbaum' && <><Baum n={n} klein={p.baum === 'klein'} /><p style={{ fontSize: '1.3rem', fontWeight: 640, textAlign: 'center' }}>{n === 1 ? 'Die 1 lässt sich nicht in Primfaktoren zerlegen.' : istPrim(n) ? `${n} ist eine Primzahl` : `${n} = ${zerlegung(n)}`}</p></>}
      {p.ansicht === 'stellen' && <Stellen n={n} basis={p.basis} setze={(m) => setze({ n: m })} />}
    </div>
  );
}

const sim: SimDefinition = {
  statisch: true, frei: true,
  params: [
    { typ: 'regler', key: 'n', label: 'Zahl', min: 1, max: 9999, schritt: 1, start: 60, zeige: String },
    { typ: 'auswahl', key: 'ansicht', label: 'Ansicht', start: 'teiler', optionen: [{ wert: 'teiler', label: 'Teiler als Rechtecke' }, { wert: 'faktorbaum', label: 'Primfaktorbaum' }, { wert: 'stellen', label: 'Zahlensysteme' }] },
    { typ: 'regler', key: 'basis', label: 'Basis', min: 2, max: 16, schritt: 1, start: 2, wenn: (p) => p.ansicht === 'stellen' },
    { typ: 'auswahl', key: 'baum', label: 'So wird zerlegt', start: 'ausgewogen', optionen: [{ wert: 'ausgewogen', label: 'In etwa gleich große Faktoren' }, { wert: 'klein', label: 'Kleinster Primfaktor zuerst' }], wenn: (p) => p.ansicht === 'faktorbaum' },
  ],
  werte: (p) => {
    const n = N(p), t = teiler(n), echt = t.slice(0, -1).reduce((a, b) => a + b, 0);
    if (p.ansicht === 'stellen') return [{ label: 'Dezimal (10)', wert: String(n) }, { label: 'Binär (2)', wert: inBasis(n, 2) }, { label: 'Hexadezimal (16)', wert: inBasis(n, 16) }, ...([2, 10, 16].includes(p.basis) ? [] : [{ label: `Basis ${p.basis}`, wert: inBasis(n, p.basis) + tief(p.basis) }])];
    return [{ label: 'Primfaktoren', wert: zerlegung(n) }, { label: 'Anzahl der Teiler', wert: String(t.length) }, { label: 'Primzahl', wert: istPrim(n) ? 'ja' : 'nein' }, { label: 'Quadratzahl', wert: Number.isInteger(Math.sqrt(n)) ? `ja, ${Math.sqrt(n)}²` : 'nein' }, { label: 'Summe der echten Teiler', wert: `${echt}${echt === n ? ', vollkommen' : ''}` }];
  },
  modell: 'Bis 120 ist jedes Kästchen eine 1 und alle Rechtecke haben denselben Maßstab. Bei größeren Zahlen zählt nur das Seitenverhältnis, sehr schmale Rechtecke sind etwas zu dick gezeichnet.',
  hilfe: 'Mit + und − gehst du zur Nachbarzahl. Bei den Zahlensystemen dreht ein Klick eine Ziffer weiter.',
  Ansicht,
};
export default sim;
