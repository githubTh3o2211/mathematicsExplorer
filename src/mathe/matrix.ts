import type { Schritt } from './analysis';
import { type A, tex, vereinfache, wertVon, wurzel, z, minus, plus } from './ausdruck';
import { Bruch, EINS, NULL, br } from './bruch';
import { type Poly, alsAusdruck, pSkal, rationaleNullstellen, reelleNullstellen } from './polynom';

/** Matrix mit exakten Brüchen, zeilenweise */
export type Matrix = Bruch[][];
export const matrix = (m: (number | string)[][]): Matrix => m.map((z) => z.map((c) => (typeof c === 'number' && Number.isInteger(c) ? br(c) : Bruch.lies(String(c)))));
export const einheit = (n: number): Matrix => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? EINS : NULL)));
export const zahlen = (m: Matrix) => m.map((z) => z.map((c) => c.wert()));
export const mTex = (m: Matrix, strich?: number) => {
  const n = m[0]?.length ?? 0, sp = strich === undefined ? '' : `{${'r'.repeat(strich)}|${'r'.repeat(n - strich)}}`;
  const innen = m.map((z) => z.map((c) => c.tex()).join(' & ')).join(' \\\\ ');
  return strich === undefined ? `\\begin{pmatrix} ${innen} \\end{pmatrix}` : `\\left(\\begin{array}${sp} ${innen} \\end{array}\\right)`;
};
export const mPlus = (a: Matrix, b: Matrix, v = 1): Matrix => a.map((z, i) => z.map((c, j) => c.plus(b[i][j].mal(br(v)))));
export const mSkal = (a: Matrix, k: Bruch): Matrix => a.map((z) => z.map((c) => c.mal(k)));
export const transponiert = (a: Matrix): Matrix => (a[0] ?? []).map((_, j) => a.map((z) => z[j]));
export const mMal = (a: Matrix, b: Matrix): Matrix => {
  if (a[0].length !== b.length) throw new Error(`Das Produkt gibt es nur, wenn die linke Matrix so viele Spalten hat (${a[0].length}) wie die rechte Zeilen (${b.length}).`);
  return a.map((z) => b[0].map((_, j) => z.reduce((s, c, k) => s.plus(c.mal(b[k][j])), NULL)));
};
const klammer = (b: Bruch) => (b.istNegativ ? `(${b.tex()})` : b.tex());
export function malSchritte(a: Matrix, b: Matrix): Schritt[] {
  const c = mMal(a, b);
  return [
    { text: 'Zeile mal Spalte: Der Eintrag in Zeile $i$ und Spalte $j$ ist das Skalarprodukt der $i$-ten Zeile links mit der $j$-ten Spalte rechts.' },
    ...c.flatMap((z, i) => z.map((w, j) => ({ text: `Zeile ${i + 1}, Spalte ${j + 1}`, tex: `c_{${i + 1}${j + 1}} = ${a[i].map((q, k) => `${klammer(q)} \\cdot ${klammer(b[k][j])}`).join(' + ')} = ${w.tex()}` }))),
    { text: 'Ergebnis', tex: `${mTex(a)} \\cdot ${mTex(b)} = ${mTex(c)}` },
  ];
}
const ROEM = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const faktor = (k: Bruch) => (k.betrag().istEins ? '' : `${k.betrag().tex()} \\cdot `);

