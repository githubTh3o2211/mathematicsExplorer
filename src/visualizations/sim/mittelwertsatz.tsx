import { useMemo } from 'react';
import { ableiten } from '../../mathe/analysis';
import { kompiliere, lies } from '../../mathe/ausdruck';
import { ableitung, type Fn, nullstellen } from '../../mathe/numerik';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import { fn, type Messwert, type SimDefinition, type SimProps } from '../types';

/** Gerundete Werte tragen ein ≈ */
const ca = (x: number, d = 5) => (Math.abs(x - Number(x.toPrecision(d))) < 1e-12 * Math.max(1, Math.abs(x)) ? '' : '≈ ') + fmt(x, d);
const FELD: Feld = { x: [-5, 5], y: [-2.6, 4.7] };
export interface Mittelwert { m: number; stellen: number[]; /** f ist auf [a, b] eine Gerade */ ueberall: boolean; /** Lücke, Sprung oder Knick in (a, b) */ stoerung: number | null }

/** Alle Stellen ξ in (a, b) mit f′(ξ) = (f(b) − f(a)) / (b − a) */
export function mittelwertstellen(q: string, a: number, b: number): Mittelwert {
  const f = fn(q), m = (f(b) - f(a)) / (b - a), n = 2000, h = (b - a) / n; let d: Fn = (x) => ableitung(f, x);
  try { const g = kompiliere(ableiten(lies(q))); d = (x) => g({ x }); } catch { /* dann numerisch */ }
  const quot = (x: number, e: number) => (f(x + e) - f(x)) / e, gerade = Array.from({ length: 41 }, (_, i) => d(a + ((b - a) * (i + 0.5)) / 41)).every((s) => Math.abs(s - m) < 1e-9);
  let stoerung: number | null = null;
  for (let i = 1; i < n && stoerung === null; i++) {
    const x = a + i * h; if (!Number.isFinite(f(x))) { stoerung = x; break; }
    // Verdächtig ist ein großer Sprung der Steigung zwischen Nachbarstellen. Halbieren trennt Knick und Sprung von einer nur starken Krümmung.
    const l = quot(x, -h), r = quot(x, h);
    if (Math.abs(l - r) > 0.02 * (1 + Math.abs(l) + Math.abs(r))) {
      let u = x - h, o = x + h;
      for (let k = 0; k < 16; k++) { const c = (u + o) / 2, e = (o - u) / 4, kl = Math.abs(quot(c - e, e) - quot(c - e, -e)), kr = Math.abs(quot(c + e, e) - quot(c + e, -e)), km = Math.abs(quot(c, e) - quot(c, -e)); if (km >= kl && km >= kr) { u = c - e; o = c + e; } else if (kl > kr) o = c; else u = c; }
      // Bei glatten Funktionen schrumpft der Unterschied der Steigungen mit dem Abstand, bei Knick, Sprung und Pol bleibt oder wächst er
      const c = (u + o) / 2, sprung = (e: number) => Math.abs(quot(c, e) - quot(c, -e)), e = Math.max(o - u, 1e-7) * 4; if (sprung(e) > 0.01 && !(sprung(e) < 0.5 * sprung(8 * e))) stoerung = c;
    }
  }
  const stellen = gerade || !Number.isFinite(m) ? [] : nullstellen((x) => d(x) - m, a, b).filter((x) => x > a + 1e-9 && x < b - 1e-9 && [1e-5, -1e-5].every((e) => Math.abs(quot(x, e) - m) < 1e-2 * (1 + Math.abs(m))));
  return { m, stellen, ueberall: gerade, stoerung };
}

