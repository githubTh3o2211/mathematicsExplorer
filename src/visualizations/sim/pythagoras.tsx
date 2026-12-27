import { useEffect, useRef, useState } from 'react';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import type { SimDefinition, SimProps } from '../types';

export type P = [number, number];
const z = (x: number) => fmt(Number(x.toFixed(4)), 6);
/** Hypotenuse: exakt, wenn a² + b² das Quadrat einer Zahl mit höchstens einer Nachkommastelle ist, sonst als Wurzel mit Näherung */
export function hypotenuse(a: number, b: number): string { const q = Math.round((a * a + b * b) * 100), w = Math.round(Math.sqrt(q)); return w * w === q ? z(w / 10) : `√${z(q / 100)} ≈ ${fmt(Math.sqrt(q / 100), 4)}`; }
const glatt = (x: number) => x * x * (3 - 2 * x), teil = (t: number, i: number) => glatt(Math.max(0, Math.min(1, t * 3 - i)));
/**
 * Lage der vier gleichen Dreiecke im Quadrat mit der Seite a + b.
 * t = 0: in den Ecken, frei bleibt c². t = 1: zu zwei Rechtecken gelegt, frei bleiben a² und b². Es wird nur geschoben, und kein Teil überdeckt ein anderes.
 */
export function umlegen(a: number, b: number, t: number): P[][] {
  const s = a + b, u = teil(t, 0), v = teil(t, 1), w = teil(t, 2), schiebe = (q: P[], x: number, y: number) => q.map(([i, j]): P => [i + x, j + y]);
  return [[[0, 0], [a, 0], [0, b]], [[s, 0], [s, a], [a, 0]], schiebe([[s, s], [b, s], [s, a]], -b * v, -a * w), schiebe([[0, s], [0, b], [b, s]], a * u, -b * u)];
}

