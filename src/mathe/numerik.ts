/** Numerische Verfahren. Alle Ergebnisse sind Näherungen und werden in der Oberfläche mit ≈ gekennzeichnet. */
export type Fn = (x: number) => number;

export const ableitung = (f: Fn, x: number, h = 1e-4 * Math.max(1, Math.abs(x))) => (8 * (f(x + h) - f(x - h)) - (f(x + 2 * h) - f(x - 2 * h))) / (12 * h);
export const ableitung2 = (f: Fn, x: number, h = 1e-3 * Math.max(1, Math.abs(x))) => (-f(x + 2 * h) + 16 * f(x + h) - 30 * f(x) + 16 * f(x - h) - f(x - 2 * h)) / (12 * h * h);

/** Adaptive Simpson-Regel */
export function integral(f: Fn, a: number, b: number, eps = 1e-10): number {
  if (a === b) return 0;
  const S = (fa: number, fm: number, fb: number, h: number) => (h / 6) * (fa + 4 * fm + fb);
  const rek = (a: number, b: number, fa: number, fm: number, fb: number, ganz: number, eps: number, t: number): number => {
    const m = (a + b) / 2, l = f((a + m) / 2), r = f((m + b) / 2), L = S(fa, l, fm, m - a), R = S(fm, r, fb, b - m), d = L + R - ganz;
    return t <= 0 || Math.abs(d) <= 15 * eps ? L + R + d / 15 : rek(a, m, fa, l, fm, L, eps / 2, t - 1) + rek(m, b, fm, r, fb, R, eps / 2, t - 1);
  };
  let s = 0;
  const N = 8;
  for (let i = 0; i < N; i++) {
    const u = a + ((b - a) * i) / N, o = a + ((b - a) * (i + 1)) / N, fa = f(u), fm = f((u + o) / 2), fb = f(o);
    s += rek(u, o, fa, fm, fb, S(fa, fm, fb, o - u), eps / N, 18);
  }
  return s;
}
export type Regel = 'links' | 'rechts' | 'mitte' | 'trapez' | 'simpson';
/** Summenregel mit n gleich breiten Streifen. Simpson nutzt je Streifen auch die Mitte. */
export function summenregel(f: Fn, a: number, b: number, n: number, r: Regel): number {
  const h = (b - a) / n;
  let s = 0;
  for (let i = 0; i < n; i++) {
    const l = a + i * h, o = l + h, m = l + h / 2;
    s += r === 'links' ? f(l) : r === 'rechts' ? f(o) : r === 'mitte' ? f(m) : r === 'trapez' ? (f(l) + f(o)) / 2 : (f(l) + 4 * f(m) + f(o)) / 6;
  }
  return s * h;
}
export function halbiere(f: Fn, a: number, b: number, schritte = 100): number {
  let fa = f(a);
  if (fa === 0) return a;
  for (let i = 0; i < schritte; i++) {
    const m = (a + b) / 2, fm = f(m);
    if (fm === 0 || m === a || m === b) return m;
    if (fa * fm < 0) b = m; else { a = m; fa = fm; }
  }
  return (a + b) / 2;
}
/** Rundet auf einen glatten Wert, wenn er so gut wie getroffen ist */
const glatt = (x: number, tol = 1e-7) => { const r = Math.round(x * 1e6) / 1e6; return Math.abs(x - r) < tol ? (r === 0 ? 0 : r) : x; };