/** Gauß-Jordan-Verfahren mit Protokoll. `spalten` begrenzt, in welchen Spalten Pivotelemente gesucht werden. */
export function gauss(m: Matrix, spalten = m[0].length, strich?: number): { m: Matrix; pivots: number[]; schritte: Schritt[]; tausch: number } {
  const M = m.map((z) => [...z]), schritte: Schritt[] = [], pivots: number[] = [];
  let r = 0, tausch = 0;
  for (let j = 0; j < spalten && r < M.length; j++) {
    let p = -1;
    for (let i = r; i < M.length; i++) if (!M[i][j].istNull && (p < 0 || (M[i][j].betrag().istEins && !M[p][j].betrag().istEins))) p = i;
    if (p < 0) continue;
    if (p !== r) { [M[r], M[p]] = [M[p], M[r]]; tausch++; schritte.push({ text: `Zeilen ${ROEM[r]} und ${ROEM[p]} tauschen.`, tex: mTex(M, strich) }); }
    const v = M[r][j];
    if (!v.istEins) { M[r] = M[r].map((c) => c.durch(v)); schritte.push({ text: `Zeile ${ROEM[r]} durch $${v.tex()}$ teilen. So entsteht die führende 1.`, tex: mTex(M, strich) }); }
    const ops: string[] = [];
    M.forEach((z, i) => { if (i === r || z[j].istNull) return; const q = z[j]; ops.push(`\\text{${ROEM[i]}} ${q.istNegativ ? '+' : '-'} ${faktor(q)}\\text{${ROEM[r]}}`); M[i] = z.map((c, k) => c.minus(q.mal(M[r][k]))); });
    if (ops.length) schritte.push({ text: `In Spalte ${j + 1} Nullen erzeugen: ${ops.map((o) => `$${o}$`).join(', ')}.`, tex: mTex(M, strich) });
    pivots.push(j); r++;
  }
  return { m: M, pivots, schritte, tausch };
}
export const rang = (m: Matrix) => gauss(m).pivots.length;
export function determinante(m: Matrix): Bruch {
  const M = m.map((z) => [...z]), n = M.length;
  let d = EINS;
  for (let j = 0; j < n; j++) {
    const p = M.findIndex((z, i) => i >= j && !z[j].istNull);
    if (p < 0) return NULL;
    if (p !== j) { [M[j], M[p]] = [M[p], M[j]]; d = d.neg(); }
    d = d.mal(M[j][j]);
    for (let i = j + 1; i < n; i++) { const q = M[i][j].durch(M[j][j]); M[i] = M[i].map((c, k) => c.minus(q.mal(M[j][k]))); }
  }
  return d;
}
export function determinanteSchritte(m: Matrix): Schritt[] {
  const n = m.length, d = determinante(m), k = klammer, det = `\\det ${mTex(m)}`;
  if (n === 1) return [{ text: 'Bei einer einzigen Zahl ist die Determinante die Zahl selbst.', tex: `${det} = ${d.tex()}` }];
  if (n === 2) return [{ text: 'Hauptdiagonale minus Nebendiagonale: $ad - bc$.', tex: `${det} = ${k(m[0][0])} \\cdot ${k(m[1][1])} - ${k(m[0][1])} \\cdot ${k(m[1][0])} = ${d.tex()}` }];
  const minor = (j: number) => m.slice(1).map((z) => z.filter((_, q) => q !== j));
  return [
    { text: 'Entwicklung nach der ersten Zeile (Laplace). Die Vorzeichen wechseln ab.', tex: `${det} = ${m[0].map((c, j) => `${j ? (j % 2 ? ' - ' : ' + ') : ''}${k(c)} \\cdot \\det ${mTex(minor(j))}`).join('')}` },
    { text: 'Unterdeterminanten ausrechnen und zusammenfassen.', tex: `= ${m[0].map((c, j) => `${j ? (j % 2 ? ' - ' : ' + ') : ''}${k(c)} \\cdot ${k(determinante(minor(j)))}`).join('')} = ${d.tex()}` },
  ];
}
export function inverse(m: Matrix): { inv: Matrix | null; schritte: Schritt[] } {
  const n = m.length, g = gauss(m.map((z, i) => [...z, ...einheit(n)[i]]), n, n), start: Schritt = { text: 'Links die Matrix, rechts die Einheitsmatrix. Mit Zeilenumformungen wird links die Einheitsmatrix erzeugt.', tex: mTex(m.map((z, i) => [...z, ...einheit(n)[i]]), n) };
  if (g.pivots.length < n) return { inv: null, schritte: [start, ...g.schritte, { text: 'Links entsteht eine Nullzeile. Die Determinante ist 0, es gibt keine Inverse.' }] };
  const inv = g.m.map((z) => z.slice(n));
  return { inv, schritte: [start, ...g.schritte, { text: 'Rechts steht jetzt die Inverse.', tex: `A^{-1} = ${mTex(inv)}` }] };
}
export interface LgsLoesung { art: 'eindeutig' | 'unendlich' | 'keine'; loesung: Bruch[]; richtungen: Bruch[][]; schritte: Schritt[] }
/** Löst A·x = b exakt. Bei unendlich vielen Lösungen: ein Punkt plus Richtungsvektoren */
export function loeseSystem(a: Matrix, b: Bruch[], namen = ['x', 'y', 'z', 'u', 'v', 'w']): LgsLoesung {
  const n = a[0].length, E = a.map((z, i) => [...z, b[i]]), g = gauss(E, n, n), schritte: Schritt[] = [{ text: 'Das System als erweiterte Matrix. Rechts vom Strich stehen die rechten Seiten.', tex: mTex(E, n) }, ...g.schritte];
  if (g.m.some((z) => z.slice(0, n).every((c) => c.istNull) && !z[n].istNull)) { schritte.push({ text: 'Eine Zeile bedeutet $0 = 1$ oder einen ähnlichen Widerspruch. Das System hat keine Lösung.', tex: '\\mathbb{L} = \\{\\,\\}' }); return { art: 'keine', loesung: [], richtungen: [], schritte }; }
  const frei = Array.from({ length: n }, (_, j) => j).filter((j) => !g.pivots.includes(j)), punkt: Bruch[] = Array(n).fill(NULL);
  g.pivots.forEach((j, i) => { punkt[j] = g.m[i][n]; });
  const richtungen = frei.map((fj) => { const v: Bruch[] = Array(n).fill(NULL); v[fj] = EINS; g.pivots.forEach((j, i) => { v[j] = g.m[i][fj].neg(); }); return v; });
  if (!frei.length) { schritte.push({ text: 'Jede Variable hat genau einen Wert.', tex: punkt.map((c, i) => `${namen[i]} = ${c.tex()}`).join(',\\quad ') }); return { art: 'eindeutig', loesung: punkt, richtungen, schritte }; }
  const sp = (v: Bruch[]) => mTex(v.map((c) => [c]));
  schritte.push({ text: `${frei.length === 1 ? 'Eine Variable ist' : `${frei.length} Variablen sind`} frei wählbar. Es gibt unendlich viele Lösungen.`, tex: `${mTexNamen(namen.slice(0, n))} = ${sp(punkt)} + ${richtungen.map((v, i) => `${['r', 's', 't'][i] ?? `t_${i}`} \\cdot ${sp(v)}`).join(' + ')}` });
  return { art: 'unendlich', loesung: punkt, richtungen, schritte };
}
const mTexNamen = (n: string[]) => `\\begin{pmatrix} ${n.join(' \\\\ ')} \\end{pmatrix}`;

