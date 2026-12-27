import { useRef } from 'react';
import { fmt } from '../../utils/format';
import { Canvas2D, F, linie, schrift, type Ctx } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';

const z = (x: number) => fmt(Number(x.toFixed(4)), 6);
const FORMEL = { plus: '(a + b)² = a² + 2ab + b²', minus: '(a − b)² = a² − 2ab + b²', plusminus: '(a + b)(a − b) = a² − b²' } as const;
/** Bei den Formeln mit Minus muss b in a hineinpassen */
const B = (p: any): number => (p.formel === 'plus' ? p.b : Math.min(p.b, p.a));

function flaeche(ctx: Ctx, x: number, y: number, w: number, h: number, farbe: string, name: string, wert: number, alpha = 0.85) {
  if (w < 1 || h < 1) return; const leer = !name;
  ctx.globalAlpha = alpha; ctx.fillStyle = farbe; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1; ctx.strokeStyle = F.grund; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
  if (leer) return; const k = Math.min(w, h); ctx.textAlign = 'center'; ctx.fillStyle = F.grund; const px = Math.max(14, Math.min(28, k * 0.3)); ctx.font = schrift(px, 680);
  if (ctx.measureText(name).width < w - 6 && k > 20) { ctx.fillText(name, x + w / 2, y + h / 2 + (k > 62 ? -2 : px * 0.35)); if (k > 62) { ctx.font = schrift(Math.max(14, px * 0.7), 560); ctx.fillText(z(wert), x + w / 2, y + h / 2 + px * 0.85); } }
  else if (ctx.measureText(name).width < h - 6 && k > 16) { ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(name, 0, px * 0.35); ctx.restore(); }
}
const mass = (ctx: Ctx, t: string, x1: number, y1: number, x2: number, y2: number, farbe: string) => { if (Math.hypot(x2 - x1, y2 - y1) < 8) return; const quer = y1 === y2, d = 5; linie(ctx, [[x1, y1], [x2, y2]], farbe, 2.5); for (const [x, y] of [[x1, y1], [x2, y2]]) linie(ctx, quer ? [[x, y - d], [x, y + d]] : [[x - d, y], [x + d, y]], farbe, 2.5); ctx.font = schrift(17, 660); ctx.fillStyle = farbe; ctx.textAlign = quer ? 'center' : 'right'; ctx.fillText(t, quer ? (x1 + x2) / 2 : x1 - 9, quer ? y1 - 9 : (y1 + y2) / 2 + 6); };

