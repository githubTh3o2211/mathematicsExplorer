import { useMemo } from 'react';
import { fmt } from '../../utils/format';
import { F, pfeil } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import type { Messwert, SimDefinition, SimProps } from '../types';
import { kText } from './komplex';

export type K = [number, number];
export type Abbildung = 'quadrat' | 'kehrwert' | 'exp' | 'joukowski' | 'moebius';
const mal = ([a, b]: K, [c, d]: K): K => [a * c - b * d, a * d + b * c], durch = ([a, b]: K, [c, d]: K): K => { const n = c * c + d * d; return [(a * c + b * d) / n, (b * c - a * d) / n]; };
/** Bildpunkt f(z) und Ableitung f′(z) */
export const ABBILDUNG: Record<Abbildung, { name: string; f: (z: K) => K; d: (z: K) => K; pol: K | null }> = {
  quadrat: { name: 'w = z²', f: (z) => mal(z, z), d: ([a, b]) => [2 * a, 2 * b], pol: null },
  kehrwert: { name: 'w = 1/z', f: (z) => durch([1, 0], z), d: (z) => durch([-1, 0], mal(z, z)), pol: [0, 0] },
  exp: { name: 'w = eᶻ', f: ([a, b]) => [Math.exp(a) * Math.cos(b), Math.exp(a) * Math.sin(b)], d: ([a, b]) => [Math.exp(a) * Math.cos(b), Math.exp(a) * Math.sin(b)], pol: null },
  joukowski: { name: 'w = z + 1/z', f: (z) => { const k = durch([1, 0], z); return [z[0] + k[0], z[1] + k[1]]; }, d: (z) => { const k = durch([1, 0], mal(z, z)); return [1 - k[0], -k[1]]; }, pol: [0, 0] },
  moebius: { name: 'w = (z − 1)/(z + 1)', f: ([a, b]) => durch([a - 1, b], [a + 1, b]), d: ([a, b]) => durch([2, 0], mal([a + 1, b], [a + 1, b])), pol: [-1, 0] },
};
/** Zwei Kurvenscharen in der z-Ebene: waagrecht und senkrecht, bei Joukowski Kreise und Strahlen */
function gitter(art: Abbildung): { a: K[][]; b: K[][] } {
  const n = 160, r = (u: number, o: number) => Array.from({ length: n + 1 }, (_, i) => u + ((o - u) * i) / n);
  if (art === 'joukowski') return { a: [1, 1.25, 1.5, 1.75, 2, 2.5, 3].map((R) => r(0, 2 * Math.PI).map((w): K => [R * Math.cos(w), R * Math.sin(w)])), b: Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12).map((w) => r(1, 3).map((R): K => [R * Math.cos(w), R * Math.sin(w)])) };
  const y = art === 'exp' ? Math.PI : 2, x = art === 'exp' ? 1.5 : 2, k = 8;
  return { a: Array.from({ length: 2 * k + 1 }, (_, i) => -y + (y * i) / k).map((v) => r(-x, x).map((u): K => [u, v])), b: Array.from({ length: 2 * k + 1 }, (_, i) => -x + (x * i) / k).map((u) => r(-y, y).map((v): K => [u, v])) };
}
const klein = (x: number) => (Math.abs(x) < 1e-9 ? 0 : x);

