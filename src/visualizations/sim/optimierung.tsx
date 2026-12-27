import { useEffect, useMemo, useRef } from 'react';
import { ableitung } from '../../mathe/numerik';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import { fn2, type SimDefinition, type SimProps } from '../types';

type P2 = [number, number]; type F2 = (x: number, y: number) => number;
const FELD: Feld = { x: [-5, 5], y: [-3.6, 3.6] }, MAX = 400;
export interface Abstieg { weg: P2[]; ende: 'ziel' | 'divergiert' | 'offen' | 'undefiniert' }

/** Gradientenabstieg mit Trägheit: v ← β v − η ∇f, x ← x + v */
export function abstieg(f: F2, x0: number, y0: number, rate: number, traegheit: number, max = MAX): Abstieg {
  const weg: P2[] = [[x0, y0]]; let x = x0, y = y0, vx = 0, vy = 0;
  if (!Number.isFinite(f(x, y))) return { weg, ende: 'undefiniert' };
  for (let i = 0; i < max; i++) {
    const gx = ableitung((t) => f(t, y), x), gy = ableitung((t) => f(x, t), y); if (!Number.isFinite(gx + gy)) return { weg, ende: 'undefiniert' };
    if (Math.hypot(gx, gy) < 1e-5 && Math.hypot(vx, vy) < 1e-5) return { weg, ende: 'ziel' };
    vx = traegheit * vx - rate * gx; vy = traegheit * vy - rate * gy; x += vx; y += vy;
    if (!Number.isFinite(x + y) || Math.hypot(x, y) > 1e4) return { weg, ende: 'divergiert' };
    weg.push([x, y]);
  }
  return { weg, ende: 'offen' };
}
/** Strecken der Höhenlinie f = c über einem Gitter von Werten (Marching Squares) */
export function hoehenlinie(w: number[][], xs: number[], ys: number[], c: number): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
    const e: [number, number, number][] = [[xs[i], ys[j], w[i][j]], [xs[i + 1], ys[j], w[i + 1][j]], [xs[i + 1], ys[j + 1], w[i + 1][j + 1]], [xs[i], ys[j + 1], w[i][j + 1]]];
    if (!e.every((k) => Number.isFinite(k[2]))) continue;
    const s: P2[] = []; for (let k = 0; k < 4; k++) { const a = e[k], b = e[(k + 1) % 4]; if (a[2] < c !== b[2] < c) { const t = (c - a[2]) / (b[2] - a[2]); s.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); } }
    for (let k = 0; k + 1 < s.length; k += 2) out.push([...s[k], ...s[k + 1]]);
  }
  return out;
}

