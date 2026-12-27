import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Canvas2D, F, schrift } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';

export type P = [number, number];
interface Form { name: string; ecken: P[]; farbe: string }
interface Lage { x: number; y: number; dreh: number; spiegel: boolean }
const W = Math.SQRT1_2, rund: P[] = Array.from({ length: 40 }, (_, i) => [0.5 * Math.cos((i * Math.PI) / 20), 0.5 * Math.sin((i * Math.PI) / 20)]);
const dreieck = (k: number): P[] => [[0, 0], [k, 0], [0, k]], quadrat: P[] = [[0, 0], [1, 0], [1, 1], [0, 1]], dach: P[] = [[0, 0], [2, 0], [1, 1]];
/** Eine Einheit ist die kurze Seite des kleinen Dreiecks. y zeigt nach unten. */
const SATZ: Record<string, Form[]> = {
  tangram: [{ name: 'großes Dreieck', ecken: dreieck(2), farbe: F.gelb }, { name: 'großes Dreieck', ecken: dreieck(2), farbe: F.blau }, { name: 'mittleres Dreieck', ecken: dach, farbe: F.rot }, { name: 'kleines Dreieck', ecken: dreieck(1), farbe: F.gruen }, { name: 'kleines Dreieck', ecken: dreieck(1), farbe: F.violett }, { name: 'Quadrat', ecken: quadrat, farbe: F.text }, { name: 'Parallelogramm', ecken: [[0, 0], [1, 0], [2, 1], [1, 1]], farbe: F.leise }],
  grundformen: [{ name: 'Rechteck', ecken: [[0, 0], [2, 0], [2, 1], [0, 1]], farbe: F.blau }, { name: 'Rechteck', ecken: [[0, 0], [2, 0], [2, 1], [0, 1]], farbe: F.violett }, { name: 'großes Dreieck', ecken: dach, farbe: F.rot }, { name: 'Quadrat', ecken: quadrat, farbe: F.gelb }, { name: 'Quadrat', ecken: quadrat, farbe: F.gruen }, ...[F.rot, F.blau, F.gelb, F.gruen].map((farbe) => ({ name: 'kleines Dreieck', ecken: dreieck(1), farbe })), { name: 'Kreis', ecken: rund, farbe: F.text }],
};
/** Umrisse mit den Gitterpunkten, an denen Ecken der Teile liegen können. `s` ist der Gitterabstand. */
const ZIEL: Record<string, Record<string, { ecken: P[]; s: number }>> = {
  tangram: {
    quadrat: { ecken: [[0, 0], [4 * W, 0], [4 * W, 4 * W], [0, 4 * W]], s: W },
    haus: { ecken: [[0, 3], [3, 3], [3, 1], [2, 0], [1, 0], [0, 1]], s: 1 },
    dreieck: { ecken: [[0, 4 * W], [8 * W, 4 * W], [4 * W, 0]], s: W },
  },
  grundformen: { quadrat: { ecken: [[0, 0], [3, 0], [3, 3], [0, 3]], s: 1 }, haus: { ecken: [[0, 3], [3, 3], [3, 1], [2, 0], [1, 0], [0, 1]], s: 1 }, dreieck: { ecken: [[0, 2], [4, 2], [2, 0]], s: 1 } },
};
const flaeche = (p: P[]) => Math.abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0)) / 2;
const innen = (p: P[], x: number, y: number) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [u, v] = p[j]; if (b > y !== v > y && x < ((u - a) * (y - b)) / (v - b) + a) c = !c; } return c; };
/**
 * Anteil des Umrisses, der genau einmal bedeckt ist, und ob er als gelöst gilt.
 * Gelöst heißt: fast alles genau einmal bedeckt, und kein beteiligtes Teil ragt hinaus.
 */
