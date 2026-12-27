import { useEffect, useMemo, useRef } from 'react';
import { mod } from '../../mathe/zahlen';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import type { SimDefinition, SimProps } from '../types';

const PI = Math.PI, MODEN = 160;
export type Anfang = 'stufe' | 'spitze' | 'sinus';
/** Anfangswerte auf [0, π], an den Enden 0 */
export const ANFANG: Record<Anfang, (x: number) => number> = {
  stufe: (x) => (x > PI / 4 && x < (3 * PI) / 4 ? 1 : 0),
  spitze: (x) => Math.max(0, 1 - Math.abs(x - PI / 3) / 0.35),
  sinus: (x) => Math.sin(x),
};
/** Sinuskoeffizienten bₖ = 2/π ∫ u₀ sin(kx) dx, exakt integriert */
export function koeffizient(a: Anfang, k: number): number {
  if (a === 'sinus') return k === 1 ? 1 : 0;
  if (a === 'stufe') return ((2 / PI) * (Math.cos((k * PI) / 4) - Math.cos((3 * k * PI) / 4))) / k;
  return ((2 / PI) * Math.sin((k * PI) / 3) * 2 * (1 - Math.cos(k * 0.35))) / (0.35 * k * k);
}
/** Lösung der Wärmeleitungsgleichung. s = k · t */
export const waerme = (a: Anfang) => { const b = Array.from({ length: MODEN }, (_, i) => koeffizient(a, i + 1)); return (x: number, s: number) => { if (s < 4e-4) return ANFANG[a](x); let r = 0; for (let i = 0; i < MODEN; i++) { const d = (i + 1) ** 2 * s; if (d > 40) break; r += b[i] * Math.exp(-d) * Math.sin((i + 1) * x); } return r; }; };
/** Lösung der Wellengleichung nach d’Alembert mit festen Enden. s = c · t */
export const welle = (a: Anfang) => { const u = (x: number) => { const t = mod(x, 2 * PI); return t <= PI ? ANFANG[a](t) : -ANFANG[a](2 * PI - t); }; return (x: number, s: number) => (u(x - s) + u(x + s)) / 2; };

const FELD: Feld = { x: [-0.28, PI + 0.28], y: [-0.62, 1.3] }, FELD_W: Feld = { x: [-0.28, PI + 0.28], y: [-1.55, 1.3] };
/** Blau (kalt) über dunkel nach Gelb (warm) */
const ton = (v: number) => { const t = Math.max(0, Math.min(1, v)), k = [[24, 58, 72], [150, 88, 92], [242, 132, 108], [245, 185, 74], [255, 240, 205]], i = Math.min(3, Math.floor(t * 4)), u = t * 4 - i; return `rgb(${k[i].map((c, j) => Math.round(c + u * (k[i + 1][j] - c))).join(' ')})`; };

