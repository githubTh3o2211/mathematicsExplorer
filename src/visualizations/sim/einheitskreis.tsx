import { useRef } from 'react';
import { ggt } from '../../mathe/zahlen';
import { fmt } from '../../utils/format';
import { Canvas2D, F, kreis, linie, schrift, type Ctx } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';

type Name = 'sin' | 'cos' | 'tan';
const FARBE: Record<Name, string> = { sin: F.rot, cos: F.blau, tan: F.gruen };
const SIN: Record<number, string> = { 0: '0', 30: '1/2', 45: '√2/2', 60: '√3/2', 90: '1' }, TAN: Record<number, string> = { 0: '0', 30: '√3/3', 45: '1', 60: '√3' };
/** Exakter Wert bei Vielfachen von 30° und 45°, sonst null. Wo tan nicht definiert ist, steht das da. */
export function exakt(f: Name, grad: number): string | null {
  const w = ((grad % 360) + 360) % 360;
  if (f === 'cos') return exakt('sin', w + 90);
  if (f === 'tan') { const h = w % 180; if (h === 90) return 'nicht definiert'; const t = TAN[h > 90 ? 180 - h : h]; return t === undefined ? null : h > 90 && t !== '0' ? '−' + t : t; }
  const u = w > 180 ? w - 180 : w, s = SIN[u > 90 ? 180 - u : u]; return s === undefined ? null : w > 180 && s !== '0' ? '−' + s : s;
}
const rad = (g: number) => (g * Math.PI) / 180;
const wert = (f: Name, g: number) => exakt(f, g) ?? `≈ ${fmt(Math[f](rad(g)), 4)}`;
const bogenmass = (g: number) => { if (!g) return '0'; const t = ggt(g, 180), z = g / t, n = 180 / t; return `${z === 1 ? '' : z}π${n === 1 ? '' : `/${n}`}`; };
const beschrifte = (ctx: Ctx, s: string, x: number, y: number, farbe: string, a: CanvasTextAlign = 'center', px = 16) => { ctx.font = schrift(px, 640); ctx.textAlign = a; ctx.lineWidth = 4; ctx.strokeStyle = 'rgb(7 22 28 / 0.9)'; ctx.strokeText(s, x, y); ctx.fillStyle = farbe; ctx.fillText(s, x, y); };

