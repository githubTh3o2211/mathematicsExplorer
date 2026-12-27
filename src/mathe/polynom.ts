import { type A, entwickle, enthaelt, hoch, mal, plus, s, z } from './ausdruck';
import { Bruch, EINS, NULL, br, ggT } from './bruch';

/** Polynom als Liste exakter Koeffizienten, niedrigster Grad zuerst. Das Nullpolynom ist []. */
export type Poly = Bruch[];
export const kuerze = (p: Poly): Poly => { let n = p.length; while (n && p[n - 1].istNull) n--; return p.slice(0, n); };
export const grad = (p: Poly) => p.length - 1;
export const pPlus = (a: Poly, b: Poly): Poly => kuerze(Array.from({ length: Math.max(a.length, b.length) }, (_, i) => (a[i] ?? NULL).plus(b[i] ?? NULL)));
export const pSkal = (a: Poly, k: Bruch): Poly => kuerze(a.map((c) => c.mal(k)));
export const pMinus = (a: Poly, b: Poly) => pPlus(a, pSkal(b, br(-1)));
export const pMal = (a: Poly, b: Poly): Poly => { if (!a.length || !b.length) return []; const r: Bruch[] = Array(a.length + b.length - 1).fill(NULL); a.forEach((x, i) => b.forEach((y, j) => { r[i + j] = r[i + j].plus(x.mal(y)); })); return kuerze(r); };
export const pWert = (p: Poly, x: Bruch) => p.reduceRight((r, c) => r.mal(x).plus(c), NULL);
export const pZahl = (p: Poly, x: number) => p.reduceRight((r, c) => r * x + c.wert(), 0);
export const pAbleitung = (p: Poly): Poly => kuerze(p.slice(1).map((c, i) => c.mal(br(i + 1))));
/** Polynomdivision mit Rest: a = q·b + r */
export function pDurch(a: Poly, b: Poly): [Poly, Poly] {
  if (!b.length) throw new Error('Durch null kann man nicht teilen.');
  let r = [...a]; const q: Bruch[] = Array(Math.max(0, a.length - b.length + 1)).fill(NULL);
  while (r.length >= b.length) { const k = r[r.length - 1].durch(b[b.length - 1]), d = r.length - b.length; q[d] = k; r = kuerze(r.map((c, i) => (i >= d ? c.minus(b[i - d].mal(k)) : c)).slice(0, -1)); }
  return [kuerze(q), r];
}
export const pNormiert = (p: Poly) => (p.length ? pSkal(p, EINS.durch(p[p.length - 1])) : p);
export function pGgT(a: Poly, b: Poly): Poly { while (b.length) [a, b] = [b, pDurch(a, b)[1]]; return pNormiert(a); }
export const alsAusdruck = (p: Poly, x = 'x'): A => { const t = p.map((c, i): A | null => (c.istNull ? null : i === 0 ? z(c) : c.istEins ? (i === 1 ? s(x) : hoch(s(x), i)) : mal(z(c), i === 1 ? s(x) : hoch(s(x), i)))).filter((k): k is A => !!k).reverse(); return t.length ? plus(...t) : z(0); };

