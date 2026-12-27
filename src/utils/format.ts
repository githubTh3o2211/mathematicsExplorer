const sup = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const toSup = (n: number) => String(n).replace(/\d/g, (d) => sup[+d]).replace('-', '⁻');

/** Zahl in deutscher Schreibweise; sehr große und kleine Werte als Zehnerpotenz. */
export function fmt(x: number, digits = 3): string {
  if (Number.isNaN(x)) return '–';
  if (!Number.isFinite(x)) return x > 0 ? '∞' : '−∞';
  if (x === 0) return '0';
  const a = Math.abs(x);
  if (a >= 1e6 || a < 1e-3) {
    let exp = Math.floor(Math.log10(a));
    let m = x / 10 ** exp;
    if (Math.abs(Number(m.toPrecision(digits))) >= 10) { exp++; m = x / 10 ** exp; }
    return `${m.toLocaleString('de-DE', { maximumSignificantDigits: digits }).replace('-', '−')} · 10${toSup(exp)}`;
  }
  return x.toLocaleString('de-DE', { maximumSignificantDigits: Math.max(digits, a >= 1 ? Math.floor(Math.log10(a)) + 1 : 0) }).replace('-', '−');
}

/** Liest Eingaben wie "5,97e24" oder "5.97·10^24". */
export function parseNumber(s: string): number {
  const t = s.trim().replace(/\s/g, '').replace(',', '.').replace('−', '-').replace(/[·*x×]10\^?/i, 'e');
  return t === '' ? NaN : Number(t);
}

/** Dauer in Sekunden als passende Einheit. */
export function fmtTime(s: number): string {
  const a = Math.abs(s);
  if (a < 1e-6) return `${fmt(s * 1e9)} ns`;
  if (a < 1e-3) return `${fmt(s * 1e6)} µs`;
  if (a < 1) return `${fmt(s * 1e3)} ms`;
  if (a < 120) return `${fmt(s)} s`;
  if (a < 7200) return `${fmt(s / 60)} min`;
  if (a < 172800) return `${fmt(s / 3600)} h`;
  if (a < 3.15576e7 * 2) return `${fmt(s / 86400)} Tage`;
  return `${fmt(s / 3.15576e7)} Jahre`;
}
