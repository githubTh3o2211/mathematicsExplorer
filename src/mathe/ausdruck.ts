import { Bruch, br, EINS } from './bruch';

/**
 * Mathematische Ausdrücke als Baum. Zahlen sind exakte Brüche.
 * a − b ist die Summe a + (−1)·b, a/b das Produkt a·b^(−1), √a die Potenz a^(1/2).
 */
export type A =
  | { t: 'z'; w: Bruch }
  | { t: 's'; n: string }
  | { t: '+'; a: A[] }
  | { t: '*'; a: A[] }
  | { t: '^'; b: A; e: A }
  | { t: 'f'; n: string; a: A[] };

export const z = (w: number | bigint | Bruch, n = 1): A => ({ t: 'z', w: w instanceof Bruch ? w : br(w, n) });
export const s = (n: string): A => ({ t: 's', n });
export const plus = (...a: A[]): A => (a.length === 1 ? a[0] : { t: '+', a });
export const mal = (...a: A[]): A => (a.length === 1 ? a[0] : { t: '*', a });
export const hoch = (b: A, e: A | number): A => ({ t: '^', b, e: typeof e === 'number' ? z(e) : e });
export const f = (n: string, ...a: A[]): A => ({ t: 'f', n, a });
export const neg = (a: A): A => (a.t === 'z' ? z(a.w.neg()) : mal(z(-1), a));
export const minus = (a: A, b: A): A => plus(a, neg(b));
export const durch = (a: A, b: A): A => mal(a, hoch(b, z(-1)));
export const wurzel = (a: A, n = 2): A => hoch(a, z(1, n));
export const E: A = s('e'), PI: A = s('pi');
export const istZahl = (a: A, w?: number): boolean => a.t === 'z' && (w === undefined || a.w.gleich(br(w)));

/* ---------- Einlesen ---------- */
const FUNKTIONEN = ['arcsin', 'arccos', 'arctan', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh', 'sin', 'cos', 'tan', 'cot', 'sqrt', 'wurzel', 'cbrt', 'root', 'exp', 'ln', 'lg', 'log', 'ld', 'abs', 'betrag', 'sign', 'sgn', 'floor', 'ceil', 'min', 'max', 'wenn', 'fak'];
const GRIECHISCH = ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'lambda', 'theta', 'sigma', 'omega', 'mu', 'rho', 'tau', 'phi', 'pi'];
const NAMEN = [...FUNKTIONEN, ...GRIECHISCH].sort((a, b) => b.length - a.length);
const UMBENANNT: Record<string, string> = { arcsin: 'asin', arccos: 'acos', arctan: 'atan', wurzel: 'sqrt', root: 'sqrt', betrag: 'abs', sgn: 'sign' };
export class Eingabefehler extends Error {}

type Tok = { a: 'zahl' | 'name' | 'fkt' | 'op'; v: string; leer: boolean };
function zerlege(q: string): Tok[] {
  const t = q.replace(/−|–/g, '-').replace(/[·×⋅]/g, '*').replace(/[÷:]/g, '/').replace(/\*\*/g, '^').replace(/π/g, 'pi').replace(/≤/g, '<=').replace(/≥/g, '>=')
    .replace(/²/g, '^2').replace(/³/g, '^3').replace(/⁴/g, '^4').replace(/√/g, 'sqrt').replace(/λ/g, 'lambda').replace(/α/g, 'alpha').replace(/β/g, 'beta').replace(/θ/g, 'theta').replace(/μ|µ/g, 'mu').replace(/σ/g, 'sigma').replace(/φ/g, 'phi').replace(/ω/g, 'omega');
  const out: Tok[] = [];
  let i = 0;
  while (i < t.length) {
    const c = t[i], leer = i > 0 && t[i - 1] === ' ';
    if (/\s/.test(c)) { i++; continue; }
    const zahl = /^(\d+([.,]\d+)?|\.\d+)/.exec(t.slice(i));
    if (zahl) { out.push({ a: 'zahl', v: zahl[0], leer }); i += zahl[0].length; continue; }
    if (/[a-zA-Z]/.test(c)) {
      const rest = t.slice(i), name = NAMEN.find((n) => rest.startsWith(n)) ?? c;
      i += name.length;
      if (FUNKTIONEN.includes(name)) { out.push({ a: 'fkt', v: UMBENANNT[name] ?? name, leer }); continue; }
      const index = /^_(\{[a-zA-Z0-9]+\}|[a-zA-Z0-9])/.exec(t.slice(i));
      if (index) i += index[0].length;
      out.push({ a: 'name', v: name + (index ? '_' + index[1].replace(/[{}]/g, '') : ''), leer });
      continue;
    }
    const zwei = t.slice(i, i + 2);
    if (zwei === '<=' || zwei === '>=') { out.push({ a: 'op', v: zwei, leer }); i += 2; continue; }
    if ('+-*/^()[]{}|=<>;,!%_'.includes(c)) { out.push({ a: 'op', v: c, leer }); i++; continue; }
    throw new Eingabefehler(`Das Zeichen „${c}“ verstehe ich nicht.`);
  }
  return out;
}

