import { useMemo } from 'react';
import { binomialP } from '../../mathe/statistik';
import { fmt } from '../../utils/format';
import { Canvas2D, F, schrift, type Ctx } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';
import { fuss, teil, useGriffe, xAchse } from './binomial';

type Seite = 'rechts' | 'links' | 'zweiseitig';
export interface Test { /** abgelehnt wird bei X ≤ links oder X ≥ rechts; −1 und n + 1 heißen: diese Seite lehnt nie ab */ links: number; rechts: number; /** tatsächliche Wahrscheinlichkeit für den Fehler 1. Art bei p₀ */ fehler1: number; /** Wahrscheinlichkeit für den Fehler 2. Art bei p₁, null falls p₁ zur Nullhypothese gehört */ fehler2: number | null; P0: number[]; P1: number[] }
/** Exakter Binomialtest. Zweiseitig bekommt jede Seite höchstens α/2. */
export function binomialtest(n: number, p0: number, p1: number, alpha: number, seite: Seite): Test {
  const P = (p: number) => Array.from({ length: n + 1 }, (_, k) => binomialP(n, p, k)), P0 = P(p0), P1 = P(p1), a = seite === 'zweiseitig' ? alpha / 2 : alpha, eps = 1e-12;
  let links = -1, rechts = n + 1, s = 0, t = 0;
  if (seite !== 'rechts') while (links < n && s + P0[links + 1] <= a + eps) s += P0[++links];
  if (seite !== 'links') while (rechts > 0 && t + P0[rechts - 1] <= a + eps) t += P0[--rechts];
  const inH0 = seite === 'rechts' ? p1 <= p0 : seite === 'links' ? p1 >= p0 : p1 === p0;
  return { links, rechts, fehler1: s + t, fehler2: inH0 ? null : P1.reduce((q, v, k) => q + (k > links && k < rechts ? v : 0), 0), P0, P1 };
}
const lies = (p: any) => binomialtest(Number(p.n), Number(p.p0), Number(p.p1), Number(p.alpha), p.seite);
const prozent = (v: number) => (v === 0 ? '0 %' : v > 0 && v < 1e-6 ? '< 0,0001 %' : `≈ ${fmt(v * 100, 4)} %`);
const h0 = (p: any) => `p ${p.seite === 'rechts' ? '≤' : p.seite === 'links' ? '≥' : '='} ${fmt(Number(p.p0))}`;
const regel = (t: Test, n: number) => [t.links >= 0 ? (t.links ? `X ≤ ${t.links}` : 'X = 0') : '', t.rechts <= n ? (t.rechts < n ? `X ≥ ${t.rechts}` : `X = ${n}`) : ''].filter(Boolean).join(' oder ') || 'nie';

