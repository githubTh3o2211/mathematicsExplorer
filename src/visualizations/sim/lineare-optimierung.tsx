import { useMemo } from 'react';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import type { SimDefinition, SimProps } from '../types';

type P2 = [number, number];
/** Ecken des Bereichs x + y ≤ r1, 2x + y ≤ r2, x ≥ 0, y ≥ 0, gegen den Uhrzeigersinn ab dem Ursprung */
export function ecken(r1: number, r2: number): P2[] {
  const g: [number, number, number][] = [[1, 1, r1], [2, 1, r2], [-1, 0, 0], [0, -1, 0]], out: P2[] = [];
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
    const [a, b, e] = g[i], [c, d, f] = g[j], D = a * d - b * c; if (!D) continue;
    const x = (e * d - b * f) / D, y = (a * f - e * c) / D;
    if (g.every(([u, v, w]) => u * x + v * y <= w + 1e-9) && !out.some(([u, v]) => Math.hypot(u - x, v - y) < 1e-9)) out.push([x + 0, y + 0]);
  }
  const mx = out.reduce((s, q) => s + q[0], 0) / out.length, my = out.reduce((s, q) => s + q[1], 0) / out.length;
  out.sort((p, q) => Math.atan2(p[1] - my, p[0] - mx) - Math.atan2(q[1] - my, q[0] - mx));
  const i = out.findIndex(([x, y]) => x === 0 && y === 0); return [...out.slice(i), ...out.slice(0, i)];
}
/** Maximum von cx·x + cy·y über dem Bereich und alle Ecken, die es annehmen */
export function optimum(cx: number, cy: number, r1: number, r2: number): { max: number; stellen: P2[]; ecken: P2[] } {
  const e = ecken(r1, r2), w = e.map(([x, y]) => cx * x + cy * y), max = Math.max(...w); return { max, stellen: e.filter((_, i) => w[i] > max - 1e-9), ecken: e };
}
const FELD: Feld = { x: [-2.2, 13], y: [-1.9, 10.5] }, sauber = (x: number) => Number(x.toFixed(6));
const paar = ([x, y]: P2) => `(${fmt(sauber(x))} | ${fmt(sauber(y))})`;

