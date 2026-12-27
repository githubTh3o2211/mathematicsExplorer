import { useRef } from 'react';
import { inWorten } from '../../mathe/zahlen';
import { Canvas2D, F, kreis, schrift, type Ctx } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';

const STUNDE = ['zwölf', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf'];
/** Uhrzeit, wie man sie im Alltag sagt: „Viertel nach acht“, regional „viertel neun“ */
export function sprechzeit(h: number, m: number, regional = false): string {
  const s = STUNDE[h % 12], n = STUNDE[(h + 1) % 12], min = (k: number) => (k % 5 === 0 ? inWorten(k) : k === 1 ? 'eine Minute' : `${inWorten(k)} Minuten`);
  if (m === 0) return `${h % 12 === 1 ? 'ein' : s} Uhr`;
  if (m === 30) return `halb ${n}`;
  if (m === 15) return regional ? `viertel ${n}` : `Viertel nach ${s}`;
  if (m === 45) return regional ? `drei viertel ${n}` : `Viertel vor ${n}`;
  if (m === 20 && !regional) return `zwanzig nach ${s}`;
  if (m === 40 && !regional) return `zwanzig vor ${n}`;
  if (m < 20) return `${min(m)} nach ${s}`;
  if (m < 30) return `${min(30 - m)} vor halb ${n}`;
  if (m <= 40) return `${min(m - 30)} nach halb ${n}`;
  return `${min(60 - m)} vor ${n}`;
}
const tageszeit = (h: number) => (h < 5 ? 'nachts' : h < 10 ? 'morgens' : h < 12 ? 'vormittags' : h < 14 ? 'mittags' : h < 18 ? 'nachmittags' : h < 22 ? 'abends' : 'nachts');
const digital = (t: number) => { t = ((t % 1440) + 1440) % 1440; return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const dauer = (t: number) => [t >= 60 ? `${Math.floor(t / 60)} h` : '', t % 60 || t === 0 ? `${t % 60} min` : ''].filter(Boolean).join(' ');

function zeiger(ctx: Ctx, x: number, y: number, w: number, r: number, breite: number, farbe: string) {
  const s = Math.sin(w), c = -Math.cos(w); ctx.lineCap = 'round'; ctx.strokeStyle = farbe; ctx.lineWidth = breite; ctx.beginPath(); ctx.moveTo(x - s * r * 0.12, y - c * r * 0.12); ctx.lineTo(x + s * r, y + c * r); ctx.stroke();
}

function Ansicht({ p, setze }: SimProps) {
  const t: number = p.stunde * 60 + p.minute, lage = useRef({ x: 0, y: 0, R: 1 }), zug = useRef<{ art: 'h' | 'm'; w: number; t: number } | null>(null);
  const mw = (t / 60) * 2 * Math.PI, hw = (t / 720) * 2 * Math.PI, ende = t + p.spanne;
  return (
    <Canvas2D laeuft beschreibung={`Uhr, sie zeigt ${digital(t)} Uhr`}
      onZeiger={(art, x, y) => {
        const g = lage.current, dx = x - g.x, dy = y - g.y, r = Math.hypot(dx, dy) / g.R, w = Math.atan2(dx, -dy);
        if (art === 'up') { zug.current = null; return; }
        if (art === 'down') {
          if (r > 1.15 || r < 0.08) return;
          const ab = (u: number) => Math.abs(Math.atan2(Math.sin(w - u), Math.cos(w - u))), da = ab(hw), db = ab(mw);
          zug.current = { art: r < 0.62 && da < db ? 'h' : 'm', w, t }; return;
        }
        const z = zug.current; if (!z || r < 0.08) return;
        const d = Math.atan2(Math.sin(w - z.w), Math.cos(w - z.w)); z.w = w; z.t = (z.t + (d / (2 * Math.PI)) * (z.art === 'h' ? 720 : 60) + 1440) % 1440;
        const n = Math.round(z.t) % 1440; setze({ stunde: Math.floor(n / 60), minute: n % 60 });
      }}
      zeichne={(ctx, w, h) => {
        const breit = w > 640, unten = innerWidth <= 620 ? 8 : 58, ring = p.spanne ? 34 : 8, H = h - unten, R = breit ? Math.min(w * 0.27, H / 2 - ring - 6) : Math.min(w / 2 - ring - 8, (H - 128) / 2 - ring), x = breit ? w * 0.33 : w / 2, y = breit ? H / 2 + 6 : R + ring + 6; lage.current = { x, y, R };
        kreis(ctx, x, y, R, F.flaeche); ctx.strokeStyle = F.leise; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
        const nacht = p.stunde < 6 || p.stunde >= 20, sx = x, sy = y - R * 0.38;
        if (nacht) { kreis(ctx, sx, sy, R * 0.07, F.leise); kreis(ctx, sx + R * 0.035, sy - R * 0.02, R * 0.06, F.flaeche); } else { kreis(ctx, sx, sy, R * 0.055, F.gelb); ctx.strokeStyle = F.gelb; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; ctx.moveTo(sx + Math.cos(a) * R * 0.075, sy + Math.sin(a) * R * 0.075); ctx.lineTo(sx + Math.cos(a) * R * 0.105, sy + Math.sin(a) * R * 0.105); } ctx.stroke(); }
        // Zeitspanne: je angefangene Stunde ein Bogen weiter außen
        for (let k = 0; k * 60 < p.spanne; k++) { const a = mw - Math.PI / 2, n = Math.min(60, p.spanne - k * 60); ctx.beginPath(); ctx.arc(x, y, R + 9 + k * 7, a, a + (n / 60) * 2 * Math.PI); ctx.strokeStyle = F.gruen; ctx.lineWidth = 4.5; ctx.lineCap = 'butt'; ctx.stroke(); }
        for (let i = 0; i < 60; i++) { const a = (i / 30) * Math.PI, f = i % 5 === 0, r0 = R * (f ? 0.91 : 0.945); ctx.strokeStyle = f ? F.text : F.leise; ctx.lineWidth = f ? 4 : 1.8; ctx.beginPath(); ctx.moveTo(x + Math.sin(a) * r0, y - Math.cos(a) * r0); ctx.lineTo(x + Math.sin(a) * R * 0.975, y - Math.cos(a) * R * 0.975); ctx.stroke(); }
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (let i = 1; i <= 12; i++) {
          const a = (i / 6) * Math.PI; ctx.font = schrift(Math.max(17, R * 0.15), 680); ctx.fillStyle = F.gelb; ctx.fillText(String(i), x + Math.sin(a) * R * 0.77, y - Math.cos(a) * R * 0.77);
          if (R > 105) { ctx.font = schrift(Math.max(13, R * 0.062), 560); ctx.fillStyle = F.blau; ctx.fillText(String((i * 5) % 60), x + Math.sin(a) * R * 0.6, y - Math.cos(a) * R * 0.6); }
        }
        ctx.textBaseline = 'alphabetic';
        if (p.spanne) { ctx.globalAlpha = 0.45; zeiger(ctx, x, y, (ende / 720) * 2 * Math.PI, R * 0.48, R * 0.045, F.gruen); zeiger(ctx, x, y, (ende / 60) * 2 * Math.PI, R * 0.84, R * 0.03, F.gruen); ctx.globalAlpha = 1; }
        zeiger(ctx, x, y, hw, R * 0.5, R * 0.065, F.gelb); zeiger(ctx, x, y, mw, R * 0.86, R * 0.038, F.blau); kreis(ctx, x, y, R * 0.055, F.text);
        const tx = breit ? x + R + ring + (w - x - R - ring) / 2 : w / 2, platz = breit ? w - x - R - ring - 24 : w - 24; let ty = breit ? H / 2 - (p.spanne ? 66 : 20) : y + R + ring + 32;
        const satz = (s: string, px: number, farbe: string, g = 600) => { ctx.font = schrift(px, g); const b = ctx.measureText(s).width; if (b > platz) ctx.font = schrift(Math.max(13, (px * platz) / b), g); ctx.fillStyle = farbe; ctx.fillText(s, tx, ty); };
        satz(`${digital(t)} Uhr`, breit ? 46 : 32, F.text, 680); ty += breit ? 44 : 28;
        satz(`Es ist ${sprechzeit(p.stunde, p.minute, p.sprechweise === 'regional')}.`, breit ? 24 : 18, F.gelb); ty += breit ? 30 : 22;
        satz(tageszeit(p.stunde), breit ? 18 : 15, F.leise);
        if (p.spanne) { ty += breit ? 52 : 28; satz(`${breit ? '' : `+ ${dauer(p.spanne)}: `}${digital(ende)} Uhr${ende >= 1440 ? ' am nächsten Tag' : ''}`, breit ? 30 : 18, F.gruen, 680); if (breit) { ty += 28; satz(`${dauer(p.spanne)} später`, 18, F.leise); } }
      }} />
  );
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'regler', key: 'stunde', label: 'Stunde', min: 0, max: 23, schritt: 1, start: 8 },
    { typ: 'regler', key: 'minute', label: 'Minute', min: 0, max: 59, schritt: 1, start: 15 },
    { typ: 'regler', key: 'spanne', label: 'Zeitspanne', min: 0, max: 240, schritt: 1, start: 0, zeige: dauer },
    { typ: 'auswahl', key: 'sprechweise', label: 'So sagt man es', start: 'hochdeutsch', optionen: [{ wert: 'hochdeutsch', label: 'Viertel nach acht' }, { wert: 'regional', label: 'Viertel neun (regional)' }] },
  ],
  werte: (p) => {
    const t = p.stunde * 60 + p.minute, m = p.minute;
    return [{ label: 'Digital', wert: `${digital(t)} Uhr` }, { label: 'Amtlich', wert: `${p.stunde === 1 ? 'ein' : inWorten(p.stunde)} Uhr${m ? ` ${inWorten(m)}` : ''}` }, { label: 'Bis zur vollen Stunde', wert: dauer(m ? 60 - m : 60) }, ...(p.spanne ? [{ label: 'Start und Ende', wert: `${digital(t)} bis ${digital(t + p.spanne)}` }] : [])];
  },
  modell: 'Der Tag hat 24 Stunden, das Zifferblatt nur 12. Darum zeigt die Uhr um 8 und um 20 Uhr dasselbe Bild. „Viertel neun“ für 8:15 Uhr sagt man vor allem im Osten und Süden.',
  hilfe: 'Ziehe am blauen Minutenzeiger oder am gelben Stundenzeiger. Der andere Zeiger läuft mit.',
  Ansicht,
};
export default sim;
