import { useMemo } from 'react';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import type { Messwert, SimDefinition, SimProps } from '../types';

export type Punkt = [number, number];
const rechts = (a: number, b: number, x: number) => x ** 3 + a * x + b;
/** Summe P + Q auf y² = x³ + ax + b. null steht für den Punkt O im Unendlichen */
export function addiere(P: Punkt | null, Q: Punkt | null, a: number): { summe: Punkt | null; dritter: Punkt | null; m: number } {
  if (!P || !Q) return { summe: P ?? Q, dritter: null, m: NaN };
  const gleich = Math.abs(P[0] - Q[0]) < 1e-9;
  if (gleich && Math.abs(P[1] + Q[1]) < 1e-9) return { summe: null, dritter: null, m: Infinity };
  const m = gleich ? (3 * P[0] ** 2 + a) / (2 * P[1]) : (Q[1] - P[1]) / (Q[0] - P[0]), x = m * m - P[0] - Q[0], y = P[1] + m * (x - P[0]);
  return { summe: [x, -y], dritter: [x, y], m };
}
/** Nächste Stelle zu x, an der die Kurve reelle Punkte hat */
export function aufKurve(a: number, b: number, x: number): number {
  if (rechts(a, b, x) >= 0) return x;
  for (let d = 0.005; d < 12; d += 0.005) for (const v of [x + d, x - d]) if (rechts(a, b, v) >= 0) { let u = v > x ? v - 0.005 : v + 0.005, o = v; for (let i = 0; i < 60; i++) { const m = (u + o) / 2; if (rechts(a, b, m) >= 0) o = m; else u = m; } return o; }
  return x;
}
const FELD: Feld = { x: [-4.5, 5.5], y: [-5.2, 5.2] }, sauber = (x: number) => (Math.abs(x) < 1e-9 ? 0 : x);
const paar = ([x, y]: Punkt) => `${[x, y].every((v) => Math.abs(v - Number(v.toPrecision(3))) < 1e-9) ? '' : '≈ '}(${fmt(sauber(x))} | ${fmt(sauber(y))})`;

