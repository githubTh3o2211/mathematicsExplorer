import { useRef } from 'react';
import { binomialP, normalF, dichte } from '../../mathe/statistik';
import { fmt } from '../../utils/format';
import { Canvas2D, F, pfeil, schrift, type Ctx } from '../Canvas2D';
import { rasterschritt, Stift, type Feld } from '../Ebene';
import type { Messwert, SimDefinition, SimProps } from '../types';

export interface Kasten { x: number; y: number; w: number; h: number }
export type Teil = Stift & { r: Kasten };
/** Platz, den die Knöpfe unten im Bild brauchen. Auf schmalen Bildschirmen liegen sie darunter. */
export const fuss = (w: number) => (w < 590 ? 14 : 62);
/** Zeichnet ein Teildiagramm in einem Kasten der Zeichenfläche */
export function teil(ctx: Ctx, r: Kasten, feld: Feld, male: (s: Teil) => void) {
  ctx.save(); ctx.translate(r.x, r.y); const s = Object.assign(new Stift(ctx, r.w, r.h, feld), { r }); male(s); ctx.restore();
}
/** x-Achse am unteren Rand mit Zahlen darunter */
export function xAchse(s: Teil, name: string, ganz = false, bei = s.feld.y[0]) {
  const { ctx, w } = s, y = s.Y(bei), [a, b] = s.feld.x, d = Math.max(ganz ? 1 : 0, rasterschritt(1 / s.ex, 58));
  ctx.strokeStyle = F.leise; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  ctx.font = schrift(13); ctx.fillStyle = F.leise; ctx.textAlign = 'center'; const ende = name ? w - ctx.measureText(name).width - 14 : w + 9;
  for (let x = Math.ceil(a / d - 1e-9) * d; x <= b + 1e-9; x += d) { const X = s.X(x); ctx.fillRect(X - 0.75, y, 1.5, 5); if (X < ende) ctx.fillText(fmt(Number(x.toPrecision(10)), 6), X, y + 19); }
  if (name) { ctx.textAlign = 'right'; ctx.fillStyle = F.text; ctx.fillText(name, w, y + 19); }
}
/** Waagrechte Hilfslinien mit Zahlen am linken Rand */
export function yAchse(s: Teil, name: string, text: (v: number) => string = (v) => fmt(v)) {
  const { ctx, w } = s, [a, b] = s.feld.y, d = rasterschritt(1 / s.ey, 46);
  ctx.font = schrift(13); ctx.textAlign = 'right'; ctx.fillStyle = F.leise; ctx.strokeStyle = 'rgb(47 86 99 / 0.6)'; ctx.lineWidth = 1;
  for (let y = Math.ceil(a / d - 1e-9) * d; y <= b + 1e-9; y += d) { const Y = s.Y(y); ctx.beginPath(); ctx.moveTo(0, Y); ctx.lineTo(w, Y); ctx.stroke(); ctx.fillText(text(Number(y.toPrecision(10))), -7, Y + 4); }
  if (name) { ctx.textAlign = 'left'; ctx.fillStyle = F.text; ctx.fillText(name, Math.max(-s.r.x + 8, -44), -13); }
}
/** Ziehbare Griffe auf einer freien Zeichenfläche. `neu` am Anfang jedes Bildes aufrufen. */
export function useGriffe(zieh: (id: string, x: number, y: number) => void, klick?: (x: number, y: number) => void) {
  const liste = useRef<{ id: string; X: number; Y: number; s: Teil }[]>([]), aktiv = useRef<{ id: string; s: Teil } | null>(null), fn = useRef(zieh); fn.current = zieh;
  return {
    neu: () => { liste.current = []; },
    griff: (s: Teil, id: string, x: number, y: number, farbe: string, r = 7) => {
      s.ctx.globalAlpha = 0.25; s.punkt(x, y, farbe, r + 6); s.ctx.globalAlpha = 1; s.punkt(x, y, farbe, r); liste.current.push({ id, X: s.r.x + s.X(x), Y: s.r.y + s.Y(y), s });
    },
    onZeiger: (art: 'down' | 'move' | 'up', x: number, y: number) => {
      if (art === 'down') {
        let best = 34; aktiv.current = null;
        for (const g of liste.current) { const d = Math.hypot(g.X - x, g.Y - y); if (d <= best) { best = d; aktiv.current = g; } }
        if (!aktiv.current) klick?.(x, y);
      } else if (art === 'move' && aktiv.current) {
        const { id, s } = aktiv.current, { feld, w, h, r } = s;
        fn.current(id, feld.x[0] + ((x - r.x) / w) * (feld.x[1] - feld.x[0]), feld.y[1] - ((y - r.y) / h) * (feld.y[1] - feld.y[0]));
      } else if (art === 'up') aktiv.current = null;
    },
  };
}
const klemme = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** P(von ≤ X ≤ bis) für X ~ B(n, p) */
export const bereich = (n: number, p: number, von: number, bis: number) => { let s = 0; for (let k = Math.max(0, von); k <= Math.min(n, bis); k++) s += binomialP(n, p, k); return Math.min(1, s); };

