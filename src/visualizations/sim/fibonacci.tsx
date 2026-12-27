import { fibonacci } from '../../mathe/zahlen';
import { fmt } from '../../utils/format';
import { Canvas2D, F, kreis, schrift, type Ctx } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';
import { fuss, teil, xAchse, yAchse } from './binomial';

export const PHI = (1 + Math.sqrt(5)) / 2;
/** Goldener Winkel 360°·(2 − Φ) */
export const GOLDWINKEL = 360 * (2 - PHI);
export interface Feld { x: number; y: number; s: number; /** Mittelpunkt und Startwinkel des Viertelkreises */ mx: number; my: number; w: number }
/** Quadrate mit Fibonacci-Seiten, spiralförmig angelegt (y nach unten) */
export function quadrate(n: number): Feld[] {
  const aus: Feld[] = []; let u = 0, o = 0, l = 0, r = 0;
  for (let i = 1; i <= n; i++) {
    const s = fibonacci(i), d = (i - 1) % 4; let x: number, y: number;
    // Reihenfolge: rechts anlegen, oben, links, unten
    if (i === 1) { x = 0; y = 0; } else if (d === 1) { x = r; y = u; } else if (d === 2) { x = l; y = u - s; } else if (d === 3) { x = l - s; y = u; } else { x = l; y = o; }
    aus.push({ x, y, s, mx: d === 0 || d === 3 ? x + s : x, my: d < 2 ? y : y + s, w: [Math.PI / 2, 0, -Math.PI / 2, Math.PI][d] });
    l = i === 1 ? 0 : Math.min(l, x); r = i === 1 ? 1 : Math.max(r, x + s); u = i === 1 ? 0 : Math.min(u, y); o = i === 1 ? 1 : Math.max(o, y + s);
  }
  return aus;
}
const FARBEN = [F.gelb, F.blau, F.gruen, F.violett, F.rot], KERNE = 700;

function Ansicht({ p, setze }: SimProps) {
  const n = Number(p.n), art = p.ansicht;
  const zeichne = (ctx: Ctx, w: number, h: number) => {
    const u = h - fuss(w);
    if (art === 'sonnenblume') {
      const o = 40, r = Math.min(w / 2 - 10, (h - o - (w < 590 ? fuss(w) : 14)) / 2), cx = w / 2, cy = o + r - 4, a = (Number(p.winkel) * Math.PI) / 180;
      for (let i = 0; i < KERNE; i++) { const q = Math.sqrt((i + 0.5) / KERNE) * (r - 6), t = i * a; kreis(ctx, cx + q * Math.cos(t), cy + q * Math.sin(t), Math.max(1.8, r / 62), `hsl(${28 + 30 * (i / KERNE)} 85% ${72 - 24 * (i / KERNE)}%)`); }
      ctx.font = schrift(16, 640); ctx.fillStyle = F.text; ctx.textAlign = 'left'; ctx.fillText(`Drehung ${fmt(Number(p.winkel), 6)}° je Kern`, 14, 28); return;
    }
    if (art === 'quotienten') {
      teil(ctx, { x: 52, y: 78, w: w - 72, h: u - 78 - 26 }, { x: [0.5, Math.max(4, n) - 0.5], y: [0.9, 2.1] }, (s) => {
        yAchse(s, 'F(k + 1) / F(k)'); s.strecke(s.feld.x[0], PHI, s.feld.x[1], PHI, F.gelb, 2.5); s.text(`Φ ≈ ${fmt(PHI, 5)}`, s.feld.x[1], PHI, F.gelb, 0, -9, 15, 'right');
        const q = Array.from({ length: n - 1 }, (_, i) => [i + 1, fibonacci(i + 2) / fibonacci(i + 1)] as [number, number]); s.zug(q, F.blau, 2);
        q.forEach(([k, v]) => { s.punkt(k, v, F.blau, 6); if (s.ex > 54 && k < 7) s.text(`${fibonacci(k + 1)}/${fibonacci(k)}`, k, v, F.text, 0, v > PHI || k === 2 ? -12 : 24, 14, 'center'); }); xAchse(s, 'k', true);
      }); return;
    }
    const q = quadrate(n), l = Math.min(...q.map((f) => f.x)), r = Math.max(...q.map((f) => f.x + f.s)), o = Math.min(...q.map((f) => f.y)), un = Math.max(...q.map((f) => f.y + f.s)), e = Math.min((w - 32) / (r - l), (u - 58) / (un - o)), ox = w / 2 - ((l + r) / 2) * e, oy = 46 + (u - 58) / 2 - ((o + un) / 2) * e;
    q.forEach((f, i) => { const c = FARBEN[i % 5]; ctx.globalAlpha = 0.22; ctx.fillStyle = c; ctx.fillRect(ox + f.x * e, oy + f.y * e, f.s * e, f.s * e); ctx.globalAlpha = 1; ctx.strokeStyle = c; ctx.lineWidth = Math.min(1.6, f.s * e * 0.1 + 0.3); ctx.strokeRect(ox + f.x * e, oy + f.y * e, f.s * e, f.s * e); if (f.s * e > 24) { ctx.font = schrift(Math.min(30, Math.max(13, f.s * e * 0.24)), 640); ctx.fillStyle = F.text; ctx.textAlign = 'center'; ctx.fillText(String(f.s), ox + (f.x + f.s / 2) * e, oy + (f.y + f.s / 2) * e + 7); } });
    ctx.strokeStyle = F.text; ctx.lineWidth = 3; q.forEach((f) => { ctx.beginPath(); ctx.arc(ox + f.mx * e, oy + f.my * e, f.s * e, f.w, f.w + Math.PI / 2); ctx.stroke(); });
    ctx.font = schrift(w < 590 ? 15 : 17, 640); ctx.fillStyle = F.text; ctx.textAlign = 'left'; ctx.fillText(`Rechteck ${Math.max(fibonacci(n), fibonacci(n + 1))} × ${fibonacci(n)}, Verhältnis ${fibonacci(n + 1) % fibonacci(n) ? '≈' : '='} ${fmt(fibonacci(n + 1) / fibonacci(n), 5)}`, 14, 28);
  };
  return <Canvas2D laeuft={false} zeichne={zeichne} beschreibung={art === 'sonnenblume' ? `Kerne einer Sonnenblume, jeder um ${fmt(Number(p.winkel), 6)} Grad weitergedreht` : art === 'quotienten' ? 'Quotienten benachbarter Fibonacci-Zahlen nähern sich dem goldenen Schnitt' : `${n} Quadrate mit Fibonacci-Seitenlängen und eine Spirale aus Viertelkreisen`}
    onZeiger={(typ, _x, y, _w, h) => { if (typ === 'down' && art !== 'sonnenblume' && y < h - 70) setze({ n: n >= 16 ? 2 : n + 1 }); }} />;
}