function Ansicht({ p, laeuft, neustart, melde }: SimProps) {
  const a = p.anfang as Anfang, istWelle = p.gleichung === 'welle', u = useMemo(() => (istWelle ? welle(a) : waerme(a)), [istWelle, a]), z = useRef({ t: 0, s: 0 });
  useEffect(() => { z.current = { t: 0, s: 0 }; }, [neustart, istWelle, a]);
  const zeichne = (s: Stift, dt: number) => {
    const d = dt * (istWelle ? 0.8 : 0.25); z.current.t += d; z.current.s += d * p.k; const S = z.current.s;
    s.achsen({ x: 'x', y: 'u', zahlen: false, gitter: false });
    for (const [x, t] of [[PI / 2, 'π/2'], [PI, 'π']] as const) s.text(t, x, 0, F.leise, 0, 19, 13.5, 'center'); s.text('1', 0, 1, F.leise, -9, 5, 13.5, 'right'); s.strecke(0, 1, PI, 1, F.linie, 1, [4, 6]);
    s.kurve(ANFANG[a], F.leise, 1.8, 0, PI, [6, 6]);
    if (!istWelle) {
      const n = 160, w = PI / n; for (let i = 0; i < n; i++) s.vieleck([[i * w, -0.2], [(i + 1.15) * w, -0.2], [(i + 1.15) * w, -0.36], [i * w, -0.36]].map(([x, y]) => [Math.min(PI, x), y]), ton(u((i + 0.5) * w, S)));
      s.vieleck([[0, -0.2], [PI, -0.2], [PI, -0.36], [0, -0.36]], undefined, F.leise, 1.2);
      s.flaeche((x) => u(x, S), 0, PI, 'rgb(245 185 74 / 0.15)');
    }
    s.kurve((x) => u(x, S), F.gelb, 3.2, 0, PI);
    for (const x of [0, PI]) s.punkt(x, 0, F.blau, 6);
    let max = -9, min = 9, summe = 0; const n = 400; for (let i = 0; i < n; i++) { const v = u(((i + 0.5) * PI) / n, S); max = Math.max(max, v); min = Math.min(min, v); summe += (v * PI) / n; }
    melde([
      { label: 'Zeit t', wert: fmt(z.current.t, 3) }, { label: istWelle ? 'Größte Auslenkung' : 'Höchste Temperatur', wert: `≈ ${fmt(Math.abs(max) < 1e-4 ? 0 : max, 3)}` },
      istWelle ? { label: 'Kleinste Auslenkung', wert: `≈ ${fmt(Math.abs(min) < 1e-4 ? 0 : min, 3)}` } : { label: 'Wärme im Stab ∫ u dx', wert: `≈ ${fmt(summe < 1e-4 ? 0 : summe, 3)}` },
      ...(istWelle ? [{ label: 'Schwingungsdauer 2π/c', wert: `≈ ${fmt((2 * PI) / p.k)}` }] : [{ label: 'Halbwertszeit der langsamsten Schwingung', wert: `≈ ${fmt(Math.LN2 / p.k)}` }]),
    ]);
  };
  return <Ebene feld={istWelle ? FELD_W : FELD} gleich={false} fest zeichne={zeichne} laeuft={laeuft} beschreibung={istWelle ? 'Schwingende Saite mit festen Enden' : 'Temperaturverlauf in einem Stab, dessen Enden kalt gehalten werden'} />;
}

const sim: SimDefinition = {
  params: [
    { typ: 'auswahl', key: 'gleichung', label: 'Gleichung', start: 'waerme', optionen: [{ wert: 'waerme', label: 'Wärmeleitung: uₜ = k · uₓₓ' }, { wert: 'welle', label: 'Welle: uₜₜ = c² · uₓₓ' }] },
    { typ: 'auswahl', key: 'anfang', label: 'Anfangsverteilung', start: 'stufe', optionen: [{ wert: 'stufe', label: 'Stufe' }, { wert: 'spitze', label: 'Spitze' }, { wert: 'sinus', label: 'Sinusbogen' }] },
    { typ: 'regler', key: 'k', label: 'Leitfähigkeit k', name: (p) => (p.gleichung === 'welle' ? 'Wellengeschwindigkeit c' : 'Temperaturleitfähigkeit k'), min: 0.1, max: 3, schritt: 0.1, start: 1 },
  ],
  modell: 'Stab und Saite reichen von 0 bis π, beide Enden bleiben auf 0. Alles ist ohne Einheiten. Die Wärme ist als Fourier-Reihe mit 160 Gliedern gerechnet, die Welle mit der Formel von d’Alembert ohne Dämpfung. Stufe und Spitze sind nicht glatt, die Wellengleichung gilt dort nur in einem schwächeren Sinn.',
  hilfe: 'Gestrichelt ist der Anfang. Zurücksetzen startet neu. Vergleiche: Wärme glättet sofort alle Kanten, die Welle behält sie.',
  Ansicht,
};
export default sim;