/** Liest einen Ausdruck wie „2x^2 - 3sin(x)“. Dezimalkomma ist erlaubt, mehrere Argumente trennt ein Semikolon. */
export function lies(q: string): A {
  const t = zerlege(q);
  if (!t.length) throw new Eingabefehler('Hier fehlt noch eine Eingabe.');
  let i = 0, betrag = 0;
  const ist = (v: string) => t[i]?.a === 'op' && t[i].v === v;
  const nimm = (v: string) => { if (!ist(v)) throw new Eingabefehler(t[i] ? `An dieser Stelle fehlt „${v}“ (vor „${t[i].v}“).` : `Am Ende fehlt „${v}“.`); i++; };
  const vergleich = (): A => {
    const l = summe();
    if (t[i]?.a === 'op' && ['<', '>', '<=', '>='].includes(t[i].v)) { const o = t[i++].v; return f(o, l, summe()); }
    return l;
  };
  const summe = (): A => {
    const teile = [produkt()];
    while (ist('+') || ist('-')) teile.push(t[i++].v === '+' ? produkt() : neg(produkt()));
    return plus(...teile);
  };
  const beginntFaktor = () => { const k = t[i]; return !!k && (k.a !== 'op' || k.v === '(' || k.v === '[' || k.v === '{' || (k.v === '|' && !betrag)); };
  const produkt = (): A => {
    const teile = [vorzeichen()];
    for (;;) {
      if (ist('*')) { i++; teile.push(vorzeichen()); }
      else if (ist('/')) { i++; teile.push(hoch(vorzeichen(), z(-1))); }
      else if (beginntFaktor()) teile.push(potenz());
      else break;
    }
    return mal(...teile);
  };
  const vorzeichen = (): A => {
    if (ist('-')) { i++; return neg(vorzeichen()); }
    if (ist('+')) { i++; return vorzeichen(); }
    return potenz();
  };
  const potenz = (): A => {
    let b = atom();
    for (;;) {
      if (ist('!')) { i++; b = f('fak', b); } else if (ist('%')) { i++; b = mal(b, z(1, 100)); } else break;
    }
    if (ist('^')) { i++; return hoch(b, vorzeichen()); }
    return b;
  };
  const klammer = (auf: string): A[] => {
    const zu = { '(': ')', '[': ']', '{': '}' }[auf]!;
    nimm(auf);
    const alt = betrag; betrag = 0;
    const args = [vergleich()];
    while (ist(';') || ist(',')) { i++; args.push(vergleich()); }
    betrag = alt;
    nimm(zu);
    return args;
  };
  const atom = (): A => {
    const k = t[i];
    if (!k) throw new Eingabefehler('Der Ausdruck hört mittendrin auf.');
    if (k.a === 'zahl') { i++; return z(Bruch.lies(k.v)); }
    if (k.a === 'name') { i++; return s(k.v); }
    if (k.a === 'fkt') {
      i++;
      let basis: A | undefined, exponent: A | undefined;
      if (k.v === 'log' && ist('_')) { i++; basis = ist('(') || ist('{') ? klammer(t[i].v)[0] : atom(); }
      if (ist('^')) { i++; exponent = atom(); }
      const args = ist('(') || ist('{') || ist('[') ? klammer(t[i].v) : [potenz()];
      const r = anwenden(k.v, basis ? [basis, ...args] : args);
      return exponent ? hoch(r, exponent) : r;
    }
    if (k.v === '|') { i++; betrag++; const a = summe(); nimm('|'); betrag--; return f('abs', a); }
    if ('([{'.includes(k.v)) { const a = klammer(k.v); if (a.length > 1) throw new Eingabefehler('In dieser Klammer darf nur ein Ausdruck stehen.'); return a[0]; }
    throw new Eingabefehler(`„${k.v}“ steht an einer Stelle, an der eine Zahl oder Variable fehlt.`);
  };
  const a = vergleich();
  if (i < t.length) throw new Eingabefehler(ist('=') ? 'Hier ist nur ein Ausdruck erlaubt, keine Gleichung.' : `„${t[i].v}“ passt hier nicht.`);
  return a;
}
const STELLEN: Record<string, number[]> = { sqrt: [1, 2], log: [1, 2], min: [2], max: [2], wenn: [3] };
function anwenden(n: string, a: A[]): A {
  if (!(STELLEN[n] ?? [1]).includes(a.length)) throw new Eingabefehler(`${n} braucht ${(STELLEN[n] ?? [1]).join(' oder ')} Argument${(STELLEN[n] ?? [1])[0] === 1 ? '' : 'e'}, getrennt durch Semikolon.`);
  if (n === 'sqrt') return a.length === 2 ? hoch(a[1], hoch(a[0], z(-1))) : wurzel(a[0]);
  if (n === 'cbrt') return wurzel(a[0], 3);
  if (n === 'exp') return hoch(E, a[0]);
  if (n === 'lg') return f('log', z(10), a[0]);
  if (n === 'ld') return f('log', z(2), a[0]);
  if (n === 'log') return a.length === 1 ? f('log', z(10), a[0]) : f('log', a[0], a[1]);
  if (n === 'cot') return durch(f('cos', a[0]), f('sin', a[0]));
  return f(n, ...a);
}
/** Liest „linke Seite = rechte Seite“. */
export function liesGleichung(q: string): [A, A] {
  const teile = q.split('=');
  if (teile.length !== 2 || !teile[0].trim() || !teile[1].trim()) throw new Eingabefehler('Eine Gleichung braucht genau ein Gleichheitszeichen mit einem Ausdruck auf jeder Seite.');
  return [lies(teile[0]), lies(teile[1])];
}