function Ansicht({ p, setze, neustart }: SimProps) {
  const { a, b } = p as { a: number; b: number }, s = a + b, c = Math.sqrt(a * a + b * b), hoch = innerWidth <= 620, [spielt, setSpielt] = useState(0), t = useRef(p.t); t.current = p.t;
  useEffect(() => { setSpielt(0); }, [neustart, p.ansicht]);
  useEffect(() => { if (!spielt) return; let id = 0, alt = 0; const lauf = (jetzt: number) => { const dt = alt ? Math.min(0.05, (jetzt - alt) / 1000) : 0; alt = jetzt; const n = Math.max(0, Math.min(1, t.current + spielt * dt * 0.24)); if (dt) setze({ t: Math.round(n * 10000) / 10000 }); if (n === (spielt > 0 ? 1 : 0)) setSpielt(0); else id = requestAnimationFrame(lauf); }; id = requestAnimationFrame(lauf); return () => cancelAnimationFrame(id); }, [spielt]);
  const um = p.ansicht === 'umlegen', feld: Feld = um ? { x: [-0.12 * s, 1.12 * s], y: [-0.16 * s, (hoch ? 1.46 : 1.3) * s] } : { x: [-b - 0.4, s + 0.4], y: [-a - (hoch ? 0.3 : 0.9), s + (hoch ? 1.6 : 1.4)] };
  const kopf = (q: Stift, eins: string, zwei: string) => { const m = (q.feld.x[0] + q.feld.x[1]) / 2, k = q.w < 560; q.text(eins, m, q.feld.y[1], F.text, 0, k ? 30 : 36, k ? 21 : 28, 'center'); q.text(zwei, m, q.feld.y[1], F.gelb, 0, k ? 54 : 63, k ? 15 : 18, 'center'); };
  const flaeche = (q: Stift, e: P[], farbe: string, name: string, wert: number) => { q.vieleck(e, `${farbe}4d`, farbe, 2.5); const x = e.reduce((m, k) => m + k[0], 0) / 4, y = e.reduce((m, k) => m + k[1], 0) / 4, gr = Math.hypot(e[0][0] - e[1][0], e[0][1] - e[1][1]) * q.ex; if (gr > 30) q.text(name, x, y, farbe, 0, gr > 66 ? 0 : 6, Math.min(26, Math.max(15, gr * 0.22)), 'center'); if (gr > 66) q.text(z(wert), x, y, F.text, 0, 24, 17, 'center'); };
  const zeichne = (q: Stift) => {
    if (um) {
      const f = umlegen(a, b, p.t), farben = [F.gelb, F.blau, F.gelb, F.blau]; q.vieleck([[0, 0], [s, 0], [s, s], [0, s]], F.flaeche, F.leise, 3);
      if (p.t < 0.005) flaeche(q, [[a, 0], [s, a], [b, s], [0, b]], F.gruen, 'c²', c * c);
      if (p.t > 0.995) { flaeche(q, [[0, b], [a, b], [a, s], [0, s]], F.gruen, 'a²', a * a); flaeche(q, [[a, a], [s, a], [s, s], [a, s]], F.gruen, 'b²', b * b); }
      f.forEach((d, i) => q.vieleck(d, `${farben[i]}e0`, F.grund, 2));
      q.text('a', a / 2, 0, F.text, 0, 22, 18, 'center'); q.text('b', a + b / 2, 0, F.text, 0, 22, 18, 'center'); q.text('b', 0, b / 2, F.text, -10, 5, 18, 'right'); q.text('a', 0, b + a / 2, F.text, -10, 5, 18, 'right');
      kopf(q, p.t < 0.005 ? 'Frei bleibt c²' : p.t > 0.995 ? 'Frei bleiben a² und b²' : 'Die Dreiecke werden nur verschoben', p.t > 0.995 ? 'Gleicher Rahmen, gleiche Dreiecke: a² + b² = c²' : 'Rahmen: Quadrat mit der Seite a + b'); return;
    }
    const gitter = (o: P, u: P, v: P, n: number, farbe: string) => { if (Number.isInteger(n)) for (let i = 1; i < n; i++) { const k = i / n; q.strecke(o[0] + u[0] * k, o[1] + u[1] * k, o[0] + u[0] * k + v[0], o[1] + u[1] * k + v[1], `${farbe}66`, 1); q.strecke(o[0] + v[0] * k, o[1] + v[1] * k, o[0] + v[0] * k + u[0], o[1] + v[1] * k + u[1], `${farbe}66`, 1); } };
    const cn = Math.abs(c - Math.round(c)) < 1e-9 ? Math.round(c) : 0.5;
    flaeche(q, [[0, 0], [a, 0], [a, -a], [0, -a]], F.gelb, 'a²', a * a); gitter([0, 0], [a, 0], [0, -a], a, F.gelb); flaeche(q, [[0, 0], [0, b], [-b, b], [-b, 0]], F.blau, 'b²', b * b); gitter([0, 0], [-b, 0], [0, b], b, F.blau); flaeche(q, [[a, 0], [0, b], [b, s], [s, a]], F.gruen, 'c²', c * c); gitter([a, 0], [-a, b], [b, a], cn, F.gruen);
    q.vieleck([[0, 0], [a, 0], [0, b]], F.flaeche, F.text, 3.2); const k = 13 / q.ex; q.zug([[k, 0], [k, k], [0, k]], F.text, 2); if (Math.min(a, b) * q.ex > 48) { q.text('a', a / 2, 0, F.gelb, 0, -7, 16, 'center'); q.text('b', 0, b / 2, F.blau, 8, 5, 16); }
    kopf(q, `${z(a)}² + ${z(b)}² = ${z(a * a + b * b)}`, `c = ${hypotenuse(a, b)}`);
  };
  return <>
    <Ebene fest feld={feld} zeichne={zeichne} beschreibung={um ? 'Vier gleiche Dreiecke in einem Quadrat' : `Rechtwinkliges Dreieck mit a = ${a} und b = ${b} und den Quadraten über den Seiten`}
      punkte={um ? [] : [{ id: 'a', x: a, y: 0, farbe: F.gelb, r: 8 }, { id: 'b', x: 0, y: b, farbe: F.blau, r: 8 }]} onPunkt={(id, x, y) => { const v = Math.max(1, Math.min(6, Math.round((id === 'a' ? x : y) * 2) / 2)); setze({ [id]: v }); }} />
    {um && <div style={{ position: 'absolute', top: hoch ? '4.4rem' : '0.8rem', right: '0.8rem', zIndex: 2 }}><button type="button" className="knopf klein haupt" onClick={() => setSpielt(spielt ? 0 : p.t >= 1 ? -1 : 1)}>{spielt ? 'Anhalten' : p.t >= 1 ? 'Zurücklegen' : 'Umlegen'}</button></div>}
  </>;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'ansicht', label: 'Ansicht', start: 'quadrate', optionen: [{ wert: 'quadrate', label: 'Quadrate über den Seiten' }, { wert: 'umlegen', label: 'Beweis durch Umlegen' }] },
    { typ: 'regler', key: 'a', label: 'Kathete a', min: 1, max: 6, schritt: 0.1, start: 3 },
    { typ: 'regler', key: 'b', label: 'Kathete b', min: 1, max: 6, schritt: 0.1, start: 4 },
    { typ: 'regler', key: 't', label: 'Umlegen', min: 0, max: 1, schritt: 0.01, start: 0, zeige: (v) => `${Math.round(v * 100)} %`, wenn: (p) => p.ansicht === 'umlegen' },
  ],
  werte: ({ a, b, ansicht }) => [{ label: 'a²', wert: z(a * a) }, { label: 'b²', wert: z(b * b) }, { label: 'c² = a² + b²', wert: z(a * a + b * b) }, { label: 'c', wert: hypotenuse(a, b) }, ...(ansicht === 'umlegen' ? [{ label: 'Großes Quadrat', wert: z((a + b) ** 2) }, { label: 'Vier Dreiecke', wert: z(2 * a * b) }] : [])],
  modell: 'Der Satz gilt nur in rechtwinkligen Dreiecken der Ebene. Das Umlegen beweist ihn für alle a und b, weil sich beim Verschieben keine Fläche ändert.',
  hilfe: 'Ziehe die gelbe oder die blaue Ecke. Beim Umlegen verschiebt der Regler die Dreiecke.',
  Ansicht,
};
export default sim;
