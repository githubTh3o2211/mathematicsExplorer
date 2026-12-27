import { dichte, normalF } from '../../mathe/statistik';
import { fmt } from '../../utils/format';
import { Canvas2D, F, schrift } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';
import { fuss, teil, useGriffe, xAchse, yAchse } from './binomial';

const klemme = (v: number, a: number, b: number) => Math.max(a, Math.min(b, Math.round(v * 20) / 20)) || 0;
const lies = (p: any) => ({ mu: Number(p.mu), sg: Number(p.sigma), u: Math.min(p.von, p.bis), o: Math.max(p.von, p.bis) });

function Ansicht({ p, setze }: SimProps) {
  const { mu, sg, u, o } = lies(p), f = (x: number) => dichte(x, mu, sg);
  const g = useGriffe((id, x) => setze(id === 'mu' ? { mu: klemme(x, -5, 5) } : id === 'sigma' ? { sigma: klemme(x - mu, 0.3, 3) } : { [id]: klemme(x, -8, 8) }));
  return <Canvas2D laeuft={false} onZeiger={g.onZeiger} beschreibung={`Glockenkurve mit Mittelwert ${fmt(mu)} und Standardabweichung ${fmt(sg)}. Markierte Fläche von ${fmt(u)} bis ${fmt(o)}.`} zeichne={(ctx, w, h) => {
    g.neu();
    const top = Math.max(0.42, f(mu)) * 1.12, zeilen = p.regeln ? 78 : 0;
    teil(ctx, { x: 46, y: 40, w: w - 64, h: h - 40 - 28 - zeilen - fuss(w) }, { x: [Math.min(-9, mu - 3.3 * sg), Math.max(9, mu + 3.3 * sg)], y: [0, top] }, (s) => {
      yAchse(s, 'Dichte f(x)');
      s.flaeche(f, u, o, 'rgb(245 185 74 / 0.42)');
      s.strecke(mu, 0, mu, f(mu), F.gruen, 2, [6, 5]);
      for (const x of [u, o]) s.strecke(x, 0, x, f(x), F.gelb, 2);
      s.kurve(f, F.blau, 3);
      const P = normalF(o, mu, sg) - normalF(u, mu, sg), m = Math.max(u, Math.min(o, mu)), eng = (o - u) * s.ex < 70 || f(m) * s.ey < 60;
      s.text(`≈ ${fmt(P * 100, 4)} %`, eng ? mu : (u + o) / 2 * 0.5 + m * 0.5, eng ? f(mu) : f(m) * 0.4, F.text, 0, eng ? -14 : 0, 17, 'center');
      xAchse(s, 'x');
      g.griff(s, 'mu', mu, f(mu), F.gruen, 6); g.griff(s, 'sigma', mu + sg, f(mu + sg), F.violett, 6); s.text('σ', mu + sg, f(mu + sg), F.violett, 13, -8, 15);
      g.griff(s, 'von', p.von, 0, F.gelb); g.griff(s, 'bis', p.bis, 0, F.gelb);
      if (p.regeln) [68.3, 95.4, 99.7].forEach((v, i) => {
        const y = s.h + 42 + i * 25, a = s.X(mu - (i + 1) * sg), b = s.X(mu + (i + 1) * sg); ctx.strokeStyle = F.violett; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a, y - 6); ctx.lineTo(a, y + 6); ctx.moveTo(a, y); ctx.lineTo(b, y); ctx.moveTo(b, y - 6); ctx.lineTo(b, y + 6); ctx.stroke();
        const t = `μ ± ${i ? i + 1 : ''}σ: ≈ ${fmt(v)} %`; ctx.font = schrift(13.5, 600); const tb = ctx.measureText(t).width; ctx.textAlign = 'center';
        if (b - a > tb + 24) { ctx.fillStyle = F.grund; ctx.fillRect((a + b) / 2 - tb / 2 - 6, y - 9, tb + 12, 18); ctx.fillStyle = F.text; ctx.fillText(t, (a + b) / 2, y + 5); } else { const rechts = b + tb + 12 < s.w; ctx.textAlign = rechts ? 'left' : 'right'; ctx.fillStyle = F.text; ctx.fillText(t, rechts ? b + 9 : a - 9, y + 5); }
      });
    });
  }} />;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'regler', key: 'mu', label: 'Mittelwert μ', min: -5, max: 5, schritt: 0.1, start: 0 },
    { typ: 'regler', key: 'sigma', label: 'Standardabweichung σ', min: 0.3, max: 3, schritt: 0.05, start: 1 },
    { typ: 'regler', key: 'von', label: 'Fläche von', min: -8, max: 8, schritt: 0.05, start: -1 },
    { typ: 'regler', key: 'bis', label: 'Fläche bis', min: -8, max: 8, schritt: 0.05, start: 1 },
    { typ: 'schalter', key: 'regeln', label: 'σ-Regeln zeigen', start: true },
  ],
  werte: (p) => {
    const { mu, sg, u, o } = lies(p), z = (x: number) => { const v = Number(((x - mu) / sg).toFixed(9)); return `${Math.abs(v * 1000 - Math.round(v * 1000)) < 1e-6 ? '' : '≈ '}${fmt(v, 4)}`; };
    return [{ label: `P(${fmt(u)} ≤ X ≤ ${fmt(o)})`, wert: `≈ ${fmt(normalF(o, mu, sg) - normalF(u, mu, sg), 5)}` }, { label: `P(X ≤ ${fmt(o)})`, wert: `≈ ${fmt(normalF(o, mu, sg), 5)}` }, { label: 'z-Wert links', wert: z(u) }, { label: 'z-Wert rechts', wert: z(o) }, { label: 'Höchster Punkt', wert: `≈ ${fmt(dichte(mu, mu, sg))}` }];
  },
  modell: 'Wahrscheinlichkeit ist hier Fläche: Die Dichte selbst ist keine Wahrscheinlichkeit und kann größer als 1 sein, die ganze Fläche unter der Kurve ist immer 1. Alle Prozentwerte sind gerundet. Die y-Achse passt sich bei kleinem σ an.',
  hilfe: 'Ziehe an den gelben Griffen für die Fläche, am grünen Punkt für μ und am violetten Wendepunkt für σ.',
  Ansicht,
};
export default sim;
