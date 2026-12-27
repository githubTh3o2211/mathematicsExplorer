import { useRef } from 'react';
import { erweiterterEuklid, euklid, kgv } from '../../mathe/zahlen';
import { Canvas2D, F, kreis, schrift, type Ctx } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';
import { fuss } from './binomial';

const FARBEN = [F.gelb, F.blau, F.gruen, F.violett, F.rot];
export interface Quadrat { x: number; y: number; s: number; stufe: number }
/** Legt das Rechteck a × b mit möglichst großen Quadraten aus. Jede Stufe entspricht einer Zeile des Algorithmus. */
export function auslegen(a: number, b: number): Quadrat[] {
  const aus: Quadrat[] = []; let x = 0, y = 0, w = a, h = b, stufe = 0;
  while (w > 0 && h > 0) { if (w >= h) { while (w >= h) { aus.push({ x, y, s: h, stufe }); x += h; w -= h; } } else while (h >= w) { aus.push({ x, y, s: w, stufe }); y += w; h -= w; } stufe++; }
  return aus;
}
const grenze = (v: number) => Math.max(1, Math.min(200, Math.round(v)));

function Ansicht({ p, setze }: SimProps) {
  const a = Number(p.a), b = Number(p.b), z = euklid(Math.max(a, b), Math.min(a, b)), q = auslegen(a, b), g = z[z.length - 1].b, lage = useRef({ x: 0, y: 0, e: 1 }), zug = useRef<number | null>(null);
  const zeichne = (ctx: Ctx, w: number, h: number) => {
    const eng = w < 640, u = h - fuss(w), zeilen = z.length + 1, zh = Math.min(26, (eng ? u * 0.42 : u - 60) / zeilen), kasten = eng ? { x: 34, y: 30, w: w - 58, h: u - 40 - zeilen * zh - 22 } : { x: 48, y: 36, w: w * 0.62 - 70, h: u - 48 };
    // Beim Ziehen bleibt der Maßstab stehen, sonst liefe die Ecke dem Zeiger davon.
    const e = zug.current ?? Math.min(kasten.w / a, kasten.h / b), ox = kasten.x, oy = kasten.y; lage.current = { x: ox, y: oy, e };
    for (const { x, y, s, stufe } of q) { const f = FARBEN[stufe % 5]; ctx.globalAlpha = 0.32; ctx.fillStyle = f; ctx.fillRect(ox + x * e, oy + y * e, s * e, s * e); ctx.globalAlpha = 1; ctx.strokeStyle = f; ctx.lineWidth = Math.min(2, s * e * 0.2 + 0.4); ctx.strokeRect(ox + x * e, oy + y * e, s * e, s * e); if (s * e > 26) { ctx.font = schrift(Math.min(22, s * e * 0.34), 640); ctx.fillStyle = F.text; ctx.textAlign = 'center'; ctx.fillText(String(s), ox + (x + s / 2) * e, oy + (y + s / 2) * e + 6); } }
    ctx.strokeStyle = F.text; ctx.lineWidth = 2; ctx.strokeRect(ox, oy, a * e, b * e);
    ctx.font = schrift(15, 640); ctx.fillStyle = F.text; ctx.textAlign = 'center'; ctx.fillText(`a = ${a}`, ox + Math.max(24, (a * e) / 2), oy - 10); ctx.save(); ctx.translate(ox - 11, oy + (b * e) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(`b = ${b}`, 0, 0); ctx.restore();
    ctx.globalAlpha = 0.25; kreis(ctx, ox + a * e, oy + b * e, 13, F.text); ctx.globalAlpha = 1; kreis(ctx, ox + a * e, oy + b * e, 7, F.text);
    const x0 = eng ? 16 : w * 0.62 + 24, y0 = eng ? u - zeilen * zh + 12 : 52, px = Math.min(18, Math.max(13, zh * 0.72)); ctx.textAlign = 'left'; ctx.font = schrift(px, 600);
    z.forEach((r, i) => { const y = y0 + i * zh; ctx.fillStyle = FARBEN[i % 5]; ctx.fillRect(x0, y - px * 0.75, px * 0.8, px * 0.8); ctx.fillStyle = F.text; ctx.fillText(`${r.a} = ${r.q} · ${r.b} + ${r.r}`, x0 + px * 1.4, y); });
    ctx.fillStyle = F.gruen; ctx.font = schrift(px + 1, 680); ctx.fillText(`ggT(${a}; ${b}) = ${g}`, x0, y0 + z.length * zh + 4);
  };
  return <Canvas2D laeuft={false} zeichne={zeichne} beschreibung={`Rechteck ${a} mal ${b}, ausgelegt mit ${q.length} Quadraten. Das kleinste hat die Seite ${g}, das ist der größte gemeinsame Teiler.`}
    onZeiger={(art, x, y) => { const l = lage.current; if (art === 'down') { if (Math.hypot(x - l.x - a * l.e, y - l.y - b * l.e) < 32) zug.current = l.e; } else if (art === 'up') zug.current = null; else if (zug.current) { const n = { a: grenze((x - l.x) / l.e), b: grenze((y - l.y) / l.e) }; if (n.a !== a || n.b !== b) setze(n); } }} />;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'regler', key: 'a', label: 'Breite a', min: 1, max: 200, schritt: 1, start: 48 },
    { typ: 'regler', key: 'b', label: 'Höhe b', min: 1, max: 200, schritt: 1, start: 18 },
  ],
  werte: (p) => { const a = Number(p.a), b = Number(p.b), { g, s, t } = erweiterterEuklid(a, b), z = euklid(Math.max(a, b), Math.min(a, b)); return [{ label: 'ggT(a, b)', wert: String(g) }, { label: 'kgV(a, b)', wert: String(kgv(a, b)) }, { label: 'Divisionen', wert: String(z.length) }, { label: 'Quadrate', wert: String(auslegen(a, b).length) }, { label: 'a und b sind', wert: g === 1 ? 'teilerfremd' : 'nicht teilerfremd' }, { label: 'ggT als Summe', wert: `${g} = ${s < 0 ? `(−${-s})` : s} · ${a} + ${t < 0 ? `(−${-t})` : t} · ${b}` }]; },
  modell: 'Jede Farbe gehört zu einer Division mit Rest: Der Quotient zählt die Quadrate einer Größe, der Rest ist die Breite des übrigen Streifens. Alle Rechnungen sind exakt.',
  hilfe: 'Ziehe an der weißen Ecke des Rechtecks. Das kleinste Quadrat passt genau in alle anderen.',
  Ansicht,
};
export default sim;
