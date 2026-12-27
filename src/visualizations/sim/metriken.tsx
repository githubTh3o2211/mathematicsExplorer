import { useMemo } from 'react';
import { gamma } from '../../mathe/ausdruck';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import type { SimDefinition, SimProps } from '../types';

type P2 = [number, number];
/** (|x|ᵖ + |y|ᵖ)^(1/p), für p = ∞ das Maximum. Mit der größeren Koordinate ausgeklammert, damit nichts überläuft */
export function pNorm(x: number, y: number, p: number): number { const a = Math.max(Math.abs(x), Math.abs(y)), b = Math.min(Math.abs(x), Math.abs(y)); return a === 0 || p === Infinity ? a : a * (1 + (b / a) ** p) ** (1 / p); }
/** Rand der Menge aller Punkte mit Abstand r von (mx, my) */
export function pKreis(p: number, mx = 0, my = 0, r = 1, n = 360): P2[] { return Array.from({ length: n }, (_, i) => { const w = (2 * Math.PI * i) / n, c = Math.cos(w), d = Math.sin(w), k = r / pNorm(c, d, p); return [mx + k * c, my + k * d]; }); }

const KREISE: Feld = { x: [-1.9, 1.9], y: [-1.55, 1.55] }, ABSTAND: Feld = { x: [-6, 6], y: [-4.4, 4.4] };
const ca = (x: number, d = 4) => (Math.abs(x - Number(x.toPrecision(d))) < 1e-12 ? '' : '≈ ') + fmt(x, d);

function Ansicht({ p, setze, melde }: SimProps) {
  const kreise = p.zeige !== 'abstand', q = p.p as number, fest = useMemo(() => [1, 2, Infinity].map((k) => pKreis(k)), []), B: P2 = [p.bx, p.by], A: P2 = [p.ax, p.ay];
  const zeichne = (s: Stift) => {
    s.achsen({ x: 'x', y: 'y' });
    const norm = { label: 'Norm?', wert: q >= 1 ? 'ja' : 'nein, Dreiecksungleichung verletzt' };
    if (kreise) {
      fest.forEach((k, i) => s.vieleck(k, undefined, ['rgb(127 208 230 / 0.6)', 'rgb(147 208 140 / 0.6)', 'rgb(187 166 242 / 0.6)'][i], 1.5));
      s.vieleck(pKreis(q), 'rgb(245 185 74 / 0.14)', F.gelb, 3.2);
      s.text('p = 1', 0.5, -0.5, F.blau, -8, 16, 13.5, 'right'); s.text('p = 2', -Math.SQRT1_2, -Math.SQRT1_2, F.gruen, -8, 14, 13.5, 'right'); s.text('p = ∞', -1, 1, F.violett, 0, -8, 13.5); s.text(`p = ${fmt(q)}`, 0, 1, F.gelb, 10, -10, 15);
      // Fläche der Einheitskugel in der Ebene: 4 Γ(1 + 1/p)² / Γ(1 + 2/p)
      melde([norm, { label: 'Fläche im Einheitskreis', wert: ca((4 * gamma(1 + 1 / q) ** 2) / gamma(1 + 2 / q)) }, { label: 'Punkt auf der Diagonalen', wert: `≈ ${fmt(2 ** (-1 / q), 4)}` }]);
      return;
    }
    const dx = B[0] - A[0], dy = B[1] - A[1], d = pNorm(dx, dy, q);
    if (d > 0) s.vieleck(pKreis(q, ...A, d), 'rgb(245 185 74 / 0.08)', 'rgb(245 185 74 / 0.75)', 2);
    s.strecke(...A, B[0], A[1], F.blau, 3); s.strecke(B[0], A[1], ...B, F.blau, 3); s.strecke(...A, ...B, F.gruen, 3);
    const max: P2 = Math.abs(dx) >= Math.abs(dy) ? [B[0], A[1]] : [A[0], B[1]]; s.strecke(...A, ...max, 'rgb(187 166 242 / 0.9)', 3, [3, 8]);
    melde([{ label: 'p = 1, Straßennetz', wert: ca(Math.abs(dx) + Math.abs(dy)) }, { label: 'p = 2, Luftlinie', wert: ca(Math.hypot(dx, dy)) }, { label: 'p = ∞, größte Differenz', wert: ca(Math.max(Math.abs(dx), Math.abs(dy))) }, { label: `Abstand für p = ${fmt(q)}`, wert: ca(d) }, norm]);
  };
  const g = (x: number, m: number) => Math.max(-m, Math.min(m, Math.round(x * 10) / 10));
  return <Ebene feld={kreise ? KREISE : ABSTAND} zeichne={zeichne} beschreibung={kreise ? `Einheitskreise der p-Normen, hervorgehoben p = ${fmt(q)}` : 'Zwei Punkte mit verschiedenen Abständen'}
    punkte={kreise ? [] : [{ id: 'a', x: A[0], y: A[1], farbe: F.text, label: 'A' }, { id: 'b', x: B[0], y: B[1], farbe: F.text, label: 'B' }]} onPunkt={kreise ? undefined : (id, x, y) => setze({ [`${id}x`]: g(x, 5), [`${id}y`]: g(y, 4) })} />;
}
const abstand = (p: any) => p.zeige === 'abstand';

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'regler', key: 'p', label: 'p', min: 0.5, max: 10, schritt: 0.1, start: 2 },
    { typ: 'auswahl', key: 'zeige', label: 'Darstellung', start: 'kreise', optionen: [{ wert: 'kreise', label: 'Einheitskreise' }, { wert: 'abstand', label: 'Abstand zweier Punkte' }] },
    { typ: 'regler', key: 'ax', label: 'A: x', min: -5, max: 5, schritt: 0.1, start: -2, wenn: abstand },
    { typ: 'regler', key: 'ay', label: 'A: y', min: -4, max: 4, schritt: 0.1, start: -1, wenn: abstand },
    { typ: 'regler', key: 'bx', label: 'B: x', min: -5, max: 5, schritt: 0.1, start: 2, wenn: abstand },
    { typ: 'regler', key: 'by', label: 'B: y', min: -4, max: 4, schritt: 0.1, start: 2, wenn: abstand },
  ],
  modell: 'Der Einheitskreis enthält alle Punkte mit Abstand 1 vom Ursprung. Für p < 1 ist (|x|ᵖ + |y|ᵖ)^(1/p) keine Norm: Die Menge ist nach innen gewölbt und die Dreiecksungleichung gilt nicht. Für p → ∞ entsteht die Maximumsnorm.',
  hilfe: 'Verändere p und beobachte die gelbe Linie. Beim Abstand lassen sich A und B ziehen: Blau ist der Weg im Straßennetz, grün die Luftlinie, violett die größte Differenz. Gelb liegen alle Punkte, die für dein p so weit von A weg sind wie B.',
  Ansicht,
};
export default sim;
