import { useRef } from 'react';
import { dichte, zufall } from '../../mathe/statistik';
import { fmt } from '../../utils/format';
import { Canvas2D, F, type Ctx } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';
import { fuss, teil, xAchse } from './binomial';

interface Quelle { name: string; mu: number; sigma: number; f: (x: number) => number; zieh: (r: () => number) => number }
/** Drei Verteilungen mit bekanntem Mittelwert und bekannter Standardabweichung */
export const QUELLEN: Record<string, Quelle> = {
  gleich: { name: 'Gleichverteilung auf 0 bis 10', mu: 5, sigma: 10 / Math.sqrt(12), f: (x) => (x >= 0 && x <= 10 ? 0.1 : 0), zieh: (r) => 10 * r() },
  exponential: { name: 'Exponentialverteilung', mu: 3, sigma: 3, f: (x) => (x < 0 ? 0 : Math.exp(-x / 3) / 3), zieh: (r) => -3 * Math.log(1 - r()) },
  zweigipflig: { name: 'Zwei getrennte Bereiche', mu: 5, sigma: Math.sqrt(9 + 1 / 3), f: (x) => ((x >= 1 && x <= 3) || (x >= 7 && x <= 9) ? 0.25 : 0), zieh: (r) => (r() < 0.5 ? 1 : 7) + 2 * r() },
};
const BINS = 72, A = 0, B = 12, JE_S = 120;

function Ansicht({ p, laeuft, neustart, melde }: SimProps) {
  const q = QUELLEN[p.verteilung] ?? QUELLEN.gleich, n = Number(p.n), k = `${p.verteilung}|${n}|${neustart}`, se = q.sigma / Math.sqrt(n);
  const z = useRef<{ k: string; r: () => number; h: number[]; N: number; s: number; s2: number; letzte: number[]; rest: number; alt: number } | null>(null);
  if (z.current?.k !== k) z.current = { k, r: zufall(neustart * 7919 + n * 13 + Date.now()), h: Array(BINS).fill(0), N: 0, s: 0, s2: 0, letzte: [], rest: 0.999, alt: 1 };
  const zeichne = (ctx: Ctx, w: number, h: number, dt: number) => {
    const s = z.current!; s.rest += dt * JE_S; s.alt += dt;
    while (s.rest >= 1) {
      s.rest--; let m = 0; const x: number[] = []; for (let i = 0; i < n; i++) { const v = q.zieh(s.r); m += v; x.push(v); } m /= n; s.N++; s.s += m; s.s2 += m * m;
      const b = Math.floor(((m - A) / (B - A)) * BINS); if (b >= 0 && b < BINS) s.h[b]++;
      // Zum Mitschauen genügt etwa jede halbe Sekunde eine neue Stichprobe.
      if (s.alt > 0.5 || !s.letzte.length) { s.letzte = x; s.alt = 0; }
    }
    const u = h - fuss(w), oben = (u - 20) * 0.3, y2 = 34 + oben + 74, links = w < 590 ? 14 : 24;
    teil(ctx, { x: links, y: 34, w: w - 2 * links, h: oben }, { x: [A, B], y: [0, Math.max(q.f(0.001), 0.25) * 1.15] }, (t) => {
      ctx.textAlign = 'left'; t.text(`Einzelwerte: ${q.name}`, A, 0, F.text, 0, -t.h - 14, 14);
      const f = 1200, pts: [number, number][] = [[A, 0]]; for (let i = 0; i <= f; i++) { const x = A + ((B - A) * i) / f; pts.push([x, q.f(x + 1e-9)]); } pts.push([B, 0]); t.vieleck(pts, 'rgb(127 208 230 / 0.25)', F.blau, 2);
      xAchse(t, '');
      s.letzte.forEach((x) => { if (x <= B) t.punkt(x, 0, F.gelb, n > 20 ? 4 : 5.5); });
      if (s.letzte.length) { const m = s.letzte.reduce((a, c) => a + c, 0) / n; ctx.fillStyle = F.rot; const X = t.X(m); ctx.beginPath(); ctx.moveTo(X, t.h + 24); ctx.lineTo(X - 8, t.h + 38); ctx.lineTo(X + 8, t.h + 38); ctx.fill(); }
    });
    const db = (B - A) / BINS, dm = Math.max(dichte(0, 0, se) * 1.15, ...(s.N > 200 ? s.h.map((c) => (c / s.N / db) * 1.03) : [0]));
    teil(ctx, { x: links, y: y2, w: w - 2 * links, h: u - y2 - 26 }, { x: [A, B], y: [0, dm] }, (t) => {
      t.text(n === 1 ? 'Stichproben aus 1 Wert' : `Mittelwerte aus je ${n} Werten`, A, 0, F.text, 0, -t.h - 14, 14);
      const X = t.X; ctx.fillStyle = '#c2694f'; s.h.forEach((c, i) => { const v = Math.min(dm, c / Math.max(60, s.N) / db), Y = t.Y(v); ctx.fillRect(X(A + i * db) + 0.5, Y, t.ex * db - 1, t.h - Y); });
      t.kurve((x) => dichte(x, q.mu, se), F.gruen, 2.8); xAchse(t, '');
      t.text('Normalkurve', B, 0, F.gruen, 0, -t.h - 14, 14, 'right');
    });
    const m = s.s / s.N;
    melde([{ label: 'Stichproben', wert: s.N.toLocaleString('de-DE') }, { label: 'Mittel aller Mittelwerte', wert: s.N ? `≈ ${fmt(m)}` : '–' }, { label: 'Streuung der Mittelwerte', wert: s.N > 1 ? `≈ ${fmt(Math.sqrt(Math.max(0, s.s2 / s.N - m * m)))}` : '–' }]);
  };
  return <Canvas2D laeuft={laeuft} zeichne={zeichne} beschreibung="Oben die Verteilung der Einzelwerte mit der letzten Stichprobe, unten die Verteilung der Mittelwerte mit passender Normalkurve" />;
}

const sim: SimDefinition = {
  params: [
    { typ: 'auswahl', key: 'verteilung', label: 'Verteilung der Einzelwerte', start: 'gleich', optionen: [{ wert: 'gleich', label: 'Gleichverteilt' }, { wert: 'exponential', label: 'Exponentiell (schief)' }, { wert: 'zweigipflig', label: 'Zweigipflig' }] },
    { typ: 'regler', key: 'n', label: 'Stichprobenumfang n', min: 1, max: 50, schritt: 1, start: 5 },
  ],
  werte: (p) => { const q = QUELLEN[p.verteilung] ?? QUELLEN.gleich; return [{ label: 'μ der Einzelwerte', wert: fmt(q.mu) }, { label: 'σ der Einzelwerte', wert: `${Number.isInteger(q.sigma) ? '' : '≈ '}${fmt(q.sigma)}` }, { label: 'Erwartete Streuung σ/√n', wert: `≈ ${fmt(q.sigma / Math.sqrt(p.n))}` }]; },
  modell: 'Voraussetzung: Die Werte sind unabhängig, stammen aus derselben Verteilung und haben eine endliche Varianz. Für festes n ist die Normalkurve nur eine Näherung, exakt wird sie erst im Grenzwert. Werte über 12 liegen außerhalb des Bildes, zählen aber mit.',
  hilfe: 'Erhöhe n und beobachte Form und Breite unten. Gelb: die letzte Stichprobe, rot: ihr Mittelwert.',
  Ansicht,
};
export default sim;
