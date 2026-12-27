/** Elementare Zahlentheorie für ganze Zahlen bis etwa 10^12 */
export function istPrim(n: number): boolean {
  if (!Number.isInteger(n) || n < 2) return false;
  if (n % 2 === 0) return n === 2;
  for (let i = 3; i * i <= n; i += 2) if (n % i === 0) return false;
  return true;
}
/** Primfaktoren mit Exponenten: 360 → [[2,3],[3,2],[5,1]] */
export function primfaktoren(n: number): [number, number][] {
  const out: [number, number][] = [];
  n = Math.abs(n);
  for (let p = 2; p * p <= n; p += p === 2 ? 1 : 2) { let k = 0; while (n % p === 0) { n /= p; k++; } if (k) out.push([p, k]); }
  if (n > 1) out.push([n, 1]);
  return out;
}
export const primTex = (n: number) => { const f = primfaktoren(n); return f.length ? f.map(([p, k]) => (k > 1 ? `${p}^{${k}}` : p)).join(' \\cdot ') : String(n); };
export function teiler(n: number): number[] {
  const a: number[] = [], b: number[] = [];
  n = Math.abs(n);
  for (let i = 1; i * i <= n; i++) if (n % i === 0) { a.push(i); if (i * i !== n) b.unshift(n / i); }
  return [...a, ...b];
}
export const ggt = (a: number, b: number): number => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
export const kgv = (a: number, b: number) => (a && b ? Math.abs(a / ggt(a, b)) * Math.abs(b) : 0);
/** Alle Zeilen des euklidischen Algorithmus: a = q·b + r */
export function euklid(a: number, b: number): { a: number; b: number; q: number; r: number }[] {
  const out: { a: number; b: number; q: number; r: number }[] = [];
  while (b) { const q = Math.floor(a / b), r = a % b; out.push({ a, b, q, r }); [a, b] = [b, r]; }
  return out;
}
/** ggT = s·a + t·b */
export function erweiterterEuklid(a: number, b: number): { g: number; s: number; t: number } {
  let [r0, r1, s0, s1, t0, t1] = [a, b, 1, 0, 0, 1];
  while (r1) { const q = Math.floor(r0 / r1); [r0, r1] = [r1, r0 - q * r1]; [s0, s1] = [s1, s0 - q * s1]; [t0, t1] = [t1, t0 - q * t1]; }
  return { g: r0, s: s0, t: t0 };
}
/** Primzahlen bis n (Sieb des Eratosthenes) */
export function primzahlenBis(n: number): number[] {
  const weg = new Uint8Array(n + 1), out: number[] = [];
  for (let i = 2; i <= n; i++) { if (weg[i]) continue; out.push(i); for (let k = i * i; k <= n; k += i) weg[k] = 1; }
  return out;
}
export const mod = (a: number, m: number) => ((a % m) + m) % m;
/** a^k mod m durch wiederholtes Quadrieren */
export function potenzMod(a: number, k: number, m: number): number { let r = 1n, b = BigInt(mod(a, m)), e = BigInt(k); const M = BigInt(m); while (e > 0n) { if (e & 1n) r = (r * b) % M; b = (b * b) % M; e >>= 1n; } return Number(r % M); }
export const phi = (n: number) => primfaktoren(n).reduce((r, [p]) => (r / p) * (p - 1), n);
export const fibonacci = (n: number) => { let a = 0, b = 1; for (let i = 0; i < n; i++) [a, b] = [b, a + b]; return a; };
/** Schreibt eine ganze Zahl in Worten auf Deutsch (0 bis 999 999) */
export function inWorten(n: number): string {
  const e = ['null', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf', 'dreizehn', 'vierzehn', 'fünfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn'], z = ['', '', 'zwanzig', 'dreißig', 'vierzig', 'fünfzig', 'sechzig', 'siebzig', 'achtzig', 'neunzig'], ein = (k: number) => (k === 1 ? 'ein' : e[k]);
  if (n === 1e6) return 'eine Million';
  if (n >= 1000) return (n < 2000 ? 'ein' : inWorten(Math.floor(n / 1000)).replace(/eins$/, 'ein')) + 'tausend' + (n % 1000 ? inWorten(n % 1000) : '');
  if (n >= 100) return ein(Math.floor(n / 100)) + 'hundert' + (n % 100 ? inWorten(n % 100) : '');
  if (n < 20) return e[n];
  return (n % 10 ? ein(n % 10) + 'und' : '') + z[Math.floor(n / 10)];
}
