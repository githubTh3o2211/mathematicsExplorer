import { useMemo } from 'react';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import { fn, type Messwert, type SimDefinition, type SimProps } from '../types';

/** Gerundete Werte tragen ein ≈ */
const ca = (x: number, d = 5) => (Math.abs(x - Number(x.toPrecision(d))) < 1e-12 * Math.max(1, Math.abs(x)) ? '' : '≈ ') + fmt(x, d);
const WEIT = 20000;
/** Glieder oder Partialsummen ab n = 1. Bricht ab, sobald ein Wert nicht mehr darstellbar ist. */
export function glieder(a: (n: number) => number, reihe: boolean, bis = WEIT): number[] {
  const out: number[] = []; let s = 0;
  for (let n = 1; n <= bis; n++) { const w = a(n); if (reihe) s += w; const y = reihe ? s : w; if (!Number.isFinite(y) && n > 3) break; out.push(y); }
  return out;
}
/**
 * Kleinster Index N, ab dem alle geprüften Werte im ε-Streifen um g liegen.
 * null, wenn noch im letzten Zehntel ein Wert außerhalb liegt.
 */
export function indexN(w: number[], g: number, eps: number): number | null {
  let letzte = 0;
  for (let i = w.length; i > 0; i--) if (!(Math.abs(w[i - 1] - g) < eps)) { letzte = i; break; }
  return letzte > w.length * 0.9 ? null : letzte + 1;
}

function Ansicht({ p, setze, melde }: SimProps) {
  const n = Math.round(p.n), a = useMemo(() => fn(p.a, {}, 'n'), [p.a]), w = useMemo(() => glieder(a, p.reihe), [a, p.reihe]), g = useMemo(() => fn(p.grenze)(0), [p.grenze]);
  const N = useMemo(() => (Number.isFinite(g) ? indexN(w, g, p.eps) : null), [w, g, p.eps]);
  const feld = useMemo<Feld>(() => {
    const v = [...w.slice(0, n), ...(p.reihe ? Array.from({ length: n }, (_, i) => a(i + 1)) : []), 0, ...(Number.isFinite(g) ? [g + 1.15, g - 0.35] : [])].filter((y) => Number.isFinite(y) && Math.abs(y) < 1e6);
    const u = Math.min(...v), o = Math.max(...v), r = (o - u) * 0.09 || 1;
    return { x: [-n * 0.045 - 0.4, n + 0.8], y: [u - r * 1.8, o + r] };
  }, [w, a, n, g, p.reihe]);
  const zeichne = (s: Stift) => {
    s.achsen({ x: 'n', y: p.reihe ? 'sₙ' : 'aₙ' });
    if (Number.isFinite(g)) {
      const [x0, x1] = s.feld.x;
      s.vieleck([[x0, g - p.eps], [x1, g - p.eps], [x1, g + p.eps], [x0, g + p.eps]], 'rgb(147 208 140 / 0.14)');
      s.strecke(x0, g + p.eps, x1, g + p.eps, F.gruen, 1.2, [6, 5]); s.strecke(x0, g - p.eps, x1, g - p.eps, F.gruen, 1.2, [6, 5]); s.strecke(x0, g, x1, g, F.gruen, 1.8);
      s.text(`ε-Streifen um g ${Number.isInteger(g) ? '=' : '≈'} ${fmt(g, 4)}`, s.feld.x[1], g + p.eps, F.gruen, -10, -8, 13.5, 'right');
      if (N !== null && N <= n) { s.strecke(N, s.feld.y[0], N, s.feld.y[1], F.text, 1.4, [4, 5]); s.text(`N = ${N}`, N, s.feld.y[1], F.text, 8, 22, 15); }
    }
    const r = Math.max(2, Math.min(5, s.ex * 0.32));
    if (p.reihe) for (let i = 1; i <= n; i++) s.strecke(i, 0, i, a(i), 'rgb(127 208 230 / 0.6)', Math.max(1.5, Math.min(5, s.ex * 0.3)));
    if (p.reihe) s.zug(w.slice(0, n).map((y, i) => [i + 1, y]), 'rgb(245 185 74 / 0.35)', 1.2);
    w.slice(0, n).forEach((y, i) => s.punkt(i + 1, y, Number.isFinite(g) && Math.abs(y - g) < p.eps ? F.gruen : F.gelb, r));
    const m: Messwert[] = [], k = Math.min(n, w.length);
    if (k) m.push({ label: p.reihe ? `Partialsumme s${tief(k)}` : `Glied a${tief(k)}`, wert: Number.isFinite(w[k - 1]) ? ca(w[k - 1], 6) : 'nicht definiert' });
    if (p.reihe && w.length > n) m.push({ label: `s${tief(w.length)}`, wert: ca(w[w.length - 1], 6) });
    if (Number.isFinite(g) && k && w.some(Number.isFinite)) m.push(...(Number.isFinite(w[k - 1]) ? [{ label: `Abstand zu g bei n = ${k}`, wert: ca(Math.abs(w[k - 1] - g), 3) }] : []), { label: `Index N zu ε = ${fmt(p.eps)}`, wert: N === null ? 'keiner gefunden' : String(N) }, { label: 'Geprüft bis n', wert: w.length.toLocaleString('de-DE') });
    melde(m);
  };
  return <Ebene feld={feld} gleich={false} zeichne={zeichne} beschreibung={`${p.reihe ? 'Partialsummen' : 'Glieder'} der Folge ${p.a} mit einem Streifen der Breite ε um ${fmt(g)}`}
    punkte={Number.isFinite(g) ? [{ id: 'eps', x: 0, y: g + p.eps, farbe: F.gruen, label: 'ε', r: 6 }] : []}
    onPunkt={(_, __, y) => setze({ eps: Math.max(0.01, Math.min(1, Math.round((y - g) * 100) / 100)) })} />;
}
const tief = (n: number) => String(n).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[+d]);

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'eingabe', key: 'a', label: 'aₙ =', start: '1/n', hinweis: 'Ausdruck in n, erstes Glied bei n = 1', vorschlaege: ['1/n', '(-1)^n/n', '(1+1/n)^n', 'n/(n+1)', '1/n^2', '(1/2)^n', '(-1)^n', 'sqrt(n)'] },
    { typ: 'schalter', key: 'reihe', label: 'Reihe: Glieder aufsummieren', start: false },
    { typ: 'eingabe', key: 'grenze', label: 'Vermuteter Grenzwert g', start: '0', hinweis: 'Auch e, pi^2/6 oder ln(2)' },
    { typ: 'regler', key: 'eps', label: 'ε', min: 0.01, max: 1, schritt: 0.01, start: 0.2 },
    { typ: 'regler', key: 'n', label: 'Gezeichnete Glieder', min: 5, max: 200, schritt: 1, start: 30 },
  ],
  modell: 'N ist durch Nachrechnen von höchstens 20 000 Gliedern gefunden. Endlich viele Glieder beweisen keinen Grenzwert: Dafür musst du für jedes ε > 0 zeigen, dass ab einem N alle Glieder im Streifen liegen.',
  hilfe: 'Ziehe den grünen Punkt ε. Grüne Glieder liegen im Streifen zwischen g − ε und g + ε, gelbe außerhalb. Ab N liegen alle geprüften Glieder darin.',
  Ansicht,
};
export default sim;
