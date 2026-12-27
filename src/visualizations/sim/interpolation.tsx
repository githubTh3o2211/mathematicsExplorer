import { useMemo } from 'react';
import { type Fn, interpoliere, spline } from '../../mathe/numerik';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import { fn, type Messwert, type SimDefinition, type SimProps } from '../types';

const R = 5;
/** n Stützstellen in [-5, 5]: gleichabständig mit Rand oder Tschebyscheff-Stellen, aufsteigend */
export const stuetzstellen = (n: number, art: string): number[] => Array.from({ length: n }, (_, i) => (art === 'tschebyscheff' ? -R * Math.cos(((2 * i + 1) * Math.PI) / (2 * n)) : -R + (2 * R * i) / (n - 1))).map((x) => (Math.abs(x) < 1e-12 ? 0 : x));
/** Größter Abstand auf [-5, 5] an 2001 Stellen */
export function groessterFehler(f: Fn, g: Fn): number { let m = 0; for (let i = 0; i <= 2000; i++) { const x = -R + (2 * R * i) / 2000, d = Math.abs(f(x) - g(x)); if (Number.isFinite(d)) m = Math.max(m, d); } return m; }

/** „3: 1,2; 5: -0,4“ verschiebt Punkt 3 um 1,2 nach oben und Punkt 5 um 0,4 nach unten. null bei unlesbarer Eingabe */
export function liesVerschiebung(q: string): Map<number, number> | null {
  const m = new Map<number, number>();
  for (const t of q.split(';')) { if (!t.trim()) continue; const k = /^\s*(\d+)\s*:\s*([-−+]?\d+(?:[.,]\d+)?)\s*$/.exec(t); if (!k) return null; m.set(+k[1], Number(k[2].replace(',', '.').replace('−', '-'))); }
  return m;
}
const schreibe = (m: Map<number, number>) => [...m].filter(([, v]) => v).sort((a, b) => a[0] - b[0]).map(([k, v]) => `${k}: ${String(v).replace('.', ',')}`).join('; ');

function Ansicht({ p, setze, melde }: SimProps) {
  const f = useMemo(() => fn(p.f), [p.f]), n = Math.round(p.n);
  const d = useMemo(() => {
    const v = liesVerschiebung(String(p.zug ?? '')) ?? new Map<number, number>(), xs = stuetzstellen(n, p.stellen), ys = xs.map((x, i) => f(x) + (v.get(i + 1) ?? 0)), ok = ys.every((y) => Number.isFinite(y) && Math.abs(y) < 1e8);
    const P = ok ? interpoliere(xs, ys) : () => NaN, S = ok ? spline(xs, ys) : () => NaN;
    return { v, xs, ys, ok, P, S, eP: ok ? groessterFehler(f, P) : NaN, eS: ok ? groessterFehler(f, S) : NaN };
  }, [f, n, p.stellen, p.zug]);
  const feld = useMemo<Feld>(() => { const w = Array.from({ length: 201 }, (_, i) => f(-R + i / 20)).filter((y) => Number.isFinite(y) && Math.abs(y) < 1e4), u = Math.min(0, ...w), o = Math.max(0, ...w), r = Math.max(o - u, 0.5); return { x: [-5.8, 5.8], y: [u - r * 0.95, o + r * 0.75] }; }, [f]);
  const zeichne = (s: Stift) => {
    s.achsen({ x: 'x', y: 'y' });
    s.kurve(f, F.leise, 2.4, undefined, undefined, [7, 6]);
    if (p.spline) s.kurve(d.S, F.gruen, 3, d.xs[0], d.xs[n - 1]);
    s.kurve(d.P, F.gelb, 3, -R, R);
    const m: Messwert[] = [];
    if (d.ok) {
      m.push({ label: 'Grad des Polynoms höchstens', wert: String(n - 1) }, { label: 'Größter Abstand Polynom zu f', wert: d.eP < 1e-9 ? '≈ 0' : `≈ ${fmt(d.eP, 4)}` });
      if (p.spline) m.push({ label: 'Größter Abstand Spline zu f', wert: d.eS < 1e-9 ? '≈ 0' : `≈ ${fmt(d.eS, 4)}` });
      if (d.v.size) m.push({ label: 'Verschobene Punkte', wert: String([...d.v.keys()].filter((k) => k <= n).length) });
    } else { m.push({ label: 'Polynom', wert: 'nicht möglich' }); s.text('f ist an einer Stützstelle nicht definiert.', 0, s.feld.y[1], F.rot, 0, 34, 14, 'center'); }
    melde(m);
  };
  return <Ebene feld={feld} gleich={false} zeichne={zeichne} beschreibung={`Interpolation von f(x) = ${p.f} durch ${n} Stützstellen`} punkte={d.ok ? d.xs.map((x, i) => ({ id: String(i), x, y: d.ys[i], farbe: d.v.get(i + 1) ? F.rot : F.blau, r: 5.5 })) : []}
    onPunkt={(id, _, y) => { const i = Number(id), stufe = 10 ** Math.floor(Math.log10((feld.y[1] - feld.y[0]) / 50)), v = Math.round((y - f(d.xs[i])) / stufe) * stufe, neu = new Map(d.v); neu.set(i + 1, Number(v.toPrecision(6))); setze({ zug: schreibe(neu) }); }} />;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'eingabe', key: 'f', label: 'f(x) =', start: '1/(1+x^2)', vorschlaege: ['1/(1+x^2)', 'sin(x)', 'abs(x)', 'e^(-x^2)', '0'] },
    { typ: 'regler', key: 'n', label: 'Anzahl der Stützstellen', min: 2, max: 15, schritt: 1, start: 7 },
    { typ: 'auswahl', key: 'stellen', label: 'Lage der Stützstellen', start: 'gleich', optionen: [{ wert: 'gleich', label: 'Gleiche Abstände' }, { wert: 'tschebyscheff', label: 'Tschebyscheff: am Rand dichter' }] },
    { typ: 'schalter', key: 'spline', label: 'Natürlicher kubischer Spline', start: false },
    { typ: 'eingabe', key: 'zug', label: 'Verschobene Punkte', start: '', leer: true, hinweis: 'Nummer von links und Verschiebung nach oben, etwa 3: 1,2; 5: -0,4', pruefe: (s) => (liesVerschiebung(s) ? null : 'So geht es: 3: 1,2; 5: -0,4') },
  ],
  modell: 'Interpoliert wird auf [−5, 5]. Der größte Abstand ist an 2001 Stellen gemessen. Bei gleichen Abständen kann das Polynom am Rand immer stärker ausschlagen, je mehr Stützstellen du nimmst (Runge-Phänomen). Das ist kein Rechenfehler.',
  hilfe: 'Ziehe die blauen Stützpunkte nach oben oder unten. Grau gestrichelt ist f, gelb das Polynom, grün der Spline.',
  Ansicht,
};
export default sim;
