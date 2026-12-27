import { useRef } from 'react';
import { Canvas2D, F, schrift, type Ctx } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';

const gross = (ctx: Ctx, s: string, x: number, y: number, px: number, farbe: string = F.text, gewicht = 660) => { ctx.font = schrift(px, gewicht); ctx.textAlign = 'center'; ctx.fillStyle = farbe; ctx.fillText(s, x, y); };
/** Nach je fünf Punkten eine kleine Lücke, dann muss niemand einzeln zählen */
const luecke = (i: number) => i + Math.floor(i / 5) * 0.35;
const breite = (n: number) => luecke(Math.max(0, n - 1)) + 1;

function Ansicht({ p, setze }: SimProps) {
  const teilen = p.modus === 'geteilt', b: number = p.b, z: number = p.zahl, q = Math.floor(z / b), rest = z % b, reihen = teilen ? q + (rest ? 1 : 0) : p.a, zug = useRef(false), griff = useRef({ x: 0, y: 0, x0: 0, y0: 0, c: 1 }), dreh = useRef(p.getauscht ? 1 : 0);
  const zeile = (y: number) => { let i = 0; while (i < 11 && luecke(i) + 1 < y) i++; return i + 1; };
  return (
    <Canvas2D laeuft beschreibung={teilen ? `${z} Punkte in Reihen zu ${b}` : `${p.a} Reihen mit ${b} Punkten`}
      onZeiger={(art, x, y) => {
        const g = griff.current;
        if (art === 'down') zug.current = Math.hypot(x - g.x, y - g.y) < 40;
        else if (art === 'up') zug.current = false;
        else if (zug.current) {
          const u = zeile((x - g.x0) / g.c), v = zeile((y - g.y0) / g.c);
          if (teilen) setze({ b: Math.max(1, Math.min(12, u)) }); else setze(p.getauscht ? { a: u, b: v } : { a: v, b: u });
        }
      }}
      zeichne={(ctx, w, h, dt) => {
        const schmal = w < 560, unten = innerWidth <= 620 ? 14 : 66, oben = schmal ? 104 : 118, H = h - oben - unten, px = schmal ? 34 : 46;
        const d = dreh.current; dreh.current += Math.sign((p.getauscht && !teilen ? 1 : 0) - d) * Math.min(Math.abs((p.getauscht && !teilen ? 1 : 0) - d), dt * 1.6);
        if (teilen) {
          gross(ctx, `${z} : ${b} = ${q}${rest ? ` Rest ${rest}` : ''}`, w / 2, 52, px);
          gross(ctx, `${q} · ${b}${rest ? ` + ${rest}` : ''} = ${z}`, w / 2, 84, 18, F.leise, 540);
          // Viele kurze Reihen stehen in mehreren Blöcken nebeneinander
          let c = 0, sp = 1, je = reihen;
          for (let s = 1; s <= Math.max(1, reihen); s++) { const r = Math.ceil(reihen / s), t = Math.min((w - 60) / (s * (breite(b) + 0.9)), H / breite(r), 54); if (t > c + 0.01) { c = t; sp = s; je = r; } }
          const B = breite(b) + 0.9, x0 = (w - (sp * B - 0.9) * c) / 2, y0 = oben + Math.max(0, (H - breite(je) * c) / 2);
          for (let r = 0; r < reihen; r++) {
            const s = Math.floor(r / je), bx = x0 + s * B * c, y = y0 + (luecke(r % je) + 0.5) * c, voll = r < q, n = voll ? b : rest;
            ctx.beginPath(); ctx.roundRect(bx - c * 0.08, y - c * 0.46, (breite(b) + 0.16) * c, c * 0.92, c * 0.4);
            ctx.strokeStyle = voll ? F.linie : F.rot; ctx.setLineDash(voll ? [] : [5, 5]); ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]);
            for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.arc(bx + (luecke(i) + 0.5) * c, y, c * 0.36, 0, 7); ctx.fillStyle = voll ? (r % 2 ? F.blau : F.gelb) : F.rot; ctx.fill(); }
          }
          griff.current = { x: x0 + breite(b) * c + 6, y: y0 + 0.5 * c, x0, y0, c };
        } else {
          const a: number = p.a, ta = p.getauscht ? b : a, tb = p.getauscht ? a : b;
          gross(ctx, `${ta} · ${tb} = ${a * b}`, w / 2, 52, px);
          gross(ctx, ta <= (schmal ? 6 : 12) ? Array(ta).fill(tb).join(' + ') + (ta > 1 ? ` = ${a * b}` : '') : `${ta} Reihen mit je ${tb}`, w / 2, 84, 18, F.leise, 540);
          // Beim Tauschen dreht sich das Feld um 90 Grad, die Punkte bleiben dieselben
          const e = d * d * (3 - 2 * d), W = breite(b), V = breite(a), c = Math.min((w - 90) / (W * (1 - e) + V * e), (H - 46) / (V * (1 - e) + W * e), 58), mx = w / 2, my = oben + H / 2 + 2, cos = Math.cos((e * Math.PI) / 2), sin = Math.sin((e * Math.PI) / 2);
          for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) {
            const u = (luecke(j) + 0.5 - W / 2) * c, v = (luecke(i) + 0.5 - V / 2) * c, r = e < 0.5 ? i : j;
            // Drehung mit Spiegelung, damit die erste Reihe zur ersten Spalte wird
            const x = mx + u * cos + v * sin, y = my + v * cos + u * sin;
            ctx.beginPath(); ctx.arc(x, y, c * 0.38, 0, 7); ctx.fillStyle = r % 2 ? F.blau : F.gelb; ctx.fill();
          }
          const bw = (p.getauscht ? V : W) * c, bh = (p.getauscht ? W : V) * c;
          if (d === 0 || d === 1) { gross(ctx, String(tb), mx, my - bh / 2 - 8, 17, F.leise); ctx.textAlign = 'right'; ctx.fillText(String(ta), mx - bw / 2 - 10, my + 6); }
          griff.current = { x: mx + bw / 2 + 8, y: my + bh / 2 + 8, x0: mx - bw / 2, y0: my - bh / 2, c };
        }
        const g = griff.current; ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(g.x, g.y, 17, 0, 7); ctx.fillStyle = F.gruen; ctx.fill(); ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(g.x, g.y, 9, 0, 7); ctx.fill();
      }} />
  );
}

