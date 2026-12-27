import { useEffect, useMemo, useRef } from 'react';
import { mod } from '../../mathe/zahlen';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import type { Messwert, SimDefinition, SimProps } from '../types';

export type Signal = 'rechteck' | 'saegezahn' | 'dreieck' | 'puls';
const PI = Math.PI;
/** 2π-periodische Signale, an Sprungstellen der Mittelwert. `quadrat` ist das Mittel von f² über eine Periode. */
export const SIGNALE: Record<Signal, { f: (x: number) => number; a0: number; a: (k: number) => number; b: (k: number) => number; quadrat: number; spruenge: number[]; oben: number }> = {
  rechteck: { f: (x) => Math.sign(Math.sin(x)), a0: 0, a: () => 0, b: (k) => (k % 2 ? 4 / (PI * k) : 0), quadrat: 1, spruenge: [0, PI], oben: 1 },
  saegezahn: { f: (x) => { const t = mod(x + PI, 2 * PI) - PI; return t === -PI ? 0 : t / PI; }, a0: 0, a: () => 0, b: (k) => ((k % 2 ? 1 : -1) * 2) / (PI * k), quadrat: 1 / 3, spruenge: [PI], oben: 1 },
  dreieck: { f: (x) => 1 - (2 * Math.abs(mod(x + PI, 2 * PI) - PI)) / PI, a0: 0, a: (k) => (k % 2 ? 8 / (PI * PI * k * k) : 0), b: () => 0, quadrat: 1 / 3, spruenge: [], oben: 1 },
  puls: { f: (x) => { const t = Math.abs(mod(x + PI, 2 * PI) - PI); return t < PI / 4 ? 1 : t === PI / 4 ? 0.5 : 0; }, a0: 0.25, a: (k) => (2 * Math.sin((k * PI) / 4)) / (PI * k), b: () => 0, quadrat: 0.25, spruenge: [PI / 4, (7 * PI) / 4], oben: 1 },
};
export const teilsumme = (s: Signal, n: number) => { const q = SIGNALE[s], k = Array.from({ length: n }, (_, i) => [i + 1, q.a(i + 1), q.b(i + 1)]).filter(([, a, b]) => Math.abs(a) + Math.abs(b) > 1e-12); return (x: number) => k.reduce((r, [j, a, b]) => r + a * Math.cos(j * x) + b * Math.sin(j * x), q.a0); };

const FELDER: Record<string, Feld> = { summe: { x: [-1.15 * PI, 2.3 * PI], y: [-1.75, 1.75] }, zeiger: { x: [-3.6, 6.6], y: [-2.3, 2.3] }, spektrum: { x: [-1.4, 61.5], y: [-0.32, 1.5] } };

