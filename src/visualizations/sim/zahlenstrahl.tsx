import { useEffect, useRef } from 'react';
import { Canvas2D, F, kreis, pfeil, schrift, type Ctx } from '../Canvas2D';
import { rasterschritt } from '../Ebene';
import type { SimDefinition, SimProps, Werte } from '../types';

interface Bereich { min: number; max: number; fein: number; mitte: number; grob: number; einheit: number; lupe?: boolean; beispiel: Werte }
const BEREICH: Record<string, Bereich> = {
  '20': { min: 0, max: 20, fein: 1, mitte: 5, grob: 1, einheit: 1, beispiel: { zahl: 7, sprung: 5 } },
  '100': { min: 0, max: 100, fein: 1, mitte: 5, grob: 10, einheit: 1, beispiel: { zahl: 47, sprung: 25 } },
  '1000': { min: 0, max: 1000, fein: 10, mitte: 50, grob: 100, einheit: 1, lupe: true, beispiel: { zahl: 380, sprung: 47 } },
  '1000000': { min: 0, max: 1e6, fein: 1e4, mitte: 5e4, grob: 1e5, einheit: 1, lupe: true, beispiel: { zahl: 450000, sprung: 800 } },
  negativ: { min: -20, max: 20, fein: 1, mitte: 5, grob: 5, einheit: 1, beispiel: { zahl: 3, sprung: -8 } },
  dezimal: { min: 0, max: 10, fein: 0.1, mitte: 0.5, grob: 1, einheit: 0.01, lupe: true, beispiel: { zahl: 3.4, sprung: 1.25 } },
};
const rund = (x: number) => Math.round(x * 100) / 100;
/** Immer ausgeschrieben, auch eine Million */
const zahl = (x: number) => (rund(x) || 0).toLocaleString('de-DE', { maximumFractionDigits: 2, useGrouping: Math.abs(x) >= 10000 }).replace('-', '−').replaceAll('.', '\u202f');
const teilt = (x: number, s: number) => Math.abs(x / s - Math.round(x / s)) < 1e-6;

interface Strahl { x0: number; x1: number; y: number; min: number; max: number }
const ort = (s: Strahl, v: number) => s.x0 + ((v - s.min) / (s.max - s.min)) * (s.x1 - s.x0);
const wert = (s: Strahl, x: number) => s.min + ((x - s.x0) / (s.x1 - s.x0)) * (s.max - s.min);

function zeichne(ctx: Ctx, s: Strahl, fein: number, mitte: number, grob: number) {
  const px = (s.x1 - s.x0) / (s.max - s.min); let schritt = grob;
  ctx.font = schrift(15, 560);
  const breit = Math.max(ctx.measureText(zahl(s.min)).width, ctx.measureText(zahl(s.max)).width) + 10;
  for (const k of [1, 2, 5, 10, 20, 50]) { schritt = grob * k; if (schritt * px >= breit) break; }
  pfeil(ctx, s.x0 - 14, s.y, s.x1 + 26, s.y, F.leise, 2.5);
  ctx.strokeStyle = F.leise; ctx.textAlign = 'center';
  const f = fein * px >= 3.4 ? fein : mitte;
  for (let i = Math.ceil(s.min / f - 1e-6); i * f <= s.max + f * 1e-6; i++) {
    const v = i * f, g = teilt(v, schritt), l = g ? 13 : teilt(v, mitte) ? 10 : 6, x = ort(s, v);
    ctx.lineWidth = g ? 2.5 : 1.4; ctx.beginPath(); ctx.moveTo(x, s.y - l); ctx.lineTo(x, s.y + l); ctx.stroke();
    if (g) { ctx.fillStyle = teilt(v, mitte) || schritt > grob ? F.text : F.leise; ctx.fillText(zahl(v), x, s.y + 32); }
  }
}
/** Sprungbogen; kleine Sprünge zeigen zusätzlich jeden Einerschritt */
function bogen(ctx: Ctx, s: Strahl, von: number, bis: number, farbe: string, hoch: number, breite: number, text?: string) {
  const a = ort(s, Math.max(s.min, Math.min(s.max, von))), b = ort(s, Math.max(s.min, Math.min(s.max, bis))), y = s.y - 8, m = (a + b) / 2;
  if (Math.abs(a - b) < 1) return;
  ctx.strokeStyle = farbe; ctx.lineWidth = breite; ctx.beginPath(); ctx.moveTo(a, y); ctx.quadraticCurveTo(m, y - 2 * hoch, b, y); ctx.stroke();
  if (breite > 2) { const w = Math.atan2(2 * hoch, b - m), k = 13; ctx.fillStyle = farbe; ctx.beginPath(); ctx.moveTo(b, y); ctx.lineTo(b - k * Math.cos(w - 0.42), y - k * Math.sin(w - 0.42)); ctx.lineTo(b - k * Math.cos(w + 0.42), y - k * Math.sin(w + 0.42)); ctx.fill(); }
  if (text) { ctx.font = schrift(19, 660); ctx.textAlign = 'center'; ctx.fillStyle = farbe; ctx.fillText(text, m, y - hoch - 9); }
}
function marke(ctx: Ctx, x: number, y: number, t: string, farbe: string) {
  ctx.globalAlpha = 0.25; kreis(ctx, x, y, 17, farbe); ctx.globalAlpha = 1; kreis(ctx, x, y, 10, farbe);
  ctx.font = schrift(17, 660); const b = ctx.measureText(t).width + 16; ctx.fillStyle = farbe; ctx.beginPath(); ctx.roundRect(x - b / 2, y + 44, b, 28, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - 7, y + 45); ctx.lineTo(x + 7, y + 45); ctx.lineTo(x, y + 37); ctx.fill();
  ctx.fillStyle = F.grund; ctx.textAlign = 'center'; ctx.fillText(t, x, y + 64);
}

