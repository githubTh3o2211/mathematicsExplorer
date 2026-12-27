import { useMemo, useRef } from 'react';
import { zufall } from '../../mathe/statistik';
import { fmt } from '../../utils/format';
import { Canvas2D, F, schrift, type Ctx } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';
import { fuss, teil, xAchse, yAchse } from './binomial';

export type Verfahren = 'einfuegen' | 'verschmelzen' | 'quicksort';
/** v: Vergleich der Plätze i und j, t: Plätze tauschen, s: Wert w an Platz i schreiben */
export type Aktion = { a: 'v' | 't'; i: number; j: number } | { a: 's'; i: number; w: number };
export function sortiere(verfahren: Verfahren, daten: number[]): { aktionen: Aktion[]; vergleiche: number; sortiert: number[] } {
  const d = [...daten], aktionen: Aktion[] = []; let vergleiche = 0;
  const groesser = (i: number, j: number) => { vergleiche++; aktionen.push({ a: 'v', i, j }); return d[i] > d[j]; };
  const tausche = (i: number, j: number) => { if (i === j) return; aktionen.push({ a: 't', i, j }); [d[i], d[j]] = [d[j], d[i]]; };
  if (verfahren === 'einfuegen') for (let i = 1; i < d.length; i++) for (let j = i; j > 0 && groesser(j - 1, j); j--) tausche(j - 1, j);
  else if (verfahren === 'quicksort') {
    // Lomuto-Zerlegung, letztes Element als Pivot
    const q = (u: number, o: number) => { if (u >= o) return; let k = u; for (let j = u; j < o; j++) if (!groesser(j, o)) tausche(k++, j); tausche(k, o); q(u, k - 1); q(k + 1, o); };
    q(0, d.length - 1);
  } else {
    const m = (u: number, o: number) => {
      if (u >= o) return; const c = (u + o) >> 1; m(u, c); m(c + 1, o);
      const aus: number[] = []; let i = u, j = c + 1;
      while (i <= c && j <= o) aus.push(groesser(i, j) ? d[j++] : d[i++]);
      while (i <= c) aus.push(d[i++]); while (j <= o) aus.push(d[j++]);
      aus.forEach((w, k) => { d[u + k] = w; aktionen.push({ a: 's', i: u + k, w }); });
    };
    m(0, d.length - 1);
  }
  return { aktionen, vergleiche, sortiert: d };
}
export function anfang(n: number, art: string, saat: number): number[] {
  const a = Array.from({ length: n }, (_, i) => (art === 'umgekehrt' ? n - i : i + 1)); if (art !== 'zufall') return a;
  const r = zufall(saat); for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a;
}
const NAME: Record<string, string> = { einfuegen: 'Einfügen', verschmelzen: 'Verschmelzen', quicksort: 'Quicksort' };

