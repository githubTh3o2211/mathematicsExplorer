import { useRef } from 'react';
import { fmt } from '../../utils/format';
import { Canvas2D, F, linie, schrift, type Ctx } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';

const KEY = ['a', 'b', 'c', 'd'] as const, NAME = ['A', 'B', 'C', 'D'], FARBE = [F.gelb, F.blau, F.rot, F.gruen], MAX = 20;
const gross = (ctx: Ctx, s: string, x: number, y: number, px: number, farbe: string = F.text, a: CanvasTextAlign = 'center') => { ctx.font = schrift(px, 660); ctx.textAlign = a; ctx.fillStyle = farbe; ctx.fillText(s, x, y); };
/** Anteil in Prozent, gerundete Werte mit ≈ */
const prozent = (v: number, n: number) => { const x = (100 * v) / n, r = Math.round(x * 10) / 10; return `${Math.abs(r - x) > 1e-9 ? '≈ ' : ''}${fmt(r, 4)} %`; };

function Ansicht({ p, setze }: SimProps) {
  const w = KEY.map((k) => Math.max(0, Math.min(MAX, Math.round(p[k])))), n = w.reduce((a, b) => a + b, 0), treffer = useRef<((x: number, y: number) => { i: number; v: number } | null) | null>(null), zieht = useRef<number | null>(null), hoehe = useRef<number[]>([...w]);
  const setzeWert = (i: number, v: number) => setze({ [KEY[i]]: Math.max(0, Math.min(MAX, v)) });
  const zeichne = (ctx: Ctx, W: number, H: number, dt: number) => {
    const schmal = W < 560, zeig = (hoehe.current = w.map((v, i) => { const h = hoehe.current[i] ?? 0; return h + (v - h) * (1 - Math.exp(-dt * 12)); }));
    if (p.art === 'balken') {
      const x0 = 44, y0 = H - 40, hoch = H - 74, b = (W - x0 - 14) / 4, Y = (v: number) => y0 - (v / MAX) * hoch;
      for (let v = 0; v <= MAX; v += 5) { linie(ctx, [[x0, Y(v)], [W - 10, Y(v)]], v ? 'rgb(47 86 99 / 0.7)' : F.leise, v ? 1.2 : 2.5); gross(ctx, String(v), x0 - 10, Y(v) + 6, 16, F.leise, 'right'); }
      zeig.forEach((v, i) => { const x = x0 + (i + 0.5) * b, br = Math.min(110, b * 0.66); ctx.fillStyle = FARBE[i]; ctx.beginPath(); ctx.roundRect(x - br / 2, Y(v), br, Math.max(0, y0 - Y(v)), [6, 6, 0, 0]); ctx.fill(); gross(ctx, String(w[i]), x, Y(v) - 10, 22); gross(ctx, NAME[i], x, y0 + 28, 22, FARBE[i]); });
      treffer.current = (x, y) => { const i = Math.floor((x - x0) / b); return i < 0 || i > 3 || y > y0 + 34 ? null : { i, v: Math.round(((y0 - y) / hoch) * MAX) }; };
    } else if (p.art === 'kreis') {
      const R = Math.min(H / 2 - 16, W * 0.36), x = W / 2, y = H / 2; if (!n) { ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.strokeStyle = F.linie; ctx.lineWidth = 3; ctx.stroke(); gross(ctx, 'Noch keine Daten', x, y + 6, 20, F.leise); treffer.current = null; return; }
      const summe = zeig.reduce((a, b) => a + b, 0) || 1; let a = -Math.PI / 2; const grenzen: number[] = [];
      zeig.forEach((v, i) => { const d = (v / summe) * 2 * Math.PI; if (d > 1e-4) { ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, R, a, a + d); ctx.closePath(); ctx.fillStyle = FARBE[i]; ctx.fill(); ctx.strokeStyle = F.grund; ctx.lineWidth = 3; ctx.stroke(); } const m = a + d / 2, r = R * (d < 0.6 ? 0.82 : 0.62); if (d > 0.22) { gross(ctx, NAME[i], x + Math.cos(m) * r, y + Math.sin(m) * r + (d > 0.6 ? -3 : 7), schmal ? 19 : 24, F.grund); if (d > 0.6) gross(ctx, prozent(w[i], n), x + Math.cos(m) * r, y + Math.sin(m) * r + 18, schmal ? 14 : 17, F.grund); } a += d; grenzen.push(a); });
      treffer.current = (mx, my) => { if (Math.hypot(mx - x, my - y) > R) return null; let g = Math.atan2(my - y, mx - x); if (g < -Math.PI / 2) g += 2 * Math.PI; const i = grenzen.findIndex((q) => g <= q); return i < 0 ? null : { i, v: w[i] + 1 }; };
    } else {
      const z = H / 4; w.forEach((v, i) => {
        const y = i * z; if (i % 2 === 0) { ctx.fillStyle = 'rgb(19 48 58 / 0.6)'; ctx.fillRect(0, y, W, z); } gross(ctx, NAME[i], 34, y + z / 2 + 10, 28, FARBE[i]); gross(ctx, String(v), W - 18, y + z / 2 + 9, 26, F.text, 'right');
        const platz = W - 66 - 58, u = Math.min(platz / (4 * 5.6), 24), l = Math.min(z * 0.56, 58), y1 = y + z / 2 - l / 2;
        // Der fünfte Strich liegt quer über den vier anderen
        for (let k = 0; k < v; k++) { const g = Math.floor(k / 5), j = k % 5, x = 70 + g * 5.6 * u; linie(ctx, j < 4 ? [[x + j * u + 2, y1 + l], [x + j * u + 5, y1]] : [[x - u * 0.45, y1 + l * 0.8], [x + 3.5 * u + 4, y1 + l * 0.2]], F.text, Math.max(2.5, u * 0.16)); }
      });
      treffer.current = (_, y) => { const i = Math.floor(y / z); return i < 0 || i > 3 ? null : { i, v: w[i] + 1 }; };
    }
  };
  return (
    <div style={{ display: 'grid', gap: '0.9rem' }}>
      <div style={{ position: 'relative', height: 'clamp(18rem, 57vh, 33rem)' }}>
        <Canvas2D laeuft beschreibung={`Daten: ${w.map((v, i) => `${NAME[i]} ${v}`).join(', ')}`} zeichne={zeichne}
          onZeiger={(art, x, y) => { if (art === 'up') { zieht.current = null; return; } const t = treffer.current?.(x, y); if (art === 'down' && t) { zieht.current = t.i; setzeWert(t.i, t.v); } else if (art === 'move' && p.art === 'balken' && zieht.current !== null) { const q = treffer.current?.(60 + 1, y); if (q) setzeWert(zieht.current, q.v); } }} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(9.5rem, 1fr))', gap: 8 }}>
        {w.map((v, i) => (
          <div key={i} role="group" aria-label={`Kategorie ${NAME[i]}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, padding: '0.35rem 0.45rem', borderRadius: 10, border: `2px solid ${FARBE[i]}`, background: F.flaeche }}>
            <button type="button" className="knopf" aria-label={`${NAME[i]}: eins weniger`} disabled={v === 0} style={{ minWidth: 44, minHeight: 44, justifyContent: 'center', fontSize: '1.4rem', padding: 0 }} onClick={() => setzeWert(i, v - 1)}>−</button>
            <span style={{ fontSize: '1.25rem', fontWeight: 660, whiteSpace: 'nowrap' }}><span style={{ color: FARBE[i] }}>{NAME[i]}</span> {v}</span>
            <button type="button" className="knopf" aria-label={`${NAME[i]}: eins mehr`} disabled={v === MAX} style={{ minWidth: 44, minHeight: 44, justifyContent: 'center', fontSize: '1.4rem', padding: 0 }} onClick={() => setzeWert(i, v + 1)}>+</button>
          </div>
        ))}
      </div>
    </div>
  );
}

const sim: SimDefinition = {
  statisch: true, frei: true,
  params: [
    { typ: 'auswahl', key: 'art', label: 'Darstellung', start: 'strichliste', optionen: [{ wert: 'strichliste', label: 'Strichliste' }, { wert: 'balken', label: 'Säulendiagramm' }, { wert: 'kreis', label: 'Kreisdiagramm' }] },
    ...([6, 9, 4, 3].map((start, i) => ({ typ: 'regler' as const, key: KEY[i], label: `Anzahl ${NAME[i]}`, min: 0, max: MAX, schritt: 1, start }))),
  ],
  werte: (p) => {
    const w = KEY.map((k) => p[k] as number), n = w.reduce((a, b) => a + b, 0), m = Math.max(...w), oft = NAME.filter((_, i) => w[i] === m);
    return [{ label: 'Zusammen', wert: String(n) }, { label: 'Am häufigsten', wert: !n ? 'nichts' : oft.length === 4 ? 'alle gleich oft' : oft.join(' und ') }, ...(n ? w.map((v, i) => ({ label: `Anteil ${NAME[i]}`, wert: p.art === 'kreis' ? prozent(v, n) : `${v} von ${n}` })) : [])];
  },
  modell: 'Alle drei Bilder zeigen dieselben Daten. Das Kreisdiagramm zeigt nur Anteile, nicht die Anzahl. Gerundete Prozentwerte können zusammen etwas mehr oder weniger als 100 % ergeben.',
  hilfe: 'Tippe in eine Zeile oder ein Kreisstück, dann kommt eins dazu. Säulen kannst du ziehen. Mit − nimmst du etwas weg.',
  Ansicht,
};
export default sim;