function Ansicht({ p, setze, melde }: SimProps) {
  const o = useMemo(() => optimum(p.cx, p.cy, p.r1, p.r2), [p.cx, p.cy, p.r1, p.r2]), c2 = p.cx ** 2 + p.cy ** 2, fuss: P2 = c2 ? [(p.cx * p.z) / c2, (p.cy * p.z) / c2] : [0, 0];
  const feld = useMemo<Feld>(() => { const m = Math.max(p.r1, p.r2 / 2 + 1, 6); return m > 11 ? { x: [-3.4, 24], y: [-3, 21.5] } : FELD; }, [p.r1 > 11 || p.r2 > 20]);
  const zeichne = (s: Stift) => {
    s.achsen({ x: 'x', y: s.w > 520 ? 'y' : undefined });
    s.vieleck(o.ecken, 'rgb(127 208 230 / 0.2)', F.blau, 2.4);
    s.gerade(0, p.r1, p.r1, 0, F.blau, 1.6, [7, 6]); s.gerade(0, p.r2, p.r2 / 2, 0, F.violett, 1.6, [7, 6]);
    s.text(`x + y = ${fmt(p.r1)}`, p.r1, 0, F.blau, 12, -22, 13.5); if (p.r2 < s.feld.y[1]) s.text(`2x + y = ${fmt(p.r2)}`, 0, p.r2, F.violett, 12, -4, 13.5); else { const y = s.feld.y[1] - 24 / s.ey; s.text(`2x + y = ${fmt(p.r2)}`, (p.r2 - y) / 2, y, F.violett, 12, 0, 13.5); }
    for (const [x, y] of o.ecken) { s.punkt(x, y, F.text, 4.5); s.text(fmt(sauber(p.cx * x + p.cy * y)), x, y, F.text, x ? 9 : -9, y ? -9 : 20, 13.5, x ? 'left' : 'right'); }
    if (c2) {
      const trifft = p.z <= o.max + 1e-9 && p.z >= Math.min(...o.ecken.map(([x, y]) => p.cx * x + p.cy * y)) - 1e-9, da = Math.abs(p.z - o.max) < 0.5 / Math.max(1, Math.sqrt(c2));
      s.gerade(fuss[0], fuss[1], fuss[0] - p.cy, fuss[1] + p.cx, trifft ? F.gelb : F.rot, 3); const L = Math.sqrt(c2); s.vektor(fuss[0], fuss[1], (p.cx / L) * 1.6 * (s.feld.x[1] > 20 ? 1.8 : 1), (p.cy / L) * 1.6 * (s.feld.x[1] > 20 ? 1.8 : 1), F.gelb, 2.6);
      if (o.stellen.length > 1) s.strecke(...o.stellen[0], ...o.stellen[1], F.gruen, 5); for (const q of o.stellen) s.punkt(...q, F.gruen, 7);
      s.text(!trifft ? 'Diesen Zielwert erreicht kein erlaubter Punkt.' : da ? 'Weiter geht es nicht: Das ist das Optimum.' : 'Schiebe die gelbe Gerade in Pfeilrichtung.', s.feld.x[1], s.feld.y[1], !trifft ? F.rot : da ? F.gruen : F.gelb, -14, 26, s.w < 520 ? 13 : 15, 'right');
    } else s.text('Ohne Zielfunktion ist jeder Punkt gleich gut.', s.feld.x[0], s.feld.y[1], F.leise, 14, 26, 14);
    melde([{ label: 'Zielwert der Geraden', wert: fmt(p.z) }, { label: 'Größter Zielwert', wert: fmt(sauber(o.max), 5) }, { label: o.stellen.length > 1 ? 'Optimal zwischen' : 'Optimale Ecke', wert: !c2 ? 'überall' : o.stellen.map(paar).join(' und ') }, { label: 'Ecken', wert: String(o.ecken.length) }]);
  };
  return <Ebene feld={feld} zeichne={zeichne} beschreibung="Vieleck der erlaubten Punkte mit verschiebbarer Zielgeraden" punkte={c2 ? [{ id: 'z', x: fuss[0], y: fuss[1] }] : []} onPunkt={(_, x, y) => setze({ z: Math.max(-100, Math.min(200, Math.round((p.cx * x + p.cy * y) * 2) / 2)) })} />;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'regler', key: 'z', label: 'Zielwert z der Geraden', min: -100, max: 200, schritt: 0.5, start: 8 },
    { typ: 'regler', key: 'cx', label: 'Gewinn je x', min: -5, max: 5, schritt: 0.5, start: 3 },
    { typ: 'regler', key: 'cy', label: 'Gewinn je y', min: -5, max: 5, schritt: 0.5, start: 2 },
    { typ: 'regler', key: 'r1', label: 'Vorrat r₁: x + y ≤ r₁', min: 2, max: 20, schritt: 0.5, start: 8 },
    { typ: 'regler', key: 'r2', label: 'Vorrat r₂: 2x + y ≤ r₂', min: 2, max: 20, schritt: 0.5, start: 12 },
  ],
  modell: 'Gesucht ist das Maximum von z = Gewinn je x · x + Gewinn je y · y unter x ≥ 0, y ≥ 0 und den beiden Vorräten. Für x und y sind auch Kommazahlen erlaubt. Sind nur ganze Zahlen möglich, kann das Optimum woanders liegen.',
  hilfe: 'Ziehe den gelben Punkt oder ändere z. Die Zahlen an den Ecken sind die Zielwerte dort. Grün ist das Optimum.',
  Ansicht,
};
export default sim;