/** Ausdruck als Bruch zweier Polynome in x, falls möglich. Nicht gekürzt. */
export function rational(a: A, x: string): { z: Poly; n: Poly } | null {
  if (a.t === 'z') return { z: kuerze([a.w]), n: [EINS] };
  if (a.t === 's') return a.n === x ? { z: [NULL, EINS], n: [EINS] } : null;
  if (a.t === 'f') return null;
  if (a.t === '^') {
    if (a.e.t !== 'z' || !a.e.w.istGanz) return null;
    const b = rational(a.b, x), k = Number(a.e.w.z);
    if (!b || Math.abs(k) > 24 || (k < 0 && !b.z.length)) return null;
    let r = { z: [EINS] as Poly, n: [EINS] as Poly };
    for (let i = 0; i < Math.abs(k); i++) r = { z: pMal(r.z, k > 0 ? b.z : b.n), n: pMal(r.n, k > 0 ? b.n : b.z) };
    return r;
  }
  const teile = a.a.map((k) => rational(k, x));
  if (teile.some((t) => !t)) return null;
  return (teile as { z: Poly; n: Poly }[]).reduce((l, r) => {
    if (a.t === '*') return { z: pMal(l.z, r.z), n: pMal(l.n, r.n) };
    if (l.n.length === r.n.length && l.n.every((c, i) => c.gleich(r.n[i]))) return { z: pPlus(l.z, r.z), n: l.n };
    const g = pGgT(l.n, r.n), lf = pDurch(r.n, g)[0], rf = pDurch(l.n, g)[0];
    return { z: pPlus(pMal(l.z, lf), pMal(r.z, rf)), n: pMal(l.n, lf) };
  });
}
/** Koeffizienten, falls der Ausdruck ein Polynom in x mit rationalen Koeffizienten ist */
export function polynom(a: A, x: string): Poly | null { const r = rational(a, x); if (!r || r.n.length !== 1) return null; return pSkal(r.z, EINS.durch(r.n[0])); }
/** Koeffizienten eines Polynoms, die selbst Ausdrücke mit Parametern sein dürfen */
export function koeffizienten(a: A, x: string): A[] | null {
  const e = entwickle(a), terme = e.t === '+' ? e.a : [e], k: A[][] = [];
  for (const t of terme) {
    const faktoren = t.t === '*' ? t.a : [t]; let g = 0; const rest: A[] = [];
    for (const q of faktoren) { if (q.t === 's' && q.n === x) g += 1; else if (q.t === '^' && q.b.t === 's' && q.b.n === x && q.e.t === 'z' && q.e.w.istGanz && !q.e.w.istNegativ) g += Number(q.e.w.z); else if (enthaelt(q, x)) return null; else rest.push(q); }
    (k[g] ??= []).push(rest.length ? mal(...rest) : z(1));
  }
  return Array.from(k, (v) => (v ? entwickle(plus(...v)) : z(0)));
}
const teiler = (n: bigint): bigint[] => { n = n < 0n ? -n : n; const t: bigint[] = []; for (let i = 1n; i * i <= n && i < 100000n; i++) if (n % i === 0n) { t.push(i); if (i * i !== n) t.push(n / i); } return t; };
/** Ganzzahliges, teilerfremdes Vielfaches: [Vorfaktor, Polynom] */
export function primitiv(p: Poly): [Bruch, Poly] {
  const kgv = p.reduce((k, c) => (k * c.n) / ggT(k, c.n), 1n), g = p.reduce((q, c) => ggT(q, (c.z * kgv) / c.n), 0n) || 1n;
  const v = p[p.length - 1]?.istNegativ ? -1n : 1n;
  return [br(g * v, kgv), p.map((c) => br((c.z * kgv) / c.n / g * v))];
}
/** Rationale Nullstellen mit Vielfachheit und der Rest ohne solche Nullstellen */
export function rationaleNullstellen(p: Poly): { x: Bruch; k: number }[] & { rest?: Poly } {
  const out: { x: Bruch; k: number }[] & { rest?: Poly } = [];
  let r = kuerze(p);
  const probiere = (x: Bruch) => { let k = 0; while (r.length > 1 && pWert(r, x).istNull) { r = pDurch(r, [x.neg(), EINS])[0]; k++; } if (k) out.push({ x, k }); };
  probiere(NULL);
  if (r.length > 1) {
    const [, q] = primitiv(r), T0 = teiler(q[0].z), Tn = teiler(q[q.length - 1].z);
    if (T0.length * Tn.length < 4000) for (const a of T0) for (const b of Tn) if (ggT(a, b) === 1n) { if (r.length <= 1) break; probiere(br(a, b)); probiere(br(-a, b)); }
  }
  out.sort((a, b) => a.x.vergleiche(b.x)); out.rest = r;
  return out;
}
/** Produktform über den rationalen Zahlen, soweit rationale Nullstellen sie hergeben */
export function faktorisiere(p: Poly, x = 'x'): A {
  if (p.length <= 2) return alsAusdruck(p, x);
  const ns = rationaleNullstellen(p);
  let vor = EINS; const f: A[] = [];
  for (const { x: a, k } of ns) { const lin: Poly = [br(-a.z), br(a.n)]; for (let i = 0; i < k; i++) vor = vor.durch(br(a.n)); const l = alsAusdruck(lin, x); f.push(k > 1 ? hoch(l, k) : l); }
  const [c, q] = primitiv(ns.rest!);
  vor = vor.mal(c);
  if (q.length > 1) f.push(alsAusdruck(q, x));
  if (!vor.istEins || !f.length) f.unshift(z(vor));
  return mal(...f);
}
/** Alle reellen Nullstellen numerisch: zwischen den Extremstellen durch Halbieren */
export function reelleNullstellen(p: Poly): number[] {
  p = kuerze(p);
  if (p.length <= 1) return [];
  if (p.length === 2) return [-p[0].wert() / p[1].wert()];
  const c = p.map((q) => q.wert()), F = (x: number) => c.reduceRight((r, q) => r * x + q, 0), R = 1 + Math.max(...c.slice(0, -1).map((q) => Math.abs(q / c[c.length - 1])));
  const stellen = [-R, ...reelleNullstellen(pAbleitung(p)), R], out: number[] = [], skala = (x: number) => c.reduce((r, q, i) => r + Math.abs(q * x ** i), 0) * 1e-12;
  for (let i = 0; i < stellen.length; i++) {
    if (Math.abs(F(stellen[i])) <= skala(stellen[i])) { out.push(stellen[i]); continue; }
    if (i === 0) continue;
    let a = stellen[i - 1], b = stellen[i];
    if (Math.abs(F(a)) <= skala(a) || F(a) * F(b) > 0) continue;
    for (let k = 0; k < 200 && b - a > 1e-15 * Math.max(1, Math.abs(a)); k++) { const m = (a + b) / 2; if (F(a) * F(m) <= 0) b = m; else a = m; }
    out.push((a + b) / 2);
  }
  return out.filter((x, i) => i === 0 || Math.abs(x - out[i - 1]) > 1e-9 * Math.max(1, Math.abs(x)));
}