function Ansicht({ p, setze, neustart }: SimProps) {
  const B = BEREICH[p.bereich] ?? BEREICH['20'], z = Math.max(B.min, Math.min(B.max, p.zahl)), ziel = rund(z + p.sprung), minus = p.sprung < 0;
  const strahlen = useRef<Strahl[]>([]), zug = useRef<{ s: Strahl; teil: 'zahl' | 'ziel' } | null>(null), alt = useRef({ bereich: p.bereich, neustart });
  // Wer den Bereich von Hand wechselt, bekommt passende Zahlen, wenn die alten nicht auf den Strahl passen.
  useEffect(() => {
    if (alt.current.bereich !== p.bereich && alt.current.neustart === neustart && (p.zahl < B.min || p.zahl > B.max || ziel < B.min || ziel > B.max)) setze(B.beispiel);
    alt.current = { bereich: p.bereich, neustart };
  }, [p.bereich, neustart]);
  const e = B.einheit, runde = (v: number) => rund(Math.round(v / e) * e);
  const nachbar = p.bereich === 'dezimal' ? [Math.ceil(z * 10 - 1e-9) / 10 - 0.1, Math.floor(z * 10 + 1e-9) / 10 + 0.1] : [z - 1, z + 1];
  return (
    <Canvas2D laeuft beschreibung={`Zahlenstrahl mit der Zahl ${zahl(z)} und einem Sprung um ${zahl(p.sprung)}`}
      onZeiger={(art, x, y) => {
        if (art === 'up') { zug.current = null; return; }
        if (art === 'down') {
          const s = [...strahlen.current].sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0]; if (!s || Math.abs(s.y - y) > 100) return;
          const da = Math.abs(ort(s, z) - x), db = Math.abs(ort(s, ziel) - x);
          zug.current = { s: { ...s }, teil: p.sprung !== 0 && db < da && db < 45 ? 'ziel' : 'zahl' };
        }
        const g = zug.current; if (!g) return;
        const v = runde(Math.max(g.s.min, Math.min(g.s.max, wert(g.s, x))));
        if (g.teil === 'zahl') setze({ zahl: Math.max(B.min, Math.min(B.max, v)) }); else setze({ sprung: Math.max(-1000, Math.min(1000, rund(v - z))) });
      }}
      zeichne={(ctx, w, h) => {
        const schmal = w < 560, r = schmal ? 26 : 48, unten = innerWidth <= 620 ? 10 : 60, mitte = (h - unten + 90) / 2, s: Strahl = { x0: r, x1: w - r - 14, y: B.lupe ? 90 + (h - unten - 90) * 0.24 : mitte + 20, min: B.min, max: B.max };
        ctx.textAlign = 'center'; ctx.font = schrift(schmal ? 30 : 42, 660); ctx.fillStyle = F.text;
        ctx.fillText(`${zahl(z)} ${minus ? '−' : '+'} ${zahl(Math.abs(p.sprung))} = ${zahl(ziel)}`, w / 2, 52);
        zeichne(ctx, s, B.fein, B.mitte, B.grob); strahlen.current = [s];
        if (ziel < B.min || ziel > B.max) { ctx.font = schrift(15); ctx.fillStyle = F.rot; ctx.fillText(ziel < B.min ? (B.min === 0 ? 'Das Ergebnis liegt links von der 0.' : 'Das Ergebnis liegt links vom Bild.') : 'Das Ergebnis liegt rechts vom Bild.', w / 2, 80); }
        const spr = (q: Strahl) => {
          const px = (q.x1 - q.x0) / (q.max - q.min), n = Math.round(Math.abs(p.sprung) / e);
          if (n > 1 && n <= 20 && px * e > 12) for (let i = 0; i < n; i++) { const u = z + Math.sign(p.sprung) * i * e, v = u + Math.sign(p.sprung) * e; if (u >= q.min && u <= q.max && v >= q.min && v <= q.max) bogen(ctx, q, u, v, F.leise, 9, 1.6); }
          bogen(ctx, q, z, ziel, minus ? F.rot : F.gruen, Math.max(34, Math.min(72, Math.abs(p.sprung) * px * 0.32)), 4, `${minus ? '−' : '+'} ${zahl(Math.abs(p.sprung))}`);
        };
        const nach = (q: Strahl) => { for (const v of nachbar) if (v >= q.min && v <= q.max) { const x = ort(q, v); kreis(ctx, x, q.y, 7, F.violett); ctx.font = schrift(16, 640); ctx.fillStyle = F.violett; ctx.textAlign = v < z ? 'right' : 'left'; ctx.fillText(zahl(v), v < z ? Math.min(x + 4, ort(q, z) - 6) : Math.max(x - 4, ort(q, z) + 6), q.y + 90); } };
        const marken = (q: Strahl) => { if (p.sprung && ziel >= q.min && ziel <= q.max) { const nah = Math.abs(ort(q, z) - ort(q, ziel)) < 60; if (nah) { kreis(ctx, ort(q, ziel), q.y, 8, minus ? F.rot : F.gruen); } else marke(ctx, ort(q, ziel), q.y, zahl(ziel), minus ? F.rot : F.gruen); } marke(ctx, ort(q, z), q.y, zahl(z), F.gelb); };
        if (!B.lupe) { spr(s); if (p.nachbarn) nach(s); marken(s); return; }
        const L = zug.current && zug.current.s.y !== s.y ? zug.current.s.max - zug.current.s.min : Math.max(16 * e, Math.abs(p.sprung) * 1.45), start = zug.current && zug.current.s.y !== s.y ? zug.current.s.min : Math.max(ziel < 0 ? -Infinity : 0, (z + ziel) / 2 - L / 2);
        const q: Strahl = { x0: r, x1: w - r - 14, y: 90 + (h - unten - 90) * 0.74, min: start, max: start + L }, px = (q.x1 - q.x0) / L, fein = Math.max(e, rasterschritt(1 / px, 9)), grob = Math.max(e, rasterschritt(1 / px, 26));
        const a = ort(s, Math.max(B.min, q.min)), b = ort(s, Math.min(B.max, q.max));
        ctx.fillStyle = 'rgb(127 208 230 / 0.09)'; ctx.beginPath(); ctx.moveTo(a - 3, s.y + 15); ctx.lineTo(b + 3, s.y + 15); ctx.lineTo(q.x1 + 12, q.y - 116); ctx.lineTo(q.x0 - 12, q.y - 116); ctx.fill();
        ctx.beginPath(); ctx.roundRect(q.x0 - 22, q.y - 116, q.x1 - q.x0 + 50, 214, 12); ctx.fill(); ctx.strokeStyle = F.linie; ctx.lineWidth = 1.5; ctx.stroke();
        marke(ctx, ort(s, z), s.y, zahl(z), F.gelb);
        zeichne(ctx, q, fein, fein * 5, grob); spr(q); if (p.nachbarn) nach(q); marken(q); strahlen.current.push(q);
        ctx.font = schrift(14); ctx.fillStyle = F.leise; ctx.textAlign = 'left'; ctx.fillText('Lupe', q.x0 - 10, q.y - 94);
      }} />
  );
}