function Ansicht({ p, setze }: SimProps) {
  const n = Number(p.n), q = Number(p.p), von = Number(p.von), bis = Number(p.bis), mu = n * q, sg = Math.sqrt(n * q * (1 - q));
  const g = useGriffe((id, x) => setze(id === 'von' ? { von: klemme(Math.round(x + 0.5), 0, Math.min(n, bis)) } : { bis: klemme(Math.round(x - 0.5), Math.min(von, n), n) }));
  return <Canvas2D laeuft={false} onZeiger={g.onZeiger} beschreibung={`Säulendiagramm der Binomialverteilung mit n = ${n} und p = ${fmt(q)}. Markiert sind ${von} bis ${bis} Treffer.`} zeichne={(ctx, w, h) => {
    const P = Array.from({ length: n + 1 }, (_, k) => binomialP(n, q, k)), top = Math.max(...P);
    g.neu();
    teil(ctx, { x: 54, y: 66, w: w - 72, h: h - 66 - 34 - fuss(w) }, { x: [-0.7, n + 0.7], y: [0, top * 1.06] }, (s) => {
      yAchse(s, 'P(X = k)');
      const b = Math.max(1, s.ex * 0.84);
      P.forEach((v, k) => { const Y = s.Y(v), an = k >= von && k <= bis; ctx.fillStyle = an ? F.gelb : '#3f7486'; ctx.fillRect(s.X(k) - b / 2, Y, b, s.h - Y); });
      if (s.ex > 46) P.forEach((v, k) => { if (v > top * 0.004) s.text(fmt(v), k, v, F.text, 0, -6, 13, 'center'); });
      if (p.normal && sg > 0) s.kurve((x) => dichte(x, mu, sg), F.rot, 2.6);
      s.strecke(mu, 0, mu, top * 1.06, F.gruen, 2, [6, 5]);
      const Y = -14; ctx.textAlign = 'center';
      if (sg * s.ex > 6) { pfeil(ctx, s.X(mu), Y, s.X(mu + sg), Y, F.gruen, 2); pfeil(ctx, s.X(mu), Y, s.X(mu - sg), Y, F.gruen, 2); }
      ctx.font = schrift(14, 600); ctx.fillStyle = F.gruen; const t = `μ = ${fmt(mu)}   σ ${Number.isInteger(sg) ? '=' : '≈'} ${fmt(sg)}`, tb = ctx.measureText(t).width / 2; ctx.fillText(t, klemme(s.X(mu), tb + (s.X(mu) - tb < 90 ? 96 : 0), s.w - tb), Y - 13);
      xAchse(s, 'k', true);
      if (von <= n) { const o = Math.min(bis, n); s.strecke(von - 0.5, 0, von - 0.5, top * 1.06, F.gelb, 1.5); g.griff(s, 'von', von - 0.5, 0, F.gelb); if (o >= von) { s.strecke(o + 0.5, 0, o + 0.5, top * 1.06, F.gelb, 1.5); g.griff(s, 'bis', o + 0.5, 0, F.gelb); } }
    });
  }} />;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'regler', key: 'n', label: 'Versuche n', min: 1, max: 100, schritt: 1, start: 20 },
    { typ: 'regler', key: 'p', label: 'Trefferwahrscheinlichkeit p', min: 0, max: 1, schritt: 0.01, start: 0.4 },
    { typ: 'regler', key: 'von', label: 'Bereich von', min: 0, max: 100, schritt: 1, start: 6 },
    { typ: 'regler', key: 'bis', label: 'Bereich bis', min: 0, max: 100, schritt: 1, start: 10 },
    { typ: 'schalter', key: 'normal', label: 'Normalkurve darüberlegen', start: false },
  ],
  werte: (p) => {
    const n = Number(p.n), q = Number(p.p), mu = n * q, v = n * q * (1 - q), sg = Math.sqrt(v), w = bereich(n, q, p.von, p.bis);
    const m: Messwert[] = [{ label: 'Erwartungswert μ = np', wert: fmt(Number(mu.toPrecision(12)), 5) }, { label: 'Standardabweichung σ', wert: `${Math.abs(sg - Number(sg.toPrecision(4))) < 1e-9 ? '' : '≈ '}${fmt(sg, 4)}` }, { label: `P(${p.von} ≤ X ≤ ${p.bis})`, wert: p.von > p.bis || p.von > n ? '0 (kein Wert im Bereich)' : w === 0 || q === 0 || q === 1 ? fmt(w) : `≈ ${fmt(w, 5)}` }];
    if (p.normal && sg > 0 && p.von <= p.bis) m.push({ label: 'Näherung mit Normalkurve', wert: `≈ ${fmt(normalF(p.bis + 0.5, mu, sg) - normalF(p.von - 0.5, mu, sg), 5)}` }, { label: 'σ > 3 (Faustregel)', wert: sg > 3 ? 'erfüllt' : 'nicht erfüllt' });
    return m;
  },
  modell: 'Voraussetzung: n unabhängige Versuche mit immer gleicher Trefferwahrscheinlichkeit p. Die Wahrscheinlichkeiten sind auf die angezeigten Stellen gerundet. Die Näherung rechnet von „von − 0,5“ bis „bis + 0,5“ (Stetigkeitskorrektur).',
  hilfe: 'Ziehe an den gelben Griffen auf der Achse, um den Bereich zu ändern.',
  Ansicht,
};
export default sim;