function Ansicht({ p, setze, melde }: SimProps) {
  const art = p.f as Abbildung, A = ABBILDUNG[art] ?? ABBILDUNG.quadrat, t = p.t as number, z: K = [p.x, p.y], g = useMemo(() => gitter(art), [art]);
  // Zwischenstand auf dem geraden Weg von z nach f(z)
  const misch = (q: K): K => { const w = A.f(q); return [(1 - t) * q[0] + t * w[0], (1 - t) * q[1] + t * w[1]]; };
  const linien = useMemo(() => { const um = (l: K[]) => l.map((q): K => (A.pol && t > 0 && Math.hypot(q[0] - A.pol[0], q[1] - A.pol[1]) < 0.03 ? [NaN, NaN] : misch(q))); return { a: g.a.map(um), b: g.b.map(um) }; }, [g, art, t]);
  const feld: Feld = art === 'exp' ? { x: [-5, 5], y: [-4.8, 4.8] } : art === 'quadrat' ? { x: [-5, 5], y: [-4.4, 4.4] } : { x: [-3.6, 3.6], y: [-3.2, 3.2] };
  const zeichne = (s: Stift) => {
    s.achsen({ x: 'Re', y: 'Im', gitter: false });
    for (const l of linien.a) s.zug(l, 'rgb(127 208 230 / 0.75)', 1.5); for (const l of linien.b) s.zug(l, 'rgb(245 185 74 / 0.7)', 1.5);
    const w = A.f(z), d = A.d(z), m = misch(z), D: K = [1 - t + t * d[0], t * d[1]], ok = Number.isFinite(w[0] + w[1]);
    if (ok) {
      // Bilder zweier zueinander senkrechter Richtungen: beide werden mit derselben komplexen Zahl multipliziert
      for (const [r, f] of [[[1, 0], F.blau], [[0, 1], F.gelb]] as [K, string][]) { const v = mal(D, r), L = Math.hypot(...v); if (L < 1e-6) continue; const l = 20 + 26 * Math.min(1.6, L); pfeil(s.ctx, s.X(m[0]), s.Y(m[1]), s.X(m[0]) + (v[0] / L) * l, s.Y(m[1]) - (v[1] / L) * l, f, 4); }
      s.punkt(...m, F.text, 6); s.text(t === 0 ? 'z' : t === 1 ? 'w' : 'z → w', ...m, F.text, 11, 20, 15);
    }
    s.text(t === 1 ? A.name : t === 0 ? 'Ausgangsebene z' : `Übergang zu ${A.name}`, s.feld.x[0], s.feld.y[1], F.text, 14, 28, 17);
    const b = Math.hypot(...d), krit = b < 1e-9, r: Messwert[] = [{ label: 'z', wert: kText(z) }, { label: 'f(z)', wert: kText(w) }];
    if (ok) r.push({ label: 'Streckung |f′(z)|', wert: krit ? '0' : `≈ ${fmt(b)}` }, { label: 'Drehung', wert: krit ? 'nicht bestimmt' : `≈ ${fmt(klein((Math.atan2(d[1], d[0]) * 180) / Math.PI))}°` }, { label: 'Winkeltreu in z?', wert: krit ? 'nein, f′(z) = 0' : 'ja' });
    melde(r);
  };
  const g2 = (x: number, m: number) => Math.max(-m, Math.min(m, Math.round(x * 20) / 20));
  return <Ebene feld={feld} zeichne={zeichne} beschreibung={`Gitter unter der Abbildung ${A.name}, Fortschritt ${fmt(t * 100)} Prozent`} punkte={t === 0 ? [{ id: 'z', x: z[0], y: z[1], farbe: F.text, r: 6 }] : []} onPunkt={(_, x, y) => setze({ x: g2(x, 2), y: g2(y, 2) })} />;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'f', label: 'Abbildung', start: 'quadrat', optionen: [{ wert: 'quadrat', label: 'w = z²' }, { wert: 'kehrwert', label: 'w = 1/z' }, { wert: 'exp', label: 'w = eᶻ' }, { wert: 'joukowski', label: 'w = z + 1/z (Joukowski)' }, { wert: 'moebius', label: 'w = (z − 1)/(z + 1) (Möbius)' }] },
    { typ: 'regler', key: 't', label: 'Übergang von z zu w', min: 0, max: 1, schritt: 0.01, start: 1, zeige: (v) => `${Math.round(v * 100)} %` },
    { typ: 'regler', key: 'x', label: 'Realteil von z', min: -2, max: 2, schritt: 0.05, start: 1 },
    { typ: 'regler', key: 'y', label: 'Imaginärteil von z', min: -2, max: 2, schritt: 0.05, start: 0.5 },
  ],
  modell: 'Nur der Anfang (0 %) und das Ende (100 %) haben eine mathematische Bedeutung. Der Übergang dazwischen verschiebt jeden Punkt geradlinig und ist nur Anschauung. Bei Polen ist ein kleiner Bereich ausgespart, sehr große Bilder laufen aus dem Bild.',
  hilfe: 'Schiebe den Übergang von 0 % auf 100 %. Bei 0 % kannst du den Punkt z ziehen. Die beiden Pfeile stehen in z senkrecht und bleiben es, solange f′(z) ≠ 0 ist.',
  Ansicht,
};
export default sim;
