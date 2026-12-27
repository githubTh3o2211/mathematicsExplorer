import { useMemo, useRef } from 'react';
import { binomialP, zufall } from '../../mathe/statistik';
import { fmt } from '../../utils/format';
import { Canvas2D, F, kreis, schrift, type Ctx } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';
import { fuss } from './binomial';

/** Zeit je Reihe in Sekunden */
const TAKT = 0.17;
interface Kugel { t: number; weg: number[] }

function Ansicht({ p, laeuft, neustart, melde }: SimProps) {
  const R = Number(p.reihen), q = Number(p.p), k = `${R}|${q}|${neustart}`;
  const z = useRef<{ k: string; r: () => number; faecher: number[]; n: number; kugeln: Kugel[]; rest: number } | null>(null);
  if (z.current?.k !== k) z.current = { k, r: zufall(neustart * 7919 + R * 31 + Date.now()), faecher: Array(R + 1).fill(0), n: 0, kugeln: [], rest: 0.99 };
  const soll = useMemo(() => Array.from({ length: R + 1 }, (_, i) => binomialP(R, q, i)), [R, q]);
  const zeichne = (ctx: Ctx, w: number, h: number, dt: number) => {
    const s = z.current!, unten = h - fuss(w) - 24, o = 18, mitte = o + (unten - o) * 0.54, dx = Math.min((w - 24) / (R + 1), 62), dy = (mitte - o) / (R + 0.6), cx = w / 2, r = Math.max(3, Math.min(8, dx * 0.2, dy * 0.26)), X = (i: number, j: number) => cx + (j - i / 2) * dx, Y = (i: number) => o + (i + 0.6) * dy;
    s.rest += dt * p.rate; while (s.rest >= 1) { s.rest--; let j = 0; s.kugeln.push({ t: -s.rest / p.rate, weg: Array.from({ length: R }, () => (j += s.r() < q ? 1 : 0)) }); }
    const hoch = unten - mitte - 12, oben = Math.max(...soll) * 1.12, max = s.n < 40 ? Math.max(oben, ...s.faecher.map((f) => f / Math.max(12, s.n))) : Math.max(oben, ...s.faecher.map((f) => f / s.n)), H = (f: number) => (f / max) * hoch;
    ctx.fillStyle = '#7fa3aa'; for (let i = 0; i < R; i++) for (let j = 0; j <= i; j++) kreis(ctx, X(i, j), Y(i), Math.max(2, r * 0.55), '#7fa3aa');
    const f = (j: number) => s.faecher[j] / Math.max(12, s.n);
    for (let j = 0; j <= R; j++) {
      const x = X(R, j), b = dx * 0.84; ctx.fillStyle = '#4b8497'; ctx.fillRect(x - b / 2, unten - H(f(j)), b, H(f(j)));
      ctx.strokeStyle = F.gelb; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x - dx * 0.46, unten - H(soll[j])); ctx.lineTo(x + dx * 0.46, unten - H(soll[j])); ctx.stroke();
      ctx.font = schrift(13); ctx.textAlign = 'center'; ctx.fillStyle = F.leise; ctx.fillText(String(j), x, unten + 18);
    }
    ctx.strokeStyle = F.leise; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(X(R, 0) - dx / 2, unten); ctx.lineTo(X(R, R) + dx / 2, unten); ctx.stroke();
    s.kugeln = s.kugeln.filter((b) => {
      b.t += dt; if (b.t < 0) return true;
      const i = Math.floor(b.t / TAKT), a = b.t / TAKT - i;
      if (i <= R) {
        // Reihe i − 1 → i. Kleiner Hüpfer nach dem Aufprall, dann freier Fall.
        const von = i > 1 ? b.weg[i - 2] : 0, nach = i > 0 ? b.weg[i - 1] : 0, fall = i === 0 ? a * a : a * (1.6 * a - 0.6), x0 = i > 0 ? X(i - 1, von) : cx, y0 = i > 0 ? Y(i - 1) : o - 12, x1 = i === 0 ? cx : X(i, nach), y1 = i === R ? Math.max(mitte + 6, Y(R - 1) + dy) : Y(i);
        kreis(ctx, x0 + (x1 - x0) * a, y0 + (y1 - y0) * fall - r - 1, r, F.gelb); return true;
      }
      const j = b.weg[R - 1], ta = b.t - (R + 1) * TAKT, y = mitte + 6 + ta * 260 + 900 * ta * ta, ziel = unten - H(f(j));
      if (y < ziel - r) { kreis(ctx, X(R, j), y, r, F.gelb); return true; }
      s.faecher[j]++; s.n++; return false;
    });
    ctx.textAlign = 'left'; ctx.font = schrift(w < 590 ? 18 : 21, 640); ctx.fillStyle = F.text; ctx.fillText(`${s.n.toLocaleString('de-DE')} Kugeln`, 14, 30); ctx.font = schrift(13.5); ctx.fillStyle = F.leise; ctx.fillText('gelb: erwartet', 14, 50);
    const m = s.faecher.reduce((a, c, j) => a + c * j, 0) / s.n, v = s.faecher.reduce((a, c, j) => a + c * (j - m) ** 2, 0) / s.n;
    melde([{ label: 'Kugeln', wert: s.n.toLocaleString('de-DE') }, { label: 'Mittelwert gemessen', wert: s.n ? `≈ ${fmt(m)}` : '–' }, { label: 'Standardabweichung gemessen', wert: s.n ? `≈ ${fmt(Math.sqrt(v))}` : '–' }]);
  };
  return <Canvas2D laeuft={laeuft} zeichne={zeichne} beschreibung={`Galtonbrett mit ${R} Reihen. Kugeln fallen in ${R + 1} Fächer, gelbe Striche zeigen die erwartete Verteilung.`} />;
}

const sim: SimDefinition = {
  params: [
    { typ: 'regler', key: 'reihen', label: 'Reihen', min: 2, max: 16, schritt: 1, start: 10 },
    { typ: 'regler', key: 'p', label: 'Wahrscheinlichkeit für rechts', min: 0.1, max: 0.9, schritt: 0.05, start: 0.5 },
    { typ: 'regler', key: 'rate', label: 'Kugeln je Sekunde', min: 1, max: 300, log: true, start: 12 },
  ],
  werte: (p) => [{ label: 'Erwartungswert np', wert: fmt(Number((p.reihen * p.p).toFixed(6)), 4) }, { label: 'Standardabweichung √(np(1 − p))', wert: `≈ ${fmt(Math.sqrt(p.reihen * p.p * (1 - p.p)))}` }],
  modell: 'Das Modell zählt nur Entscheidungen: An jedem Stift geht die Kugel unabhängig mit fester Wahrscheinlichkeit nach rechts. Fall und Hüpfen sind gezeichnet und nicht physikalisch berechnet. Die Nummer des Fachs ist die Zahl der Schritte nach rechts.',
  hilfe: 'Lass viele Kugeln fallen und vergleiche die Säulen mit den gelben Strichen.',
  Ansicht,
};
export default sim;
