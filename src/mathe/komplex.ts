import type { Schritt } from './analysis';
import { type A, lies, tex, vereinfache, wertVon, wurzel, z, Eingabefehler } from './ausdruck';
import { Bruch, EINS, NULL, alsBruch } from './bruch';

/** Komplexe Zahl in Gleitkomma. Bei rein rationalem Weg zusätzlich exakt. */
export interface K { re: number; im: number; r?: Bruch; i?: Bruch }
export const k = (re: number, im = 0): K => ({ re, im });
const x = (r: Bruch, i: Bruch): K => ({ re: r.wert(), im: i.wert(), r, i });
const beide = (a: K, b: K) => a.r && a.i && b.r && b.i;
export const kPlus = (a: K, b: K): K => (beide(a, b) ? x(a.r!.plus(b.r!), a.i!.plus(b.i!)) : k(a.re + b.re, a.im + b.im));
export const kMinus = (a: K, b: K): K => (beide(a, b) ? x(a.r!.minus(b.r!), a.i!.minus(b.i!)) : k(a.re - b.re, a.im - b.im));
export const kMal = (a: K, b: K): K => (beide(a, b) ? x(a.r!.mal(b.r!).minus(a.i!.mal(b.i!)), a.r!.mal(b.i!).plus(a.i!.mal(b.r!))) : k(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re));
export function kDurch(a: K, b: K): K {
  if (b.re === 0 && b.im === 0) throw new Eingabefehler('Durch null kann man nicht teilen.');
  if (beide(a, b)) { const n = b.r!.mal(b.r!).plus(b.i!.mal(b.i!)); return x(a.r!.mal(b.r!).plus(a.i!.mal(b.i!)).durch(n), a.i!.mal(b.r!).minus(a.r!.mal(b.i!)).durch(n)); }
  const n = b.re ** 2 + b.im ** 2; return k((a.re * b.re + a.im * b.im) / n, (a.im * b.re - a.re * b.im) / n);
}
export const kBetrag = (a: K) => Math.hypot(a.re, a.im);
/** Winkel im Bereich (−π, π] */
export const kArg = (a: K) => Math.atan2(a.im, a.re);
export const kPolar = (r: number, w: number): K => k(r * Math.cos(w), r * Math.sin(w));
export function kHoch(a: K, n: number): K { if (n < 0) return kDurch(x(EINS, NULL), kHoch(a, -n)); let r: K = x(EINS, NULL), b = a; for (let e = n; e > 0; e >>= 1) { if (e & 1) r = kMal(r, b); b = kMal(b, b); } return r; }
export const kExp = (a: K) => kPolar(Math.exp(a.re), a.im);
export const kLn = (a: K) => k(Math.log(kBetrag(a)), kArg(a));
/** Alle n Wurzeln, beginnend mit dem kleinsten Winkel ab arg/n */
export const kWurzeln = (a: K, n: number): K[] => Array.from({ length: n }, (_, j) => kPolar(kBetrag(a) ** (1 / n), (kArg(a) + 2 * Math.PI * j) / n));

const FKT: Record<string, (a: K) => K> = {
  ln: kLn, abs: (a) => { const q = a.r && a.i ? vereinfache(wurzel(z(a.r.mal(a.r).plus(a.i.mal(a.i))))) : null; return q?.t === 'z' ? x(q.w, NULL) : k(kBetrag(a)); },
  sin: (a) => k(Math.sin(a.re) * Math.cosh(a.im), Math.cos(a.re) * Math.sinh(a.im)), cos: (a) => k(Math.cos(a.re) * Math.cosh(a.im), -Math.sin(a.re) * Math.sinh(a.im)),
};
/** Wertet einen Ausdruck aus, in dem `i` die imaginäre Einheit ist */
export function komplexWert(q: string | A, fest: Record<string, K> = {}): K {
  const geh = (a: A): K => {
    switch (a.t) {
      case 'z': return x(a.w, NULL);
      case 's': if (a.n === 'i') return x(NULL, EINS); if (fest[a.n]) return fest[a.n]; if (a.n === 'pi') return k(Math.PI); if (a.n === 'e') return k(Math.E); throw new Eingabefehler(`„${a.n}“ hat keinen Wert. Erlaubt sind Zahlen, i, e und π.`);
      case '+': return a.a.map(geh).reduce(kPlus);
      case '*': return a.a.map(geh).reduce(kMal);
      case '^': { const b = geh(a.b), e = geh(a.e); if (a.b.t === 's' && a.b.n === 'e') return kExp(e); if (e.im === 0 && Number.isInteger(e.re) && Math.abs(e.re) <= 1000) return kHoch(b, e.re); if (b.re === 0 && b.im === 0) return x(NULL, NULL); const w = vereinfache(a); if (w.t === 'z') return x(w.w, NULL); return kExp(kMal(e, kLn(b))); }
      case 'f': { const g = FKT[a.n]; if (g) return g(geh(a.a[0])); const w = a.a.map(geh); if (w.every((c) => c.im === 0)) return k(wertVon(a)); throw new Eingabefehler(`Die Funktion ${a.n} gibt es hier nur für reelle Zahlen.`); }
    }
  };
  return geh(typeof q === 'string' ? lies(q) : q);
}

