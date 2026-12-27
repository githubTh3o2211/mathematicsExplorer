import { useMemo } from 'react';
import { Tex } from '../../components/Text';
import { taylor } from '../../mathe/analysis';
import { type A, lies, wertVon, z } from '../../mathe/ausdruck';
import { alsBruch, type Bruch } from '../../mathe/bruch';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import { fn, type Messwert, type SimDefinition, type SimProps } from '../types';

const FELD: Feld = { x: [-7, 7], y: [-3.6, 4.2] };
export interface Glied { wert: number; bruch: Bruch | null }

/** Taylorkoeffizienten f⁽ᵏ⁾(x₀)/k! bis Grad n. null, wenn f dort nicht oft genug differenzierbar ist oder keine Regel greift */
export function koeffizienten(q: string, x0: number, n: number): Glied[] | null {
  try {
    const s = alsBruch(x0), k = taylor(lies(q), 'x', z(s ?? 0), n).map(({ koeff }: { koeff: A }): Glied => ({ wert: wertVon(koeff), bruch: koeff.t === 'z' ? koeff.w : null }));
    if (!s || !k.every((c) => Number.isFinite(c.wert))) return null;
    // An Knicken liefern die Ableitungsregeln noch Werte (sgn 0 = 0). Dann passt das Polynom nicht in der verlangten Ordnung.
    if (n && /abs|\||betrag|sign|sgn|wenn|min|max|floor|ceil/.test(q)) { const f = fn(q), m = Math.min(n, 4), T = horner(k.slice(0, m + 1), x0), h = 0.01; if (![h, -h].every((d) => Math.abs(f(x0 + d) - T(x0 + d)) < 0.3 * h ** m)) return null; }
    return k;
  } catch { return null; }
}
const horner = (k: Glied[], x0: number) => (x: number) => k.reduceRight((r, c) => r * (x - x0) + c.wert, 0);
/** Polynom als Formel, ab sieben Gliedern gekürzt */
function formel(k: Glied[], x0: number): string {
  const x = x0 === 0 ? 'x' : `(x ${x0 > 0 ? '-' : '+'} ${fmt(Math.abs(x0)).replace(',', '{,}')})`, t: string[] = [];
  k.forEach((c, i) => {
    if (c.bruch ? c.bruch.istNull : Math.abs(c.wert) < 1e-12) return;
    const neg = c.wert < 0, b = c.bruch && c.bruch.n < 100000n ? (c.bruch.istNegativ ? c.bruch.neg() : c.bruch) : null, zahl = b ? b.tex() : fmt(Math.abs(c.wert)).replace(',', '{,}').replace(/ · 10(.*)/, (_, e: string) => ` \\cdot 10^{${[...e].map((q) => (q === '⁻' ? '-' : '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(q))).join('')}}`);
    t.push(`${neg ? '-' : t.length ? '+' : ''} ${i && b?.istEins ? '' : zahl} ${i ? x + (i > 1 ? `^{${i}}` : '') : ''}`);
  });
  return t.length ? (t.length > 6 ? `${t.slice(0, 5).join(' ')} \\dots` : t.join(' ')) : '0';
}