function Ansicht({ p, laeuft, neustart, melde }: SimProps) {
  const n = Number(p.n), v = p.verfahren as Verfahren, plan = useMemo(() => { const d = anfang(n, p.anfang, neustart * 7919 + n); return { d, ...sortiere(v, d) }; }, [n, v, p.anfang, neustart]);
  const messung = useMemo(() => Array.from({ length: 20 }, (_, i) => { const m = 5 * (i + 1); return [m, sortiere(v, anfang(m, p.anfang, neustart * 31 + m)).vergleiche] as [number, number]; }), [v, p.anfang, neustart]);
  const z = useRef<{ plan: unknown; d: number[]; k: number; rest: number; vgl: number; schr: number; letzte: Aktion | null } | null>(null);
  if (z.current?.plan !== plan) z.current = { plan, d: [...plan.d], k: 0, rest: 0, vgl: 0, schr: 0, letzte: null };
  const zeichne = (ctx: Ctx, w: number, h: number, dt: number) => {
    const s = z.current!, A = plan.aktionen; s.rest += dt * p.takt;
    while (s.rest >= 1) { s.rest--; const a = A[s.k]; if (!a) { s.letzte = null; continue; } s.k++; s.letzte = a; if (a.a === 's') { s.d[a.i] = a.w; s.schr++; } else if (a.a === 'v') s.vgl++; else { [s.d[a.i], s.d[a.j]] = [s.d[a.j], s.d[a.i]]; s.schr += 2; } }
    const fertig = s.k >= A.length, unten = h - fuss(w), eng = w < 700, bh = eng ? unten * 0.5 - 40 : unten - 60, bw = eng ? w - 24 : w * 0.6 - 30, b = bw / n;
    ctx.textAlign = 'left'; ctx.font = schrift(16, 640); ctx.fillStyle = F.text; ctx.fillText(`${NAME[v]}: ${s.vgl.toLocaleString('de-DE')} Vergleiche${fertig ? ', fertig' : ''}`, 14, 28);
    for (let i = 0; i < n; i++) { const l = s.letzte, an = !fertig && l && (l.i === i || (l.a !== 's' && l.j === i)), H = (s.d[i] / n) * bh; ctx.fillStyle = fertig ? F.gruen : an ? (l.a === 'v' ? F.gelb : F.rot) : '#4b8497'; ctx.fillRect(12 + i * b, 48 + bh - H, Math.max(1, b - (b > 5 ? 1.5 : 0.4)), H); }
    const r = eng ? { x: 56, y: unten * 0.5 + 44, w: w - 72, h: unten * 0.5 - 70 } : { x: w * 0.6 + 58, y: 66, w: w * 0.4 - 76, h: unten - 66 - 26 }, quad = messung[19][1] > 2000, top = quad ? 5400 : 1100;
    teil(ctx, r, { x: [0, 100], y: [0, top] }, (t) => {
      yAchse(t, 'Vergleiche', (q) => q.toLocaleString('de-DE')); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, t.w, t.h); ctx.clip();
      t.kurve((x) => (x * x) / 2, F.rot, 2, 0, 100, [7, 6]); t.kurve((x) => (x > 1 ? x * Math.log2(x) : 0), F.blau, 2, 0, 100, [7, 6]); ctx.restore();
      t.zug(messung, F.gelb, 3); for (const [a, c] of messung) t.punkt(a, c, F.gelb, 2.6);
      t.punkt(n, plan.vergleiche, F.text, 6); xAchse(t, 'n');
      const xq = quad ? 82 : 34; t.text('n²/2', xq, (xq * xq) / 2, F.rot, -8, -4, 14, 'right'); t.text('n·log₂ n', 100, 664, F.blau, 0, quad ? -10 : 22, 14, 'right');
    });
    melde([{ label: 'Vergleiche bisher', wert: s.vgl.toLocaleString('de-DE') }, { label: 'Schreibvorgänge bisher', wert: s.schr.toLocaleString('de-DE') }, { label: 'Vergleiche am Ende', wert: plan.vergleiche.toLocaleString('de-DE') }]);
  };
  return <Canvas2D laeuft={laeuft} zeichne={zeichne} beschreibung={`Balken werden mit dem Verfahren ${NAME[v]} nach Größe sortiert. Daneben die Zahl der Vergleiche über der Länge n.`} />;
}

const sim: SimDefinition = {
  params: [
    { typ: 'auswahl', key: 'verfahren', label: 'Verfahren', start: 'einfuegen', optionen: [{ wert: 'einfuegen', label: 'Sortieren durch Einfügen' }, { wert: 'verschmelzen', label: 'Sortieren durch Verschmelzen' }, { wert: 'quicksort', label: 'Quicksort' }] },
    { typ: 'regler', key: 'n', label: 'Länge der Liste n', min: 5, max: 100, schritt: 1, start: 30 },
    { typ: 'auswahl', key: 'anfang', label: 'Liste am Anfang', start: 'zufall', optionen: [{ wert: 'zufall', label: 'Zufällig gemischt' }, { wert: 'sortiert', label: 'Schon sortiert' }, { wert: 'umgekehrt', label: 'Umgekehrt sortiert' }] },
    { typ: 'regler', key: 'takt', label: 'Aktionen je Sekunde', min: 3, max: 2000, log: true, start: 40 },
  ],
  werte: (p) => { const n = Number(p.n); return [{ label: 'n²/2', wert: fmt((n * n) / 2, 5) }, { label: 'n · log₂ n', wert: `≈ ${fmt(n * Math.log2(n))}` }]; },
  modell: 'Gezählt werden Vergleiche zweier Einträge. Die gelbe Kurve ist an je einer Liste der Längen 5, 10, … 100 gezählt. Quicksort nimmt hier immer das letzte Element als Trennwert, deshalb ist er bei sortierten und umgekehrt sortierten Listen langsam. Bessere Fassungen wählen den Trennwert anders.',
  hilfe: 'Gelb: zwei Einträge werden verglichen, rot: Einträge werden bewegt. Zurücksetzen mischt neu.',
  Ansicht,
};
export default sim;