/* ---------- Auswerten ---------- */
const lanczos = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
export function gamma(x: number): number {
  if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * gamma(1 - x));
  x -= 1;
  let a = 0.99999999999980993;
  lanczos.forEach((c, i) => { a += c / (x + i + 1); });
  const t = x + 7.5;
  return Math.sqrt(2 * Math.PI) * t ** (x + 0.5) * Math.exp(-t) * a;
}
export const fakultaet = (n: number): number => { if (!Number.isInteger(n)) return n > -1 ? gamma(n + 1) : NaN; if (n < 0) return NaN; let r = 1; for (let i = 2; i <= n && r < Infinity; i++) r *= i; return r; };
const NUM: Record<string, (...x: number[]) => number> = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
  ln: Math.log, log: (b, x) => (b === 10 ? Math.log10(x) : b === 2 ? Math.log2(x) : Math.log(x) / Math.log(b)), abs: Math.abs, sign: Math.sign, floor: Math.floor, ceil: Math.ceil, min: Math.min, max: Math.max, fak: fakultaet,
  '<': (a, b) => +(a < b), '>': (a, b) => +(a > b), '<=': (a, b) => +(a <= b), '>=': (a, b) => +(a >= b),
};
export type Belegung = Record<string, number>;
/** Übersetzt den Ausdruck in eine schnelle Funktion. Unbekannte Variablen ergeben NaN. */
export function kompiliere(a: A): (v: Belegung) => number {
  switch (a.t) {
    case 'z': { const w = a.w.wert(); return () => w; }
    case 's': { const n = a.n; return n === 'pi' ? () => Math.PI : n === 'e' ? () => Math.E : (v) => v[n] ?? NaN; }
    case '+': { const k = a.a.map(kompiliere); return (v) => { let r = 0; for (const g of k) r += g(v); return r; }; }
    case '*': { const k = a.a.map(kompiliere); return (v) => { let r = 1; for (const g of k) r *= g(v); return r; }; }
    case '^': {
      const b = kompiliere(a.b);
      if (a.e.t === 'z') {
        const e = a.e.w.wert();
        if (e === -1) return (v) => 1 / b(v);
        if (e === 0.5) return (v) => Math.sqrt(b(v));
        return (v) => b(v) ** e;
      }
      const e = kompiliere(a.e);
      return a.b.t === 's' && a.b.n === 'e' ? (v) => Math.exp(e(v)) : (v) => b(v) ** e(v);
    }
    case 'f': {
      const k = a.a.map(kompiliere), g = NUM[a.n];
      if (a.n === 'wenn') return (v) => (k[0](v) ? k[1](v) : k[2](v));
      if (!g) return () => NaN;
      return k.length === 1 ? (v) => g(k[0](v)) : (v) => g(...k.map((x) => x(v)));
    }
  }
}
export const wertVon = (a: A, v: Belegung = {}) => kompiliere(a)(v);
/** Liest und übersetzt in einem Schritt: `funktion('x^2')(3) === 9` */
export function funktion(q: string, x = 'x', fest: Belegung = {}): (x: number) => number { const g = kompiliere(lies(q)), v = { ...fest }; return (w) => { v[x] = w; return g(v); }; }
/** Funktion zweier Variablen x und y */
export function funktion2(q: string, fest: Belegung = {}): (x: number, y: number) => number { const g = kompiliere(lies(q)), v = { ...fest }; return (x, y) => { v.x = x; v.y = y; return g(v); }; }