function Ansicht({ p, laeuft, neustart, melde }: SimProps) {
  const art = p.signal as Signal, q = SIGNALE[art], n = Math.round(p.n), S = useMemo(() => teilsumme(art, n), [art, n]), t = useRef(0);
  useEffect(() => { t.current = 0; }, [neustart]);
  const messung = useMemo<Messwert[]>(() => {
    let max = -9; for (let i = 0; i <= 8000; i++) max = Math.max(max, S((2 * PI * i) / 8000));
    let rest = q.quadrat - q.a0 ** 2, glieder = 0; for (let k = 1; k <= n; k++) { const c = q.a(k) ** 2 + q.b(k) ** 2; rest -= c / 2; if (c > 1e-20) glieder++; }
    return [{ label: 'Schwingungen in der Summe', wert: String(glieder) }, { label: 'Größter Wert der Summe', wert: `≈ ${fmt(max, 4)}` }, { label: 'Überschwingen über 1', wert: max > 1 + 1e-9 ? `≈ ${fmt((max - 1) * 100, 3)} %` : 'keines' }, { label: 'Mittlerer quadratischer Fehler', wert: `≈ ${fmt(Math.max(0, rest), 3)}` }];
  }, [S, n, q]);
  const spektrum = Math.max(12, Math.min(61, n + 6)), feld = useMemo<Feld>(() => (p.ansicht === 'spektrum' ? { x: [-1.2, spektrum + 0.5], y: FELDER.spektrum.y } : FELDER[p.ansicht]), [p.ansicht, spektrum]);
  const zeichne = (s: Stift, dt: number) => {
    t.current += dt * 0.9; const T = t.current; melde(messung);
    if (p.ansicht === 'spektrum') {
      s.achsen({ x: 'Frequenz k', y: 'Amplitude' });
      const b = Math.max(2, Math.min(16, s.ex * 0.55));
      for (let k = 0; k <= spektrum; k++) { const c = k ? Math.hypot(q.a(k), q.b(k)) : Math.abs(q.a0); if (c > 1e-12) { const d = b / 2 / s.ex; s.vieleck([[k - d, 0], [k - d, c], [k + d, c], [k + d, 0]], k <= n ? F.gelb : 'rgb(169 192 194 / 0.45)'); } else if (k <= n && k) s.punkt(k, 0, F.leise, 2.5); }
      if (n < spektrum) { s.strecke(n + 0.5, 0, n + 0.5, 1.35, F.leise, 1.4, [5, 5]); s.text('noch nicht in der Summe', n + 0.5, 1.35, F.leise, 8, 6, 13.5); }
      return;
    }
    if (p.ansicht === 'zeiger') {
      const cx = -1.9; let x = cx, y = q.a0;
      s.strecke(0, s.feld.y[0], 0, s.feld.y[1], F.linie, 1.5); s.strecke(s.feld.x[0], 0, s.feld.x[1], 0, F.linie, 1.5);
      for (const v of [-1, 1]) { s.strecke(0, v, s.feld.x[1], v, F.linie, 1, [4, 6]); s.text(fmt(v), 0, v, F.leise, -8, 5, 13, 'right'); }
      if (art === 'puls') s.punkt(cx, q.a0, F.leise, 3);
      const kette: [number, number][] = [[x, y]];
      for (let k = 1; k <= n; k++) {
        const a = q.a(k), b = q.b(k), r = Math.hypot(a, b); if (r < 1e-12) continue;
        if (r * s.ex > 1.5) s.kreis(x, y, r, undefined, k === 1 ? 'rgb(127 208 230 / 0.65)' : 'rgb(127 208 230 / 0.35)', 1.3);
        const w = k * T + Math.atan2(a, b); x += r * Math.cos(w); y += r * Math.sin(w); kette.push([x, y]);
      }
      s.zug(kette, F.blau, 2.4); for (const [u, v] of kette.slice(0, 12)) s.punkt(u, v, F.blau, 2.6);
      s.kurve((u) => q.f(T - u), 'rgb(169 192 194 / 0.6)', 1.6, 0); s.kurve((u) => S(T - u), F.gelb, 3, 0);
      s.strecke(x, y, 0, y, F.text, 1.4, [5, 5]); s.punkt(x, y, F.gelb, 6); s.punkt(0, y, F.gelb, 6);
      return;
    }
    s.achsen({ x: 'x', y: 'y', pi: true });
    for (let k = 1, gezeigt = 0; k <= n && gezeigt < 8; k++) { const a = q.a(k), b = q.b(k); if (Math.abs(a) + Math.abs(b) < 1e-12) continue; gezeigt++; s.kurve((x) => a * Math.cos(k * x) + b * Math.sin(k * x), 'rgb(127 208 230 / 0.35)', 1.3); }
    s.kurve(q.f, F.leise, 2.2); s.kurve(S, F.gelb, 3);
    const x = mod(T, 2 * PI); s.strecke(x, 0, x, S(x), F.text, 1.4, [4, 4]); s.punkt(x, S(x), F.text, 5.5);
  };
  return <Ebene feld={feld} gleich={p.ansicht === 'zeiger'} zeichne={zeichne} laeuft={laeuft} beschreibung={`Fourier-Darstellung eines periodischen Signals mit Schwingungen bis zur Frequenz ${n}`} />;
}

const sim: SimDefinition = {
  params: [
    { typ: 'auswahl', key: 'signal', label: 'Signal', start: 'rechteck', optionen: [{ wert: 'rechteck', label: 'Rechteck' }, { wert: 'saegezahn', label: 'Sägezahn' }, { wert: 'dreieck', label: 'Dreieck' }, { wert: 'puls', label: 'Kurze Pulse' }] },
    { typ: 'regler', key: 'n', label: 'Höchste Frequenz n', min: 1, max: 60, schritt: 1, start: 5 },
    { typ: 'auswahl', key: 'ansicht', label: 'Ansicht', start: 'summe', optionen: [{ wert: 'summe', label: 'Summe der Schwingungen' }, { wert: 'zeiger', label: 'Umlaufende Zeiger' }, { wert: 'spektrum', label: 'Spektrum' }] },
  ],
  modell: 'Alle Signale haben die Periode 2π. Bei Rechteck und Dreieck fehlen die geraden Frequenzen, sie haben die Amplitude 0. An Sprungstellen bleibt für jedes n ein Überschwingen von etwa 9 % der Sprunghöhe (Gibbs-Phänomen), es rückt nur näher an den Sprung.',
  hilfe: 'Erhöhe n und beobachte, wie die gelbe Summe das graue Signal annähert. Blau sind die einzelnen Schwingungen.',
  Ansicht,
};
export default sim;