/** Nullstellen in [a, b]: Vorzeichenwechsel und Berührstellen. Polstellen werden aussortiert. */
export function nullstellen(f: Fn, a: number, b: number, n = 1200): number[] {
  const out: number[] = [], h = (b - a) / n;
  const dazu = (x: number) => { if (x >= a - 1e-9 && x <= b + 1e-9 && !out.some((o) => Math.abs(o - x) < Math.max(1e-6, h * 1e-3))) out.push(Math.abs(x) < 1e-12 ? 0 : x); };
  let gross = 0;
  for (let i = 0; i <= 40; i++) { const y = Math.abs(f(a + ((b - a) * i) / 40)); if (Number.isFinite(y)) gross = Math.max(gross, Math.min(y, 1e6)); }
  let x0 = a, y0 = f(a), vor = NaN;
  if (y0 === 0) dazu(a);
  for (let i = 1; i <= n; i++) {
    const x = a + i * h, y = f(x);
    if (y === 0) dazu(x);
    else if (y0 * y < 0) {
      const r = halbiere(f, x0, x), w = Math.abs(f(r));
      if (w <= Math.min(Math.abs(y0), Math.abs(y)) + 1e-9 && w < 1e-4 * Math.max(1, gross)) dazu(r);
    } else if (Number.isFinite(vor) && Math.abs(y0) < Math.abs(vor) && Math.abs(y0) <= Math.abs(y) && Math.abs(y0) < 0.02 * Math.max(gross, 1e-9)) {
      // Mögliche Berührstelle: Minimum von |f| mit goldenem Schnitt eingrenzen
      let u = x - 2 * h, o = x;
      const g = (Math.sqrt(5) - 1) / 2;
      for (let k = 0; k < 80; k++) { const p = o - g * (o - u), q = u + g * (o - u); if (Math.abs(f(p)) < Math.abs(f(q))) o = q; else u = p; }
      const m = (u + o) / 2;
      if (Math.abs(f(m)) < 1e-10 * Math.max(1, gross)) dazu(glatt(m));
    }
    vor = y0; x0 = x; y0 = y;
  }
  return out.sort((p, q) => p - q);
}
/** Lokale Extremstellen in (a, b), eingegrenzt mit goldenem Schnitt */
export function extremstellen(f: Fn, a: number, b: number, n = 900): { x: number; art: 'max' | 'min' }[] {
  const out: { x: number; art: 'max' | 'min' }[] = [], h = (b - a) / n, g = (Math.sqrt(5) - 1) / 2;
  let y0 = f(a), y1 = f(a + h);
  for (let i = 2; i <= n; i++) {
    const y2 = f(a + i * h), v = y1 > y0 && y1 >= y2 ? 1 : y1 < y0 && y1 <= y2 ? -1 : 0;
    if (v && [y0, y1, y2].every(Number.isFinite)) {
      let u = a + (i - 2) * h, o = a + i * h;
      for (let k = 0; k < 60; k++) { const p = o - g * (o - u), q = u + g * (o - u); if (v * f(p) > v * f(q)) o = q; else u = p; }
      const x = glatt((u + o) / 2, 2e-7);
      // Sprünge und Polstellen sind keine Extremstellen
      if (Math.abs(f(x - h / 50) - f(x + h / 50)) <= Math.abs(y1 - y0) + Math.abs(y1 - y2) + 1e-12 && Math.abs(f(x)) < 1e7) out.push({ x, art: v > 0 ? 'max' : 'min' });
    }
    y0 = y1; y1 = y2;
  }
  return out;
}

export interface NewtonSchritt { x: number; y: number; a?: number; b?: number }
export function newton(f: Fn, x: number, n: number): NewtonSchritt[] {
  const r: NewtonSchritt[] = [{ x, y: f(x) }];
  for (let i = 0; i < n; i++) { x -= f(x) / ableitung(f, x); if (!Number.isFinite(x)) break; r.push({ x, y: f(x) }); }
  return r;
}
export function sekanten(f: Fn, a: number, b: number, n: number): NewtonSchritt[] {
  const r: NewtonSchritt[] = [{ x: a, y: f(a) }, { x: b, y: f(b) }];
  for (let i = 0; i < n; i++) { const [p, q] = r.slice(-2); if (q.y === p.y) break; const x = q.x - (q.y * (q.x - p.x)) / (q.y - p.y); r.push({ x, y: f(x) }); }
  return r;
}
export function bisektion(f: Fn, a: number, b: number, n: number): NewtonSchritt[] {
  const r: NewtonSchritt[] = [];
  for (let i = 0; i <= n; i++) { const m = (a + b) / 2; r.push({ x: m, y: f(m), a, b }); if (f(a) * f(m) <= 0) b = m; else a = m; }
  return r;
}

