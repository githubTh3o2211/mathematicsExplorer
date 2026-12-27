import { useEffect, useMemo, useRef } from 'react';
import { ableitung } from '../../mathe/numerik';
import { zufall } from '../../mathe/statistik';
import { fmt } from '../../utils/format';
import { F, pfeil } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import { fn2, type Messwert, type SimDefinition, type SimProps } from '../types';

const FELD: Feld = { x: [-4, 4], y: [-3.1, 3.1] }, TAU = 2 * Math.PI, ANZAHL = 130;
type F2 = (x: number, y: number) => number;
/** Rundungsreste der numerischen Ableitung auf 0 setzen */
const glatt = (x: number, d = 4) => { const r = Math.abs(x) < 1e-8 ? 0 : x; return (Math.abs(r - Number(r.toPrecision(d))) < 1e-7 ? '' : '≈ ') + fmt(Number(r.toPrecision(d)), d); };

export const divergenz = (P: F2, Q: F2, x: number, y: number) => ableitung((t) => P(t, y), x) + ableitung((t) => Q(x, t), y);
export const rotation = (P: F2, Q: F2, x: number, y: number) => ableitung((t) => Q(t, y), x) - ableitung((t) => P(x, t), y);
/** Kurvenintegral gegen den Uhrzeigersinn (Zirkulation) oder Fluss nach außen durch den Kreis */
export function kreisintegral(P: F2, Q: F2, mx: number, my: number, r: number, fluss: boolean, n = 720): number {
  let s = 0;
  for (let i = 0; i < n; i++) { const w = (TAU * i) / n, c = Math.cos(w), d = Math.sin(w), p = P(mx + r * c, my + r * d), q = Q(mx + r * c, my + r * d); s += fluss ? p * c + q * d : q * c - p * d; }
  return (s * TAU * r) / n;
}
/** Flächenintegral von Rotation oder Divergenz über die Kreisscheibe (Mittelpunktsregel in Polarkoordinaten) */
export function scheibenintegral(P: F2, Q: F2, mx: number, my: number, r: number, fluss: boolean): number {
  const g = fluss ? divergenz : rotation, nr = 60, nw = 72; let s = 0;
  for (let i = 0; i < nr; i++) for (let k = 0; k < nw; k++) { const R = (r * (i + 0.5)) / nr, w = (TAU * (k + 0.5)) / nw; s += g(P, Q, mx + R * Math.cos(w), my + R * Math.sin(w)) * R; }
  return (s * (r / nr) * TAU) / nw;
}

