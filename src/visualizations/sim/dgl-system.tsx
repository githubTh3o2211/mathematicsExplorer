import { useEffect, useMemo, useRef } from 'react';
import { loeseDgl, type Rechte } from '../../mathe/numerik';
import { fmt } from '../../utils/format';
import { F, linie, pfeil, text } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import type { Messwert, SimDefinition, SimProps } from '../types';

type P2 = [number, number];
const FELDER: Record<string, Feld> = { linear: { x: [-6, 6], y: [-4.4, 4.4] }, pendel: { x: [-7.2, 7.2], y: [-4, 4] }, raeuber: { x: [-0.7, 7.5], y: [-0.9, 5.4] } };
/** Räuber und Beute: x′ = x(1 − y/2), y′ = y(x/2 − 1). Ruhepunkt (2, 2) */
export const rechte = (p: { modell: string; a: number; b: number; c: number; d: number; reibung: number }): Rechte =>
  p.modell === 'pendel' ? (_, [x, y]) => [y, -Math.sin(x) - p.reibung * y] : p.modell === 'raeuber' ? (_, [x, y]) => [x * (1 - y / 2), y * (x / 2 - 1)] : (_, [x, y]) => [p.a * x + p.b * y, p.c * x + p.d * y];

/** Eigenwerte und Art des Ruhepunkts (0, 0) von x′ = ax + by, y′ = cx + dy */
export function ruhepunkt(a: number, b: number, c: number, d: number): { re: number[]; im: number; art: string } {
  const nahe = (x: number) => (Math.abs(x) < 1e-9 ? 0 : x), T = nahe(a + d), D = nahe(a * d - b * c), q = nahe((T * T) / 4 - D);
  if (q < 0) return { re: [T / 2, T / 2], im: Math.sqrt(-q), art: T === 0 ? 'Zentrum, stabil' : T < 0 ? 'Strudel, stabil' : 'Strudel, instabil' };
  const w = Math.sqrt(q), re = [nahe(T / 2 + w), nahe(T / 2 - w)];
  if (D === 0) return { re, im: 0, art: 'mehr als ein Ruhepunkt' };
  if (D < 0) return { re, im: 0, art: 'Sattel, instabil' };
  return { re, im: 0, art: `${q === 0 ? (b === 0 && c === 0 ? 'Stern' : 'entarteter Knoten') : 'Knoten'}, ${T < 0 ? 'stabil' : 'instabil'}` };
}
const start = (p: any): P2 => (p.modell === 'raeuber' ? [Math.max(0.5, p.x0), Math.max(0.5, p.y0)] : [p.x0, p.y0]);