const bei = (...b: string[]) => (p: any) => b.includes(p.bereich);
// Mehrere Einträge mit demselben Schlüssel: Es ist immer nur der Regler sichtbar, dessen Bereich passt. Der erste nennt den gesamten Wertebereich.
const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'bereich', label: 'Bereich', start: '20', optionen: [{ wert: '20', label: '0 bis 20' }, { wert: '100', label: '0 bis 100' }, { wert: '1000', label: '0 bis 1000' }, { wert: '1000000', label: '0 bis 1 Million' }, { wert: 'negativ', label: 'Negative Zahlen' }, { wert: 'dezimal', label: 'Dezimalzahlen' }] },
    { typ: 'regler', key: 'zahl', label: 'Zahl', min: -20, max: 1000000, schritt: 1, start: 7, zeige: zahl, wenn: bei('1000000') },
    ...([['20', 0, 20, 1], ['100', 0, 100, 1], ['1000', 0, 1000, 1], ['negativ', -20, 20, 1], ['dezimal', 0, 10, 0.01]] as const).map(([b, min, max, schritt]) => ({ typ: 'regler' as const, key: 'zahl', label: 'Zahl', min, max, schritt, start: 7, zeige: zahl, wenn: bei(b) })),
    { typ: 'regler', key: 'sprung', label: 'Sprung', min: -1000, max: 1000, schritt: 1, start: 5, zeige: zahl, wenn: bei('1000', '1000000') },
    ...([['20', 20, 1], ['100', 100, 1], ['negativ', 20, 1], ['dezimal', 5, 0.01]] as const).map(([b, max, schritt]) => ({ typ: 'regler' as const, key: 'sprung', label: 'Sprung', min: -max, max, schritt, start: 5, zeige: zahl, wenn: bei(b) })),
    { typ: 'schalter', key: 'nachbarn', label: 'Nachbarn zeigen', start: false },
  ],
  werte: (p) => {
    const B = BEREICH[p.bereich] ?? BEREICH['20'], z = Math.max(B.min, Math.min(B.max, p.zahl)), out = [{ label: 'Zahl', wert: zahl(z) }, { label: 'Nach dem Sprung', wert: zahl(z + p.sprung) }];
    if (p.nachbarn) {
      if (p.bereich === 'dezimal') out.push({ label: 'Nachbarzehntel', wert: `${zahl(Math.ceil(z * 10 - 1e-9) / 10 - 0.1)} und ${zahl(Math.floor(z * 10 + 1e-9) / 10 + 0.1)}` });
      else { out.push({ label: 'Vorgänger', wert: zahl(z - 1) }, { label: 'Nachfolger', wert: zahl(z + 1) }); const t = p.bereich === '1000000' ? 1000 : p.bereich === '1000' ? 100 : 10; out.push({ label: t === 10 ? 'Nachbarzehner' : t === 100 ? 'Nachbarhunderter' : 'Nachbartausender', wert: `${zahl(Math.ceil(z / t) * t - t)} und ${zahl(Math.floor(z / t) * t + t)}` }); }
    }
    if (p.bereich === 'negativ') out.push({ label: 'Gegenzahl', wert: zahl(-z) }, { label: 'Abstand zur 0', wert: zahl(Math.abs(z)) });
    return out;
  },
  modell: 'Gleiche Abstände auf dem Strahl bedeuten gleiche Unterschiede. Die Marken rasten auf ganze Zahlen ein, bei Dezimalzahlen auf Hundertstel.',
  hilfe: 'Ziehe die gelbe Marke oder das Ende des Sprungs. Nach rechts wird es mehr, nach links weniger.',
  Ansicht,
};
export default sim;