export function bedeckung(teile: P[][], ziel: P[]): { anteil: number; geloest: boolean } {
  const xs = ziel.map((q) => q[0]), ys = ziel.map((q) => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), bx = Math.max(...xs) - x0, by = Math.max(...ys) - y0, n = 46, dabei = new Set<number>(); let alle = 0, einmal = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = x0 + ((i + 0.37) / n) * bx, y = y0 + ((j + 0.61) / n) * by; if (!innen(ziel, x, y)) continue;
    alle++; let k = 0; teile.forEach((t, m) => { if (innen(t, x, y)) { k++; dabei.add(m); } }); if (k === 1) einmal++;
  }
  const summe = [...dabei].reduce((s, m) => s + flaeche(teile[m]), 0), anteil = alle ? einmal / alle : 0;
  return { anteil, geloest: anteil > 0.98 && Math.abs(summe - flaeche(ziel)) < 0.02 * flaeche(ziel) };
}
const mitte = (p: P[]): P => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
/** Ecken eines Teils in Weltkoordinaten, gedreht in Achteldrehungen um den Mittelpunkt der Ecken */
export function ecken(form: P[], l: Lage, dreh = l.dreh): P[] { const m = mitte(form), a = (dreh * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a); return form.map(([x, y]) => { const u = (x - m[0]) * (l.spiegel ? -1 : 1), v = y - m[1]; return [l.x + u * c - v * s, l.y + u * s + v * c]; }); }

const START: Record<string, { quer: P[]; hoch: P[]; dreh: number[] }> = {
  tangram: { quer: [[7.35, 1.55], [10.25, 1.55], [12.4, 1.6], [7.3, 4.4], [8.8, 4.4], [10.3, 4.4], [12.1, 4.4]], hoch: [[0.95, 6.8], [3.85, 6.8], [6.25, 6.6], [0.9, 9], [2.4, 9], [4, 9], [6.2, 9]], dreh: [0, 5, 2, 3, 0, 1, 0] },
  grundformen: { quer: [[7.7, 1.1], [10.2, 1.1], [12.3, 1.1], [7.3, 2.9], [8.7, 2.9], [10.1, 2.9], [11.5, 2.9], [7.3, 4.6], [8.7, 4.6], [10.2, 4.6]], hoch: [[1.3, 6], [3.9, 6], [6.3, 6], [0.9, 7.6], [2.3, 7.6], [3.7, 7.6], [5.1, 7.6], [6.5, 7.6], [0.9, 9.1], [2.3, 9.1]], dreh: [0, 0, 0, 0, 0, 0, 2, 4, 6, 0] },
};