function Ansicht({ p, setze, laeuft, neustart, melde }: SimProps) {
  const f = useMemo(() => rechte(p), [p.modell, p.a, p.b, p.c, p.d, p.reibung]), [sx, sy] = start(p), H = 0.02;
  const bahnen = useMemo(() => {
    const lauf = (q: P2, h: number, n: number) => { const r = loeseDgl(f, 0, q, h, n).map((s) => s.y as P2); const weit = r.findIndex(([x, y]) => Math.hypot(x, y) > 60); return weit < 0 ? r : r.slice(0, weit + 1); };
    const F0 = FELDER[p.modell], neben: P2[] = p.modell === 'raeuber' ? [[2.6, 2], [3.4, 2], [4.4, 2], [5.6, 2]] : [-0.9, -0.45, 0.45, 0.9].flatMap((u): P2[] => [[u * F0.x[1], F0.y[1] * 0.85], [u * F0.x[1], -F0.y[1] * 0.85]]);
    return { haupt: lauf([sx, sy], H, 2500), zurueck: lauf([sx, sy], -H, 1500), neben: neben.map((q) => [...lauf(q, -0.03, 500).reverse(), ...lauf(q, 0.03, 500)]) };
  }, [f, sx, sy, p.modell]);
  const t = useRef(0), art = p.modell === 'linear' ? ruhepunkt(p.a, p.b, p.c, p.d) : null, namen = p.modell === 'pendel' ? ['Winkel φ', 'Winkelgeschw. ω'] : p.modell === 'raeuber' ? ['Beute x', 'Räuber y'] : ['x', 'y'];
  useEffect(() => { t.current = 0; }, [bahnen, neustart]);
  const zeichne = (s: Stift, dt: number) => {
    const { haupt } = bahnen, ende = (haupt.length - 1) * H; t.current = Math.min(ende, t.current + dt * 1.5);
    const k = Math.min(haupt.length - 1, Math.floor(t.current / H)), [x, y] = haupt[k];
    s.achsen({ x: namen[0], y: namen[1], gitter: false });
    const px = Math.max(30, Math.min(44, s.w / 20));
    for (let X = px / 2; X < s.w; X += px) for (let Y = px / 2; Y < s.h; Y += px) {
      const u = s.feld.x[0] + X / s.ex, v = s.feld.y[1] - Y / s.ey; if (p.modell === 'raeuber' && (u < 0 || v < 0)) continue;
      const [a, b] = f(0, [u, v]), L = Math.hypot(a, b); if (L < 1e-9) continue; const q = px * 0.3; pfeil(s.ctx, X - (a / L) * q, Y + (b / L) * q, X + (a / L) * q, Y - (b / L) * q, 'rgb(127 208 230 / 0.4)', 1.4);
    }
    for (const b of bahnen.neben) s.zug(b, 'rgb(169 192 194 / 0.45)', 1.3);
    s.zug(bahnen.zurueck, 'rgb(245 185 74 / 0.3)', 1.6); s.zug(haupt, 'rgb(245 185 74 / 0.35)', 1.8); s.zug(haupt.slice(0, k + 1), F.gelb, 3);
    const ruhe: P2[] = p.modell === 'linear' ? [[0, 0]] : p.modell === 'raeuber' ? [[0, 0], [2, 2]] : [[-2 * Math.PI, 0], [-Math.PI, 0], [0, 0], [Math.PI, 0], [2 * Math.PI, 0]];
    for (const [a, b] of ruhe) s.punkt(a, b, F.gruen, 5);
    s.punkt(x, y, F.text, 7);
    // Zeitverlauf der letzten 16 Zeiteinheiten
    const b = Math.min(300, s.w * 0.46), h = Math.min(150, s.h * 0.27), x0 = s.w - b - 12, y0 = 12, { ctx } = s, von = Math.max(0, t.current - 16), T = (q: number) => x0 + 10 + ((q - von) / 16) * (b - 20);
    ctx.fillStyle = 'rgb(7 22 28 / 0.9)'; ctx.strokeStyle = F.linie; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(x0, y0, b, h, 8); ctx.fill(); ctx.stroke();
    const teil: [number, P2][] = []; for (let i = Math.floor(von / H); i <= k; i += 4) teil.push([i * H, haupt[i]]);
    const alle = teil.flatMap(([, q]) => q), u = Math.min(0, ...alle), o = Math.max(1, ...alle), Y = (v: number) => y0 + h - 10 - ((v - u) / (o - u)) * (h - 40);
    linie(ctx, [[x0 + 10, Y(0)], [x0 + b - 10, Y(0)]], F.linie, 1); linie(ctx, teil.map(([q, w]) => [T(q), Y(w[0])]), F.blau, 2); linie(ctx, teil.map(([q, w]) => [T(q), Y(w[1])]), F.rot, 2);
    text(ctx, p.modell === 'raeuber' ? 'Beute' : p.modell === 'pendel' ? 'φ(t)' : 'x(t)', x0 + 10, y0 + 19, F.blau, 13); text(ctx, p.modell === 'raeuber' ? 'Räuber' : p.modell === 'pendel' ? 'ω(t)' : 'y(t)', x0 + 62, y0 + 19, F.rot, 13);
    if (b > 200) text(ctx, 'über die Zeit', x0 + b - 10, y0 + 19, F.leise, 13, 'right');
    const m: Messwert[] = [];
    if (art) m.push({ label: 'Ruhepunkt (0 | 0)', wert: art.art }, { label: 'Eigenwerte', wert: art.im ? `≈ ${fmt(art.re[0])} ± ${fmt(art.im)}i` : `≈ ${fmt(art.re[0])}; ${fmt(art.re[1])}` });
    m.push({ label: 'Zeit t', wert: fmt(t.current, 3) }, { label: namen[0], wert: `≈ ${fmt(x)}` }, { label: namen[1], wert: `≈ ${fmt(y)}` });
    if (p.modell === 'pendel') m.push({ label: 'Energie ω²/2 + 1 − cos φ', wert: `≈ ${fmt(y * y / 2 + 1 - Math.cos(x))}` });
    if (p.modell === 'raeuber') m.push({ label: 'Ruhepunkt', wert: '(2 | 2)' });
    melde(m);
  };
  const g = (v: number) => Math.max(-5, Math.min(5, Math.round(v * 20) / 20)), neu = (x: number, y: number) => setze({ x0: g(x), y0: g(y) });
  return <Ebene feld={FELDER[p.modell] ?? FELDER.linear} zeichne={zeichne} laeuft={laeuft} beschreibung="Phasenporträt mit Richtungspfeilen, mehreren Bahnen und einem laufenden Zustand" punkte={[{ id: 'start', x: sx, y: sy }]} onPunkt={(_, x, y) => neu(x, y)} onKlick={neu} />;
}
const linear = (p: any) => p.modell === 'linear';

