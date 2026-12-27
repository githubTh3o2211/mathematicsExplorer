/** Exakte Bruchzahl. Zähler und Nenner sind beliebig große ganze Zahlen, der Nenner ist immer positiv und der Bruch gekürzt. */
export const ggT = (a: bigint, b: bigint): bigint => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };

export class Bruch {
  readonly z: bigint; readonly n: bigint;
  constructor(z: bigint | number, n: bigint | number = 1n) {
    let Z = BigInt(z), N = BigInt(n);
    if (N === 0n) throw new Error('Durch null kann man nicht teilen.');
    if (N < 0n) { Z = -Z; N = -N; }
    const g = ggT(Z, N) || 1n;
    this.z = Z / g; this.n = N / g;
  }
  /** Liest „3“, „-3/4“, „0,75“ und „1.5“ ohne Rundung. */
  static lies(s: string): Bruch {
    const t = s.trim().replace(/−/g, '-').replace(',', '.');
    const m = /^([+-]?\d+)\s*\/\s*([+-]?\d+)$/.exec(t);
    if (m) return new Bruch(BigInt(m[1]), BigInt(m[2]));
    const d = /^([+-]?)(\d*)(?:\.(\d+))?$/.exec(t);
    if (!d || (!d[2] && !d[3])) throw new Error(`„${s}“ ist keine Zahl.`);
    const f = d[3] ?? '';
    return new Bruch(BigInt(d[1] + (d[2] || '0') + f), 10n ** BigInt(f.length));
  }
  plus(b: Bruch) { return new Bruch(this.z * b.n + b.z * this.n, this.n * b.n); }
  minus(b: Bruch) { return new Bruch(this.z * b.n - b.z * this.n, this.n * b.n); }
  mal(b: Bruch) { return new Bruch(this.z * b.z, this.n * b.n); }
  durch(b: Bruch) { return new Bruch(this.z * b.n, this.n * b.z); }
  neg() { return new Bruch(-this.z, this.n); }
  betrag() { return this.z < 0n ? this.neg() : this; }
  hoch(k: number): Bruch { return k < 0 ? new Bruch(this.n, this.z).hoch(-k) : new Bruch(this.z ** BigInt(k), this.n ** BigInt(k)); }
  gleich(b: Bruch) { return this.z === b.z && this.n === b.n; }
  /** −1, 0 oder 1 */
  vergleiche(b: Bruch) { const d = this.z * b.n - b.z * this.n; return d < 0n ? -1 : d > 0n ? 1 : 0; }
  get istNull() { return this.z === 0n; }
  get istEins() { return this.z === 1n && this.n === 1n; }
  get istGanz() { return this.n === 1n; }
  get istNegativ() { return this.z < 0n; }
  wert(): number {
    const direkt = Number(this.z) / Number(this.n);
    if (Number.isFinite(direkt)) return direkt;
    const k = 10n ** 18n;
    return Number((this.z * k) / this.n) / 1e18;
  }
  text() { return this.istGanz ? `${this.z}` : `${this.z}/${this.n}`; }
  tex() { return this.istGanz ? `${this.z}` : `${this.z < 0n ? '-' : ''}\\frac{${this.z < 0n ? -this.z : this.z}}{${this.n}}`; }
}
export const br = (z: bigint | number, n: bigint | number = 1) => new Bruch(z, n);
export const NULL = br(0), EINS = br(1);
/** Nächster Bruch mit kleinem Nenner, falls die Zahl so gut wie einer ist, sonst null. */
export function alsBruch(x: number, maxNenner = 1000, eps = 1e-10): Bruch | null {
  if (!Number.isFinite(x) || Math.abs(x) > 1e12) return null;
  for (let n = 1; n <= maxNenner; n++) { const z = Math.round(x * n); if (Math.abs(x - z / n) < eps * Math.max(1, Math.abs(x))) return br(z, n); }
  return null;
}