/** Charakteristisches Polynom det(λE − A) nach Faddejew und Leverrier */
export function charPoly(a: Matrix): Poly {
  const n = a.length, c: Bruch[] = Array(n + 1).fill(NULL);
  c[n] = EINS;
  let M: Matrix = a.map((z) => z.map(() => NULL));
  for (let k = 1; k <= n; k++) { M = mPlus(mMal(a, M), mSkal(einheit(n), c[n - k + 1])); const AM = mMal(a, M); c[n - k] = AM.reduce((s, z, i) => s.plus(z[i]), NULL).durch(br(-k)); }
  return c;
}
export interface Eigenwert { wert: number; a: A | null; vielfachheit: number; vektoren: Bruch[][] | null; numVektoren: number[][] }
/** Reelle Eigenwerte und Eigenvektoren. Rationale und quadratische Eigenwerte exakt, sonst numerisch */
export function eigen(m: Matrix): { poly: Poly; werte: Eigenwert[]; komplex: string[]; schritte: Schritt[] } {
  const n = m.length, poly = charPoly(m), ns = rationaleNullstellen(poly), rest = ns.rest!, werte: Eigenwert[] = [], komplex: string[] = [];
  const kern = (l: Bruch) => loeseSystem(mPlus(m, mSkal(einheit(n), l), -1), Array(n).fill(NULL)).richtungen;
  for (const { x, k } of ns) { const v = kern(x).map(ganz); werte.push({ wert: x.wert(), a: z(x), vielfachheit: k, vektoren: v, numVektoren: v.map((q) => q.map((c) => c.wert())) }); }
  const numKern = (l: number): number[][] => {
    const M = zahlen(m).map((z, i) => z.map((c, j) => c - (i === j ? l : 0)));
    const spalten: number[] = []; let r = 0;
    for (let j = 0; j < n && r < n; j++) { let p = r; for (let i = r; i < n; i++) if (Math.abs(M[i][j]) > Math.abs(M[p][j])) p = i; if (Math.abs(M[p][j]) < 1e-7) continue; [M[r], M[p]] = [M[p], M[r]]; const v = M[r][j]; M[r] = M[r].map((c) => c / v); for (let i = 0; i < n; i++) if (i !== r) { const q = M[i][j]; M[i] = M[i].map((c, k) => c - q * M[r][k]); } spalten.push(j); r++; }
    return Array.from({ length: n }, (_, j) => j).filter((j) => !spalten.includes(j)).map((fj) => { const v = Array(n).fill(0); v[fj] = 1; spalten.forEach((j, i) => { v[j] = -M[i][fj]; }); return v; });
  };
  if (rest.length === 3) {
    const q = pSkal(rest, EINS.durch(rest[2])), h = q[1].durch(br(-2)), D = h.mal(h).minus(q[0]), w = vereinfache(wurzel(z(D.betrag())));
    if (D.istNegativ) komplex.push(`${h.istNull ? '' : h.tex()} \\pm ${tex(w)}\\,\\mathrm{i}`);
    else for (const a of [vereinfache(minus(z(h), w)), vereinfache(plus(z(h), w))]) werte.push({ wert: wertVon(a), a, vielfachheit: 1, vektoren: null, numVektoren: numKern(wertVon(a)) });
  } else if (rest.length > 3) {
    const r = reelleNullstellen(rest);
    r.forEach((w) => werte.push({ wert: w, a: null, vielfachheit: 1, vektoren: null, numVektoren: numKern(w) }));
    if (r.length < rest.length - 1) komplex.push(`\\text{${rest.length - 1 - r.length} nicht reelle Eigenwerte}`);
  }
  werte.sort((a, b) => a.wert - b.wert);
  const sp = (v: Bruch[]) => mTex(v.map((c) => [c])), zt = (c: number) => (Math.abs(c) < 1e-9 ? '0' : Number(c.toFixed(4)).toString().replace('.', '{,}'));
  const schritte: Schritt[] = [
    { text: 'Gesucht sind Zahlen $\\lambda$ mit $A v = \\lambda v$ für einen Vektor $v \\ne 0$. Das geht genau dann, wenn $\\det(\\lambda E - A) = 0$ ist.' },
    { text: 'Charakteristisches Polynom', tex: `\\chi(\\lambda) = ${tex(alsAusdruck(poly, 'lambda'))}` },
    { text: werte.length ? 'Seine reellen Nullstellen sind die Eigenwerte.' : 'Es gibt keine reellen Eigenwerte.', tex: [...werte.map((w) => `\\lambda ${w.a ? '=' : '\\approx'} ${w.a ? tex(w.a) : zt(w.wert)}${w.vielfachheit > 1 ? `\\ (${w.vielfachheit}\\text{-fach})` : ''}`), ...komplex.map((k) => (k.startsWith('\\text') ? k : `\\lambda = ${k}`))].join(',\\quad ') },
    ...werte.map((w) => ({ text: `Eigenraum zu $\\lambda ${w.a ? '=' : '\\approx'} ${w.a ? tex(w.a) : zt(w.wert)}$: Lösungen von $(A - \\lambda E)v = 0$.${w.vektoren ? '' : ' Die Einträge sind gerundet.'}`, tex: `\\operatorname{span}\\left\\{ ${(w.vektoren ? w.vektoren.map(sp) : w.numVektoren.map((v) => `\\begin{pmatrix} ${v.map(zt).join(' \\\\ ')} \\end{pmatrix}`)).join(', ')} \\right\\}` })),
  ];
  return { poly, werte, komplex, schritte };
}
/** Skaliert einen rationalen Vektor auf ganze, teilerfremde Einträge */
function ganz(v: Bruch[]): Bruch[] {
  const kgv = v.reduce((k, c) => { const g = (a: bigint, b: bigint): bigint => (b ? g(b, a % b) : a); return (k * c.n) / g(k, c.n); }, 1n), w = v.map((c) => c.mal(br(kgv)));
  const g0 = w.reduce((k, c) => { const g = (a: bigint, b: bigint): bigint => (b ? g(b, a % b) : a < 0n ? -a : a); return g(k, c.z); }, 0n) || 1n;
  return w.map((c) => c.durch(br(g0)));
}
