import { useEffect, useMemo, useRef } from 'react';
import { fmt } from '../../utils/format';
import { F, kreis } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import type { SimDefinition, SimProps } from '../types';

const G = 9.81, N = 1200, LUPE = 0.4, PAUSE = 1.1;
type P2 = [number, number];
export interface Bahn { name: string; farbe: string; /** Bahnpunkte, y zeigt nach unten */ pts: P2[]; /** Zeit in Sekunden bis zu jedem Punkt */ t: number[]; zeit: number }

/** Rollwinkel θ der Zykloide x = r(θ − sin θ), y = r(1 − cos θ) durch (b, h) */
export function zykloidenwinkel(b: number, h: number): number {
  let u = 1e-6, o = 2 * Math.PI - 1e-9; for (let i = 0; i < 100; i++) { const m = (u + o) / 2; if ((m - Math.sin(m)) / (1 - Math.cos(m)) < b / h) u = m; else o = m; } return (u + o) / 2;
}
/**
 * Reibungsfreie Fahrt aus der Ruhe: Aus mgy = mv²/2 folgt v = √(2gy).
 * Der Parameter läuft wie u² statt u. Damit bleibt dt = ds/v am Start endlich, wo v = 0 ist. v wird in der Mitte jedes Stücks genommen.
 */
export function fahre(name: string, farbe: string, k: (s: number) => P2): Bahn {
  const pts: P2[] = [k(0)], t = [0];
  for (let i = 1; i <= N; i++) { const q = k((i / N) ** 2), m = k(((i - 0.5) / N) ** 2), p = pts[i - 1], ds = Math.hypot(m[0] - p[0], m[1] - p[1]) + Math.hypot(q[0] - m[0], q[1] - m[1]); t.push(t[i - 1] + ds / Math.sqrt(2 * G * m[1])); pts.push(q); }
  return { name, farbe, pts, t, zeit: t[N] };
}
/** Vier Bahnen von (0, 0) nach (b, h) unter dem Start. Kreisbogen und Parabel beginnen senkrecht. */
export function bahnen(b: number, h: number): Bahn[] {
  const R = (b * b + h * h) / (2 * b), phi = Math.atan2(h, R - b), th = zykloidenwinkel(b, h), r = h / (1 - Math.cos(th));
  return [
    fahre('Gerade', F.blau, (s) => [b * s, h * s]), fahre('Parabel', F.violett, (s) => [b * s * s, h * s]),
    fahre('Kreisbogen', F.rot, (s) => [R * (1 - Math.cos(phi * s)), R * Math.sin(phi * s)]), fahre('Zykloide', F.gelb, (s) => [r * (th * s - Math.sin(th * s)), r * (1 - Math.cos(th * s))]),
  ];
}
/** Ort zur Zeit t */
function ort(q: Bahn, t: number): P2 { if (t >= q.zeit) return q.pts[N]; let u = 0, o = N; while (o - u > 1) { const m = (u + o) >> 1; if (q.t[m] <= t) u = m; else o = m; } const k = (t - q.t[u]) / (q.t[o] - q.t[u]), a = q.pts[u], b = q.pts[o]; return [a[0] + k * (b[0] - a[0]), a[1] + k * (b[1] - a[1])]; }

function Ansicht({ p, laeuft, neustart, melde }: SimProps) {
  const b = p.breite, h = p.hoehe, alle = useMemo(() => bahnen(b, h), [b, h]), t = useRef(0), max = Math.max(...alle.map((q) => q.zeit)), tief = Math.max(...alle.flatMap((q) => q.pts.map((x) => x[1])));
  useEffect(() => { t.current = 0; }, [b, h, neustart]);
  const rang = useMemo(() => [...alle].sort((x, y) => x.zeit - y.zeit), [alle]);
  const feld = useMemo<Feld>(() => ({ x: [-0.09 * b - 0.15, b * 1.09 + 0.15], y: [-tief - 0.2 * tief - 0.15, tief * 0.3 + 0.1] }), [b, tief]);
  const zeichne = (s: Stift, dt: number) => {
    t.current += dt * LUPE; if (t.current > max + PAUSE * LUPE) t.current = 0; const T = t.current;
    const [x0, x1] = s.feld.x; for (let y = 0; y >= s.feld.y[0]; y -= 0.5) s.strecke(x0, y, x1, y, F.linie, y ? 0.6 : 1.4, y ? [2, 7] : []);
    for (const q of alle) s.zug(q.pts.map(([x, y]) => [x, -y]), q.farbe, q.name === 'Zykloide' ? 3.4 : 2.4);
    s.punkt(0, 0, F.text, 5); s.punkt(b, -h, F.text, 5); s.text('A', 0, 0, F.text, -8, -12, 15, 'center'); s.text('B', b, -h, F.text, 13, 5, 15);
    for (const q of alle) { const [x, y] = ort(q, T); kreis(s.ctx, s.X(x), s.Y(-y), 9.5, F.grund); kreis(s.ctx, s.X(x), s.Y(-y), 8, q.farbe); }
    rang.forEach((q, i) => { const da = T >= q.zeit; s.text(`${q.name}${da ? `: ${i + 1}. Platz` : ''}`, x0, s.feld.y[1], q.farbe, 14 + (s.w < 620 ? (i % 2) * s.w * 0.48 : (i * (s.w - 28)) / 4), 24 + (s.w < 620 ? Math.floor(i / 2) * 21 : 0), 14.5); });
    melde([{ label: 'Zeit seit dem Start', wert: `${fmt(Math.min(T, max), 3)} s` }, ...rang.map((q) => ({ label: q.name, wert: `≈ ${q.zeit.toFixed(4).replace('.', ',')} s` }))]);
  };
  return <Ebene feld={feld} fest zeichne={zeichne} laeuft={laeuft} beschreibung={`Vier Kugeln gleiten von A nach B auf Gerade, Parabel, Kreisbogen und Zykloide. Schnellste Bahn: ${rang[0].name}`} />;
}

const sim: SimDefinition = {
  params: [
    { typ: 'regler', key: 'breite', label: 'Breite', min: 1, max: 6, schritt: 0.1, start: 4, einheit: 'm' },
    { typ: 'regler', key: 'hoehe', label: 'Höhe', min: 1, max: 4, schritt: 0.1, start: 2, einheit: 'm' },
  ],
  modell: 'Die Kugeln gleiten ohne Reibung und starten aus der Ruhe. Aus der Energieerhaltung folgt v = √(2gy) mit g = 9,81 m/s² und der durchfallenen Höhe y. Würden sie rollen statt gleiten, dauerte jede Fahrt gleich viel länger, die Reihenfolge bliebe. Der Ablauf ist auf 40 % verlangsamt, die Zeiten sind echt und numerisch berechnet.',
  hilfe: 'Ändere Breite und Höhe. Die Zykloide gewinnt immer, bei flachen Strecken führt sie sogar tiefer als B.',
  Ansicht,
};
export default sim;