/** Alle Variablen ohne die Konstanten e und pi */
export function variablen(a: A, m = new Set<string>()): Set<string> {
  if (a.t === 's') { if (a.n !== 'e' && a.n !== 'pi') m.add(a.n); }
  else if (a.t === '^') { variablen(a.b, m); variablen(a.e, m); }
  else if (a.t !== 'z') a.a.forEach((k) => variablen(k, m));
  return m;
}
export const enthaelt = (a: A, x: string): boolean => a.t === 's' ? a.n === x : a.t === 'z' ? false : a.t === '^' ? enthaelt(a.b, x) || enthaelt(a.e, x) : a.a.some((k) => enthaelt(k, x));
export function ersetze(a: A, x: string, d: A): A {
  switch (a.t) {
    case 'z': return a;
    case 's': return a.n === x ? d : a;
    case '^': return hoch(ersetze(a.b, x, d), ersetze(a.e, x, d));
    default: return { ...a, a: a.a.map((k) => ersetze(k, x, d)) } as A;
  }
}

/* ---------- Textform (eindeutig, dient auch als Schlüssel) ---------- */
export function alsText(a: A): string {
  switch (a.t) {
    case 'z': return a.w.istGanz && !a.w.istNegativ ? a.w.text() : `(${a.w.text()})`;
    case 's': return a.n;
    case '+': return `(${a.a.map(alsText).join('+')})`;
    case '*': return a.a.map((k) => alsText(k)).join('*');
    case '^': return `${a.b.t === '*' || a.b.t === '^' ? `(${alsText(a.b)})` : alsText(a.b)}^${a.e.t === '*' || a.e.t === '^' ? `(${alsText(a.e)})` : alsText(a.e)}`;
    // Vergleiche stehen zwischen ihren Seiten, sonst ließe sich der Text nicht wieder einlesen
    case 'f': return /^[<>=≤≥]/.test(a.n) ? `${alsText(a.a[0])}${a.n}${alsText(a.a[1])}` : `${a.n}(${a.a.map(alsText).join(';')})`;
  }
}

/* ---------- Vereinfachen ---------- */
const max = (x: bigint) => (x < 0n ? -x : x);
/** Zieht aus m^(1/q) alles heraus, was eine ganze q-te Potenz ist. */
function radikal(m: bigint, q: number): [bigint, bigint] {
  let aussen = 1n; const Q = BigInt(q);
  for (let p = 2n; p <= 5000n && p ** Q <= m; p++) { const pq = p ** Q; while (m % pq === 0n) { m /= pq; aussen *= p; } }
  if (q === 2 && m > 1n) { const w = BigInt(Math.round(Math.sqrt(Number(m)))); if (w * w === m) return [aussen * w, 1n]; }
  return [aussen, m];
}
const istPositiv = (a: A): boolean => (a.t === 'z' ? a.w.z > 0n : a.t === 's' ? a.n === 'e' || a.n === 'pi' : a.t === '^' ? istPositiv(a.b) : a.t === '*' ? a.a.every(istPositiv) : a.t === 'f' && a.n === 'cosh');

function potenz(b: A, e: A): A {
  if (e.t === 'z') {
    if (e.w.istNull) return z(1);
    if (e.w.istEins) return b;
    if (b.t === 'z') {
      if (b.w.istEins) return b;
      if (b.w.istNull) return e.w.istNegativ ? hoch(b, e) : b;
      const p = Number(e.w.z), q = Number(e.w.n);
      if (q === 1) return Math.abs(p) <= 400 && (max(b.w.z) + b.w.n).toString().length * Math.abs(p) < 1200 ? z(b.w.hoch(p)) : hoch(b, e);
      if (b.w.istNegativ) return q % 2 ? produkt([z(p % 2 ? -1 : 1), potenz(z(b.w.neg()), e)]) : hoch(b, e);
      if (q > 12 || Math.abs(p) > 60) return hoch(b, e);
      const k = Math.floor(p / q), r = p - k * q, R = b.w.hoch(r);
      const [aussen, innen] = radikal(R.z * R.n ** BigInt(q - 1), q);
      const koeff = b.w.hoch(k).mal(new Bruch(aussen, R.n));
      if (innen === 1n) return z(koeff);
      const w = hoch(z(innen), z(1, q));
      return koeff.istEins ? w : { t: '*', a: [z(koeff), w] };
    }
    if (b.t === '^') {
      if (e.w.istGanz || istPositiv(b.b)) return potenz(b.b, produkt([b.e, e]));
      if (b.e.t === 'z' && b.e.w.istGanz && b.e.w.z % 2n === 0n) { const m = b.e.w.mal(e.w); return potenz(funktionswert('abs', [b.b]), z(m)); }
    }
    if (b.t === '*') {
      if (e.w.istGanz) return produkt(b.a.map((k) => potenz(k, e)));
      const pos = b.a.filter(istPositiv), rest = b.a.filter((k) => !istPositiv(k));
      if (pos.length && rest.length) return produkt([...pos.map((k) => potenz(k, e)), hoch(produkt(rest), e)]);
      if (pos.length) return produkt(pos.map((k) => potenz(k, e)));
    }
  }
  if (istZahl(b, 1)) return b;
  if (b.t === 's' && b.n === 'e') {
    const teile = e.t === '*' ? e.a : [e], ln = teile.findIndex((k) => k.t === 'f' && k.n === 'ln');
    if (ln >= 0) return potenz((teile[ln] as { a: A[] }).a[0], produkt(teile.filter((_, i) => i !== ln)));
  }
  if (b.t === '^' && istPositiv(b.b)) return potenz(b.b, produkt([b.e, e]));
  return hoch(b, e);
}
const rang = (a: A): number => { const b = a.t === '^' ? a.b : a; return a.t === 'z' ? 0 : b.t === 'z' ? 1 : b.t === 's' ? (b.n === 'pi' ? 2 : b.n === 'e' ? 5 : 3) : b.t === '+' ? 6 : b.t === 'f' ? 7 : 8; };
const vergleicheFaktoren = (a: A, b: A) => rang(a) - rang(b) || (alsText(a) < alsText(b) ? -1 : 1);

