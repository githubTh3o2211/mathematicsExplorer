import { useEffect, useMemo, useRef } from 'react';
import { mittelwert, regression, summe } from '../../mathe/statistik';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import type { Messwert, SimDefinition, SimProps } from '../types';

type P2 = [number, number];
const FELD: Feld = { x: [-0.8, 11], y: [-1.4, 10.6] }, MAX = 60;
const DATEN: Record<string, P2[]> = {
  positiv: [[1, 2], [2, 2.5], [3, 4.5], [4, 4], [5, 6], [6, 5.5], [7, 7.5], [8, 7], [9, 9]],
  negativ: [[1, 8.5], [2, 8], [3, 6.5], [4, 7], [5, 5], [6, 4.5], [7, 3], [8, 3.5], [9, 1.5]],
  ohne: [[1, 5], [2, 8], [2.5, 2], [4, 6.5], [4.5, 3.5], [5.5, 8.5], [6, 1.5], [7, 5], [8, 7.5], [9, 3.5]],
  ausreisser: [[1, 2], [2, 2.5], [3, 3], [4, 3.5], [5, 4], [6, 4.5], [7, 5], [9.5, 0.5]],
};
/** Liest „1|2; 3,5|4“ */
export function liesPunkte(s: string): P2[] | string {
  const aus: P2[] = [];
  for (const t of s.split(';').map((c) => c.trim()).filter(Boolean)) { const z = t.replace(/[()]/g, '').split(/[|\s]+/).filter(Boolean).map((c) => Number(c.replace(',', '.').replace('−', '-'))); if (z.length !== 2 || !z.every(Number.isFinite)) return `„${t}“ ist kein Punkt. Schreibe x|y, zum Beispiel 3|4,5.`; if (z.some((c) => Math.abs(c) > 100)) return 'Koordinaten nur zwischen −100 und 100.'; aus.push(z as P2); }
  return aus.length > MAX ? `Höchstens ${MAX} Punkte.` : aus;
}
const schreib = (d: P2[]) => d.map((q) => q.map((c) => String(c).replace('.', ',')).join('|')).join('; ');
const daten = (p: any) => { const e = String(p.punkte ?? '').trim() ? liesPunkte(String(p.punkte)) : null; return Array.isArray(e) ? e : DATEN[p.daten] ?? DATEN.positiv; };
const rund = (v: number, o: number) => Math.max(0, Math.min(o, Math.round(v * 10) / 10));

function Ansicht({ p, setze }: SimProps) {
  const d = daten(p), text = schreib(d), r = useMemo(() => (d.length > 1 ? regression(d.map((q) => q[0]), d.map((q) => q[1])) : { m: NaN, b: NaN, r: NaN }), [text]), vor = useRef({ daten: p.daten, punkte: p.punkte });
  useEffect(() => { const v = vor.current; if (v.daten !== p.daten && p.punkte && v.punkte === p.punkte) setze({ punkte: '' }); vor.current = { daten: p.daten, punkte: p.punkte }; }, [p.daten, p.punkte]);
  const f = (x: number) => r.m * x + r.b;
  const zeichne = (s: Stift) => {
    s.achsen({ x: 'x', y: 'y' });
    if (Number.isFinite(r.m)) {
      if (p.quadrate) for (const [x, y] of d) { const e = y - f(x), k = Math.abs(e), dir = e * r.m > 0 ? -1 : 1; s.vieleck([[x, y], [x + dir * k, y], [x + dir * k, f(x)], [x, f(x)]], 'rgb(127 208 230 / 0.16)', 'rgb(127 208 230 / 0.55)', 1.2); }
      for (const [x, y] of d) s.strecke(x, y, x, f(x), F.rot, 2);
      s.gerade(0, f(0), 1, f(1), F.gruen, 3);
      const mx = mittelwert(d.map((q) => q[0])), my = mittelwert(d.map((q) => q[1])); s.ctx.strokeStyle = F.text; s.ctx.lineWidth = 2; const X = s.X(mx), Y = s.Y(my); s.ctx.beginPath(); s.ctx.moveTo(X - 7, Y); s.ctx.lineTo(X + 7, Y); s.ctx.moveTo(X, Y - 7); s.ctx.lineTo(X, Y + 7); s.ctx.stroke(); s.text('S', mx, my, F.text, 9, 18, 14);
    }
  };
  return <Ebene feld={FELD} zeichne={zeichne} beschreibung={`${d.length} Datenpunkte mit Ausgleichsgerade, Korrelation ${fmt(r.r)}`} punkte={d.map(([x, y], i) => ({ id: String(i), x, y, farbe: F.gelb, r: 6 }))}
    onPunkt={(id, x, y) => { const n = d.map((q) => [...q] as P2); n[+id] = [rund(x, 10), rund(y, 10)]; const t = schreib(n); if (t !== text) setze({ punkte: t }); }}
    onKlick={(x, y) => { if (d.length < MAX && x > -0.3 && x < 10.3 && y > -0.3 && y < 10.3) setze({ punkte: schreib([...d, [rund(x, 10), rund(y, 10)]]) }); }} />;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'daten', label: 'Daten', start: 'positiv', optionen: [{ wert: 'positiv', label: 'Steigender Zusammenhang' }, { wert: 'negativ', label: 'Fallender Zusammenhang' }, { wert: 'ohne', label: 'Kaum Zusammenhang' }, { wert: 'ausreisser', label: 'Mit Ausreißer' }] },
    { typ: 'schalter', key: 'quadrate', label: 'Quadrate der Abweichungen', start: true },
    { typ: 'eingabe', key: 'punkte', label: 'Eigene Punkte', start: '', leer: true, hinweis: 'Zum Beispiel 1|2; 3|4,5. Leer: die Daten oben.', pruefe: (s) => { const d = liesPunkte(s); return Array.isArray(d) ? (d.length < 2 ? 'Für eine Gerade sind mindestens zwei Punkte nötig.' : null) : d; } },
  ],
  werte: (p) => {
    const d = daten(p), m: Messwert[] = [{ label: 'Punkte', wert: String(d.length) }]; if (d.length < 2) return m;
    const r = regression(d.map((q) => q[0]), d.map((q) => q[1])); if (!Number.isFinite(r.m)) return [...m, { label: 'Ausgleichsgerade', wert: 'nicht bestimmbar, alle x gleich' }];
    return [...m, { label: 'Ausgleichsgerade', wert: `y ≈ ${fmt(r.m)}x ${r.b < 0 ? '−' : '+'} ${fmt(Math.abs(r.b))}` }, { label: 'Summe der Quadrate', wert: `≈ ${fmt(summe(d.map(([x, y]) => (y - r.m * x - r.b) ** 2)), 4)}` }, { label: 'Korrelation r', wert: Number.isFinite(r.r) ? `≈ ${fmt(r.r)}` : 'nicht erklärt' }, { label: 'Bestimmtheitsmaß r²', wert: Number.isFinite(r.r) ? `≈ ${fmt(r.r ** 2)}` : 'nicht erklärt' }];
  },
  modell: 'Die Gerade macht die Summe der senkrechten Abstandsquadrate so klein wie möglich und geht immer durch den Schwerpunkt S. Eine Korrelation nahe 1 oder −1 zeigt einen linearen Zusammenhang, keine Ursache.',
  hilfe: 'Ziehe Punkte. Ein Klick auf eine freie Stelle setzt einen neuen Punkt. Löschen kannst du im Textfeld.',
  Ansicht,
};
export default sim;
