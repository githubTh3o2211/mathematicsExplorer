import { useRef } from 'react';
import { zufall } from '../../mathe/statistik';
import { fmt } from '../../utils/format';
import { Canvas2D, F, kreis, schrift, type Ctx } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';
import { fuss, teil, yAchse, type Kasten } from './binomial';

interface Exp { namen: string[]; p: [number, number][]; wirf: (r: () => number) => { i: number; augen: number[] }; plural: string }
const w6 = (r: () => number) => 1 + Math.floor(r() * 6);
export const EXPERIMENTE: Record<string, Exp> = {
  wuerfel: { namen: ['1', '2', '3', '4', '5', '6'], p: Array.from({ length: 6 }, () => [1, 6]), wirf: (r) => { const a = w6(r); return { i: a - 1, augen: [a] }; }, plural: 'Augenzahl' },
  muenze: { namen: ['Kopf', 'Zahl'], p: [[1, 2], [1, 2]], wirf: (r) => { const i = r() < 0.5 ? 0 : 1; return { i, augen: [-1 - i] }; }, plural: 'Seite' },
  zweiwuerfel: { namen: Array.from({ length: 11 }, (_, i) => String(i + 2)), p: Array.from({ length: 11 }, (_, i) => [6 - Math.abs(i - 5), 36]), wirf: (r) => { const a = w6(r), b = w6(r); return { i: a + b - 2, augen: [a, b] }; }, plural: 'Augensumme' },
};
const exp = (p: any) => EXPERIMENTE[p.experiment] ?? EXPERIMENTE.wuerfel;
/** Ereignisregler auf die möglichen Ergebnisse begrenzen: Augenzahl 1 bis 6, Seite 1 bis 2, Summe 2 bis 12 */
const index = (p: any) => { const e = exp(p), v = Number(p.ereignis ?? 6) - (p.experiment === 'zweiwuerfel' ? 2 : 1); return Math.max(0, Math.min(e.namen.length - 1, v)); };

function wuerfel(ctx: Ctx, x: number, y: number, a: number, auge: number) {
  if (auge < 0) { kreis(ctx, x + a / 2, y + a / 2, a / 2, F.gelb); ctx.font = schrift(a * 0.36, 700); ctx.fillStyle = F.grund; ctx.textAlign = 'center'; ctx.fillText(auge === -1 ? 'Kopf' : 'Zahl', x + a / 2, y + a * 0.63); return; }
  ctx.fillStyle = F.text; ctx.beginPath(); ctx.roundRect(x, y, a, a, a * 0.18); ctx.fill();
  const l = a * 0.25, m = a * 0.5, r = a * 0.75, P: Record<string, [number, number][]> = { m: [[m, m]], d: [[l, l], [r, r]], e: [[r, l], [l, r]], s: [[l, m], [r, m]] };
  for (const k of ['', 'm', 'd', 'md', 'de', 'mde', 'des'][auge] ?? '') for (const [u, v] of P[k]) kreis(ctx, x + u, y + v, a * 0.09, F.grund);
}