const dez = (v: number) => { const r = Math.abs(v) < 5e-13 ? 0 : Number(v.toPrecision(6)); return String(r).replace('.', '{,}').replace(/e\+?(-?\d+)/, ' \\cdot 10^{$1}'); };
/** Kartesische Form als LaTeX. Exakt, wenn möglich, sonst gerundet */
export function kTex(a: K): string {
  const R = a.r ? (a.r.istNull ? '' : a.r.tex()) : Math.abs(a.re) < 5e-13 ? '' : dez(a.re), neg = a.i ? a.i.istNegativ : a.im < 0, eins = a.i ? a.i.betrag().istEins : Math.abs(Math.abs(a.im) - 1) < 5e-13;
  const I = a.i ? (a.i.istNull ? '' : (eins ? '' : a.i.betrag().tex()) + '\\mathrm{i}') : Math.abs(a.im) < 5e-13 ? '' : (eins ? '' : dez(Math.abs(a.im))) + '\\mathrm{i}';
  return !I ? R || '0' : `${R}${neg ? '-' : R ? '+' : ''}${I}`;
}
export const istExakt = (a: K) => !!(a.r && a.i);
/** Betrag als LaTeX, exakt als Wurzel, wenn möglich */
export const betragTex = (a: K) => (a.r && a.i ? tex(vereinfache(wurzel(z(a.r.mal(a.r).plus(a.i.mal(a.i)))))) : dez(kBetrag(a)));
/** Winkel als Vielfaches von π, falls er sich so schreiben lässt */
export function winkelTex(a: K): { tex: string; exakt: boolean } {
  const w = kArg(a), q = alsBruch(w / Math.PI, 12, 1e-12);
  // Nur für Winkel, deren Tangens 0, 1, −1 oder unendlich ist, folgt die Gleichheit aus exakten Zahlen.
  if (q && a.r && a.i && (a.r.istNull || a.i.istNull || a.r.betrag().gleich(a.i.betrag()))) return { tex: tex(vereinfache({ t: '*', a: [z(q), { t: 's', n: 'pi' }] })), exakt: true };
  return { tex: dez(w), exakt: false };
}
export function polarSchritte(a: K): Schritt[] {
  if (kBetrag(a) === 0) return [{ text: 'Die Null hat den Betrag 0 und keinen Winkel.' }];
  const w = winkelTex(a), b = betragTex(a), g = istExakt(a);
  return [
    { text: 'Betrag nach dem Satz des Pythagoras', tex: `r = |z| = \\sqrt{(${a.r?.tex() ?? dez(a.re)})^2 + (${a.i?.tex() ?? dez(a.im)})^2} ${g ? '=' : '\\approx'} ${b}` },
    { text: 'Winkel zur positiven reellen Achse, im Bogenmaß', tex: `\\varphi ${w.exakt ? '=' : '\\approx'} ${w.tex} \\quad (${w.exakt ? '' : '\\approx '}${dez((kArg(a) * 180) / Math.PI)}^\\circ)` },
    { text: 'Polarform und Exponentialform', tex: `z ${w.exakt ? '=' : '\\approx'} ${b}\\left(\\cos ${w.tex} + \\mathrm{i}\\sin ${w.tex}\\right) = ${b}\\,\\mathrm{e}^{\\mathrm{i} \\cdot ${w.tex}}` },
  ];
}
