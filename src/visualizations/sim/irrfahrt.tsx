import { useRef } from 'react';
import { zufall } from '../../mathe/statistik';
import { fmt } from '../../utils/format';
import { Canvas2D, F, schrift, type Ctx } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';
import { fuss, teil, xAchse, yAchse } from './binomial';

const ENDE = 400, JE_S = 40, FARBEN = [F.blau, F.gelb, F.rot, F.gruen, F.violett];
/** Ein Schritt auf dem Gitter: auf der Linie ±1, in der Ebene in eine von vier Richtungen */
export function schritt(r: () => number, ebene: boolean): [number, number] { if (!ebene) return [r() < 0.5 ? -1 : 1, 0]; return ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const)[Math.floor(r() * 4)] as [number, number]; }

function Ansicht({ p, laeuft, neustart, melde }: SimProps) {
  const eb = p.art === 'ebene', n = Number(p.wege), k = `${p.art}|${n}|${neustart}`;
  const z = useRef<{ k: string; r: () => number; wege: { x: Int16Array; y: Int16Array }[]; t: number; rest: number } | null>(null);
  if (z.current?.k !== k) z.current = { k, r: zufall(neustart * 7919 + n * 3 + Date.now()), wege: Array.from({ length: n }, () => ({ x: new Int16Array(ENDE + 1), y: new Int16Array(ENDE + 1) })), t: 0, rest: 0 };
  const zeichne = (ctx: Ctx, w: number, h: number, dt: number) => {
    const s = z.current!; if (s.t < ENDE) s.rest += dt * JE_S;
    while (s.rest >= 1 && s.t < ENDE) { s.rest--; for (const g of s.wege) { const [a, b] = schritt(s.r, eb); g.x[s.t + 1] = g.x[s.t] + a; g.y[s.t + 1] = g.y[s.t] + b; } s.t++; }
    const t = s.t, wurzel = Math.sqrt(t), rms = Math.sqrt(s.wege.reduce((a, g) => a + g.x[t] ** 2 + g.y[t] ** 2, 0) / n), eng = w < 590;
    ctx.textAlign = 'left'; ctx.font = schrift(eng ? 15 : 17, 640); ctx.fillStyle = F.text; ctx.fillText(`Schritt ${t}${t === ENDE ? ' (Ende)' : ''}`, 14, 28);
    ctx.font = schrift(14, 600); ctx.fillStyle = F.text; const x0 = eng ? 14 : 150, y0 = eng ? 49 : 28; ctx.fillText(eb ? 'weißer Kreis: Radius √t' : 'weiße Kurven: ±√t', x0, y0);
    const unten = h - fuss(w);
    if (!eb) {
      const tm = t < 95 ? 100 : t < 195 ? 200 : ENDE, ym = 3.1 * Math.sqrt(tm);
      teil(ctx, { x: 46, y: 84, w: w - 62, h: unten - 84 - 24 }, { x: [0, tm], y: [-ym, ym] }, (q) => {
        yAchse(q, 'Ort'); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, q.w, q.h); ctx.clip();
        s.wege.forEach((g, i) => { ctx.globalAlpha = n > 20 ? 0.6 : 0.9; ctx.strokeStyle = FARBEN[i % 5]; ctx.lineWidth = 1.6; ctx.beginPath(); for (let j = 0; j <= t; j++) ctx.lineTo(q.X(j), q.Y(g.x[j])); ctx.stroke(); }); ctx.globalAlpha = 1;
        for (const v of [1, -1]) q.kurve((x) => v * Math.sqrt(x), F.text, 3); ctx.restore();
        s.wege.forEach((g, i) => q.punkt(t, g.x[t], FARBEN[i % 5], 4)); xAchse(q, 'Schritte t');
      });
    } else {
      const hy = unten - 62, R = Math.min(w / 2 - 10, hy / 2), m = 2.1 * Math.sqrt(t < 95 ? 100 : t < 195 ? 200 : ENDE), wx = (w - 20) / 2 / R * m;
      teil(ctx, { x: 10, y: 62, w: w - 20, h: 2 * R }, { x: [-wx, wx], y: [-m, m] }, (q) => {
        q.strecke(-wx, 0, wx, 0, F.linie, 1.2); q.strecke(0, -m, 0, m, F.linie, 1.2);
        s.wege.forEach((g, i) => { ctx.globalAlpha = n > 20 ? 0.45 : 0.75; ctx.strokeStyle = FARBEN[i % 5]; ctx.lineWidth = 1.5; ctx.beginPath(); for (let j = 0; j <= t; j++) ctx.lineTo(q.X(g.x[j]), q.Y(g.y[j])); ctx.stroke(); }); ctx.globalAlpha = 1;
        q.kreis(0, 0, wurzel, undefined, F.text, 3); s.wege.forEach((g, i) => { q.punkt(g.x[t], g.y[t], F.grund, 6.5); q.punkt(g.x[t], g.y[t], FARBEN[i % 5], 5); });
      });
    }
    const sp = (v: number) => (Number.isInteger(v) ? fmt(v) : `≈ ${fmt(v)}`);
    melde([{ label: 'Schritte t', wert: String(t) }, { label: 'Erwartet: √t', wert: sp(wurzel) }, { label: 'Gemessen: √(Mittel von r²)', wert: sp(rms) }, { label: `Wege im Abstand bis √t`, wert: `${s.wege.filter((g) => Math.hypot(g.x[t], g.y[t]) <= wurzel).length} von ${n}` }]);
  };
  return <Canvas2D laeuft={laeuft} zeichne={zeichne} beschreibung={eb ? 'Zufallswege auf einem Gitter in der Ebene mit einem Kreis vom Radius Wurzel t' : 'Zufallswege auf der Linie, aufgetragen über der Schrittzahl, dazu die Kurven plus und minus Wurzel t'} />;
}

const sim: SimDefinition = {
  params: [
    { typ: 'auswahl', key: 'art', label: 'Art', start: 'linie', optionen: [{ wert: 'linie', label: 'Auf der Linie (links oder rechts)' }, { wert: 'ebene', label: 'In der Ebene (vier Richtungen)' }] },
    { typ: 'regler', key: 'wege', label: 'Anzahl der Wege', min: 1, max: 60, schritt: 1, start: 12 },
  ],
  modell: `Jeder Schritt hat die Länge 1, alle Richtungen sind gleich wahrscheinlich und unabhängig. Exakt gilt: Der Erwartungswert von r² nach t Schritten ist t. Mit wenigen Wegen weicht die Messung davon ab. Nach ${ENDE} Schritten endet der Lauf.`,
  hilfe: 'Zurücksetzen startet mit neuem Zufall. Viele Wege zeigen die Wurzel deutlicher.',
  Ansicht,
};
export default sim;
