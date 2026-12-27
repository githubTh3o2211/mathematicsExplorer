import { useMemo } from 'react';
import { alsBruch } from '../../mathe/bruch';
import { betaDichte } from '../../mathe/statistik';
import { fmt } from '../../utils/format';
import { Canvas2D, F, schrift, type Ctx } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';
import { fuss, teil, xAchse } from './binomial';

/** Mittlerer Bereich einer Beta(a, b)-Verteilung mit Wahrscheinlichkeit q, links und rechts bleibt gleich viel übrig */
export function betaBereich(a: number, b: number, q = 0.95): [number, number] {
  const n = 4000, F = new Float64Array(n + 1); let alt = betaDichte(0, a, b);
  for (let i = 1; i <= n; i++) { const m = betaDichte((i - 0.5) / n, a, b), v = betaDichte(i / n, a, b); F[i] = F[i - 1] + (alt + 4 * m + v) / (6 * n); alt = v; }
  const stelle = (z: number) => { const i = F.findIndex((v) => v >= z * F[n]); return (i - 1 + (z * F[n] - F[i - 1]) / (F[i] - F[i - 1])) / n; };
  return [stelle((1 - q) / 2), stelle((1 + q) / 2)];
}
const lies = (p: any) => { const a = Number(p.a), b = Number(p.b), t = Number(p.treffer), n = Number(p.nieten); return { a, b, t, n, A: a + t, B: b + n }; };
const bruch = (z: number, n: number) => { const q = alsBruch(z / n, 200); return q ? `${q.text()}${q.istGanz ? '' : ` ${Math.abs(z / n - Number((z / n).toPrecision(3))) < 1e-12 ? '=' : '≈'} ${fmt(z / n)}`}` : `≈ ${fmt(z / n)}`; };

function Ansicht({ p, setze }: SimProps) {
  const { a, b, t, n, A, B } = lies(p), [u, o] = useMemo(() => betaBereich(A, B), [A, B]);
  const vor = (x: number) => betaDichte(x, a, b), nach = (x: number) => betaDichte(x, A, B), daten = t + n ? (x: number) => betaDichte(x, t + 1, n + 1) : null;
  const zeichne = (ctx: Ctx, w: number, h: number) => {
    let top = 1.4; for (let i = 0; i <= 200; i++) top = Math.max(top, vor(i / 200), nach(i / 200), daten?.(i / 200) ?? 0);
    const eng = w < 590, leg: [string, string, string][] = [['Vorwissen', `Beta(${fmt(a)}; ${fmt(b)})`, F.blau], ['Daten allein', `${t} Treffer, ${n} Nieten`, F.leise], ['Ergebnis', `Beta(${fmt(A)}; ${fmt(B)})`, F.gelb]];
    ctx.font = schrift(14, 600); ctx.textAlign = 'left'; let x = 14;
    leg.forEach(([k, v, f], i) => { const s = `${k}: ${v}`, y = eng ? 24 + i * 20 : 28; ctx.fillStyle = f; ctx.fillRect(x, y - 6, 18, 3); ctx.fillText(s, x + 25, y); if (!eng) x += ctx.measureText(s).width + 52; });
    teil(ctx, { x: 18, y: eng ? 84 : 52, w: w - 36, h: h - (eng ? 84 : 52) - 28 - fuss(w) - (eng ? 42 : 0) }, { x: [0, 1], y: [0, top * 1.08] }, (s) => {
      s.flaeche(nach, u, o, 'rgb(245 185 74 / 0.26)');
      if (daten) s.kurve(daten, F.leise, 2, 0, 1, [7, 6]);
      s.kurve(vor, F.blau, 2.6, 0, 1); s.kurve(nach, F.gelb, 3.4, 0, 1);
      const m = A / (A + B); s.strecke(m, 0, m, nach(m), F.gelb, 2, [4, 5]);
      xAchse(s, 'p');
      s.text('95 %', m, 0, F.text, 0, -12, 14, 'center');
    });
  };
  return <>
    <Canvas2D laeuft={false} zeichne={zeichne} beschreibung={`Dichten über der Trefferwahrscheinlichkeit: Vorwissen Beta(${a}, ${b}), Ergebnis Beta(${A}, ${B})`} />
    <div className="zoom" role="group" aria-label="Daten ergänzen"><button type="button" className="knopf klein" disabled={t >= 50} onClick={() => setze({ treffer: t + 1 })}>+ Treffer</button><button type="button" className="knopf klein" disabled={n >= 50} onClick={() => setze({ nieten: n + 1 })}>+ Niete</button></div>
  </>;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'regler', key: 'a', label: 'Vorwissen a', min: 1, max: 20, schritt: 0.5, start: 2 },
    { typ: 'regler', key: 'b', label: 'Vorwissen b', min: 1, max: 20, schritt: 0.5, start: 2 },
    { typ: 'regler', key: 'treffer', label: 'Treffer', min: 0, max: 50, schritt: 1, start: 7 },
    { typ: 'regler', key: 'nieten', label: 'Nieten', min: 0, max: 50, schritt: 1, start: 3 },
  ],
  werte: (p) => { const { a, b, t, n, A, B } = lies(p), [u, o] = betaBereich(A, B); return [{ label: 'Erwartung vorher', wert: bruch(a, a + b) }, { label: 'Trefferquote der Daten', wert: t + n ? bruch(t, t + n) : 'keine Daten' }, { label: 'Erwartung nachher', wert: bruch(A, A + B) }, { label: '95-%-Bereich für p', wert: `≈ [${fmt(u)}; ${fmt(o)}]` }]; },
  modell: 'Annahme: Die Versuche sind unabhängig mit fester, unbekannter Trefferwahrscheinlichkeit p. Beta(1; 1) heißt: vorher ist jedes p gleich plausibel. Der 95-%-Bereich ist numerisch berechnet und hängt vom gewählten Vorwissen ab.',
  hilfe: 'Füge Treffer und Nieten hinzu. Je mehr Daten, desto weniger zählt das Vorwissen.',
  Ansicht,
};
export default sim;