const sonne = (p: any) => p.ansicht === 'sonnenblume';
const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'ansicht', label: 'Ansicht', start: 'spirale', optionen: [{ wert: 'spirale', label: 'Quadrate und Spirale' }, { wert: 'quotienten', label: 'Quotienten' }, { wert: 'sonnenblume', label: 'Sonnenblume' }] },
    { typ: 'regler', key: 'n', label: 'Anzahl der Zahlen n', min: 2, max: 16, schritt: 1, start: 9, wenn: (p) => !sonne(p) },
    { typ: 'regler', key: 'winkel', label: 'Drehwinkel je Kern', min: 130, max: 145, schritt: 0.001, start: 137.508, einheit: '°', zeige: (v) => fmt(v, 6), wenn: sonne },
  ],
  werte: (p) => {
    if (sonne(p)) return [{ label: 'Goldener Winkel', wert: `≈ ${fmt(GOLDWINKEL, 7)}°` }, { label: 'Abweichung davon', wert: `≈ ${fmt(Number(p.winkel) - GOLDWINKEL, 2)}°` }, { label: 'Kerne', wert: String(KERNE) }];
    const n = Number(p.n), a = fibonacci(n), b = fibonacci(n + 1), v = b / a; return [{ label: 'Folge', wert: Array.from({ length: n }, (_, i) => fibonacci(i + 1)).slice(-6).join('; ') }, { label: `F(${n + 1}) / F(${n})`, wert: `${b}/${a} ${b % a ? '≈' : '='} ${fmt(v, 7)}` }, { label: 'Φ = (1 + √5)/2', wert: `≈ ${fmt(PHI, 7)}` }, { label: 'Abweichung von Φ', wert: `≈ ${fmt(v - PHI, 2)}` }];
  },
  modell: 'Die Spirale besteht aus Viertelkreisen und ist nur eine Näherung an die goldene Spirale. Die Sonnenblume ist ein Rechenmodell nach Vogel: Kern k sitzt im Abstand √k und ist um den festen Winkel weitergedreht.',
  hilfe: 'Klicke ins Bild, um das nächste Quadrat anzulegen. In der Sonnenblume zeigt schon ein kleiner Schritt am Winkel Lücken und Speichen.',
  Ansicht,
};
export default sim;
