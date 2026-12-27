import { useMemo, useRef } from 'react';
import { normalZufall, tQuantil, zufall } from '../../mathe/statistik';
import { fmt } from '../../utils/format';
import { Canvas2D, F, schrift, type Ctx } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';
import { fuss, teil, xAchse } from './binomial';

const MU = 50, SIGMA = 10;
interface Intervall { m: number; r: number; drin: boolean }
/** t-Intervall für den Mittelwert aus einer Stichprobe, `t` ist das passende Quantil mit n − 1 Freiheitsgraden */
export function intervall(x: number[], t: number, mu: number): Intervall {
  const n = x.length, m = x.reduce((a, b) => a + b, 0) / n, s = Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1)), r = (t * s) / Math.sqrt(n);
  return { m, r, drin: Math.abs(m - mu) <= r };
}
const quantil = (niveau: number, n: number) => tQuantil(0.5 + niveau / 200, n - 1);

function Ansicht({ p, laeuft, neustart, melde }: SimProps) {
  const n = Number(p.n), niveau = Number(p.niveau), t = useMemo(() => quantil(niveau, n), [niveau, n]), k = `${n}|${niveau}|${neustart}`;
  const z = useRef<{ k: string; r: () => number; liste: Intervall[]; N: number; drin: number; rest: number } | null>(null);
  if (z.current?.k !== k) z.current = { k, r: zufall(neustart * 7919 + n * 17 + niveau + Date.now()), liste: [], N: 0, drin: 0, rest: 0.999 };
  const zeichne = (ctx: Ctx, w: number, h: number, dt: number) => {
    const s = z.current!; s.rest += dt * p.rate;
    while (s.rest >= 1) { s.rest--; const i = intervall(Array.from({ length: n }, () => MU + SIGMA * normalZufall(s.r)), t, MU); s.liste.unshift(i); s.N++; if (i.drin) s.drin++; }
    s.liste.length = Math.min(s.liste.length, 60);
    ctx.textAlign = 'left'; ctx.font = schrift(w < 590 ? 16 : 19, 640); ctx.fillStyle = F.text;
    ctx.fillText(s.N ? `${s.drin.toLocaleString('de-DE')} von ${s.N.toLocaleString('de-DE')} Intervallen treffen μ: ≈ ${fmt((100 * s.drin) / s.N, 3)} %` : 'Noch keine Stichprobe', 14, 30);
    ctx.font = schrift(13.5); ctx.fillStyle = F.leise; ctx.fillText('Neueste oben. Rot und mit Kreuz: μ liegt nicht darin.', 14, 51);
    teil(ctx, { x: 18, y: 84, w: w - 36, h: h - 84 - 26 - fuss(w) }, { x: [MU - 26, MU + 26], y: [0, 1] }, (q) => {
      const hoch = q.h < 300 ? 11 : 13, zeilen = Math.floor((q.h - 6) / hoch), X = (v: number) => Math.max(-4, Math.min(q.w + 4, q.X(v)));
      s.liste.slice(0, zeilen).forEach((i, j) => {
        const y = 8 + j * hoch, f = i.drin ? F.blau : F.rot; ctx.strokeStyle = f; ctx.lineWidth = i.drin ? 2.5 : 4; ctx.beginPath(); ctx.moveTo(X(i.m - i.r), y); ctx.lineTo(X(i.m + i.r), y); ctx.stroke();
        if (i.drin) { ctx.fillStyle = F.text; ctx.beginPath(); ctx.arc(X(i.m), y, 2.6, 0, 7); ctx.fill(); }
        else { const x = X(i.m), d = 4.5; ctx.strokeStyle = F.text; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - d, y - d); ctx.lineTo(x + d, y + d); ctx.moveTo(x - d, y + d); ctx.lineTo(x + d, y - d); ctx.stroke(); }
      });
      ctx.strokeStyle = F.gelb; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(q.X(MU), -4); ctx.lineTo(q.X(MU), q.h); ctx.stroke();
      ctx.font = schrift(14, 620); ctx.fillStyle = F.gelb; ctx.textAlign = 'center'; ctx.fillText(`wahrer Wert μ = ${MU}`, q.X(MU), -10);
      xAchse(q, '');
    });
    const l = s.liste[0];
    melde([{ label: 'Stichproben', wert: s.N.toLocaleString('de-DE') }, { label: 'Anteil mit μ', wert: s.N ? `≈ ${fmt((100 * s.drin) / s.N, 4)} %` : '–' }, { label: 'Letztes Intervall', wert: l ? `≈ [${fmt(l.m - l.r, 4)}; ${fmt(l.m + l.r, 4)}]` : '–' }]);
  };
  return <Canvas2D laeuft={laeuft} zeichne={zeichne} beschreibung={`Übereinander gezeichnete Konfidenzintervalle zum Niveau ${niveau} %. Rote Intervalle verfehlen den wahren Wert ${MU}.`} />;
}

const sim: SimDefinition = {
  params: [
    { typ: 'auswahl', key: 'niveau', label: 'Konfidenzniveau', start: '95', optionen: ['80', '90', '95', '99'].map((w) => ({ wert: w, label: `${w} %` })) },
    { typ: 'regler', key: 'n', label: 'Stichprobenumfang n', min: 5, max: 200, schritt: 1, start: 25 },
    { typ: 'regler', key: 'rate', label: 'Stichproben je Sekunde', min: 1, max: 300, log: true, start: 8 },
  ],
  werte: (p) => { const n = Number(p.n), t = quantil(Number(p.niveau), n); return [{ label: `t-Quantil (${n - 1} Freiheitsgrade)`, wert: `≈ ${fmt(t, 4)}` }, { label: 'Typische halbe Breite t · σ/√n', wert: `≈ ${fmt((t * SIGMA) / Math.sqrt(n))}` }]; },
  modell: `Die Stichproben stammen aus einer Normalverteilung mit μ = ${MU} und σ = ${SIGMA}. Beide Werte kennt nur das Bild, die Intervalle benutzen allein die Stichprobe. Das Niveau beschreibt das Verfahren: Auf lange Sicht treffen so viele Intervalle. Ein einzelnes Intervall enthält μ oder nicht.`,
  hilfe: 'Erhöhe n: Die Intervalle werden schmaler, der Anteil der Treffer bleibt. Erhöhe das Niveau: Sie werden breiter.',
  Ansicht,
};
export default sim;