function Ansicht({ p, setze, melde }: SimProps) {
  const { a, b } = p, d = useMemo(() => {
    const x1 = aufKurve(a, b, p.x1), x2 = aufKurve(a, b, p.x2), P: Punkt = [x1, (p.unten1 ? -1 : 1) * Math.sqrt(Math.max(0, rechts(a, b, x1)))], Q: Punkt = [x2, (p.unten2 ? -1 : 1) * Math.sqrt(Math.max(0, rechts(a, b, x2)))];
    return { P, Q, ...addiere(P, Q, a), D: sauber(-16 * (4 * a ** 3 + 27 * b ** 2)) };
  }, [a, b, p.x1, p.x2, p.unten1, p.unten2]);
  // Ovale und offene Äste getrennt abtasten, dicht an den Stellen mit y = 0
  const aeste = useMemo(() => {
    const N: number[] = [], out: Punkt[][] = []; for (let x = -6; x < 6; x += 0.01) { const u = rechts(a, b, x), v = rechts(a, b, x + 0.01); if (u < 0 !== v < 0) { let l = x, r = x + 0.01; for (let i = 0; i < 50; i++) { const m = (l + r) / 2; if (rechts(a, b, m) < 0 === u < 0) l = m; else r = m; } N.push((l + r) / 2); } }
    const teil = (l: number, r: number) => { const n = 300, o = Array.from({ length: n + 1 }, (_, i): Punkt => { const x = (l + r) / 2 - ((r - l) / 2) * Math.cos((Math.PI * i) / n); return [x, Math.sqrt(Math.max(0, rechts(a, b, x)))]; }); return [...o].reverse().concat(o.map(([x, y]): Punkt => [x, -y])); };
    if (N.length === 3) { out.push([...teil(N[0], N[1]), teil(N[0], N[1])[0]]); out.push(teil(N[2], 40)); } else out.push(teil(N[0] ?? -6, 40));
    return out;
  }, [a, b]);
  const zeichne = (s: Stift) => {
    s.achsen({ x: 'x', y: 'y' }); for (const l of aeste) s.zug(l, F.gelb, 3);
    const { P, Q, summe: R, dritter: S, D } = d, m: Messwert[] = [{ label: 'P', wert: paar(P) }, { label: 'Q', wert: paar(Q) }], doppelt = Math.hypot(P[0] - Q[0], P[1] - Q[1]) < 1e-9;
    if (!D) s.text('Die Kurve hat eine Spitze oder kreuzt sich selbst.', s.feld.x[0], s.feld.y[1], F.rot, 14, 26, s.w < 520 ? 13 : 15);
    if (S && R) {
      s.gerade(...P, P[0] + 1, P[1] + d.m, F.blau, 2.2); s.strecke(...S, ...R, F.gruen, 2, [6, 6]); s.punkt(...S, F.blau, 6); s.punkt(...R, F.gruen, 7);
      s.text(doppelt ? 'P + P' : 'P + Q', ...R, F.gruen, 12, R[1] < 0 ? 20 : -8, 16);
      m.push({ label: doppelt ? 'Steigung der Tangente' : 'Steigung der Geraden', wert: `≈ ${fmt(sauber(d.m))}` }, { label: 'Dritter Schnittpunkt', wert: paar(S) }, { label: doppelt ? 'P + P' : 'P + Q', wert: paar(R) });
    } else { s.strecke(P[0], s.feld.y[0], P[0], s.feld.y[1], F.blau, 2.2); s.text('P + Q = O, der Punkt im Unendlichen', s.feld.x[0], s.feld.y[1], F.gruen, 14, D ? 26 : 48, s.w < 520 ? 13 : 15); m.push({ label: 'P + Q', wert: 'O (im Unendlichen)' }); }
    m.push({ label: 'Diskriminante −16(4a³ + 27b²)', wert: fmt(D, 5) }); if (!D) m.push({ label: 'Elliptische Kurve?', wert: 'nein, nicht glatt' });
    melde(m);
  };
  return <Ebene feld={FELD} zeichne={zeichne} beschreibung={`Kurve y² = x³ + ${fmt(a)}x + ${fmt(b)} mit der Addition zweier Punkte`} punkte={[{ id: '1', x: d.P[0], y: d.P[1], farbe: F.text, label: 'P' }, { id: '2', x: d.Q[0], y: d.Q[1], farbe: F.text, label: 'Q' }]}
    onPunkt={(id, x, y) => { const v = Math.max(-3, Math.min(5, Math.round(x * 100) / 100)), andere = id === '1' ? d.Q : d.P; setze({ [`x${id}`]: Math.abs(v - andere[0]) < 0.06 ? Math.max(-3, Math.min(5, andere[0])) : v, [`unten${id}`]: y < 0 }); }} />;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'regler', key: 'a', label: 'a', min: -5, max: 5, schritt: 0.1, start: -2 },
    { typ: 'regler', key: 'b', label: 'b', min: -5, max: 5, schritt: 0.1, start: 2 },
    { typ: 'regler', key: 'x1', label: 'P: x-Wert', min: -3, max: 5, schritt: 0.01, start: -1 },
    { typ: 'schalter', key: 'unten1', label: 'P auf der unteren Hälfte', start: false },
    { typ: 'regler', key: 'x2', label: 'Q: x-Wert', min: -3, max: 5, schritt: 0.01, start: 0 },
    { typ: 'schalter', key: 'unten2', label: 'Q auf der unteren Hälfte', start: false },
  ],
  modell: 'Gezeigt sind nur reelle Punkte, Koordinaten sind gerundet. Hat die Kurve an der eingestellten Stelle keinen Punkt, rückt er zur nächsten Stelle mit einem Punkt. In der Kryptografie rechnet man mit denselben Formeln, aber modulo einer großen Primzahl. Ein Bild wie dieses gibt es dort nicht.',
  hilfe: 'Ziehe P und Q auf der Kurve. Die Gerade durch beide trifft die Kurve ein drittes Mal, die Spiegelung an der x-Achse ist die Summe. Schiebe Q auf P für die Tangente.',
  Ansicht,
};
export default sim;