function Ansicht({ p, setze, laeuft, neustart, melde }: SimProps) {
  const e = exp(p), ziel = index(p), kasten = useRef<{ x: number; b: number; y: number; h: number } | null>(null);
  const z = useRef<{ k: string; r: () => number; n: number; treffer: number[]; rest: number; augen: number[]; spur: { n: number; t: number[] }[] } | null>(null);
  const k = `${p.experiment}|${neustart}`;
  if (z.current?.k !== k) z.current = { k, r: zufall(neustart * 7919 + p.experiment.length * 101 + Date.now()), n: 0, treffer: e.namen.map(() => 0), rest: 0.999, augen: [], spur: [] };
  const zeichne = (ctx: Ctx, w: number, h: number, dt: number) => {
    const s = z.current!;
    s.rest += dt * p.tempo;
    const wuerfe = Math.min(5000, Math.floor(s.rest)); s.rest -= Math.floor(s.rest);
    for (let i = 0; i < wuerfe; i++) { const { i: erg, augen } = e.wirf(s.r); s.n++; s.treffer[erg]++; s.augen = augen; if (s.n <= 200 || s.n > s.spur[s.spur.length - 1].n * 1.012) s.spur.push({ n: s.n, t: [...s.treffer] }); }
    const breit = w > 700, unten = h - fuss(w), a = breit ? 58 : 44;
    s.augen.forEach((g, i) => wuerfel(ctx, 16 + i * (a + 8), 14, a, g));
    ctx.textAlign = 'left'; ctx.font = schrift(22, 640); ctx.fillStyle = F.text; const tx = 30 + (p.experiment === 'zweiwuerfel' ? 2 : 1) * (a + 8);
    ctx.fillText(`${s.n.toLocaleString('de-DE')} ${s.n === 1 ? 'Wurf' : 'Würfe'}`, tx, 14 + a * 0.46); ctx.font = schrift(13.5); ctx.fillStyle = F.leise; ctx.fillText('gelbe Linie: Wahrscheinlichkeit', tx, 14 + a * 0.46 + 20);
    const o = 14 + a + 36, links: Kasten = breit ? { x: 52, y: o, w: w * 0.5 - 70, h: unten - o - 32 } : { x: 46, y: o, w: w - 58, h: (unten - o) * 0.5 - 40 };
    const rechts: Kasten = breit ? { x: w * 0.5 + 50, y: o, w: w * 0.5 - 68, h: unten - o - 32 } : { x: 46, y: links.y + links.h + 58, w: w - 58, h: unten - (links.y + links.h + 58) - 24 };
    const f = s.treffer.map((t) => (s.n ? t / s.n : 0)), pMax = Math.max(...e.p.map(([c, d]) => c / d)), yMax = Math.min(1, Math.max(pMax * 1.5, ...f.map((v) => v * 1.05)));
    teil(ctx, links, { x: [-0.5, e.namen.length - 0.5], y: [0, yMax] }, (t) => {
      yAchse(t, 'relative Häufigkeit');
      e.namen.forEach((n, i) => {
        const b = t.ex * 0.7, x = t.X(i), P = e.p[i][0] / e.p[i][1];
        ctx.fillStyle = i === ziel ? F.gruen : '#4b8497'; ctx.fillRect(x - b / 2, t.Y(f[i]), b, t.h - t.Y(f[i]));
        ctx.strokeStyle = F.gelb; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - t.ex * 0.44, t.Y(P)); ctx.lineTo(x + t.ex * 0.44, t.Y(P)); ctx.stroke();
        ctx.font = schrift(14, i === ziel ? 700 : 520); ctx.textAlign = 'center'; ctx.fillStyle = i === ziel ? F.gruen : F.text; ctx.fillText(n, x, t.h + 20);
      });
      ctx.strokeStyle = F.leise; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, t.h); ctx.lineTo(t.w, t.h); ctx.stroke();
      kasten.current = { x: links.x, b: t.ex, y: links.y, h: links.h + 30 };
    });
    const P = e.p[ziel][0] / e.p[ziel][1], dek = Math.max(2, Math.ceil(Math.log10(Math.max(1, s.n)))), yo = Math.min(1, P * 2.6);
    teil(ctx, rechts, { x: [0, dek], y: [0, yo] }, (t) => {
      yAchse(t, `Anteil „${e.namen[ziel]}“ nach n Würfen`);
      ctx.strokeStyle = 'rgb(47 86 99 / 0.6)'; ctx.font = schrift(13); ctx.fillStyle = F.leise; ctx.textAlign = 'center';
      for (let i = 0; i <= dek; i++) { const x = t.X(i); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, t.h); ctx.stroke(); ctx.textAlign = i === dek ? 'right' : 'center'; ctx.fillText((10 ** i).toLocaleString('de-DE'), i === dek ? x + 6 : x, t.h + 19); }
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, t.w + 6, t.h); ctx.clip();
      t.zug(s.spur.map((q) => [Math.log10(q.n), q.t[ziel] / q.n]), F.gruen, 2.4); ctx.restore();
      t.strecke(0, P, dek, P, F.gelb, 2.5);
      if (s.n) t.punkt(Math.log10(s.n), Math.min(yo, f[ziel]), F.gruen, 5);
    });
    melde([{ label: 'Würfe', wert: s.n.toLocaleString('de-DE') }, { label: `Treffer „${e.namen[ziel]}“`, wert: s.treffer[ziel].toLocaleString('de-DE') }, { label: 'Relative Häufigkeit', wert: s.n ? `≈ ${fmt(f[ziel], 4)}` : '–' }, { label: 'Abweichung', wert: s.n ? `≈ ${fmt(f[ziel] - P, 2)}` : '–' }]);
  };
  return <Canvas2D laeuft={laeuft} zeichne={zeichne} beschreibung="Links die relativen Häufigkeiten aller Ergebnisse als Säulen, rechts der Verlauf für das gewählte Ergebnis über der Zahl der Würfe"
    onZeiger={(art, x, y) => { const q = kasten.current; if (art !== 'down' || !q || y < q.y || y > q.y + q.h) return; const i = Math.floor((x - q.x) / q.b); if (i >= 0 && i < e.namen.length) setze({ ereignis: i + (p.experiment === 'zweiwuerfel' ? 2 : 1) }); }} />;
}

const sim: SimDefinition = {
  params: [
    { typ: 'auswahl', key: 'experiment', label: 'Experiment', start: 'wuerfel', optionen: [{ wert: 'wuerfel', label: 'Ein Würfel' }, { wert: 'muenze', label: 'Eine Münze' }, { wert: 'zweiwuerfel', label: 'Zwei Würfel, Augensumme' }] },
    { typ: 'regler', key: 'tempo', label: 'Würfe je Sekunde', min: 1, max: 1000, log: true, start: 20 },
    { typ: 'regler', key: 'ereignis', label: 'Beobachtetes Ergebnis', min: 1, max: 12, schritt: 1, start: 6, name: (p) => `Beobachtet: ${exp(p).plural} ${exp(p).namen[index(p)]}`, zeige: () => '' },
  ],
  werte: (p) => { const [a, b] = exp(p).p[index(p)]; return [{ label: `P(${exp(p).namen[index(p)]})`, wert: `${a}/${b}${b === 36 && a > 1 && 36 % a === 0 ? ` = 1/${36 / a}` : ''} ${b === 2 ? '= 0,5' : `≈ ${fmt(a / b, 4)}`}` }]; },
  modell: 'Der Zufall kommt aus einem Rechenverfahren (Pseudozufall). Würfel und Münze sind ideal: Alle Seiten sind gleich wahrscheinlich. Die Achse rechts ist logarithmisch geteilt, jeder Abschnitt steht für zehnmal so viele Würfe.',
  hilfe: 'Klicke auf eine Säule, um dieses Ergebnis im Verlauf zu verfolgen.',
  Ansicht,
};
export default sim;