function Ansicht({ p, neustart, melde }: SimProps) {
  const formen = SATZ[p.satz] ?? SATZ.tangram, hoch = innerWidth < 700, welt = hoch ? { w: 7.4, h: 10 } : { w: 13.4, h: 6.2 };
  const anfang = () => { const s = START[p.satz] ?? START.tangram; return formen.map((_, i): Lage => ({ x: (hoch ? s.hoch : s.quer)[i][0], y: (hoch ? s.hoch : s.quer)[i][1], dreh: s.dreh[i], spiegel: false })); };
  const [lagen, setLagen] = useState<Lage[]>(anfang), [wahl, setWahl] = useState(0), reihe = useRef<number[]>([]), zeigt = useRef<number[]>([]), zug = useRef<{ i: number; dx: number; dy: number; x: number; y: number; weit: boolean } | null>(null), masse = useRef({ e: 1, x: 0, y: 0 }), satz = useRef(p.satz);
  if (satz.current !== p.satz) { satz.current = p.satz; setLagen(anfang()); setWahl(0); zeigt.current = []; reihe.current = []; }
  useEffect(() => { setLagen(anfang()); setWahl(0); zeigt.current = []; }, [p.satz, p.umriss, neustart]);
  const ziel = useMemo(() => {
    const z = ZIEL[p.satz]?.[p.umriss]; if (!z) return null;
    const bx = Math.max(...z.ecken.map((q) => q[0])), by = Math.max(...z.ecken.map((q) => q[1])), ox = (hoch ? 3.7 : 3.2) - bx / 2, oy = (hoch ? 3.1 : 3.1) - by / 2, gitter: P[] = [];
    for (let i = 0; i * z.s <= bx + 1e-9; i++) for (let j = 0; j * z.s <= by + 1e-9; j++) if ([[0.01, 0.013], [-0.01, 0.013], [0.01, -0.013], [-0.01, -0.013]].some(([a, b]) => innen(z.ecken, i * z.s + a, j * z.s + b))) gitter.push([ox + i * z.s, oy + j * z.s]);
    return { ecken: z.ecken.map(([x, y]) => [ox + x, oy + y] as P), gitter };
  }, [p.satz, p.umriss, hoch]);
  const alle = lagen.length === formen.length ? lagen : anfang(), stand = useMemo(() => (ziel ? bedeckung(alle.map((l, i) => ecken(formen[i].ecken, l)), ziel.ecken) : null), [lagen, ziel, formen]);
  if (reihe.current.length !== formen.length) reihe.current = formen.map((_, i) => i);
  /** Rückt ein Teil an die nächste Ecke des Umrisses oder eines anderen Teils */
  const einrasten = (l: Lage, i: number): Lage => {
    const punkte = [...(ziel?.gitter ?? []), ...alle.flatMap((q, j) => (j === i || formen[j].name === 'Kreis' ? [] : ecken(formen[j].ecken, q)))]; let best = 0.34, dx = 0, dy = 0;
    if (formen[i].name === 'Kreis') return l;
    for (const [x, y] of ecken(formen[i].ecken, l)) for (const [u, v] of punkte) { const d = Math.hypot(u - x, v - y); if (d < best) { best = d; dx = u - x; dy = v - y; } }
    return { ...l, x: l.x + dx, y: l.y + dy };
  };
  const aendere = (i: number, f: (l: Lage) => Lage, rast = true) => setLagen((a) => a.map((l, j) => { if (j !== i) return l; const n = f(l), m = { ...n, x: Math.max(0.2, Math.min(welt.w - 0.2, n.x)), y: Math.max(0.2, Math.min(welt.h - 0.2, n.y)) }; return rast ? einrasten(m, i) : m; }));
  const vor = (i: number) => { setWahl(i); reihe.current = [...reihe.current.filter((j) => j !== i), i]; };
  const drehe = (r: number) => aendere(wahl, (l) => ({ ...l, dreh: l.dreh + r }));
  const taste = (e: KeyboardEvent) => {
    const s = e.shiftKey ? 0.05 : 0.25, w: Record<string, P> = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] };
    if (w[e.key]) aendere(wahl, (l) => ({ ...l, x: l.x + w[e.key][0], y: l.y + w[e.key][1] }), false); else if (e.key === 'r' || e.key === 'R') drehe(e.key === 'R' ? -1 : 1); else if (e.key === 's') aendere(wahl, (l) => ({ ...l, spiegel: !l.spiegel })); else if (e.key === 'n') vor((wahl + 1) % formen.length); else if (e.key === 'Enter') aendere(wahl, (l) => l); else return;
    e.preventDefault();
  };
  return (
    <div style={{ position: 'absolute', inset: 0 }} tabIndex={0} role="application" aria-label="Legefläche. Pfeiltasten schieben, R dreht, S spiegelt, N wählt das nächste Teil, Enter rastet ein." onKeyDown={taste}>
      <Canvas2D laeuft beschreibung={`${formen.length} Teile zum Legen`}
        onZeiger={(art, mx, my) => {
          const m = masse.current, x = (mx - m.x) / m.e, y = (my - m.y) / m.e;
          if (art === 'down') { const i = [...reihe.current].reverse().find((j) => innen(ecken(formen[j].ecken, alle[j]), x, y)); if (i === undefined) return; vor(i); zug.current = { i, dx: alle[i].x - x, dy: alle[i].y - y, x: mx, y: my, weit: false }; return; }
          const z = zug.current; if (!z) return;
          if (art === 'move') { if (Math.hypot(mx - z.x, my - z.y) > 7) z.weit = true; if (z.weit) aendere(z.i, (l) => ({ ...l, x: x + z.dx, y: y + z.dy }), false); }
          else { zug.current = null; aendere(z.i, (l) => (z.weit ? l : { ...l, dreh: l.dreh + 1 })); }
        }}
        zeichne={(ctx, w, h, dt) => {
          const unten = innerWidth <= 620 ? 6 : 62, e = Math.min((w - 12) / welt.w, (h - unten) / welt.h), m = { e, x: (w - welt.w * e) / 2, y: (h - unten - welt.h * e) / 2 }; masse.current = m;
          const pfad = (q: P[]) => { ctx.beginPath(); q.forEach(([x, y]) => ctx.lineTo(m.x + x * e, m.y + y * e)); ctx.closePath(); };
          if (ziel) { pfad(ziel.ecken); ctx.fillStyle = stand?.geloest ? 'rgb(147 208 140 / 0.35)' : F.flaeche; ctx.fill(); ctx.strokeStyle = stand?.geloest ? F.gruen : F.leise; ctx.lineWidth = stand?.geloest ? 9 : 2.5; if (!stand?.geloest) ctx.setLineDash([8, 6]); ctx.stroke(); ctx.setLineDash([]); }
          for (const i of reihe.current) {
            const l = alle[i], v = zeigt.current[i] ?? l.dreh, n = Math.abs(l.dreh - v) < 0.01 ? l.dreh : v + (l.dreh - v) * (1 - Math.exp(-dt * 14)); zeigt.current[i] = n;
            pfad(ecken(formen[i].ecken, l, n)); ctx.globalAlpha = 0.93; ctx.fillStyle = formen[i].farbe; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = i === wahl && !stand?.geloest ? '#ffffff' : F.grund; ctx.lineWidth = i === wahl && !stand?.geloest ? 3.5 : 1.8; ctx.stroke();
          }
          ctx.textAlign = 'center'; ctx.font = schrift(hoch ? 22 : 28, 680); if (stand?.geloest && ziel) { ctx.fillStyle = F.gruen; const ys = ziel.ecken.map((q) => q[1]); ctx.fillText('Geschafft!', m.x + mitte(ziel.ecken)[0] * e, m.y + Math.max(...ys) * e + 38); }
          melde([...(stand ? [{ label: 'Umriss bedeckt', wert: `${Math.round(stand.anteil * 100)} %` }, { label: 'Gelöst', wert: stand.geloest ? 'ja' : 'noch nicht' }] : []), { label: 'Gewähltes Teil', wert: formen[wahl]?.name ?? '' }]);
        }} />
      <div style={{ position: 'absolute', top: '0.7rem', right: '0.7rem', display: 'flex', gap: 6 }}>
        <button type="button" className="knopf klein" onClick={() => vor((wahl + 1) % formen.length)}>Nächstes Teil</button>
        <button type="button" className="knopf klein" onClick={() => drehe(1)}>Drehen</button>
        <button type="button" className="knopf klein" onClick={() => aendere(wahl, (l) => ({ ...l, spiegel: !l.spiegel }))}>Spiegeln</button>
      </div>
    </div>
  );
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'satz', label: 'Teile', start: 'tangram', optionen: [{ wert: 'tangram', label: 'Tangram (7 Teile)' }, { wert: 'grundformen', label: 'Grundformen' }] },
    { typ: 'auswahl', key: 'umriss', label: 'Lege nach', start: 'frei', optionen: [{ wert: 'frei', label: 'Eigene Figur' }, { wert: 'quadrat', label: 'Quadrat' }, { wert: 'haus', label: 'Haus' }, { wert: 'dreieck', label: 'Dreieck' }] },
  ],
  modell: 'Die Teile lassen sich in Achteldrehungen drehen und rasten an Ecken ein. Beim Tangram brauchst du immer alle 7 Teile, bei den Grundformen dürfen Teile übrig bleiben.',
  hilfe: 'Ziehe ein Teil an seinen Platz. Antippen dreht es ein Stück. Mit der Tastatur: Bild anwählen, Pfeiltasten schieben, R dreht, S spiegelt, N nächstes Teil.',
  Ansicht,
};
export default sim;