function Ansicht({ p, setze, melde }: SimProps) {
  const f = useMemo(() => fn(p.f), [p.f]), a = Math.min(p.a, p.b), b = Math.max(p.a, p.b), leer = b - a < 1e-9, r = useMemo(() => (leer ? null : mittelwertstellen(p.f, a, b)), [p.f, a, b, leer]);
  const fa = f(a), fb = f(b), gut = r && Number.isFinite(r.m), sehne = (x: number) => fa + r!.m * (x - a), rolle = gut && Math.abs(fa - fb) < 1e-9;
  const zeichne = (s: Stift) => {
    s.achsen({ x: 'x', y: s.w > 520 ? 'y' : undefined });
    s.vieleck([[a, s.feld.y[0]], [b, s.feld.y[0]], [b, s.feld.y[1]], [a, s.feld.y[1]]], 'rgb(127 208 230 / 0.07)');
    if (gut && p.hilfs) { s.kurve((x) => f(x) - sehne(x), F.violett, 2.2, a, b); for (const x of r.stellen) { const y = f(x) - sehne(x); s.strecke(x - 0.8, y, x + 0.8, y, F.violett, 2); s.punkt(x, y, F.violett, 4.5); } }
    s.kurve(f, F.gelb, 3);
    const m: Messwert[] = [];
    if (gut) {
      s.gerade(a, fa, b, fb, F.blau, 2.2);
      r.stellen.slice(0, 12).forEach((x, i) => { const y = f(x), L = 1.5 / Math.hypot(1, r.m); s.strecke(x - L, y - L * r.m, x + L, y + L * r.m, F.gruen, 3); s.strecke(x, y, x, 0, F.gruen, 1.2, [3, 5]); s.punkt(x, y, F.gruen, 5.5); if (r.stellen.length < 7) s.text(`ξ${r.stellen.length > 1 ? '₁₂₃₄₅₆'[i] : ''}`, x, 0, F.gruen, 0, 22, 15, 'center'); });
      m.push({ label: 'Steigung der Sekante', wert: ca(r.m, 4) });
      m.push(r.ueberall ? { label: 'Stellen ξ', wert: 'jede Stelle' } : { label: r.stellen.length === 1 ? 'Stelle ξ' : 'Stellen ξ', wert: r.stellen.length ? `${r.stellen.slice(0, 5).map((x) => ca(x, 4)).join('; ')}${r.stellen.length > 5 ? ' …' : ''}` : 'keine' });
      if (r.stoerung !== null) { m.push({ label: 'Voraussetzung verletzt bei', wert: `x ${Math.abs(r.stoerung - Math.round(r.stoerung * 1e4) / 1e4) < 1e-6 ? '=' : '≈'} ${fmt(Math.round(r.stoerung * 1e4) / 1e4)}` }); s.strecke(r.stoerung, s.feld.y[0], r.stoerung, s.feld.y[1], F.rot, 1.6, [4, 6]); s.text('Hier ist f nicht differenzierbar.', s.feld.x[0], s.feld.y[1], F.rot, 14, 28, 15); }
      else if (rolle) { m.push({ label: 'Sonderfall', wert: 'Satz von Rolle' }); s.text('f(a) = f(b): Satz von Rolle', s.feld.x[0], s.feld.y[1], F.gruen, 14, 28, 15); }
    } else m.push({ label: 'Sekante', wert: leer ? 'a und b fallen zusammen' : 'nicht definiert' });
    melde(m);
  };
  return <Ebene feld={FELD} zeichne={zeichne} beschreibung={`Graph von f(x) = ${p.f} mit Sekante zwischen ${fmt(a)} und ${fmt(b)} und parallelen Tangenten`}
    punkte={(['a', 'b'] as const).filter((k) => Number.isFinite(f(p[k]))).map((k) => ({ id: k, x: p[k], y: f(p[k]), farbe: F.blau, label: k }))}
    onPunkt={(id, x) => setze({ [id]: Math.max(-4, Math.min(4, Math.round(x * 100) / 100)) })} />;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'eingabe', key: 'f', label: 'f(x) =', start: 'x^3/6-x/2+1', vorschlaege: ['x^3/6-x/2+1', 'x^2/3', 'sin(2x)+1', 'abs(x)', '4-x^2'] },
    { typ: 'regler', key: 'a', label: 'a', min: -4, max: 4, schritt: 0.01, start: -2.5 },
    { typ: 'regler', key: 'b', label: 'b', min: -4, max: 4, schritt: 0.01, start: 3 },
    { typ: 'schalter', key: 'hilfs', label: 'Beweisidee: f minus Sekante', hinweis: 'Die violette Funktion ist an beiden Enden 0. Also gilt für sie der Satz von Rolle.', start: false },
  ],
  modell: 'Voraussetzung: f ist auf [a, b] stetig und in (a, b) differenzierbar. Dann gibt es mindestens eine Stelle ξ. Die Stellen sind numerisch bestimmt. Knicke und Lücken sucht das Programm an vielen Stellen, sehr feine kann es übersehen.',
  hilfe: 'Ziehe a und b. Die grünen Tangenten sind parallel zur blauen Sekante.',
  Ansicht,
};
export default sim;
