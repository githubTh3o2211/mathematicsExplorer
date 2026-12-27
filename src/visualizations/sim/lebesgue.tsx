import { useMemo } from 'react';
import { type Fn, integral, summenregel } from '../../mathe/numerik';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import { fn, type Messwert, type SimDefinition, type SimProps } from '../types';

const VON = 0, BIS = 6, PROBEN = 12000;
export interface Stufe { y: number; oben: number; /** Teilintervalle, auf denen y ≤ f < oben gilt */ mengen: [number, number][]; mass: number }

/** Zerlegt den Wertebereich in n gleich hohe Stufen und bestimmt zu jeder die Menge der x mit Werten in dieser Stufe. */
export function stufen(f: Fn, a: number, b: number, n: number): Stufe[] | null {
  const w = Array.from({ length: PROBEN }, (_, i) => f(a + ((b - a) * (i + 0.5)) / PROBEN)); if (!w.every((y) => Number.isFinite(y) && Math.abs(y) < 1e6)) return null;
  let u = Infinity, o = -Infinity; for (const y of w) { u = Math.min(u, y); o = Math.max(o, y); }
  const h = (o - u) / n || 1, dx = (b - a) / PROBEN, s: Stufe[] = Array.from({ length: n }, (_, i) => ({ y: u + i * h, oben: u + (i + 1) * h, mengen: [], mass: 0 }));
  let vor = -1;
  w.forEach((y, i) => { const k = Math.min(n - 1, Math.max(0, Math.floor((y - u) / h))), x = a + i * dx; if (k === vor) s[k].mengen[s[k].mengen.length - 1][1] = x + dx; else s[k].mengen.push([x, x + dx]); s[k].mass += dx; vor = k; });
  return s;
}