const mal = (p: any) => p.modus !== 'geteilt';
const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'modus', label: 'Aufgabe', start: 'mal', optionen: [{ wert: 'mal', label: 'Malnehmen' }, { wert: 'geteilt', label: 'Teilen mit Rest' }] },
    { typ: 'regler', key: 'zahl', label: 'Punkte insgesamt', min: 1, max: 144, schritt: 1, start: 26, wenn: (p) => !mal(p) },
    { typ: 'regler', key: 'a', label: 'Reihen', min: 1, max: 12, schritt: 1, start: 4, wenn: mal },
    { typ: 'regler', key: 'b', label: 'Punkte in jeder Reihe', min: 1, max: 12, schritt: 1, start: 6 },
    { typ: 'schalter', key: 'getauscht', label: 'Tauschaufgabe', hinweis: 'Das Feld drehen', start: false, wenn: mal },
  ],
  werte: (p) => {
    const { a, b, zahl: z } = p;
    if (!mal(p)) return [{ label: 'Volle Reihen', wert: String(Math.floor(z / b)) }, { label: 'Rest', wert: String(z % b) }, { label: 'Probe', wert: `${Math.floor(z / b)} · ${b} + ${z % b} = ${z}` }];
    return [{ label: 'Aufgabe', wert: `${a} · ${b} = ${a * b}` }, { label: 'Tauschaufgabe', wert: `${b} · ${a} = ${a * b}` }, { label: 'Umkehraufgabe', wert: `${a * b} : ${b} = ${a}` }];
  },
  modell: 'Malnehmen heißt hier: gleich lange Reihen zusammenzählen. Ein Rest ist immer kleiner als eine volle Reihe.',
  hilfe: 'Ziehe am grünen Punkt, dann ändern sich die Reihen.',
  Ansicht,
};
export default sim;