function produkt(args: A[]): A {
  let koeff = EINS;
  const basen = new Map<string, { b: A; e: A[] }>(), wurzeln = new Map<string, Bruch>();
  const stapel = [...args];
  while (stapel.length) {
    const k = stapel.shift()!;
    if (k.t === '*') { stapel.unshift(...k.a); continue; }
    if (k.t === 'z') { if (k.w.istNull) return k; koeff = koeff.mal(k.w); continue; }
    const [b, e] = k.t === '^' ? [k.b, k.e] : [k, z(1)];
    if (b.t === 'z' && e.t === 'z' && b.w.z > 0n) { const key = `${e.w.z < 0n ? -e.w.z : e.w.z}/${e.w.n}`, r = e.w.istNegativ ? new Bruch(b.w.n, b.w.z) : b.w; wurzeln.set(key, (wurzeln.get(key) ?? EINS).mal(r)); continue; }
    const key = alsText(b), alt = basen.get(key);
    if (alt) alt.e.push(e); else basen.set(key, { b, e: [e] });
  }
  const faktoren: A[] = [];
  let nochmal = false;
  const auf = (k: A, einzeln: boolean) => { if (k.t === 'z') koeff = koeff.mal(k.w); else { if (k.t === '*' || !einzeln) nochmal ||= k.t === '*'; faktoren.push(k); } };
  for (const [key, w] of wurzeln) { const [p, q] = key.split('/').map(Number); auf(potenz(z(w), z(p, q)), false); }
  for (const { b, e } of basen.values()) auf(potenz(b, summe(e)), e.length === 1);
  if (koeff.istNull) return z(0);
  if (nochmal) return produkt([z(koeff), ...faktoren]);
  faktoren.sort(vergleicheFaktoren);
  if (!koeff.istEins || !faktoren.length) faktoren.unshift(z(koeff));
  return faktoren.length === 1 ? faktoren[0] : { t: '*', a: faktoren };
}
const zerlegeTerm = (a: A): [Bruch, A | null] => a.t === 'z' ? [a.w, null] : a.t === '*' && a.a[0].t === 'z' ? [a.a[0].w, a.a.length === 2 ? a.a[1] : { t: '*', a: a.a.slice(1) }] : [EINS, a];
const gradVon = (a: A): number => a.t === 's' ? (a.n === 'pi' || a.n === 'e' ? 0 : 1) : a.t === '^' ? (a.e.t === 'z' ? gradVon(a.b) * a.e.w.wert() : 0) : a.t === '*' ? a.a.reduce((q, k) => q + gradVon(k), 0) : a.t === '+' ? Math.max(...a.a.map(gradVon)) : 0;