function Ansicht({ p, setze }: SimProps) {
  const lage = useRef({ kx: 0, ky: 0, R: 1, gx: 0, gw: 1, max: 360, quer: true, gy: 0 }), zug = useRef<{ teil: 'k' | 'g'; w: number; a: number } | null>(null), g: number = p.winkel, namen = (p.zeige === 'alle' ? ['sin', 'cos', 'tan'] : [p.zeige]) as Name[];
  const zeichne = (ctx: Ctx, w: number, h: number) => {
    const breit = w > 620, unten = innerWidth <= 620 ? 8 : 60, H = h - unten, R = breit ? Math.min(w * 0.185, H / 2 - 48) : Math.min(w * 0.3, H * 0.2), kx = breit ? R + 52 : w / 2 - 14, ky = breit ? H / 2 + 8 : R + 30, gx = breit ? kx + R + 92 : 42, gw = w - gx - 22, G = breit ? R : R * 0.58, gy = breit ? ky : ky + R + 42 + G, max = g > 360 ? 720 : 360, a = rad(g), c = Math.cos(a), s = Math.sin(a), px = kx + c * R, py = ky - s * R, X = (v: number) => gx + (v / max) * gw, hoch = breit ? Math.min(H / 2 - 20, R * 1.75) : R + 26, hg = breit ? hoch : G + 16;
    lage.current = { kx, ky, R, gx, gw, max, quer: breit, gy };
    // Kreis
    linie(ctx, [[kx - R - 26, ky], [kx + R + 30, ky]], F.linie, 1.5); linie(ctx, [[kx, ky - R - 24], [kx, ky + R + 24]], F.linie, 1.5);
    ctx.beginPath(); ctx.arc(kx, ky, R, 0, 7); ctx.strokeStyle = F.leise; ctx.lineWidth = 2; ctx.stroke();
    beschrifte(ctx, '1', kx + R + 9, ky + 18, F.leise, 'left', 14); beschrifte(ctx, '−1', kx - R - 6, ky + 18, F.leise, 'right', 14); beschrifte(ctx, '1', kx - 8, ky - R - 7, F.leise, 'right', 14); beschrifte(ctx, '−1', kx - 8, ky + R + 18, F.leise, 'right', 14);
    const rb = R * 0.24; ctx.beginPath(); for (let i = 0; i <= 90; i++) { const v = (a * i) / 90, r = rb + (v / (2 * Math.PI)) * 7; ctx.lineTo(kx + Math.cos(v) * r, ky - Math.sin(v) * r); } ctx.strokeStyle = F.gelb; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(kx, ky, R, 0, g >= 360 ? -2 * Math.PI : -a, true); ctx.strokeStyle = F.gelb; ctx.lineWidth = 5; ctx.stroke();
    const tan = exakt('tan', g) === 'nicht definiert' ? NaN : Math.tan(a);
    if (namen.includes('tan')) { linie(ctx, [[kx + R, ky - R - 24], [kx + R, ky + R + 24]], F.linie, 1.5); if (Number.isFinite(tan)) { const ty = ky - tan * R; ctx.save(); ctx.beginPath(); ctx.rect(0, ky - hoch, w, 2 * hoch); ctx.clip(); ctx.setLineDash([5, 5]); linie(ctx, [[kx, ky], [kx + R, ty]], F.leise, 1.5); if (c < 0) linie(ctx, [[kx, ky], [px, py]], F.leise, 1.5); ctx.setLineDash([]); linie(ctx, [[kx + R, ky], [kx + R, ty]], F.gruen, 5); kreis(ctx, kx + R, ty, 5, F.gruen); ctx.restore(); if (Math.abs(tan) > 0.12) beschrifte(ctx, 'tan', kx + R + 10, ky - Math.max(-hoch + 20, Math.min(hoch - 14, (tan * R) / 2)) + 5, F.gruen, 'left'); } }
    linie(ctx, [[kx, ky], [px, py]], F.text, 3);
    if (namen.includes('cos')) { linie(ctx, [[kx, ky], [px, ky]], F.blau, 6); if (Math.abs(c) > 0.2) beschrifte(ctx, 'cos', kx + (c * R) / 2, ky + (s >= 0 ? 21 : -12), F.blau); }
    if (namen.includes('sin')) { linie(ctx, [[px, ky], [px, py]], F.rot, 6); if (Math.abs(s) > 0.15) beschrifte(ctx, 'sin', px + (c >= 0 ? -10 : 10), ky - (s * R) / 2 + 5, F.rot, c >= 0 ? 'right' : 'left'); } else { ctx.setLineDash([5, 5]); linie(ctx, [[px, ky], [px, py]], F.leise, 1.5); ctx.setLineDash([]); }
    beschrifte(ctx, `${fmt(g, 4)}°`, breit ? kx : 14, breit ? ky - R - 32 : 26, F.gelb, breit ? 'center' : 'left', 19);
    // Graph im gleichen Maßstab wie der Kreis
    linie(ctx, [[gx, gy], [gx + gw + 8, gy]], F.leise, 1.5); linie(ctx, [[gx, gy - hg], [gx, gy + hg]], F.leise, 1.5);
    for (const v of [-1, 1]) { linie(ctx, [[gx, gy - v * G], [gx + gw, gy - v * G]], 'rgb(47 86 99 / 0.6)', 1); beschrifte(ctx, v === 1 ? '1' : '−1', gx - 7, gy - v * G + 5, F.leise, 'right', 14); }
    const st = max === 360 ? (breit ? 45 : 90) : breit ? 90 : 180; for (let v = st; v <= max; v += st) { linie(ctx, [[X(v), gy - 5], [X(v), gy + 5]], F.leise, 1.5); beschrifte(ctx, `${v}°`, X(v), gy + 21, F.leise, 'center', 13); }
    ctx.save(); ctx.beginPath(); ctx.rect(gx, gy - hg, gw + 1, 2 * hg); ctx.clip();
    for (const n of namen) for (const [bis, alpha, dick] of [[max, 0.38, 2], [g, 1, 3.5]] as const) { ctx.globalAlpha = alpha; ctx.strokeStyle = FARBE[n]; ctx.lineWidth = dick; ctx.beginPath(); let alt = 0; for (let i = 0; i <= 720; i++) { const v = (bis * i) / 720, y = Math[n](rad(v)); if (i && !(n === 'tan' && Math.abs(y - alt) > 6)) ctx.lineTo(X(v), gy - y * G); else ctx.moveTo(X(v), gy - y * G); alt = y; } ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.restore();
    ctx.setLineDash([4, 6]); linie(ctx, [[X(g), gy - hg], [X(g), gy + hg]], F.gelb, 1.5); if (breit && namen.includes('sin')) linie(ctx, [[px, py], [X(g), py]], F.rot, 1.3); ctx.setLineDash([]);
    for (const n of namen) { const y = n === 'tan' ? tan : Math[n](a); if (Number.isFinite(y) && Math.abs(y * G) < hg) kreis(ctx, X(g), gy - y * G, 7, FARBE[n]); }
    namen.forEach((n, i) => beschrifte(ctx, `${n} ${fmt(g, 4)}° ${wert(n, g).startsWith('≈') || wert(n, g).startsWith('nicht') ? '' : '= '}${wert(n, g)}`, breit ? gx + 14 + i * (gw / Math.max(namen.length, 2)) : 14, breit ? 26 : gy + hg + 22 + i * 20, FARBE[n], 'left', breit ? 16 : 15));
    ctx.globalAlpha = 0.3; kreis(ctx, px, py, 17, F.gelb); ctx.globalAlpha = 1; kreis(ctx, px, py, 9, F.gelb);
  };
  return <Canvas2D laeuft={false} beschreibung={`Einheitskreis mit dem Winkel ${g} Grad`} zeichne={zeichne}
    onZeiger={(art, x, y) => {
      const l = lage.current; if (art === 'up') { zug.current = null; return; }
      const imKreis = Math.hypot(x - l.kx, y - l.ky) < l.R + 34, a = Math.atan2(l.ky - y, x - l.kx);
      if (art === 'down') { const ziel = Math.round((((a * 180) / Math.PI + 360) % 360) + (g >= 360 ? 360 : 0)); zug.current = imKreis ? { teil: 'k', w: Math.min(720, ziel), a } : { teil: 'g', w: g, a }; if (imKreis) setze({ winkel: Math.min(720, ziel) }); }
      const z = zug.current; if (!z) return;
      if (z.teil === 'k') { z.w = Math.max(0, Math.min(720, z.w + (Math.atan2(Math.sin(a - z.a), Math.cos(a - z.a)) * 180) / Math.PI)); z.a = a; const n = Math.round(z.w), rast = [0, 30, 45, 60, 90].flatMap((q) => [q, 90 + q]).map((q) => q + 180 * Math.floor(n / 180)).find((q) => Math.abs(q - n) <= 1); if (art === 'move') setze({ winkel: Math.max(0, Math.min(720, rast ?? n)) }); }
      else if (x > l.gx - 14) setze({ winkel: Math.max(0, Math.min(l.max, Math.round(((x - l.gx) / l.gw) * l.max))) });
    }} />;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'regler', key: 'winkel', label: 'Winkel', min: 0, max: 720, schritt: 1, start: 35, zeige: (v) => `${fmt(v, 4)}°` },
    { typ: 'auswahl', key: 'zeige', label: 'Zeigen', start: 'sin', optionen: [{ wert: 'sin', label: 'Sinus' }, { wert: 'cos', label: 'Kosinus' }, { wert: 'tan', label: 'Tangens' }, { wert: 'alle', label: 'Alle drei' }] },
  ],
  werte: (p) => { const g = Math.round(p.winkel); return [{ label: 'Bogenmaß', wert: bogenmass(g) }, ...(['sin', 'cos', 'tan'] as const).map((n) => ({ label: n, wert: wert(n, g) })), { label: 'sin² + cos²', wert: '1' }, ...(g > 360 ? [{ label: 'Gleiche Lage wie', wert: `${g - 360 === 360 ? 0 : g - 360}°` }] : [])]; },
  modell: 'Der Kreis hat den Radius 1. Darum sind sin und cos direkt Strecken mit Vorzeichen. Der Tangens steht auf der Tangente rechts am Kreis und kann über das Bild hinausreichen.',
  hilfe: 'Ziehe den gelben Punkt um den Kreis, auch mehrmals herum. Auch der Graph lässt sich anfassen.',
  Ansicht,
};
export default sim;