function Ansicht({ p, setze, laeuft, neustart, melde }: SimProps) {
  const f = useMemo(() => fn2(p.f), [p.f]), a = useMemo(() => abstieg(f, p.x0, p.y0, p.rate, p.traegheit), [f, p.x0, p.y0, p.rate, p.traegheit]), schritt = useRef(0);
  const karte = useMemo(() => {
    const xs = Array.from({ length: 161 }, (_, i) => -8 + i / 10), ys = Array.from({ length: 141 }, (_, i) => -7 + i / 10), w = xs.map((x) => ys.map((y) => f(x, y))), nah = xs.flatMap((x, i) => ys.flatMap((y, j) => (Math.abs(x) < 5 && Math.abs(y) < 3.7 && Number.isFinite(w[i][j]) ? [w[i][j]] : []))).sort((u, v) => u - v);
    if (!nah.length) return [];
    // Abstand der Linien wächst nach außen, damit das Tal genauso gut zu sehen ist wie der Rand
    const min = nah[0], hoch = nah[Math.floor(nah.length * 0.97)] - min || 1, n = 15;
    return Array.from({ length: n }, (_, k) => ({ t: k / (n - 1), s: hoehenlinie(w, xs, ys, min + hoch * ((k + 0.6) / n) ** 2) }));
  }, [f]);
  useEffect(() => { schritt.current = 0; }, [a, neustart]);
  const zeichne = (s: Stift, dt: number) => {
    s.achsen({ x: 'x', y: 'y', gitter: false }); const { ctx } = s;
    for (const { t, s: strecken } of karte) { ctx.beginPath(); for (const [x1, y1, x2, y2] of strecken) { ctx.moveTo(s.X(x1), s.Y(y1)); ctx.lineTo(s.X(x2), s.Y(y2)); } ctx.strokeStyle = `rgb(${Math.round(127 + 60 * t)} ${Math.round(208 - 42 * t)} ${Math.round(230 + 12 * t)} / ${0.75 - 0.35 * t})`; ctx.lineWidth = 1.5; ctx.stroke(); }
    schritt.current = Math.min(a.weg.length - 1, schritt.current + dt * Math.max(5, Math.min(a.weg.length / 7, 40)));
    const k = Math.floor(schritt.current), weg = a.weg.slice(0, k + 1), [x, y] = weg[k], gx = ableitung((t) => f(t, y), x), gy = ableitung((t) => f(x, t), y), L = Math.hypot(gx, gy);
    s.zug(weg, F.gelb, 2.2); weg.forEach(([u, v], i) => { if (i && (i < 60 || i % 5 === 0)) s.punkt(u, v, F.gelb, 2.8); });
    if (L > 1e-6) { const l = Math.min(1.1, L * 0.4) / L; s.vektor(x, y, -gx * l, -gy * l, F.gruen, 2.6); }
    s.punkt(x, y, F.text, 6);
    const fertig = k === a.weg.length - 1;
    melde([
      { label: 'Schritt', wert: String(k) }, { label: 'Punkt', wert: `≈ (${fmt(klein(x))} | ${fmt(klein(y))})` }, { label: 'f(x, y)', wert: Number.isFinite(f(x, y)) ? `≈ ${fmt(klein(f(x, y)), 4)}` : 'nicht definiert' }, { label: 'Betrag des Gradienten', wert: Number.isFinite(L) ? `≈ ${fmt(klein(L), 3)}` : 'nicht definiert' },
      { label: 'Verlauf', wert: !fertig ? 'läuft' : a.ende === 'ziel' ? 'Gradient fast 0' : a.ende === 'divergiert' ? 'läuft davon' : a.ende === 'undefiniert' ? 'f nicht definiert' : `nach ${MAX} Schritten offen` },
    ]);
  };
  const g = (v: number) => Math.max(-4, Math.min(4, Math.round(v * 20) / 20)), neu = (x: number, y: number) => setze({ x0: g(x), y0: g(y) });
  return <Ebene feld={FELD} zeichne={zeichne} laeuft={laeuft} beschreibung={`Höhenlinien von f(x, y) = ${p.f} mit dem Weg des Gradientenabstiegs`} punkte={[{ id: 'start', x: p.x0, y: p.y0 }]} onPunkt={(_, x, y) => neu(x, y)} onKlick={neu} />;
}
const klein = (x: number) => (Math.abs(x) < 1e-6 ? 0 : x);

const sim: SimDefinition = {
  params: [
    { typ: 'eingabe', key: 'f', label: 'f(x, y) =', start: 'x^2+4y^2', vorschlaege: ['x^2+4y^2', 'x^2+y^2', '(1-x)^2+5(y-x^2)^2', 'sin(x)+cos(y)+x^2/10', 'x^2-y^2', 'x^4/4-x^2+y^2'] },
    { typ: 'regler', key: 'x0', label: 'Start x', min: -4, max: 4, schritt: 0.05, start: 3 },
    { typ: 'regler', key: 'y0', label: 'Start y', min: -4, max: 4, schritt: 0.05, start: 2 },
    { typ: 'regler', key: 'rate', label: 'Schrittweite η', min: 0.01, max: 1, start: 0.1, log: true },
    { typ: 'regler', key: 'traegheit', label: 'Trägheit β', min: 0, max: 0.95, schritt: 0.05, start: 0 },
  ],
  modell: 'Der Abstieg endet, sobald der Gradient fast 0 ist. Das kann auch nur ein lokales Minimum oder ein Sattelpunkt sein. Der Gradient ist numerisch bestimmt, die Höhenlinien stehen nach außen in wachsendem Höhenabstand.',
  hilfe: 'Tippe ins Bild oder ziehe den gelben Startpunkt. Der grüne Pfeil zeigt die Richtung des steilsten Abstiegs, senkrecht zur Höhenlinie.',
  Ansicht,
};
export default sim;