function summe(args: A[]): A {
  let konst = br(0);
  const terme = new Map<string, { k: Bruch; r: A }>(), stapel = [...args];
  while (stapel.length) {
    const t = stapel.shift()!;
    if (t.t === '+') { stapel.unshift(...t.a); continue; }
    const [k, r] = zerlegeTerm(t);
    if (!r) { konst = konst.plus(k); continue; }
    const key = alsText(r), alt = terme.get(key);
    if (alt) alt.k = alt.k.plus(k); else terme.set(key, { k, r });
  }
  // sin² + cos² mit gleichem Vorfaktor ergibt den Vorfaktor
  for (const [key, v] of terme) {
    if (!key.startsWith('sin(') || !key.endsWith(')^2')) continue;
    const c = terme.get('cos(' + key.slice(4));
    if (c && !v.k.istNull && c.k.gleich(v.k)) { konst = konst.plus(v.k); v.k = br(0); c.k = br(0); }
  }
  const out = [...terme.entries()].filter(([, v]) => !v.k.istNull)
    .sort(([a, x], [b, y]) => gradVon(y.r) - gradVon(x.r) || (a < b ? -1 : 1))
    .map(([, { k, r }]) => (k.istEins ? r : r.t === '*' ? { t: '*' as const, a: [z(k), ...r.a] } : { t: '*' as const, a: [z(k), r] }));
  if (!konst.istNull || !out.length) out.push(z(konst) as any);
  return out.length === 1 ? out[0] : { t: '+', a: out };
}
/** a = r·π mit rationalem r? */
export function vielfachesVonPi(a: A): Bruch | null { if (istZahl(a, 0)) return br(0); const [k, r] = zerlegeTerm(a); return r && r.t === 's' && r.n === 'pi' ? k : null; }
const w2 = wurzel(z(2)), w3 = wurzel(z(3));
const SINUS: Record<string, A> = { '0': z(0), '1/6': z(1, 2), '1/4': mal(z(1, 2), w2), '1/3': mal(z(1, 2), w3), '1/2': z(1) };
function sinPi(r: Bruch): A | null {
  let x = r.minus(br(2n * (r.z >= 0n ? r.z / (2n * r.n) : -((-r.z + 2n * r.n - 1n) / (2n * r.n)))));
  let v = 1;
  if (x.vergleiche(br(1)) >= 0) { x = x.minus(br(1)); v = -1; }
  if (x.vergleiche(br(1, 2)) > 0) x = br(1).minus(x);
  const w = SINUS[x.text()];
  return w ? produkt([z(v), w]) : null;
}
const istNegativerTerm = (a: A) => zerlegeTerm(a)[0].istNegativ || (a.t === '+' && a.a.every((k) => zerlegeTerm(k)[0].istNegativ));
function funktionswert(n: string, a: A[]): A {
  const u = a[0], pi = vielfachesVonPi(u);
  const minusU = () => entwickle(neg(u));
  switch (n) {
    case 'sin': { const w = pi && sinPi(pi); if (w) return w; if (istNegativerTerm(u)) return produkt([z(-1), funktionswert('sin', [minusU()])]); break; }
    case 'cos': { const w = pi && sinPi(pi.plus(br(1, 2))); if (w) return w; if (istNegativerTerm(u)) return funktionswert('cos', [minusU()]); break; }
    case 'tan': { if (pi) { const o = sinPi(pi), v = sinPi(pi.plus(br(1, 2))); if (o && v && !istZahl(v, 0)) return produkt([o, potenz(v, z(-1))]); } if (istNegativerTerm(u)) return produkt([z(-1), funktionswert('tan', [minusU()])]); break; }
    case 'asin': case 'acos': case 'atan': case 'sinh': case 'tanh': case 'cosh':
      if (istZahl(u, 0)) return n === 'acos' ? produkt([z(1, 2), PI]) : n === 'cosh' ? z(1) : z(0);
      if (n === 'atan' && istZahl(u, 1)) return produkt([z(1, 4), PI]);
      if (n === 'asin' && istZahl(u, 1)) return produkt([z(1, 2), PI]);
      if (n === 'acos' && istZahl(u, 1)) return z(0);
      if (istNegativerTerm(u) && n !== 'acos') return n === 'cosh' ? f(n, minusU()) : produkt([z(-1), funktionswert(n, [minusU()])]);
      break;
    case 'ln':
      if (istZahl(u, 1)) return z(0);
      if (u.t === 's' && u.n === 'e') return z(1);
      if (u.t === '^' && u.b.t === 's' && u.b.n === 'e') return u.e;
      if (u.t === 'z' && u.w.z === 1n && u.w.n > 1n) return produkt([z(-1), f('ln', z(u.w.n))]);
      if (u.t === '^' && u.b.t === 'z' && u.b.w.z > 0n) return produkt([u.e, funktionswert('ln', [u.b])]);
      break;
    case 'log': {
      const [b, x] = a;
      if (istZahl(x, 1)) return z(0);
      if (alsText(b) === alsText(x)) return z(1);
      if (b.t === 's' && b.n === 'e') return funktionswert('ln', [x]);
      if (x.t === '^' && alsText(x.b) === alsText(b)) return x.e;
      if (b.t === 'z' && x.t === 'z' && b.w.z > 0n && x.w.z > 0n && !b.w.istEins) {
        const k = Math.log(x.w.wert()) / Math.log(b.w.wert());
        for (const q of [1, 2, 3, 4, 5, 6]) { const p = Math.round(k * q); if (Math.abs(k * q - p) < 1e-9 && Math.abs(p) < 60 && x.w.hoch(q).gleich(b.w.hoch(p))) return z(p, q); }
      }
      break;
    }
    case 'abs': {
      if (u.t === 'z') return z(u.w.betrag());
      if (istPositiv(u) || (u.t === 'f' && u.n === 'abs')) return u;
      if (u.t === '^' && u.e.t === 'z' && u.e.w.istGanz && u.e.w.z % 2n === 0n) return u;
      const [k, r] = zerlegeTerm(u);
      if (r && !k.istEins) return produkt([z(k.betrag()), funktionswert('abs', [r])]);
      break;
    }
    case 'sign': if (u.t === 'z') return z(u.w.istNull ? 0 : u.w.istNegativ ? -1 : 1); break;
    case 'floor': if (u.t === 'z' && u.w.istGanz) return u; break;
    case 'fak': if (u.t === 'z' && u.w.istGanz && !u.w.istNegativ && u.w.z <= 170n) { let r = 1n; for (let i = 2n; i <= u.w.z; i++) r *= i; return z(r); } break;
  }
  return f(n, ...a);
}
/** Fasst zusammen, kürzt Potenzen gleicher Basis und setzt bekannte exakte Werte ein. Klammern bleiben stehen. */
export function vereinfache(a: A): A {
  switch (a.t) {
    case 'z': case 's': return a;
    case '+': return summe(a.a.map(vereinfache));
    case '*': return produkt(a.a.map(vereinfache));
    case '^': return potenz(vereinfache(a.b), vereinfache(a.e));
    case 'f': return funktionswert(a.n, a.a.map(vereinfache));
  }
}
/** Multipliziert alle Klammern aus und fasst zusammen. */
export function entwickle(a: A): A {
  switch (a.t) {
    case 'z': case 's': return a;
    case '+': return summe(a.a.map(entwickle));
    case 'f': return funktionswert(a.n, a.a.map(entwickle));
    case '^': {
      const b = entwickle(a.b), e = entwickle(a.e);
      if (b.t === '+' && e.t === 'z' && e.w.istGanz && e.w.z > 1n && e.w.z <= 12n) { let r: A = b; for (let i = 1n; i < e.w.z; i++) r = ausmultipliziert(r, b); return r; }
      return potenz(b, e);
    }
    case '*': return a.a.map(entwickle).reduce(ausmultipliziert);
  }
}
const ausmultipliziert = (a: A, b: A): A => {
  if (a.t !== '+' && b.t !== '+') return produkt([a, b]);
  const A1 = a.t === '+' ? a.a : [a], B1 = b.t === '+' ? b.a : [b];
  return summe(A1.flatMap((x) => B1.map((y) => produkt([x, y]))));
};
/** Die kürzere von zusammengefasster und ausmultiplizierter Form */
export function kurz(a: A): A { const v = vereinfache(a), e = entwickle(a); return alsText(e).length <= alsText(v).length ? e : v; }

