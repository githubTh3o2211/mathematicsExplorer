import { useMemo } from 'react';
import { bisektion, type Fn, newton, type NewtonSchritt, nullstellen, sekanten } from '../../mathe/numerik';
import { fmt } from '../../utils/format';
import { F, linie, text } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import { fn, type Messwert, type SimDefinition, type SimProps } from '../types';

const FELD: Feld = { x: [-5.5, 5.5], y: [-3.4, 5.4] };
export type Verfahren = 'newton' | 'bisektion' | 'sekanten';
export interface Lauf { schritte: NewtonSchritt[]; ziel: number | null; fehler: number[]; hinweis: string | null }

/** Führt das Verfahren aus und misst gegen die Nullstelle, der es sich nähert. */
export function laufe(f: Fn, v: Verfahren, a: number, b: number, n: number): Lauf {
  const lange = (k: number) => (v === 'newton' ? newton(f, a, k) : v === 'sekanten' ? sekanten(f, a, b, k) : bisektion(f, a, b, k));
  if (!Number.isFinite(f(a)) || (v !== 'newton' && !Number.isFinite(f(b)))) return { schritte: [], ziel: null, fehler: [], hinweis: 'f ist am Startwert nicht definiert.' };
  if (v === 'bisektion' && f(a) * f(b) > 0) return { schritte: [], ziel: null, fehler: [], hinweis: 'f braucht an beiden Startwerten verschiedene Vorzeichen.' };
  if (v === 'sekanten' && a === b) return { schritte: [], ziel: null, fehler: [], hinweis: 'Die beiden Startwerte müssen verschieden sein.' };
  // Spätere Glieder können durch Rundung wieder ausbrechen. Die beste erreichte Stelle ist die Nullstelle.
  const viele = lange(80).filter((s) => Number.isFinite(s.x) && Number.isFinite(s.y)), best = viele.reduce((m, s) => (Math.abs(s.y) < Math.abs(m.y) ? s : m), viele[0]);
  let ziel: number | null = best && Math.abs(best.y) < 1e-8 ? best.x : null;
  if (ziel !== null) { const nah = nullstellen(f, ziel - 1e-3, ziel + 1e-3, 60); if (nah.length) ziel = nah.reduce((m, x) => (Math.abs(x - ziel!) < Math.abs(m - ziel!) ? x : m)); }
  const schritte = lange(n), ende = schritte[schritte.length - 1], voll = n + (v === 'sekanten' ? 2 : 1);
  const hinweis = schritte.length < voll && Math.abs(ende.y) > 1e-9 ? (v === 'newton' ? 'Abbruch: Die Tangente ist waagrecht.' : 'Abbruch: Die Sekante ist waagrecht.') : !Number.isFinite(ende.y) ? 'Das Verfahren verlässt die Definitionsmenge.' : ziel === null ? 'Hier konvergiert das Verfahren nicht.' : null;
  return { schritte, ziel, fehler: ziel === null ? [] : schritte.map((s) => Math.abs(s.x - ziel!)), hinweis };
}

/** Kleines Diagramm: Fehler je Schritt, logarithmisch */
function fehlerbild(s: Stift, e: number[]) {
  const b = Math.min(230, s.w * 0.44), h = Math.min(150, s.h * 0.32), x0 = s.w - b - 12, y0 = 12, { ctx } = s, u = -16;
  ctx.fillStyle = 'rgb(7 22 28 / 0.88)'; ctx.strokeStyle = F.linie; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(x0, y0, b, h, 8); ctx.fill(); ctx.stroke();
  text(ctx, 'Fehler je Schritt', x0 + 10, y0 + 19, F.leise, 13);
  const o = Math.max(1, Math.ceil(Math.log10(Math.max(...e, 1)))), X = (i: number) => x0 + 46 + ((b - 60) * i) / Math.max(1, e.length - 1), Y = (v: number) => y0 + 34 + ((h - 46) * (o - Math.max(u, Math.log10(Math.max(v, 1e-17))))) / (o - u);
  for (const k of [0, -5, -10, -15]) { linie(ctx, [[x0 + 42, Y(10 ** k)], [x0 + b - 8, Y(10 ** k)]], F.linie, 1); text(ctx, k ? `10${{ '-5': '⁻⁵', '-10': '⁻¹⁰', '-15': '⁻¹⁵' }[k]}` : '1', x0 + 38, Y(10 ** k) + 4, F.leise, 13, 'right'); }
  linie(ctx, e.map((v, i) => [X(i), Y(v)]), F.gruen, 2); e.forEach((v, i) => { ctx.fillStyle = F.gruen; ctx.beginPath(); ctx.arc(X(i), Y(v), 3, 0, 7); ctx.fill(); });
}