function Ansicht({ p, setze, neustart }: SimProps) {
  const e = useRef(0), alt = useRef(neustart), griff = useRef({ x: 0, y: 0, x0: 0, u: 1, g: 0 }), zug = useRef(false), a: number = p.a, b = B(p);
  if (alt.current !== neustart) { alt.current = neustart; e.current = 0; }
  return (
    <Canvas2D laeuft beschreibung={`Flächen zu ${FORMEL[p.formel as 'plus']}`}
      onZeiger={(art, x, y) => {
        const g = griff.current; if (art === 'down') zug.current = Math.hypot(x - g.x, y - g.y) < 34; else if (art === 'up') zug.current = false;
        else if (zug.current) { const v = Math.round(((x - g.x0) / g.u) * 2) / 2; if (p.formel === 'plus') { const s = a + b, n = Math.max(1, s - 9, Math.min(10, s - 0.5, v)); setze({ a: n, b: s - n }); } else setze({ b: Math.max(0.5, Math.min(9, a, a - v)) }); }
      }}
      zeichne={(ctx, w, h, dt) => {
        const ziel = p.zerlegt ? 1 : 0; e.current += Math.sign(ziel - e.current) * Math.min(Math.abs(ziel - e.current), dt * 1.1);
        const t = e.current, k = t * t * (3 - 2 * t), schmal = w < 560, unten = innerWidth <= 620 ? 14 : 64, oben = 138, H = h - oben - unten, links = 58, W = w - links - 24, lueck = Math.min(30, w * 0.05), g = k * lueck;
        ctx.textAlign = 'center'; ctx.fillStyle = F.text; ctx.font = schrift(schmal ? 21 : 30, 660); ctx.fillText(FORMEL[p.formel as 'plus'], w / 2, 40);
        const zahlen = p.formel === 'plus' ? `(${z(a)} + ${z(b)})² = ${z(a * a)} + ${z(2 * a * b)} + ${z(b * b)} = ${z((a + b) ** 2)}` : p.formel === 'minus' ? `(${z(a)} − ${z(b)})² = ${z(a * a)} − ${z(2 * a * b)} + ${z(b * b)} = ${z((a - b) ** 2)}` : `${z(a + b)} · ${z(a - b)} = ${z(a * a)} − ${z(b * b)} = ${z(a * a - b * b)}`;
        ctx.font = schrift(schmal ? 16 : 20, 580); ctx.fillStyle = F.gelb; ctx.fillText(zahlen, w / 2, 68);
        const d = a - b, wb = p.formel === 'plusminus' ? a + Math.max(b, a * 0.8) : p.formel === 'plus' ? a + b : a, hb = p.formel === 'plus' ? a + b : a, u = Math.min((W - (p.formel === 'plusminus' ? 0 : lueck)) / wb, (H - (p.formel === 'plusminus' ? 0 : lueck)) / hb), x0 = links + (W - wb * u - (p.formel === 'plusminus' ? 0 : lueck)) / 2, y0 = oben; let hin = '';
        if (p.formel === 'plus') {
          flaeche(ctx, x0, y0, a * u, a * u, F.gelb, 'a²', a * a); flaeche(ctx, x0 + a * u + g, y0, b * u, a * u, F.blau, 'a·b', a * b); flaeche(ctx, x0, y0 + a * u + g, a * u, b * u, F.blau, 'a·b', a * b); flaeche(ctx, x0 + a * u + g, y0 + a * u + g, b * u, b * u, F.rot, 'b²', b * b);
          mass(ctx, 'a', x0, y0 - 14, x0 + a * u, y0 - 14, F.gelb); mass(ctx, 'b', x0 + a * u + g, y0 - 14, x0 + (a + b) * u + g, y0 - 14, F.rot); mass(ctx, 'a', x0 - 14, y0, x0 - 14, y0 + a * u, F.gelb); mass(ctx, 'b', x0 - 14, y0 + a * u + g, x0 - 14, y0 + (a + b) * u + g, F.rot);
          griff.current = { x: x0 + a * u + g / 2, y: y0 + a * u + g / 2, x0: x0 + g / 2, u, g }; hin = 'Das große Quadrat besteht aus vier Teilen.';
        } else if (p.formel === 'minus') {
          flaeche(ctx, x0, y0, d * u, d * u, F.gelb, '(a−b)²', d * d);
          if (t > 0.02) {
            flaeche(ctx, x0 + d * u + g, y0, b * u, a * u, F.blau, 'a·b', a * b, 0.7); flaeche(ctx, x0, y0 + d * u + g, a * u, b * u, F.blau, 'a·b', a * b, 0.7);
            for (const [x, y] of [[x0 + d * u + g, y0 + d * u], [x0 + d * u, y0 + d * u + g]]) { ctx.globalAlpha = 0.55; ctx.fillStyle = F.rot; ctx.fillRect(x, y, b * u, b * u); ctx.globalAlpha = 1; ctx.strokeStyle = F.rot; ctx.lineWidth = 2.5; ctx.strokeRect(x, y, b * u, b * u); }
            if (b * u > 24) { ctx.font = schrift(17, 680); ctx.textAlign = 'center'; ctx.fillStyle = F.grund; ctx.fillText('b²', x0 + (d + b / 2) * u + g / 2, y0 + (d + b / 2) * u + g / 2 + 6); }
          } else { flaeche(ctx, x0 + d * u, y0, b * u, d * u, F.blau, '', 0, 0.45); flaeche(ctx, x0, y0 + d * u, d * u, b * u, F.blau, '', 0, 0.45); flaeche(ctx, x0 + d * u, y0 + d * u, b * u, b * u, F.rot, 'b²', b * b, 0.6); }
          mass(ctx, 'a−b', x0, y0 - 14, x0 + d * u, y0 - 14, F.gelb); mass(ctx, 'b', x0 + d * u + g, y0 - 14, x0 + a * u + g, y0 - 14, F.rot); mass(ctx, 'a', x0 - 14, y0, x0 - 14, y0 + a * u, F.text);
          griff.current = { x: x0 + d * u + g / 2, y: y0 + d * u + g / 2, x0: x0 + g / 2, u, g }; hin = schmal ? 'Die rote Ecke b² steckt in beiden Streifen.' : 'Beide Streifen a·b enthalten die rote Ecke b². Sie ist doppelt abgezogen, darum kommt b² einmal dazu.';
        } else {
          flaeche(ctx, x0, y0, a * u, d * u, F.gelb, 'a·(a−b)', a * d); if (t < 0.5) { ctx.setLineDash([6, 5]); ctx.strokeStyle = F.rot; ctx.lineWidth = 2.5; ctx.strokeRect(x0 + d * u, y0 + d * u, b * u, b * u); ctx.setLineDash([]); if (b * u > 24) { ctx.font = schrift(17, 660); ctx.textAlign = 'center'; ctx.fillStyle = F.rot; ctx.fillText('b² fehlt', x0 + (d + b / 2) * u, y0 + (d + b / 2) * u + 6); } }
          const mx = x0 + ((d / 2) * (1 - k) + (a + b / 2) * k) * u, my = y0 + ((d + b / 2) * (1 - k) + (d / 2) * k) * u + Math.sin(Math.PI * k) * b * u * 0.6;
          ctx.save(); ctx.translate(mx, my); ctx.rotate((k * Math.PI) / 2); flaeche(ctx, (-d / 2) * u, (-b / 2) * u, d * u, b * u, F.blau, '', b * d); ctx.restore(); if (Math.min(b, d) * u > 34) { ctx.font = schrift(16, 660); ctx.fillStyle = F.grund; ctx.textAlign = 'center'; ctx.fillText('b·(a−b)', mx, my + 6, Math.min(b, d) * u * 0.95 + 20); }
          mass(ctx, 'a', x0, y0 - 14, x0 + a * u, y0 - 14, F.gelb); if (t > 0.98) mass(ctx, 'b', x0 + a * u, y0 - 14, x0 + (a + b) * u, y0 - 14, F.rot); mass(ctx, 'a−b', x0 - 14, y0, x0 - 14, y0 + d * u, F.gelb); if (t < 0.02) mass(ctx, 'b', x0 - 14, y0 + d * u, x0 - 14, y0 + a * u, F.rot);
          griff.current = { x: x0 + d * u, y: y0 + d * u, x0, u, g: 0 }; hin = p.zerlegt ? 'Umgelegt: ein Rechteck mit den Seiten a + b und a − b.' : 'Vom Quadrat a² fehlt die Ecke b². Lege die Teile um!';
        }
        if (p.formel !== 'plus' && p.b > a) hin = 'b darf höchstens so groß sein wie a. Gezeigt ist b = a.';
        ctx.textAlign = 'center'; ctx.font = schrift(schmal ? 14 : 16, 520); ctx.fillStyle = F.leise; ctx.fillText(hin, w / 2, 94, w - 16);
        const q = griff.current; if (p.formel !== 'plusminus' || t < 0.02) { ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.arc(q.x, q.y, 16, 0, 7); ctx.fillStyle = F.text; ctx.fill(); ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(q.x, q.y, 7, 0, 7); ctx.fill(); } else griff.current = { ...q, x: -99 };
      }} />
  );
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'formel', label: 'Formel', start: 'plus', optionen: [{ wert: 'plus', label: '1. (a + b)²' }, { wert: 'minus', label: '2. (a − b)²' }, { wert: 'plusminus', label: '3. (a + b)(a − b)' }] },
    { typ: 'regler', key: 'a', label: 'a', min: 1, max: 10, schritt: 0.5, start: 5 },
    { typ: 'regler', key: 'b', label: 'b', min: 0.5, max: 9, schritt: 0.5, start: 2 },
    { typ: 'schalter', key: 'zerlegt', label: 'Teile auseinanderziehen', name: (p) => (p.formel === 'plusminus' ? 'Zum Rechteck umlegen' : 'Teile auseinanderziehen'), start: true },
  ],
  werte: (p) => {
    const a = p.a, b = B(p), q = [{ label: 'a²', wert: z(a * a) }, { label: 'b²', wert: z(b * b) }];
    if (p.formel === 'plus') return [...q, { label: '2ab', wert: z(2 * a * b) }, { label: '(a + b)²', wert: z((a + b) ** 2) }, { label: 'Nur a² + b²', wert: `${z(a * a + b * b)}, zu klein` }];
    if (p.formel === 'minus') return [...q, { label: '2ab', wert: z(2 * a * b) }, { label: '(a − b)²', wert: z((a - b) ** 2) }];
    return [...q, { label: 'a + b', wert: z(a + b) }, { label: 'a − b', wert: z(a - b) }, { label: '(a + b)(a − b)', wert: z(a * a - b * b) }];
  },
  modell: 'Das Bild zeigt positive Längen, bei den Formeln mit Minus zusätzlich b ≤ a. Die Formeln selbst gelten für alle Zahlen, das zeigt das Ausmultiplizieren.',
  hilfe: 'Ziehe am hellen Punkt, um die Teilung zu verschieben. Der Schalter bewegt die Teile.',
  Ansicht,
};
export default sim;
