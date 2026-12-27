import { gamma } from './ausdruck';
import { integral } from './numerik';

export const summe = (x: number[]) => x.reduce((s, v) => s + v, 0);
export const mittelwert = (x: number[]) => summe(x) / x.length;
export const sortiert = (x: number[]) => [...x].sort((a, b) => a - b);
/** p-Quantil mit linearer Interpolation zwischen den Rangplätzen (p zwischen 0 und 1) */
export const quantil = (x: number[], p: number) => { const s = sortiert(x), h = (s.length - 1) * p, i = Math.floor(h); return s[i] + (h - i) * ((s[i + 1] ?? s[i]) - s[i]); };
export const median = (x: number[]) => quantil(x, 0.5);
/** Alle Werte mit der größten Häufigkeit. Leer, wenn jeder Wert gleich oft vorkommt und es mehrere gibt */
export function modalwerte(x: number[]): number[] { const h = haeufigkeiten(x), m = Math.max(...h.values()); const r = [...h].filter(([, k]) => k === m).map(([v]) => v); return r.length === h.size && h.size > 1 ? [] : r.sort((a, b) => a - b); }
export const haeufigkeiten = (x: number[]) => { const m = new Map<number, number>(); for (const v of x) m.set(v, (m.get(v) ?? 0) + 1); return m; };
export const spannweite = (x: number[]) => Math.max(...x) - Math.min(...x);
/** Varianz. `stichprobe` teilt durch n − 1 (erwartungstreue Schätzung), sonst durch n */
export const varianz = (x: number[], stichprobe = false) => { const m = mittelwert(x); return summe(x.map((v) => (v - m) ** 2)) / (x.length - (stichprobe ? 1 : 0)); };
export const standardabweichung = (x: number[], stichprobe = false) => Math.sqrt(varianz(x, stichprobe));

/** ln Γ(x) nach Lanczos, auch für große Argumente */
export function lnGamma(x: number): number {
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lnGamma(1 - x);
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5], t = x + 5.5;
  let s = 1.000000000190015;
  c.forEach((v, i) => { s += v / (x + 1 + i); });
  return (x + 0.5) * Math.log(t) - t + Math.log((2.5066282746310005 * s) / x);
}
/** Binomialkoeffizient, exakt bis 2^53 */
export function binom(n: number, k: number): number { if (k < 0 || k > n) return 0; k = Math.min(k, n - k); let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r < 9e15 ? Math.round(r) : r; }
export function binomialP(n: number, p: number, k: number): number {
  if (k < 0 || k > n || !Number.isInteger(k)) return 0;
  if (p <= 0) return k === 0 ? 1 : 0;
  if (p >= 1) return k === n ? 1 : 0;
  return n <= 60 ? binom(n, k) * p ** k * (1 - p) ** (n - k) : Math.exp(lnGamma(n + 1) - lnGamma(k + 1) - lnGamma(n - k + 1) + k * Math.log(p) + (n - k) * Math.log1p(-p));
}
/** P(X ≤ k) */
export const binomialF = (n: number, p: number, k: number) => { let s = 0; for (let i = 0; i <= Math.min(n, Math.floor(k)); i++) s += binomialP(n, p, i); return Math.min(1, s); };
export const poissonP = (l: number, k: number) => Math.exp(-l + k * Math.log(l) - lnGamma(k + 1));

export const dichte = (x: number, mu = 0, s = 1) => Math.exp(-0.5 * ((x - mu) / s) ** 2) / (s * Math.sqrt(2 * Math.PI));
/** Fehlerfunktion über Reihe und Kettenbruch, relative Genauigkeit etwa 1e−12 */
export function erf(x: number): number {
  const a = Math.abs(x);
  if (a > 6) return Math.sign(x);
  if (a < 2.5) { let t = a, s = a; for (let n = 1; n < 100; n++) { t *= (-a * a) / n; const d = t / (2 * n + 1); s += d; if (Math.abs(d) < 1e-17 * s) break; } return (Math.sign(x) * 2 * s) / Math.sqrt(Math.PI); }
  let c = 0;
  for (let k = 60; k > 0; k--) c = k / 2 / (a + c);
  return Math.sign(x) * (1 - Math.exp(-a * a) / (Math.sqrt(Math.PI) * (a + c)));
}
/** Verteilungsfunktion der Normalverteilung */
export const normalF = (x: number, mu = 0, s = 1) => 0.5 * (1 + erf((x - mu) / (s * Math.SQRT2)));
const umkehr = (F: (x: number) => number, p: number) => { let a = -60, b = 60; for (let i = 0; i < 90; i++) { const m = (a + b) / 2; if (F(m) < p) a = m; else b = m; } return (a + b) / 2; };
export const normalQuantil = (p: number, mu = 0, s = 1) => mu + s * umkehr((x) => normalF(x), p);
export const tDichte = (x: number, v: number) => (Math.exp(lnGamma((v + 1) / 2) - lnGamma(v / 2)) / Math.sqrt(v * Math.PI)) * (1 + (x * x) / v) ** (-(v + 1) / 2);
export const tF = (x: number, v: number) => { const a = 0.5 + integral((t) => tDichte(t, v), 0, Math.min(Math.abs(x), 60), 1e-9); return x >= 0 ? a : 1 - a; };
export function tQuantil(p: number, v: number): number { let a = -60, b = 60; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (tF(m, v) < p) a = m; else b = m; } return (a + b) / 2; }
export const betaDichte = (x: number, a: number, b: number) => (x <= 0 || x >= 1 ? (x === 0 && a === 1) || (x === 1 && b === 1) ? (a === 1 ? b : a) : 0 : Math.exp(lnGamma(a + b) - lnGamma(a) - lnGamma(b) + (a - 1) * Math.log(x) + (b - 1) * Math.log1p(-x)));
export { gamma };

/** Ausgleichsgerade nach der Methode der kleinsten Quadrate */
export function regression(x: number[], y: number[]): { m: number; b: number; r: number } {
  const mx = mittelwert(x), my = mittelwert(y), sxy = summe(x.map((v, i) => (v - mx) * (y[i] - my))), sxx = summe(x.map((v) => (v - mx) ** 2)), syy = summe(y.map((v) => (v - my) ** 2)), m = sxx ? sxy / sxx : NaN;
  return { m, b: my - m * mx, r: sxx && syy ? sxy / Math.sqrt(sxx * syy) : NaN };
}
/** Pseudozufallszahlen mit Startwert (mulberry32). Gleicher Startwert, gleiche Folge */
export function zufall(saat: number): () => number {
  let a = saat >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Standardnormalverteilte Zufallszahl nach Box und Muller */
export const normalZufall = (r: () => number = Math.random) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