function Ansicht({ p, setze, melde }: SimProps) {
  const f = useMemo(() => fn(p.f), [p.f]), v = p.verfahren as Verfahren, n = Math.round(p.n), l = useMemo(() => laufe(f, v, p.start, p.zweiter, n), [f, v, p.start, p.zweiter, n]);
  const zeichne = (s: Stift) => {
    s.achsen({ x: 'x', y: 'y' }); s.kurve(f, F.gelb, 3);
    const q = l.schritte, k = q.length - 1;
    if (v === 'bisektion') q.forEach((t, i) => {
      const y = -0.28 - i * (12 / s.ey); if (i === k) { s.vieleck([[t.a!, s.feld.y[0]], [t.b!, s.feld.y[0]], [t.b!, s.feld.y[1]], [t.a!, s.feld.y[1]]], 'rgb(127 208 230 / 0.14)'); }
      s.strecke(t.a!, y - 14 / s.ey, t.b!, y - 14 / s.ey, i === k ? F.blau : 'rgb(127 208 230 / 0.45)', i === k ? 5 : 3); s.punkt(t.x, y - 14 / s.ey, i === k ? F.gruen : F.text, i === k ? 4.5 : 2.5);
    });
    else q.forEach((t, i) => {
      s.strecke(t.x, 0, t.x, t.y, 'rgb(236 241 236 / 0.5)', 1.3, [4, 5]);
      const nach = v === 'newton' ? q[i + 1] : q[i + 2], partner = v === 'newton' ? t : q[i + 1];
      if (nach) { const weit = partner.x === t.x || Math.abs(t.y) > Math.abs(partner.y) ? t : partner; s.strecke(weit.x, weit.y, nach.x, 0, i === (v === 'newton' ? k - 1 : k - 2) ? F.blau : 'rgb(127 208 230 / 0.55)', 2.2); if (v === 'sekanten') s.strecke(t.x, t.y, partner.x, partner.y, 'rgb(127 208 230 / 0.55)', 2.2); }
      s.punkt(t.x, t.y, F.blau, 4);
    });
    if (k >= 0 && v !== 'bisektion') q.forEach((t, i) => { if (i > 2 && i < k) return; if (i && Math.abs(t.x - q[i - 1].x) * s.ex < 24) return; s.punkt(t.x, 0, i === k ? F.gruen : F.text, 4.5); s.text(`x${tief(i)}`, t.x, 0, i === k ? F.gruen : F.text, 0, t.y >= 0 ? 32 : -12, 14, 'center'); });
    if (k >= 0) s.punkt(q[k].x, 0, F.gruen, 5.5);
    if (l.fehler.length) fehlerbild(s, l.fehler);
    if (l.hinweis) s.text(l.hinweis, s.feld.x[0], s.feld.y[1], F.rot, 14, 28, s.w < 520 ? 13 : 15);
    const m: Messwert[] = [];
    if (k >= 0) {
      m.push({ label: v === 'bisektion' ? 'Mitte des Intervalls' : `x${tief(k)}`, wert: Math.abs(q[k].x) < 1e-9 ? `≈ ${fmt(q[k].x, 2)}` : ca(q[k].x, 10) }, { label: 'f an dieser Stelle', wert: Math.abs(q[k].y) < 1e-15 ? '≈ 0' : ca(q[k].y, 3) });
      if (v === 'bisektion') m.push({ label: 'Breite des Intervalls', wert: ca(Math.abs(q[k].b! - q[k].a!), 4) });
      if (l.fehler.length) { const e = l.fehler[l.fehler.length - 1], vor = l.fehler[l.fehler.length - 2]; m.push({ label: 'Fehler', wert: e < 1e-15 ? 'unter 10⁻¹⁵' : `≈ ${fmt(e, 2)}` }); if (vor > 0) m.push({ label: 'Fehler einen Schritt vorher', wert: vor < 1e-15 ? 'unter 10⁻¹⁵' : `≈ ${fmt(vor, 2)}` }); }
    } else m.push({ label: 'Ergebnis', wert: 'kein Start möglich' });
    melde(m);
  };
  const zwei = v !== 'newton', r = (x: number) => Math.max(-5, Math.min(5, Math.round(x * 20) / 20));
  return <Ebene feld={FELD} zeichne={zeichne} beschreibung={`Graph von f(x) = ${p.f} mit ${n} Schritten des gewählten Verfahrens`}
    punkte={[{ id: 'start', x: p.start, y: 0, farbe: F.gelb }, ...(zwei ? [{ id: 'zweiter', x: p.zweiter, y: 0, farbe: F.gelb }] : [])]} onPunkt={(id, x) => setze({ [id]: r(x) })} />;
}
/** Gerundete Werte tragen ein ≈ */
const ca = (x: number, d: number) => (Math.abs(x - Number(x.toPrecision(d))) < 1e-15 ? '' : '≈ ') + fmt(x, d);
const tief = (n: number) => String(n).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[+d]);

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'eingabe', key: 'f', label: 'f(x) =', start: 'x^2-2', vorschlaege: ['x^2-2', 'x^3-2x+2', 'cos(x)-x', 'e^x-3', 'atan(x)', 'x^3-x-1'] },
    { typ: 'auswahl', key: 'verfahren', label: 'Verfahren', start: 'newton', optionen: [{ wert: 'newton', label: 'Newton: Tangenten' }, { wert: 'bisektion', label: 'Bisektion: Intervall halbieren' }, { wert: 'sekanten', label: 'Sekantenverfahren' }] },
    { typ: 'regler', key: 'start', label: 'Startwert x₀', name: (p) => (p.verfahren === 'bisektion' ? 'Grenze a' : 'Startwert x₀'), min: -5, max: 5, schritt: 0.05, start: 2.5 },
    { typ: 'regler', key: 'zweiter', label: 'Zweiter Startwert x₁', name: (p) => (p.verfahren === 'bisektion' ? 'Grenze b' : 'Zweiter Startwert x₁'), min: -5, max: 5, schritt: 0.05, start: 0.5, wenn: (p) => p.verfahren !== 'newton' },
    { typ: 'regler', key: 'n', label: 'Schritte', min: 0, max: 12, schritt: 1, start: 3 },
  ],
  modell: 'Gerechnet wird mit etwa 16 geltenden Ziffern, kleinere Fehler sind nicht messbar. Der Fehler bezieht sich auf die Nullstelle, der sich das Verfahren nähert. Newton und Sekantenverfahren können je nach Startwert scheitern. Bisektion klappt immer, wenn f stetig ist und das Vorzeichen wechselt.',
  hilfe: 'Ziehe die gelben Startwerte auf der x-Achse und erhöhe die Schrittzahl.',
  Ansicht,
};
export default sim;