const sim: SimDefinition = {
  params: [
    { typ: 'auswahl', key: 'modell', label: 'System', start: 'linear', optionen: [{ wert: 'linear', label: 'Linear: x′ = ax + by, y′ = cx + dy' }, { wert: 'pendel', label: 'Pendel' }, { wert: 'raeuber', label: 'Räuber und Beute' }] },
    { typ: 'regler', key: 'a', label: 'a', min: -3, max: 3, schritt: 0.1, start: 0, wenn: linear },
    { typ: 'regler', key: 'b', label: 'b', min: -3, max: 3, schritt: 0.1, start: 1, wenn: linear },
    { typ: 'regler', key: 'c', label: 'c', min: -3, max: 3, schritt: 0.1, start: -1, wenn: linear },
    { typ: 'regler', key: 'd', label: 'd', min: -3, max: 3, schritt: 0.1, start: -0.3, wenn: linear },
    { typ: 'regler', key: 'reibung', label: 'Reibung', min: 0, max: 1, schritt: 0.05, start: 0.2, wenn: (p) => p.modell === 'pendel' },
    { typ: 'regler', key: 'x0', label: 'Start x₀', name: (p) => (p.modell === 'pendel' ? 'Startwinkel φ₀' : p.modell === 'raeuber' ? 'Beute am Anfang (ab 0,5)' : 'Start x₀'), min: -5, max: 5, schritt: 0.05, start: 3 },
    { typ: 'regler', key: 'y0', label: 'Start y₀', name: (p) => (p.modell === 'pendel' ? 'Winkelgeschwindigkeit ω₀' : p.modell === 'raeuber' ? 'Räuber am Anfang (ab 0,5)' : 'Start y₀'), min: -5, max: 5, schritt: 0.05, start: 0 },
  ],
  modell: 'Alle Größen haben keine Einheit. Pendel: φ″ = −sin φ − Reibung · ω. Räuber und Beute: x′ = x(1 − y/2), y′ = y(x/2 − 1), ein stark vereinfachtes Modell nach Lotka und Volterra. Die Bahnen sind mit dem Runge-Kutta-Verfahren berechnet. Alle Pfeile sind gleich lang und zeigen nur die Richtung.',
  hilfe: 'Tippe ins Bild oder ziehe den gelben Startpunkt. Grün sind die Ruhepunkte.',
  Ansicht,
};
export default sim;