/** Prüft, ob zwei Ausdrücke überall gleich sind: erst exakt, dann mit vielen Stichproben. */
export function gleichwertig(a: A, b: A): boolean {
  const d = entwickle(minus(a, b));
  if (istZahl(d, 0)) return true;
  const v = [...new Set([...variablen(a), ...variablen(b)])], fa = kompiliere(a), fb = kompiliere(b);
  let geprueft = 0;
  for (let k = 0; k < 60; k++) {
    const bel: Belegung = Object.fromEntries(v.map((n, i) => [n, ((k * 0.7548776662 + i * 0.5698402910 + 0.137) % 1) * (k % 3 === 0 ? 1.8 : 6) - (k % 2 ? 0 : 3)]));
    const x = fa(bel), y = fb(bel), dx = Number.isFinite(x), dy = Number.isFinite(y);
    if (!dx && !dy) continue;
    if (dx !== dy) { if (v.length === 0) return false; continue; }
    if (Math.abs(x - y) > 1e-7 * Math.max(1, Math.abs(x), Math.abs(y))) return false;
    if (++geprueft >= (v.length ? 12 : 1)) return true;
  }
  return geprueft >= 3;
}

/* ---------- Formelsatz ---------- */
const TEXNAME: Record<string, string> = { asin: '\\arcsin', acos: '\\arccos', atan: '\\arctan', ln: '\\ln', sin: '\\sin', cos: '\\cos', tan: '\\tan', sinh: '\\sinh', cosh: '\\cosh', tanh: '\\tanh', min: '\\min', max: '\\max', sign: '\\operatorname{sgn}' };
const VGL: Record<string, string> = { '<': '<', '>': '>', '<=': '\\le', '>=': '\\ge' };
const inKlammern = (t: string) => `\\left(${t}\\right)`;
/** Formel in LaTeX. `rang`: 0 überall, 1 als Faktor, 2 als Basis einer Potenz */
export function tex(a: A, stelle = 0): string {
  switch (a.t) {
    case 'z': { const t = a.w.tex(); return stelle === 2 && (a.w.istNegativ || !a.w.istGanz) ? inKlammern(t) : stelle === 1 && a.w.istNegativ ? inKlammern(t) : t; }
    case 's': { const [n, i] = a.n.split('_'); return (n.length > 1 ? `\\${n}${i ? '' : ' '}` : n === 'e' ? '\\mathrm{e}' : n) + (i ? `_{${i}}` : ''); }
    case '+': {
      let r = '';
      a.a.forEach((k, i) => { const t = tex(k); r += i === 0 ? t : t.startsWith('-') ? ` - ${t.slice(1)}` : ` + ${t}`; });
      return stelle > 0 ? inKlammern(r) : r;
    }
    case '*': {
      const zaehler: A[] = [], nenner: A[] = [];
      let v = '';
      for (const k of a.a) {
        if (istZahl(k, -1) && a.a.length > 1) { v = v ? '' : '-'; continue; }
        if (k.t === '^' && k.e.t === 'z' && k.e.w.istNegativ) nenner.push(k.e.w.gleich(br(-1)) ? k.b : hoch(k.b, z(k.e.w.neg())));
        else zaehler.push(k);
      }
      const kette = (l: A[]) => l.map((k, i) => {
        const t = tex(k, 1), davor = l[i - 1];
        if (i === 0) return l.length > 1 || nenner.length ? (k.t === 'z' && k.w.istNegativ ? tex(k) : t) : tex(k, 1);
        const punkt = /^(\\left\()?-?[\d]|^\\frac/.test(t) && !t.startsWith('\\left') || (davor.t !== 'z' && davor.t !== 's' && k.t === '*') || (davor.t === 'z' && k.t === 'z');
        return (punkt ? ' \\cdot ' : ' ') + t;
      }).join('');
      let r: string;
      if (nenner.length) {
        const nn = [...nenner];
        const erster = zaehler[0];
        if (erster?.t === 'z' && !erster.w.istGanz) { if (erster.w.istNegativ) v = v ? '' : '-'; zaehler[0] = z(erster.w.betrag().z); nn.unshift(z(erster.w.n)); if (istZahl(zaehler[0], 1) && zaehler.length > 1) zaehler.shift(); }
        else if (erster?.t === 'z' && erster.w.istNegativ) { v = v ? '' : '-'; zaehler[0] = z(erster.w.neg()); if (istZahl(zaehler[0], 1) && zaehler.length > 1) zaehler.shift(); }
        const oben = zaehler.length === 0 ? '1' : zaehler.length === 1 ? tex(zaehler[0]) : kette(zaehler);
        r = `\\frac{${oben}}{${nn.length === 1 ? tex(nn[0]) : kette(nn)}}`;
      } else r = zaehler.length ? kette(zaehler) : '1';
      if (v && r.startsWith('-')) r = inKlammern(r);
      return stelle === 2 || (stelle === 1 && v) ? inKlammern(v + r) : v + r;
    }
    case '^': {
      if (a.e.t === 'z') {
        if (a.e.w.istNegativ) { const t = `\\frac{1}{${tex(a.e.w.gleich(br(-1)) ? a.b : hoch(a.b, z(a.e.w.neg())))}}`; return stelle === 2 ? inKlammern(t) : t; }
        if (a.e.w.z === 1n && a.e.w.n > 1n) return a.e.w.n === 2n ? `\\sqrt{${tex(a.b)}}` : `\\sqrt[${a.e.w.n}]{${tex(a.b)}}`;
        if (a.b.t === 'f' && ['sin', 'cos', 'tan', 'ln', 'sinh', 'cosh', 'tanh'].includes(a.b.n)) return `${TEXNAME[a.b.n]}^{${tex(a.e)}}${inKlammern(tex(a.b.a[0]))}`;
      }
      const t = `${tex(a.b, 2)}^{${tex(a.e)}}`;
      return stelle === 2 ? inKlammern(t) : t;
    }
    case 'f': {
      const x = a.a;
      if (a.n === 'abs') return `\\left|${tex(x[0])}\\right|`;
      if (a.n === 'log') return istZahl(x[0], 10) ? `\\lg${inKlammern(tex(x[1]))}` : `\\log_{${tex(x[0])}}${inKlammern(tex(x[1]))}`;
      if (a.n === 'fak') return `${tex(x[0], 2)}!`;
      if (a.n === 'floor') return `\\lfloor ${tex(x[0])} \\rfloor`;
      if (a.n === 'ceil') return `\\lceil ${tex(x[0])} \\rceil`;
      if (VGL[a.n]) return `${tex(x[0])} ${VGL[a.n]} ${tex(x[1])}`;
      if (a.n === 'wenn') return `\\begin{cases} ${tex(x[1])} & \\text{für } ${tex(x[0])} \\\\ ${tex(x[2])} & \\text{sonst} \\end{cases}`;
      return `${TEXNAME[a.n] ?? `\\operatorname{${a.n}}`}${inKlammern(x.map((k) => tex(k)).join('; '))}`;
    }
  }
}