function Ansicht({ p, setze }: SimProps) {
  const n = Number(p.n), p0 = Number(p.p0), p1 = Number(p.p1), t = useMemo(() => lies(p), [n, p0, p1, p.alpha, p.seite]);
  const g = useGriffe((id, x) => setze({ [id]: Math.max(0.05, Math.min(0.95, Math.round((x / n) * 100) / 100)) }));
  const [u, o] = useMemo(() => { let a = 0, b = n; const winzig = (k: number) => t.P0[k] < 4e-5 && t.P1[k] < 4e-5; while (a < b && winzig(a)) a++; while (b > a && winzig(b)) b--; return [Math.max(0, a - 1), Math.min(n, b + 1)]; }, [t, n]);
  const zeichne = (ctx: Ctx, w: number, h: number) => {
    g.neu(); const unten = h - fuss(w) - 24, eng = w < 590, ho = (unten - 84) / 2 - 38, rand = eng ? 12 : 20, ab = (k: number) => k <= t.links || k >= t.rechts;
    ctx.textAlign = 'left'; ctx.font = schrift(eng ? 15 : 17, 640); ctx.fillStyle = F.text; ctx.fillText(`H₀: ${h0(p)}. ${regel(t, n) === 'nie' ? 'Dieser Test lehnt nie ab.' : `Ablehnen bei ${regel(t, n)}.`}`, 14, 28);
    const panel = (y: number, P: number[], id: 'p0' | 'p1', titel: string, unter: string, farbe: string, rot: (k: number) => boolean, rotF: string) => teil(ctx, { x: rand, y, w: w - 2 * rand, h: ho }, { x: [u - 0.7, o + 0.7], y: [0, Math.max(...P) * 1.12] }, (s) => {
      if (t.links >= u) { ctx.fillStyle = 'rgb(242 132 108 / 0.13)'; ctx.fillRect(0, -8, s.X(t.links + 0.5), s.h + 8); }
      if (t.rechts <= o) { ctx.fillStyle = 'rgb(242 132 108 / 0.13)'; ctx.fillRect(s.X(t.rechts - 0.5), -8, s.w - s.X(t.rechts - 0.5), s.h + 8); }
      ctx.font = schrift(13, 600); ctx.fillStyle = F.rot; ctx.textAlign = 'center'; const bl = s.X(t.links + 0.5), br = s.w - s.X(t.rechts - 0.5);
      if (t.links >= u && bl > 64) ctx.fillText('ablehnen', bl / 2, 10); if (t.rechts <= o && br > 64) ctx.fillText('ablehnen', s.w - br / 2, 10);
      const b = Math.max(1, s.ex * 0.82);
      for (let k = u; k <= o; k++) { ctx.fillStyle = rot(k) ? rotF : farbe; const Y = s.Y(P[k]); ctx.fillRect(s.X(k) - b / 2, Y, b, s.h - Y); }
      s.strecke(id === 'p0' ? n * p0 : n * p1, 0, id === 'p0' ? n * p0 : n * p1, s.feld.y[1], F.leise, 1.5, [5, 5]);
      xAchse(s, id === 'p1' ? 'Treffer X' : '', true); g.griff(s, id, n * (id === 'p0' ? p0 : p1), 0, id === 'p0' ? F.blau : F.gruen, 6);
      ctx.textAlign = 'left'; ctx.font = schrift(14, 640); ctx.fillStyle = id === 'p0' ? F.blau : F.gruen; ctx.fillText(titel, 0, -16); const tb = ctx.measureText(titel).width;
      ctx.fillStyle = rotF; if (eng) { ctx.textAlign = 'right'; ctx.font = schrift(13, 620); ctx.fillText(unter, s.w, -16); } else ctx.fillText(unter, tb + 22, -16);
    });
    panel(78, t.P0, 'p0', `Wenn p = ${fmt(p0)}`, `${eng ? '1. Art' : 'Fehler 1. Art'} ${prozent(t.fehler1)}`, '#3f7f99', ab, F.rot);
    panel(78 + ho + 64, t.P1, 'p1', `Wenn p = ${fmt(p1)}`, t.fehler2 === null ? (eng ? 'H₀ stimmt' : 'H₀ stimmt hier, kein Fehler 2. Art möglich') : `${eng ? '2. Art' : 'Fehler 2. Art'} ${prozent(t.fehler2)}`, '#4d8049', (k) => t.fehler2 !== null && !ab(k), F.violett);
  };
  return <Canvas2D laeuft={false} zeichne={zeichne} onZeiger={g.onZeiger} beschreibung={`Zwei Binomialverteilungen übereinander, für p = ${fmt(p0)} und p = ${fmt(p1)}. Der Ablehnungsbereich ist rot hinterlegt.`} />;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'seite', label: 'Test', start: 'rechts', optionen: [{ wert: 'rechts', label: 'Rechtsseitig (H₁: p > p₀)' }, { wert: 'links', label: 'Linksseitig (H₁: p < p₀)' }, { wert: 'zweiseitig', label: 'Zweiseitig (H₁: p ≠ p₀)' }] },
    { typ: 'regler', key: 'n', label: 'Stichprobenumfang n', min: 10, max: 200, schritt: 1, start: 50 },
    { typ: 'regler', key: 'p0', label: 'p₀ aus der Nullhypothese', min: 0.05, max: 0.95, schritt: 0.01, start: 0.5 },
    { typ: 'regler', key: 'p1', label: 'p₁, tatsächlicher Wert', min: 0.05, max: 0.95, schritt: 0.01, start: 0.65 },
    { typ: 'regler', key: 'alpha', label: 'Signifikanzniveau α', min: 0.01, max: 0.2, schritt: 0.005, start: 0.05, zeige: (v) => `${fmt(v * 100)} %` },
  ],
  werte: (p) => { const t = lies(p); return [{ label: 'Nullhypothese H₀', wert: h0(p) }, { label: 'H₀ ablehnen', wert: regel(t, Number(p.n)) }, { label: `Fehler 1. Art bei p = ${fmt(Number(p.p0))}`, wert: prozent(t.fehler1) }, { label: `Fehler 2. Art bei p = ${fmt(Number(p.p1))}`, wert: t.fehler2 === null ? 'nicht möglich' : prozent(t.fehler2) }, { label: 'Trennschärfe 1 − β', wert: t.fehler2 === null ? '–' : prozent(1 - t.fehler2) }]; },
  modell: 'Die Fehler sind aus der Binomialverteilung summiert, ohne Näherung durch die Normalverteilung, und nur in der Anzeige gerundet. Weil X ganzzahlig ist, bleibt der Fehler 1. Art meist unter α. Zweiseitig bekommt jede Seite höchstens α/2.',
  hilfe: 'Ziehe an den Griffen auf den Achsen: blau für p₀, grün für p₁. Rot: fälschlich abgelehnt, violett: fälschlich beibehalten.',
  Ansicht,
};
export default sim;