export type Rechte = (t: number, y: number[]) => number[];
export type DglVerfahren = 'euler' | 'heun' | 'rk4';
/** Ein Schritt eines Einschrittverfahrens für y' = f(t, y) */
export function dglSchritt(f: Rechte, t: number, y: number[], h: number, v: DglVerfahren): number[] {
  const p = (a: number[], b: number[], k: number) => a.map((x, i) => x + k * b[i]), k1 = f(t, y);
  if (v === 'euler') return p(y, k1, h);
  if (v === 'heun') { const k2 = f(t + h, p(y, k1, h)); return y.map((x, i) => x + (h / 2) * (k1[i] + k2[i])); }
  const k2 = f(t + h / 2, p(y, k1, h / 2)), k3 = f(t + h / 2, p(y, k2, h / 2)), k4 = f(t + h, p(y, k3, h));
  return y.map((x, i) => x + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
}
export function loeseDgl(f: Rechte, t0: number, y0: number[], h: number, n: number, v: DglVerfahren = 'rk4'): { t: number; y: number[] }[] {
  const r = [{ t: t0, y: y0 }];
  for (let i = 0; i < n; i++) {
    const a = r[r.length - 1], y = dglSchritt(f, a.t, a.y, h, v);
    if (!y.every((x) => Number.isFinite(x) && Math.abs(x) < 1e9)) break;
    r.push({ t: t0 + (i + 1) * h, y });
  }
  return r;
}
/** Lineares Gleichungssystem mit Zeilentausch (Gleitkomma). null bei singulärer Matrix */
export function loeseLGS(A: number[][], b: number[]): number[] | null {
  const n = b.length, M = A.map((z, i) => [...z, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
    if (Math.abs(M[p][i]) < 1e-13) return null;
    [M[i], M[p]] = [M[p], M[i]];
    for (let k = i + 1; k < n; k++) { const q = M[k][i] / M[i][i]; for (let j = i; j <= n; j++) M[k][j] -= q * M[i][j]; }
  }
  const x: number[] = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; }
  return x;
}
/** Newton-Interpolation: liefert das Polynom als Funktion */
export function interpoliere(xs: number[], ys: number[]): Fn {
  const c = [...ys], n = xs.length;
  for (let j = 1; j < n; j++) for (let i = n - 1; i >= j; i--) c[i] = (c[i] - c[i - 1]) / (xs[i] - xs[i - j]);
  return (x) => { let r = c[n - 1]; for (let i = n - 2; i >= 0; i--) r = r * (x - xs[i]) + c[i]; return r; };
}
/** Natürlicher kubischer Spline durch aufsteigend sortierte Punkte */
export function spline(xs: number[], ys: number[]): Fn {
  const n = xs.length - 1;
  if (n < 1) return () => ys[0] ?? NaN;
  const h = xs.slice(1).map((x, i) => x - xs[i]), M: number[] = Array(n + 1).fill(0);
  if (n > 1) {
    const A = Array.from({ length: n - 1 }, (_, i) => Array.from({ length: n - 1 }, (_, j) => (i === j ? 2 * (h[i] + h[i + 1]) : j === i - 1 ? h[i] : j === i + 1 ? h[i + 1] : 0)));
    const m = loeseLGS(A, Array.from({ length: n - 1 }, (_, i) => 6 * ((ys[i + 2] - ys[i + 1]) / h[i + 1] - (ys[i + 1] - ys[i]) / h[i])));
    m?.forEach((v, i) => { M[i + 1] = v; });
  }
  return (x) => {
    let i = 0;
    while (i < n - 1 && x > xs[i + 1]) i++;
    const a = xs[i + 1] - x, b = x - xs[i];
    return (M[i] * a ** 3 + M[i + 1] * b ** 3) / (6 * h[i]) + (ys[i] / h[i] - (M[i] * h[i]) / 6) * a + (ys[i + 1] / h[i] - (M[i + 1] * h[i]) / 6) * b;
  };
}