function Ansicht({ p, setze, laeuft, neustart, melde }: SimProps) {
  const P = useMemo(() => fn2(p.p), [p.p]), Q = useMemo(() => fn2(p.q), [p.q]), fluss = p.zeige === 'fluss';
  const werte = useMemo(() => ({ rand: kreisintegral(P, Q, p.mx, p.my, p.r, fluss), innen: scheibenintegral(P, Q, p.mx, p.my, p.r, fluss), div: divergenz(P, Q, p.mx, p.my), rot: rotation(P, Q, p.mx, p.my) }), [P, Q, p.mx, p.my, p.r, fluss]);
  const teilchen = useRef<{ spur: [number, number][]; rest: number }[]>([]), rnd = useRef(zufall(1));
  useEffect(() => { rnd.current = zufall(neustart + 1); teilchen.current = []; }, [neustart, P, Q]);
  const zeichne = (s: Stift, dt: number) => {
    s.achsen({ x: 'x', y: 'y', gitter: false });
    const { ctx } = s, schritt = Math.max(34, Math.min(52, s.w / 17)), pfeile: [number, number, number, number, number][] = []; let max = 0;
    for (let X = schritt / 2; X < s.w; X += schritt) for (let Y = schritt / 2; Y < s.h; Y += schritt) {
      const x = s.feld.x[0] + X / s.ex, y = s.feld.y[1] - Y / s.ey, u = P(x, y), v = Q(x, y), b = Math.hypot(u, v);
      if (Number.isFinite(b)) { pfeile.push([X, Y, u, v, b]); max = Math.max(max, Math.min(b, 1e6)); }
    }
    // Einzelne Riesen neben Polstellen sollen nicht alle anderen Pfeile unsichtbar machen
    const betraege = pfeile.map((q) => q[4]).sort((a, b) => a - b), gross = Math.max(1e-9, Math.min(max, (betraege[Math.floor(betraege.length * 0.93)] ?? 1) * 1.25));
    for (const [X, Y, u, v, b] of pfeile) {
      if (b < 1e-9) { ctx.globalAlpha = 0.6; s.punkt(s.feld.x[0] + X / s.ex, s.feld.y[1] - Y / s.ey, F.blau, 2); continue; }
      const k = Math.min(1, b / gross), L = schritt * (0.22 + 0.62 * k); ctx.globalAlpha = 0.35 + 0.5 * k;
      pfeil(ctx, X - (u / b) * L / 2, Y + (v / b) * L / 2, X + (u / b) * L / 2, Y - (v / b) * L / 2, F.blau, 1.8);
    }
    ctx.globalAlpha = 1;
    if (p.teilchen) {
      const t = teilchen.current, neu = () => ({ spur: [[s.feld.x[0] + rnd.current() * (s.feld.x[1] - s.feld.x[0]), s.feld.y[0] + rnd.current() * (s.feld.y[1] - s.feld.y[0])] as [number, number]], rest: 2 + rnd.current() * 5 });
      while (t.length < ANZAHL) t.push(neu());
      const tempo = (0.16 * (s.feld.x[1] - s.feld.x[0])) / gross;
      t.forEach((q, i) => {
        const [x, y] = q.spur[q.spur.length - 1];
        if (dt) {
          const h = dt * tempo, u = P(x, y), v = Q(x, y), xm = x + (h / 2) * u, ym = y + (h / 2) * v, nx = x + h * P(xm, ym), ny = y + h * Q(xm, ym); q.rest -= dt;
          if (!Number.isFinite(nx + ny) || q.rest < 0 || nx < s.feld.x[0] || nx > s.feld.x[1] || ny < s.feld.y[0] || ny > s.feld.y[1]) { t[i] = neu(); return; }
          q.spur.push([nx, ny]); if (q.spur.length > 14) q.spur.shift();
        }
        ctx.globalAlpha = 0.55; s.zug(q.spur, F.gelb, 1.6); ctx.globalAlpha = 1; s.punkt(x, y, F.gelb, 2.1);
      });
    }
    s.kreis(p.mx, p.my, p.r, 'rgb(236 241 236 / 0.06)', F.text, 2);
    const beitrag = Array.from({ length: 20 }, (_, i) => { const w = (TAU * i) / 20, c = Math.cos(w), d = Math.sin(w), x = p.mx + p.r * c, y = p.my + p.r * d, u = P(x, y), v = Q(x, y); return { c, d, x, y, a: fluss ? u * c + v * d : v * c - u * d }; }).filter((q) => Number.isFinite(q.a)), amax = Math.max(1e-9, ...beitrag.map((q) => Math.abs(q.a)));
    for (const { c, d, x, y, a } of beitrag) {
      const L = (a / amax) * Math.min(schritt * 0.85, p.r * s.ex * 0.3); if (Math.abs(a) < 1e-9) continue;
      const [ex, ey] = fluss ? [c, d] : [-d, c], X = s.X(x), Y = s.Y(y); pfeil(ctx, X, Y, X + ex * L, Y - ey * L, a >= 0 ? F.gruen : F.rot, 3);
    }
    const { rand, innen, div, rot } = werte, passt = Number.isFinite(rand) && Number.isFinite(innen) && Math.abs(rand - innen) < 4e-3 * (1 + Math.abs(rand));
    const m: Messwert[] = [
      { label: fluss ? 'Fluss durch den Kreis' : 'Zirkulation ∮ F · dr', wert: Number.isFinite(rand) ? glatt(rand) : 'nicht definiert' },
      { label: fluss ? '∬ div F dA' : '∬ rot F dA', wert: passt ? glatt(innen) : Number.isFinite(rand) ? 'Feld hat eine Lücke' : 'nicht definiert' },
      { label: 'Divergenz im Mittelpunkt', wert: Number.isFinite(div) && Math.abs(div) < 1e6 ? glatt(div) : 'nicht definiert' },
      { label: 'Rotation im Mittelpunkt', wert: Number.isFinite(rot) && Math.abs(rot) < 1e6 ? glatt(rot) : 'nicht definiert' },
    ];
    melde(m);
  };
  const g = (x: number, a: number, b: number) => Math.max(a, Math.min(b, Math.round(x * 20) / 20));
  return <Ebene feld={FELD} zeichne={zeichne} laeuft={laeuft} beschreibung={`Vektorfeld (${p.p} | ${p.q}) mit einem Kreis um (${fmt(p.mx)} | ${fmt(p.my)}) mit Radius ${fmt(p.r)}`}
    punkte={[{ id: 'm', x: p.mx, y: p.my, farbe: F.text, r: 6 }, { id: 'r', x: p.mx + p.r * Math.SQRT1_2, y: p.my + p.r * Math.SQRT1_2, farbe: F.text, r: 5 }]}
    onPunkt={(id, x, y) => setze(id === 'm' ? { mx: g(x, -2, 2), my: g(y, -2, 2) } : { r: g(Math.hypot(x - p.mx, y - p.my), 0.3, 3) })} />;
}

const sim: SimDefinition = {
  params: [
    { typ: 'eingabe', key: 'p', label: 'P(x, y), Anteil nach rechts', start: '-y', vorschlaege: ['-y', 'x', 'y', '1', 'x*y', 'sin(y)', '-y/(x^2+y^2)'] },
    { typ: 'eingabe', key: 'q', label: 'Q(x, y), Anteil nach oben', start: 'x', vorschlaege: ['x', 'y', '-y', '0', 'x^2', 'sin(x)', 'x/(x^2+y^2)'] },
    { typ: 'auswahl', key: 'zeige', label: 'Am Kreis messen', start: 'zirkulation', optionen: [{ wert: 'zirkulation', label: 'Zirkulation (längs der Kurve)' }, { wert: 'fluss', label: 'Fluss (nach außen)' }] },
    { typ: 'regler', key: 'r', label: 'Radius r', min: 0.3, max: 3, schritt: 0.05, start: 1.5 },
    { typ: 'regler', key: 'mx', label: 'Mittelpunkt x', min: -2, max: 2, schritt: 0.05, start: 0 },
    { typ: 'regler', key: 'my', label: 'Mittelpunkt y', min: -2, max: 2, schritt: 0.05, start: 0 },
    { typ: 'schalter', key: 'teilchen', label: 'Teilchen treiben mit', start: true },
  ],
  modell: 'Die Pfeile sind verkürzt, damit sie sich nicht überdecken: Länge und Helligkeit zeigen nur, wo das Feld stärker ist. Integrale und Ableitungen sind numerisch. Randintegral und Flächenintegral stimmen nur überein (Satz von Green), wenn das Feld auf der ganzen Kreisscheibe stetig differenzierbar ist.',
  hilfe: 'Ziehe den Mittelpunkt oder den Randpunkt des Kreises. Grüne Pfeile am Kreis tragen positiv bei, rote negativ.',
  Ansicht,
};
export default sim;
