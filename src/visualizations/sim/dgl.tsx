import { useMemo } from 'react';
import { type DglVerfahren, loeseDgl } from '../../mathe/numerik';
import { fmt } from '../../utils/format';
import { F, linie } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import { fn2, type Messwert, type SimDefinition, type SimProps } from '../types';

const FELD: Feld = { x: [-5.6, 5.6], y: [-3.6, 4.6] }, ENDE = 5;
const VERFAHREN: { v: DglVerfahren; name: string; farbe: string }[] = [{ v: 'euler', name: 'Euler', farbe: F.rot }, { v: 'heun', name: 'Heun', farbe: F.violett }, { v: 'rk4', name: 'Runge-Kutta', farbe: F.gruen }];
type Punkt = [number, number];

/** Punkte eines Verfahrens von (x0, y0) aus. n Schritte der Weite h, negative h laufen nach links */
export const loesung = (f: (x: number, y: number) => number, x0: number, y0: number, h: number, n: number, v: DglVerfahren): Punkt[] => loeseDgl((t, [y]) => [f(t, y)], x0, [y0], h, n, v).map((s) => [s.t, s.y[0]]);

function Ansicht({ p, setze, melde }: SimProps) {
  const f = useMemo(() => fn2(p.f), [p.f]), n = Math.max(1, Math.floor((ENDE - p.x0) / p.h + 1e-9));
  const kurven = useMemo(() => VERFAHREN.filter(({ v }) => p[v]).map((q) => ({ ...q, pts: loesung(f, p.x0, p.y0, p.h, n, q.v) })), [f, p.x0, p.y0, p.h, n, p.euler, p.heun, p.rk4]);
  // Vergleichslösung: 40-mal feiner, mit Runge-Kutta. Nach rechts genau bis zur letzten Stelle der Verfahren
  const fein = useMemo(() => ({ r: loesung(f, p.x0, p.y0, p.h / 40, n * 40, 'rk4'), l: loesung(f, p.x0, p.y0, -0.01, Math.ceil((p.x0 + 12) / 0.01), 'rk4') }), [f, p.x0, p.y0, p.h, n]);
  const zeichne = (s: Stift) => {
    s.achsen({ x: 'x', y: 'y' });
    const px = Math.max(20, Math.min(30, s.w / 26));
    for (let X = px / 2; X < s.w; X += px) for (let Y = px / 2; Y < s.h; Y += px) {
      const m = f(s.feld.x[0] + X / s.ex, s.feld.y[1] - Y / s.ey); if (!Number.isFinite(m)) continue;
      const w = Math.atan(m), a = px * 0.34; linie(s.ctx, [[X - a * Math.cos(w), Y + a * Math.sin(w)], [X + a * Math.cos(w), Y - a * Math.sin(w)]], 'rgb(127 208 230 / 0.55)', 1.5);
    }
    s.zug([...fein.l].reverse(), F.text, 2); s.zug(fein.r, F.text, 2.4);
    for (const { pts, farbe } of kurven) { s.zug(pts, farbe, 2.2); if (p.h * s.ex > 7) for (const [x, y] of pts) s.punkt(x, y, farbe, 3.4); }
    const ziel = p.x0 + n * p.h, genau = fein.r.length > n * 40 ? fein.r[n * 40][1] : NaN, m: Messwert[] = [{ label: 'Schritte', wert: `${n} bis x ${rund(ziel)}` }];
    if (Number.isFinite(genau)) {
      m.push({ label: 'Vergleichslösung am Ende', wert: `≈ ${fmt(genau, 5)}` });
      for (const { name, pts } of kurven) m.push({ label: `Fehler ${name}`, wert: pts.length > n ? `≈ ${fmt(Math.abs(pts[n][1] - genau), 2)}` : 'läuft davon' });
    } else m.push({ label: 'Vergleichslösung', wert: Number.isFinite(f(p.x0, p.y0)) ? `endet bei x ≈ ${fmt(fein.r[fein.r.length - 1][0])}` : 'am Start nicht definiert' });
    const leg = [...kurven.map((k) => [k.name, k.farbe]), ['Vergleichslösung', F.text]];
    leg.forEach(([t, c], i) => { s.strecke(s.feld.x[0] + 14 / s.ex, s.feld.y[1] - (20 + i * 21) / s.ey, s.feld.x[0] + 38 / s.ex, s.feld.y[1] - (20 + i * 21) / s.ey, c, 3); s.text(t, s.feld.x[0], s.feld.y[1], c, 46, 25 + i * 21, 13.5); });
    melde(m);
  };
  const g = (x: number) => Math.max(-5, Math.min(5, Math.round(x * 20) / 20)), start = (x: number, y: number) => setze({ x0: g(x), y0: g(y) });
  return <Ebene feld={FELD} zeichne={zeichne} beschreibung={`Richtungsfeld von y′ = ${p.f} mit Lösungen durch (${fmt(p.x0)} | ${fmt(p.y0)})`} punkte={[{ id: 'start', x: p.x0, y: p.y0 }]} onPunkt={(_, x, y) => start(x, y)} onKlick={start} />;
}
const rund = (x: number) => (Math.abs(x - Number(x.toPrecision(3))) < 1e-9 ? '= ' : '≈ ') + fmt(x);

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'eingabe', key: 'f', label: 'y′ =', start: 'x-y', hinweis: 'Ausdruck in x und y', vorschlaege: ['x-y', 'y', '-2y', 'y*(1-y/3)', 'x*y', 'sin(x)-y', '-x/y'] },
    { typ: 'regler', key: 'x0', label: 'Anfangsstelle x₀', min: -5, max: 5, schritt: 0.05, start: -2 },
    { typ: 'regler', key: 'y0', label: 'Anfangswert y₀', min: -5, max: 5, schritt: 0.05, start: 1 },
    { typ: 'regler', key: 'h', label: 'Schrittweite h', min: 0.05, max: 1.5, schritt: 0.05, start: 0.5 },
    { typ: 'schalter', key: 'euler', label: 'Euler-Verfahren', start: true },
    { typ: 'schalter', key: 'heun', label: 'Heun-Verfahren', start: false },
    { typ: 'schalter', key: 'rk4', label: 'Klassisches Runge-Kutta-Verfahren', start: true },
  ],
  modell: 'Auch die weiße Vergleichslösung ist gerechnet, mit 40-mal kleineren Schritten. Die Fehler gelten im Vergleich zu ihr. Nahe an Stellen, an denen f nicht definiert ist oder die Lösung ins Unendliche läuft, sind alle Kurven unzuverlässig.',
  hilfe: 'Tippe ins Bild oder ziehe den gelben Punkt, um den Anfangswert zu setzen. Die Striche zeigen die Steigung f(x, y).',
  Ansicht,
};
export default sim;