function Ansicht({ p, setze, melde }: SimProps) {
  const f = useMemo(() => fn(p.f), [p.f]), n = Math.round(p.n), alle = useMemo(() => koeffizienten(p.f, p.x0, 12) ?? koeffizienten(p.f, p.x0, n), [p.f, p.x0, n]);
  const k = useMemo(() => alle?.slice(0, n + 1) ?? null, [alle, n]), T = useMemo(() => (k ? horner(k, p.x0) : () => NaN), [k, p.x0]);
  const zeichne = (s: Stift) => {
    s.achsen({ x: 'x', y: 'y' });
    if (k) {
      s.flaeche((x) => { const y = f(x); return Number.isFinite(y) ? y : T(x); }, s.feld.x[0], s.feld.x[1], 'rgb(242 132 108 / 0.13)', T);
      if (alle) for (let i = Math.max(0, n - 2); i < n; i++) s.kurve(horner(alle.slice(0, i + 1), p.x0), 'rgb(127 208 230 / 0.3)', 1.4);
    }
    s.kurve(f, F.gelb, 3.4); s.kurve(T, F.blau, 2.6);
    const y = f(p.stelle), t = T(p.stelle), m: Messwert[] = [];
    if (k) {
      s.strecke(p.stelle, y, p.stelle, t, F.rot, 3); s.punkt(p.stelle, t, F.blau, 5);
      m.push({ label: `f(${fmt(p.stelle)})`, wert: Number.isFinite(y) ? `≈ ${fmt(y, 6)}` : 'nicht definiert' }, { label: `T(${fmt(p.stelle)})`, wert: `≈ ${fmt(t, 6)}` });
      if (Number.isFinite(y)) m.push({ label: 'Fehler |f − T|', wert: Math.abs(y - t) < 1e-15 ? '0' : `≈ ${fmt(Math.abs(y - t), 3)}` });
      m.push({ label: `Koeffizient bei Grad ${n}`, wert: k[n].bruch ? k[n].bruch!.text().replace('-', '−') : `≈ ${fmt(k[n].wert, 5)}` });
    } else m.push({ label: 'Taylorpolynom', wert: 'nicht bestimmbar' });
    melde(m);
  };
  const y0 = f(p.x0), ys = f(p.stelle);
  return (
    <>
      <Ebene feld={FELD} zeichne={zeichne} beschreibung={`Graph von f(x) = ${p.f} und Taylorpolynom vom Grad ${n} um ${fmt(p.x0)}`}
        punkte={[...(Number.isFinite(ys) ? [{ id: 'stelle', x: p.stelle, y: ys, farbe: F.rot, r: 5 }] : []), ...(Number.isFinite(y0) ? [{ id: 'x0', x: p.x0, y: y0, farbe: F.text, label: 'x₀' }] : [])]}
        onPunkt={(id, x) => setze(id === 'x0' ? { x0: Math.max(-3, Math.min(3, Math.round(x * 10) / 10)) } : { stelle: Math.max(-6, Math.min(6, Math.round(x * 100) / 100)) })} />
      <div style={{ position: 'absolute', left: '0.9rem', top: '0.8rem', maxWidth: 'calc(100% - 1.8rem)', overflow: 'hidden', padding: '0.25rem 0.7rem', borderRadius: 6, background: 'rgb(7 22 28 / 0.86)', color: F.blau, pointerEvents: 'none' }}>
        {k ? <Tex>{`T_{${n}}(x) ${k.every((c) => c.bruch) ? '=' : '\\approx'} ${formel(k, p.x0)}`}</Tex> : 'Hier lässt sich kein Taylorpolynom bestimmen.'}
      </div>
    </>
  );
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'eingabe', key: 'f', label: 'f(x) =', start: 'sin(x)', vorschlaege: ['sin(x)', 'cos(x)', 'e^x', 'ln(1+x)', '1/(1+x^2)', 'sqrt(1+x)', 'atan(x)'] },
    { typ: 'regler', key: 'x0', label: 'Entwicklungsstelle x₀', min: -3, max: 3, schritt: 0.1, start: 0 },
    { typ: 'regler', key: 'n', label: 'Grad n', min: 0, max: 12, schritt: 1, start: 3 },
    { typ: 'regler', key: 'stelle', label: 'Vergleichsstelle', min: -6, max: 6, schritt: 0.01, start: 2 },
  ],
  modell: 'Die Koeffizienten stammen aus den exakten Ableitungen, Funktionswerte und Fehler sind gerundet. Ein höherer Grad hilft nicht überall: Bei ln(1 + x) oder 1/(1 + x²) um 0 wird der Fehler für |x| > 1 immer größer.',
  hilfe: 'Gelb ist f, blau das Taylorpolynom, blass die beiden Grade davor. Ziehe die Entwicklungsstelle oder den roten Vergleichspunkt am Graphen.',
  Ansicht,
};
export default sim;
