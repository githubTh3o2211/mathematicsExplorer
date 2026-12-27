import { useMemo } from 'react';
import type { Fn } from '../../mathe/numerik';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import { fn, type SimDefinition, type SimProps } from '../types';

/** Gerundete Werte tragen ein ≈ */
const ca = (x: number, d = 5) => (Math.abs(x - Number(x.toPrecision(d))) < 1e-12 * Math.max(1, Math.abs(x)) ? '' : '≈ ') + fmt(x, d);
const FELD: Feld = { x: [-4, 4], y: [-1.8, 3.9] };
const WEIT = 20;

/** Größtes δ ≤ 20, für das alle geprüften x mit |x − x₀| < δ die Bedingung |f(x) − f(x₀)| < ε erfüllen. 0, wenn keines gefunden wird */
export function groesstesDelta(f: Fn, x0: number, eps: number): number {
  const y0 = f(x0); if (!Number.isFinite(y0)) return 0;
  // Stellen ohne Funktionswert gehören nicht zur Definitionsmenge und zählen nicht
  const schlecht = (d: number) => [x0 - d, x0 + d].some((x) => { const y = f(x); return !Number.isNaN(y) && !(Math.abs(y - y0) < eps); });
  let gut = 0;
  for (let k = -9; k < -3; k += 0.1) { const d = 10 ** k; if (schlecht(d)) return gut < 1e-8 ? 0 : gut; gut = d; }
  for (let d = 0.001; d <= WEIT; d += 0.001) {
    if (schlecht(d)) { let a = gut, b = d; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (schlecht(m)) b = m; else a = m; } return a; }
    gut = d;
  }
  return WEIT;
}

function Ansicht({ p, setze, melde }: SimProps) {
  const f = useMemo(() => fn(p.f), [p.f]), y0 = f(p.x0), max = useMemo(() => groesstesDelta(f, p.x0, p.eps), [f, p.x0, p.eps]), ok = Number.isFinite(y0);
  const passt = max > 0 && p.delta <= max * (1 + 1e-9);
  const zeichne = (s: Stift) => {
    s.achsen({ x: 'x', y: s.w > 520 ? 'y' : undefined });
    if (!ok) { s.kurve(f, F.gelb, 3); s.text('f ist an der Stelle x₀ nicht definiert.', p.x0, 0, F.rot, 0, -34, 15, 'center'); melde([{ label: 'f(x₀)', wert: 'nicht definiert' }]); return; }
    const [u, o] = s.feld.x, [v, w] = s.feld.y, l = p.x0 - p.delta, r = p.x0 + p.delta;
    s.vieleck([[u, y0 - p.eps], [o, y0 - p.eps], [o, y0 + p.eps], [u, y0 + p.eps]], 'rgb(127 208 230 / 0.13)');
    s.vieleck([[l, v], [r, v], [r, w], [l, w]], passt ? 'rgb(147 208 140 / 0.15)' : 'rgb(242 132 108 / 0.15)');
    for (const y of [y0 - p.eps, y0 + p.eps]) s.strecke(u, y, o, y, F.blau, 1.5, [6, 5]);
    for (const x of [l, r]) s.strecke(x, v, x, w, passt ? F.gruen : F.rot, 1.5, [6, 5]);
    // Am Sprung in x₀ soll keine Verbindungslinie stehen, darum zwei Teile
    const nah = 0.3 / s.ex, l0 = p.x0 - nah, r0 = p.x0 + nah;
    s.kurve(f, 'rgb(245 185 74 / 0.45)', 2.2, undefined, l0); s.kurve(f, 'rgb(245 185 74 / 0.45)', 2.2, r0);
    const drin = (x: number) => Math.abs(f(x) - y0) < p.eps;
    for (const [x1, x2] of [[l, l0], [r0, r]]) { s.kurve((x) => (drin(x) ? f(x) : NaN), F.gruen, 4, x1, x2); s.kurve((x) => (drin(x) ? NaN : f(x)), F.rot, 4, x1, x2); }
    s.text('f(x₀) + ε', u, y0 + p.eps, F.blau, 10, -7, 13.5); s.text('f(x₀) − ε', u, y0 - p.eps, F.blau, 10, 18, 13.5);
    const farbe = passt ? F.gruen : F.rot;
    s.text(passt ? 'Dieses δ passt zum ε.' : max > 0 ? 'Dieses δ ist zu groß.' : 'Zu diesem ε gibt es kein δ.', u, w, farbe, 14, 28, 17);
    if (r - l > 60 / s.ex) { s.text('x₀ − δ', l, v, farbe, -4, -74, 13.5, 'right'); s.text('x₀ + δ', r, v, farbe, 5, -74, 13.5); }
    melde([
      { label: 'f(x₀)', wert: ca(y0, 4) }, { label: 'Passt δ zu ε?', wert: passt ? 'ja' : 'nein' },
      { label: 'Größtes passendes δ', wert: max === 0 ? 'keines gefunden' : max >= WEIT ? 'mindestens 20' : `≈ ${fmt(max, 4)}` },
    ]);
  };
  const begrenzt = (x: number, a: number, b: number) => Math.max(a, Math.min(b, Math.round(x * 100) / 100));
  return <Ebene feld={FELD} zeichne={zeichne} beschreibung={`Graph von f(x) = ${p.f} mit waagrechtem ε-Streifen und senkrechtem δ-Streifen. Das δ ${passt ? 'passt' : 'passt nicht'}.`}
    punkte={ok ? [{ id: 'eps', x: p.x0, y: y0 + p.eps, farbe: F.blau, label: 'ε', r: 6 }, { id: 'delta', x: p.x0 + p.delta, y: y0, farbe: passt ? F.gruen : F.rot, label: 'δ', r: 6 }, { id: 'x0', x: p.x0, y: y0 }] : []}
    onPunkt={(id, x, y) => setze(id === 'x0' ? { x0: begrenzt(x, -3, 3) } : id === 'eps' ? { eps: begrenzt(y - y0, 0.05, 2) } : { delta: begrenzt(x - p.x0, 0.01, 2) })} />;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'eingabe', key: 'f', label: 'f(x) =', start: 'x^2/2', vorschlaege: ['x^2/2', 'x^3/4', 'wenn(x<1; x; x+1)', 'sqrt(x)', 'sin(x)', '1/x'] },
    { typ: 'regler', key: 'x0', label: 'Stelle x₀', min: -3, max: 3, schritt: 0.01, start: 1 },
    { typ: 'regler', key: 'eps', label: 'ε (Toleranz für die Werte)', min: 0.05, max: 2, schritt: 0.01, start: 0.8 },
    { typ: 'regler', key: 'delta', label: 'δ (Umgebung von x₀)', min: 0.01, max: 2, schritt: 0.01, start: 0.5 },
  ],
  modell: 'Geprüft werden sehr viele Stellen, aber nicht alle. Stetig in x₀ heißt: Zu jedem ε > 0 gibt es ein passendes δ. Ein einzelnes passendes Paar beweist das nicht. Ein ε ohne passendes δ widerlegt die Stetigkeit.',
  hilfe: 'Gib ein ε vor und verkleinere δ, bis der Graph im senkrechten Streifen ganz grün ist. x₀, ε und δ lassen sich im Bild ziehen.',
  Ansicht,
};
export default sim;