function Ansicht({ p, setze, melde }: SimProps) {
  const f = useMemo(() => fn(p.f), [p.f]), n = Math.round(p.n), s = useMemo(() => stufen(f, VON, BIS, n), [f, n]), riemann = p.art === 'riemann', nr = Math.min(n, Math.round(p.stufe)) - 1;
  const genau = useMemo(() => integral(f, VON, BIS, 1e-9), [f]);
  const feld = useMemo<Feld>(() => { const u = Math.min(0, s?.[0].y ?? 0), o = Math.max(0.5, s?.[s.length - 1].oben ?? 1), r = o - u; return { x: [-0.8, 6.6], y: [u - r * 0.22, o + r * 0.12] }; }, [s]);
  const farbe = (i: number, a: number) => (i % 2 ? `rgb(127 208 230 / ${a})` : `rgb(147 208 140 / ${a})`);
  const zeichne = (st: Stift) => {
    st.achsen({ x: 'x', y: 'y' });
    if (!s) { st.text('f ist auf [0, 6] nicht überall definiert oder unbeschränkt.', (st.feld.x[0] + st.feld.x[1]) / 2, st.feld.y[1], F.rot, 0, 40, 14, 'center'); melde([{ label: 'Integral', wert: 'nicht bestimmbar' }]); return; }
    let summe = 0; const m: Messwert[] = [];
    if (riemann) {
      const h = (BIS - VON) / n; summe = summenregel(f, VON, BIS, n, 'mitte');
      for (let i = 0; i < n; i++) { const x = VON + i * h, y = f(x + h / 2), aktiv = i === nr; st.vieleck([[x, 0], [x, y], [x + h, y], [x + h, 0]], aktiv ? 'rgb(245 185 74 / 0.6)' : farbe(i, 0.26), aktiv ? F.gelb : farbe(i, 0.8), 1.2); }
      st.kurve(f, F.text, 3, VON, BIS);
      const x = VON + nr * h; st.strecke(x, 0, x + h, 0, F.gelb, 7);
      m.push({ label: `Streifen ${nr + 1}: Breite`, wert: ca(h) }, { label: `Streifen ${nr + 1}: Höhe`, wert: ca(f(x + h / 2)) });
    } else {
      s.forEach((q, i) => { summe += q.y * q.mass; if (i !== nr) for (const [x1, x2] of q.mengen) st.vieleck([[x1, 0], [x1, q.y], [x2, q.y], [x2, 0]], farbe(i, 0.26)); });
      const q = s[nr], [u, o] = st.feld.x;
      st.vieleck([[u, q.y], [o, q.y], [o, q.oben], [u, q.oben]], 'rgb(245 185 74 / 0.16)');
      if (n <= 30) for (const k of s) st.strecke(VON, k.y, BIS, k.y, F.linie, 1);
      for (const [x1, x2] of q.mengen) { st.vieleck([[x1, 0], [x1, q.y], [x2, q.y], [x2, 0]], 'rgb(245 185 74 / 0.55)'); st.strecke(x1, 0, x2, 0, F.gelb, 7); }
      for (const k of s) for (const [x1, x2] of k.mengen) st.strecke(x1, k.y, x2, k.y, k === q ? F.gelb : 'rgb(236 241 236 / 0.55)', 2);
      st.kurve(f, F.text, 3, VON, BIS);
      if (q.mengen.length) st.text('A', (q.mengen[0][0] + q.mengen[0][1]) / 2, 0, F.gelb, 0, -10, 15, 'center');
      m.push({ label: `Stufe ${nr + 1}: Höhe y`, wert: ca(q.y) }, { label: 'Maß der Menge A', wert: `≈ ${fmt(q.mass, 4)}` }, { label: 'Beitrag y · Maß(A)', wert: `≈ ${fmt(q.y * q.mass, 4)}` });
    }
    m.push({ label: riemann ? 'Riemann-Summe' : 'Lebesgue-Summe', wert: `≈ ${fmt(summe, 5)}` }, { label: 'Integral von 0 bis 6', wert: `≈ ${fmt(genau, 5)}` }, { label: 'Abweichung', wert: Math.abs(summe - genau) < 1e-9 ? '0' : `≈ ${fmt(summe - genau, 2)}` });
    melde(m);
  };
  const griff = s ? (riemann ? { id: 'x', x: VON + ((nr + 0.5) * (BIS - VON)) / n, y: 0 } : { id: 'y', x: 0, y: (s[nr].y + s[nr].oben) / 2 }) : null;
  return <Ebene feld={feld} gleich={false} zeichne={zeichne} beschreibung={`Fläche unter f(x) = ${p.f}, ${riemann ? 'in senkrechte Streifen' : 'nach Werten in waagrechte Stufen'} zerlegt`} punkte={griff ? [griff] : []}
    onPunkt={(id, x, y) => { if (!s) return; const k = id === 'x' ? ((x - VON) / (BIS - VON)) * n : (y - s[0].y) / (s[0].oben - s[0].y); setze({ stufe: Math.max(1, Math.min(n, Math.floor(k) + 1)) }); }} />;
}
/** Gerundete Werte tragen ein ≈ */
const ca = (x: number, d = 4) => (Math.abs(x - Number(x.toPrecision(d))) < 1e-12 ? '' : '≈ ') + fmt(x, d);

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'eingabe', key: 'f', label: 'f(x) =', start: 'sin(x)+x/3+1,2', vorschlaege: ['sin(x)+x/3+1,2', '3-abs(x-3)', '2+sin(3x)', 'floor(x)+1'] },
    { typ: 'auswahl', key: 'art', label: 'Zerlegung', start: 'lebesgue', optionen: [{ wert: 'lebesgue', label: 'Lebesgue: nach den Werten y' }, { wert: 'riemann', label: 'Riemann: nach den Stellen x' }] },
    { typ: 'regler', key: 'n', label: 'Anzahl der Teile n', min: 2, max: 60, schritt: 1, start: 10 },
    { typ: 'regler', key: 'stufe', label: 'Hervorgehobener Teil', min: 1, max: 60, schritt: 1, start: 7, zeige: (v) => String(v) },
  ],
  modell: 'Zerlegt wird die Fläche über [0, 6]. Bei Lebesgue wird jede Stelle auf die untere Grenze ihrer Stufe abgerundet, das Maß der Mengen ist über 12 000 Stellen ausgezählt. Für stetige Funktionen haben beide Wege denselben Grenzwert. Der Unterschied zeigt sich erst bei sehr unstetigen Funktionen, die sich so nicht zeichnen lassen.',
  hilfe: 'Ziehe den gelben Punkt zu einer anderen Stufe. Die dicke gelbe Linie auf der x-Achse ist die Menge A aller Stellen, deren Werte in dieser Stufe liegen.',
  Ansicht,
};
export default sim;
