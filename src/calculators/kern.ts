import { ableiten, ableitungsSchritte, grenzwert, integriere, istUnbeschraenkt, type Schritt, type Seite } from '../mathe/analysis';
import { type A, Eingabefehler, ersetze, hoch, kompiliere, kurz, lies, minus, tex, variablen, vereinfache, wertVon, wurzel, z } from '../mathe/ausdruck';
import { Bruch, NULL, br } from '../mathe/bruch';
import { dezimal, loeseGleichung, type GSchritt } from '../mathe/gleichung';
import { betragTex, istExakt, kDurch, kHoch, kMal, kMinus, kPlus, kTex, kWurzeln, kArg, kBetrag, komplexWert, polarSchritte } from '../mathe/komplex';
import { type Matrix, determinante, determinanteSchritte, eigen, gauss, inverse, loeseSystem, mMal, mPlus, mTex, malSchritte, matrix, rang, transponiert } from '../mathe/matrix';
import { integral } from '../mathe/numerik';
import { binom, binomialF, binomialP, dichte, haeufigkeiten, median, modalwerte, normalF, normalQuantil, poissonP, quantil, regression, tF, tQuantil } from '../mathe/statistik';
import { erweiterterEuklid, euklid, ggt, istPrim, kgv, phi, potenzMod, primTex, teiler } from '../mathe/zahlen';
import type { Werte } from '../visualizations/types';

export interface Feld { key: string; label: string; typ: 'ausdruck' | 'text' | 'auswahl' | 'matrix' | 'liste'; start: string; hinweis?: string; optionen?: [string, string][]; wenn?: (w: Record<string, string>) => boolean }
export interface Ergebnis {
  /** Ergebnis als LaTeX. `exakt` entscheidet, ob davor = oder ≈ steht */
  tex: string; exakt: boolean; naeherung?: string; schritte: GSchritt[]; hinweis?: string;
  werkzeug?: { id: string; titel: string; werte: Werte };
}
export interface Modus { id: string; titel: string; kurz: string; felder: Feld[]; beispiele: [string, Record<string, string>][]; rechne: (w: Record<string, string>) => Ergebnis }

const naeher = (a: A): string | undefined => { if (variablen(a).size) return undefined; const v = wertVon(a); return a.t === 'z' && a.w.istGanz ? undefined : Number.isFinite(v) ? dezimal(v, 10) : undefined; };
const aus = (a: A, schritte: GSchritt[], extra: Partial<Ergebnis> = {}): Ergebnis => ({ tex: tex(a), exakt: true, naeherung: naeher(a), schritte, ...extra });
const einVar = (a: A, wunsch = 'x') => { const v = [...variablen(a)]; return v.includes(wunsch) || !v.length ? wunsch : v[0]; };

/* ---------- Rechnen mit Zwischenschritten ---------- */
/** Rechnet von innen nach außen. Jede Zeile zeigt den ganzen Ausdruck nach einer Rechnung. */
export function rechenweg(a: A): Schritt[] {
  const schritte: Schritt[] = []; let jetzt = a;
  const fertig = (k: A): boolean => k.t === 'z' || k.t === 's' || tex(vereinfache(k)) === tex(k);
  /** ersetzt den ersten innersten Teil, der sich ausrechnen lässt */
  const einmal = (k: A): [A, A, A] | null => {
    if (k.t === 'z' || k.t === 's') return null;
    const kinder = k.t === '^' ? [k.b, k.e] : k.a;
    // Potenzen mit −1 sind Divisionen und gehören zum Produkt darüber
    for (let i = 0; i < kinder.length; i++) { const t = einmal(kinder[i]); if (t) { const neu = [...kinder]; neu[i] = t[0]; return [k.t === '^' ? hoch(neu[0], neu[1]) : { ...k, a: neu } as A, t[1], t[2]]; } }
    const w = vereinfache(k); return fertig(k) || (k.t === '^' && k.e.t === 'z' && k.e.w.gleich(br(-1))) ? null : [w, k, w];
  };
  for (let i = 0; i < 24; i++) { const t = einmal(jetzt); if (!t) break; jetzt = t[0]; schritte.push({ text: `$${tex(t[1])} = ${tex(t[2])}$`, tex: tex(jetzt) }); }
  return schritte;
}
function rechnen(q: string): Ergebnis {
  const a = lies(q), v = kurz(a), schritte: Schritt[] = [{ text: 'Eingabe', tex: tex(a) }];
  if (variablen(a).size) return aus(v, [...schritte, { text: 'Zusammengefasst und vereinfacht', tex: tex(v) }], { hinweis: 'Der Ausdruck enthält Variablen. Er wird vereinfacht, aber nicht zu einer Zahl.' });
  const w = wertVon(a);
  if (Number.isNaN(w)) throw new Eingabefehler('Dieser Ausdruck hat keinen reellen Wert. Für Wurzeln aus negativen Zahlen gibt es den Modus „Komplexe Zahlen“.');
  if (!Number.isFinite(w)) throw new Eingabefehler('Hier wird durch null geteilt, oder der Wert ist zu groß.');
  const weg = rechenweg(a);
  return aus(v, [...schritte, ...weg, ...(weg.length ? [] : [{ text: 'Vereinfacht', tex: tex(v) }])]);
}

/* ---------- Brüche ---------- */
function bruchweg(op: string, a: Bruch, b: Bruch): Ergebnis {
  const S: Schritt[] = [], t = (x: Bruch) => (x.istGanz ? `\\frac{${x.z}}{1}` : x.tex()), f = (o: bigint | string, u: bigint | string) => `\\frac{${o}}{${u}}`;
  if (op === 'plus' || op === 'minus') {
    const n = BigInt(kgv(Number(a.n), Number(b.n))), za = a.z * (n / a.n), zb = b.z * (n / b.n), v = op === 'plus' ? '+' : '-', e = op === 'plus' ? za + zb : za - zb;
    S.push({ text: 'Hauptnenner: das kleinste gemeinsame Vielfache der Nenner', tex: `\\operatorname{kgV}(${a.n};\\ ${b.n}) = ${n}` }, { text: 'Beide Brüche erweitern. Jetzt sind die Stücke gleich groß.', tex: `${t(a)} ${v} ${t(b)} = ${f(za, n)} ${v} ${f(zb, n)}` }, { text: 'Nur die Zähler verrechnen, der Nenner bleibt.', tex: f(`${za} ${v} ${zb < 0n ? `(${zb})` : zb}`, n) + ` = ${f(e, n)}` });
    return bruchschluss(op === 'plus' ? a.plus(b) : a.minus(b), e, n, S);
  }
  if (op === 'mal') { S.push({ text: 'Zähler mal Zähler, Nenner mal Nenner', tex: `${t(a)} \\cdot ${t(b)} = ${f(`${a.z} \\cdot ${b.z}`, `${a.n} \\cdot ${b.n}`)} = ${f(a.z * b.z, a.n * b.n)}` }); return bruchschluss(a.mal(b), a.z * b.z, a.n * b.n, S); }
  if (op === 'geteilt') {
    if (b.istNull) throw new Eingabefehler('Durch null kann man nicht teilen.');
    S.push({ text: 'Durch einen Bruch teilt man, indem man mit dem Kehrwert malnimmt.', tex: `${t(a)} : ${t(b)} = ${t(a)} \\cdot ${f(b.n, b.z)}` }, { text: 'Zähler mal Zähler, Nenner mal Nenner', tex: f(a.z * b.n, a.n * b.z) });
    return bruchschluss(a.durch(b), a.z * b.n, a.n * b.z, S);
  }
  const n = BigInt(kgv(Number(a.n), Number(b.n))), c = a.vergleiche(b);
  S.push({ text: 'Auf denselben Nenner bringen', tex: `${t(a)} = ${f(a.z * (n / a.n), n)}, \\qquad ${t(b)} = ${f(b.z * (n / b.n), n)}` }, { text: 'Bei gleichem Nenner entscheidet der Zähler.' });
  return { tex: `${t(a)} ${c < 0 ? '<' : c > 0 ? '>' : '='} ${t(b)}`, exakt: true, schritte: S };
}
function bruchschluss(e: Bruch, zae: bigint, nen: bigint, S: Schritt[]): Ergebnis {
  const g = ggt(Number(zae), Number(nen)); if (g > 1) S.push({ text: `Mit dem größten gemeinsamen Teiler ${g} kürzen`, tex: `\\frac{${zae}}{${nen}} = ${e.tex()}` });
  const q = e.betrag(), ganz = q.z / q.n; if (ganz > 0n && !q.istGanz) S.push({ text: 'Als gemischte Zahl', tex: `${e.tex()} = ${e.istNegativ ? '-' : ''}${ganz}\\tfrac{${q.z - ganz * q.n}}{${q.n}}` });
  return { tex: e.tex(), exakt: true, naeherung: e.istGanz ? undefined : dezimal(e.wert(), 10), schritte: S };
}
const alsZahl = (q: string, was: string): Bruch => { const a = vereinfache(lies(q)); if (a.t !== 'z') throw new Eingabefehler(`${was} muss eine Bruchzahl sein, zum Beispiel 3/4 oder 0,75.`); return a.w; };

/* ---------- Analysis ---------- */
function ableitung(q: string, n: number): Ergebnis {
  const a = lies(q), x = einVar(a), S: Schritt[] = []; let f: A = a;
  if (!(n >= 1 && n <= 6)) throw new Eingabefehler('Die Ordnung muss zwischen 1 und 6 liegen.');
  for (let i = 1; i <= n; i++) { const r = ableitungsSchritte(f, x); if (n > 1) S.push({ text: `**${i}. Ableitung**` }); S.push(...r.schritte); f = r.ergebnis; }
  return aus(f, S, { werkzeug: { id: 'ableitung', titel: 'Im Ableitungs-Explorer ansehen', werte: { f: x === 'x' ? q : 'x^2/2' } }, ...(x === 'x' ? {} : { werkzeug: undefined }) });
}
function integralE(q: string, von: string, bis: string): Ergebnis {
  const a = lies(q), x = einVar(a), S: Schritt[] = [], r = integriere(a, x);
  if (!von.trim() && !bis.trim()) {
    if (!r) throw new Eingabefehler('Mit den eingebauten Regeln finde ich keine Stammfunktion. Vielleicht gibt es keine elementare. Mit Grenzen berechne ich den Wert als Näherung.');
    return { tex: `${tex(r.F)} + C`, exakt: true, schritte: r.schritte };
  }
  const A0 = vereinfache(lies(von)), B0 = vereinfache(lies(bis)), u = wertVon(A0), o = wertVon(B0);
  if (!Number.isFinite(u) || !Number.isFinite(o)) throw new Eingabefehler('Die Grenzen müssen Zahlen sein.');
  const wz = x === 'x' && Math.abs(u) <= 5 && Math.abs(o) <= 5 ? { id: 'integral', titel: 'Fläche ansehen', werte: { f: q, von: u, bis: o } } : undefined, kopf = `\\int_{${tex(A0)}}^{${tex(B0)}} ${tex(a, 1)}\\,\\mathrm{d}${x}`;
  if (istUnbeschraenkt(a, x, u, o)) throw new Eingabefehler('Der Integrand ist im Intervall nicht überall definiert oder unbeschränkt. Das ist ein uneigentliches Integral, der Hauptsatz gilt hier nicht direkt.');
  if (r) {
    const w = kurz(minus(ersetze(r.F, x, B0), ersetze(r.F, x, A0))), num = integral((t) => kompiliere(a)({ [x]: t }), u, o);
    if (Math.abs(wertVon(w) - num) < 1e-6 * Math.max(1, Math.abs(num))) {
      S.push(...r.schritte, { text: 'Hauptsatz: obere Grenze minus untere Grenze einsetzen. Er gilt, weil der Integrand auf dem Intervall stetig ist.', tex: `${kopf} = \\Big[${tex(r.F)}\\Big]_{${tex(A0)}}^{${tex(B0)}} = ${tex(w)}` });
      return aus(w, S, { werkzeug: wz });
    }
  }
  const g = kompiliere(a), num = integral((t) => g({ [x]: t }), u, o);
  return { tex: dezimal(num, 9), exakt: false, schritte: [{ text: 'Keine Stammfunktion gefunden, die auf dem ganzen Intervall gilt. Der Wert ist numerisch bestimmt (adaptives Simpson-Verfahren).', tex: `${kopf} \\approx ${dezimal(num, 9)}` }], werkzeug: wz };
}
function grenz(q: string, gegen: string, seite: Seite): Ergebnis {
  const a = lies(q), x = einVar(a), r = grenzwert(a, x, gegen, seite);
  const t = r.art === 'exakt' ? tex(r.wert!) : r.art === 'unendlich' ? `${r.zahl < 0 ? '-' : ''}\\infty` : r.art === 'numerisch' ? dezimal(r.zahl, 6) : '\\text{existiert nicht}';
  return { tex: t, exakt: r.art !== 'numerisch', naeherung: r.wert ? naeher(r.wert) : undefined, schritte: r.schritte, hinweis: r.art === 'unendlich' ? 'Unendlich ist keine Zahl. Man sagt, die Funktion divergiert bestimmt.' : undefined };
}
function summe(q: string, von: string, bis: string, produkt: boolean, variable?: string): Ergebnis {
  const a = lies(q), k = variable ?? einVar(a, 'k'), u = wertVon(lies(von)), o = wertVon(lies(bis));
  if (!Number.isInteger(u) || !Number.isInteger(o)) throw new Eingabefehler('Anfang und Ende müssen ganze Zahlen sein.');
  if (o - u > 5000) throw new Eingabefehler('Höchstens 5000 Summanden.');
  const zeichen = produkt ? '\\prod' : '\\sum', kopf = `${zeichen}_{${k}=${u}}^{${o}} ${tex(a, 1)}`;
  if (o < u) return aus(z(produkt ? 1 : 0), [{ text: produkt ? 'Das leere Produkt ist 1.' : 'Die leere Summe ist 0.', tex: kopf }]);
  const glieder: A[] = []; for (let i = u; i <= Math.min(o, u + 400); i++) glieder.push(vereinfache(ersetze(a, k, z(i))));
  if (o - u <= 400 && glieder.every((g) => g.t === 'z')) {
    const w = (glieder as { w: Bruch }[]).reduce((s, g) => (produkt ? s.mal(g.w) : s.plus(g.w)), produkt ? br(1) : NULL), zeige = glieder.slice(0, 5).map((g) => tex(g, 1)).join(produkt ? ' \\cdot ' : ' + ') + (glieder.length > 5 ? (produkt ? ' \\cdots ' : ' + \\dots + ') + tex(glieder[glieder.length - 1], 1) : '');
    return aus(z(w), [{ text: `${glieder.length} ${produkt ? 'Faktoren' : 'Summanden'} einsetzen`, tex: `${kopf} = ${zeige}` }, { text: 'Ausrechnen', tex: `= ${w.tex()}` }]);
  }
  const g = kompiliere(a); let w = produkt ? 1 : 0; for (let i = u; i <= o; i++) { const v = g({ [k]: i }); w = produkt ? w * v : w + v; }
  return { tex: dezimal(w, 9), exakt: false, schritte: [{ text: `Alle ${o - u + 1} Werte berechnet und verrechnet`, tex: `${kopf} \\approx ${dezimal(w, 9)}` }] };
}

/* ---------- Matrizen, Vektoren, Systeme ---------- */
/** „1 2; 3 4“ oder Zeilen untereinander */
export const liesMatrix = (q: string): Matrix => {
  const zeilen = q.split(/[;\n]/).map((s) => s.trim()).filter(Boolean).map((s) => s.split(/\s+/));
  if (!zeilen.length) throw new Eingabefehler('Trage zuerst Zahlen in die Matrix ein.');
  if (new Set(zeilen.map((s) => s.length)).size > 1) throw new Eingabefehler('Jede Zeile braucht gleich viele Einträge.');
  try { return matrix(zeilen); } catch (e) { throw new Eingabefehler((e as Error).message); }
};
const quadrat = (m: Matrix) => { if (m.length !== m[0].length) throw new Eingabefehler('Dafür muss die Matrix quadratisch sein.'); return m; };
export function matrixRechnung(op: string, a: Matrix, b?: Matrix): Ergebnis {
  const fertig = (m: Matrix, S: Schritt[]): Ergebnis => ({ tex: mTex(m), exakt: true, schritte: S });
  const bild = (m: Matrix) => (m.length === 2 && m[0].length === 2 && m.flat().every((c) => Math.abs(c.wert()) <= 3) ? { id: 'matrix', titel: 'Abbildung ansehen', werte: { a: m[0][0].wert(), b: m[0][1].wert(), c: m[1][0].wert(), d: m[1][1].wert() } } : undefined);
  switch (op) {
    case 'plus': case 'minus': {
      if (!b || a.length !== b.length || a[0].length !== b[0].length) throw new Eingabefehler('Addieren geht nur bei Matrizen gleicher Größe.');
      const r = mPlus(a, b, op === 'plus' ? 1 : -1); return fertig(r, [{ text: 'Einträge an derselben Stelle verrechnen', tex: `${mTex(a)} ${op === 'plus' ? '+' : '-'} ${mTex(b)} = ${mTex(r)}` }]);
    }
    case 'mal': return fertig(mMal(a, b!), malSchritte(a, b!));
    case 'transponiert': return fertig(transponiert(a), [{ text: 'Zeilen werden zu Spalten.', tex: `${mTex(a)}^{\\mathsf T} = ${mTex(transponiert(a))}` }]);
    case 'det': { const d = determinante(quadrat(a)); return { tex: d.tex(), exakt: true, naeherung: d.istGanz ? undefined : dezimal(d.wert()), schritte: determinanteSchritte(a), hinweis: d.istNull ? 'Die Determinante ist 0. Die Matrix ist nicht umkehrbar, ihre Spalten sind linear abhängig.' : undefined, werkzeug: bild(a) }; }
    case 'inverse': { const r = inverse(quadrat(a)); return { tex: r.inv ? mTex(r.inv) : '\\text{nicht umkehrbar}', exakt: true, schritte: r.schritte }; }
    case 'rang': { const g = gauss(a); return { tex: String(rang(a)), exakt: true, schritte: [{ text: 'Mit dem Gauß-Verfahren auf Stufenform bringen', tex: mTex(a) }, ...g.schritte, { text: `Es bleiben ${g.pivots.length} Zeilen, die nicht null sind. Das ist der Rang.` }] }; }
    default: {
      const e = eigen(quadrat(a)); if (a.length > 5) throw new Eingabefehler('Eigenwerte gibt es hier bis Größe 5.');
      return { tex: e.werte.length ? e.werte.map((w, i) => `\\lambda_{${i + 1}} ${w.a ? '=' : '\\approx'} ${w.a ? tex(w.a) : dezimal(w.wert)}`).join(',\\quad ') : '\\text{keine reellen Eigenwerte}', exakt: e.werte.every((w) => w.a), schritte: e.schritte, hinweis: e.komplex.length ? 'Es gibt nicht reelle Eigenwerte. Sie stehen im Rechenweg.' : undefined, werkzeug: bild(a) };
    }
  }
}
/** Lineares Gleichungssystem aus Textzeilen wie „2x + y = 5“ */
export function system(zeilen: string[]): Ergebnis {
  const G = zeilen.map((q) => { const t = q.split('='); if (t.length !== 2) throw new Eingabefehler(`„${q}“ ist keine Gleichung.`); return vereinfache(minus(lies(t[0]), lies(t[1]))); });
  const namen = [...new Set(G.flatMap((g) => [...variablen(g)]))].sort(); if (!namen.length) throw new Eingabefehler('Im System kommen keine Variablen vor.'); if (namen.length > 6 || zeilen.length > 6) throw new Eingabefehler('Höchstens sechs Gleichungen mit sechs Unbekannten.');
  const nullen = Object.fromEntries(namen.map((n) => [n, 0])), wert = (g: A, v: Record<string, number>) => { let r = g; for (const n of namen) r = ersetze(r, n, z(v[n])); const e = vereinfache(r); if (e.t !== 'z') throw new Eingabefehler('Das System ist nicht linear oder enthält Zahlen, die keine Brüche sind.'); return e.w; };
  const M: Matrix = [], b: Bruch[] = [];
  for (const g of G) {
    const c = wert(g, nullen), z1 = namen.map((n) => wert(g, { ...nullen, [n]: 1 }).minus(c));
    // Linear genau dann, wenn auch eine gemischte Stelle zur linearen Formel passt
    const probe = wert(g, Object.fromEntries(namen.map((n, i) => [n, i + 2]))), soll = z1.reduce((s, k, i) => s.plus(k.mal(br(i + 2))), c), probe2 = wert(g, Object.fromEntries(namen.map((n, i) => [n, -3 - 2 * i])));
    if (!probe.gleich(soll) || !probe2.gleich(z1.reduce((s, k, i) => s.plus(k.mal(br(-3 - 2 * i))), c))) throw new Eingabefehler('Das System ist nicht linear.');
    M.push(z1); b.push(c.neg());
  }
  const r = loeseSystem(M, b, namen), wz = namen.length === 2 && M.length === 2 && [...M.flat(), ...b].every((c) => c.istGanz && Math.abs(c.wert()) <= 9) ? { id: 'lgs', titel: 'Als Geraden ansehen', werte: { a1: M[0][0].wert(), b1: M[0][1].wert(), c1: b[0].wert(), a2: M[1][0].wert(), b2: M[1][1].wert(), c2: b[1].wert() } } : undefined;
  return { tex: r.art === 'eindeutig' ? r.loesung.map((c, i) => `${namen[i]} = ${c.tex()}`).join(',\\quad ') : r.art === 'keine' ? '\\mathbb{L} = \\{\\,\\}' : '\\text{unendlich viele Lösungen}', exakt: true, schritte: r.schritte, werkzeug: wz };
}
function vektoren(op: string, qa: string, qb: string): Ergebnis {
  const a = liesMatrix(qa.replace(/;/g, ' '))[0], b = liesMatrix(qb.replace(/;/g, ' '))[0], sp = (v: Bruch[]) => mTex(v.map((c) => [c])), k = (c: Bruch) => (c.istNegativ ? `(${c.tex()})` : c.tex());
  if (op !== 'laenge' && a.length !== b.length) throw new Eingabefehler('Beide Vektoren brauchen gleich viele Einträge.');
  const dot = (u: Bruch[], v: Bruch[]) => u.reduce((s, c, i) => s.plus(c.mal(v[i])), NULL), norm = (u: Bruch[]) => vereinfache(wurzel(z(dot(u, u)))), dotTex = (u: Bruch[], v: Bruch[]) => u.map((c, i) => `${k(c)} \\cdot ${k(v[i])}`).join(' + ');
  const l = (u: Bruch[], n: string): Schritt => ({ text: `Länge von $\\vec ${n}$`, tex: `|\\vec ${n}| = \\sqrt{${dotTex(u, u)}} = ${tex(norm(u))}` });
  switch (op) {
    case 'plus': case 'minus': { const r = a.map((c, i) => (op === 'plus' ? c.plus(b[i]) : c.minus(b[i]))); return { tex: sp(r), exakt: true, schritte: [{ text: 'Eintrag für Eintrag verrechnen', tex: `${sp(a)} ${op === 'plus' ? '+' : '-'} ${sp(b)} = ${sp(r)}` }] }; }
    case 'laenge': return aus(norm(a), [l(a, 'a')]);
    case 'skalar': { const d = dot(a, b); return aus(z(d), [{ text: 'Gleiche Einträge multiplizieren und addieren', tex: `\\vec a \\cdot \\vec b = ${dotTex(a, b)} = ${d.tex()}` }], { hinweis: d.istNull ? 'Das Skalarprodukt ist 0. Die Vektoren stehen senkrecht aufeinander, oder einer ist der Nullvektor.' : undefined }); }
    case 'kreuz': {
      if (a.length !== 3) throw new Eingabefehler('Das Kreuzprodukt gibt es nur für Vektoren mit drei Einträgen.');
      const m = (i: number, j: number) => a[i].mal(b[j]).minus(a[j].mal(b[i])), r = [m(1, 2), m(2, 0), m(0, 1)], t = (i: number, j: number) => `${k(a[i])} \\cdot ${k(b[j])} - ${k(a[j])} \\cdot ${k(b[i])}`;
      return { tex: sp(r), exakt: true, schritte: [{ text: 'Über Kreuz multiplizieren', tex: `\\vec a \\times \\vec b = \\begin{pmatrix} ${t(1, 2)} \\\\ ${t(2, 0)} \\\\ ${t(0, 1)} \\end{pmatrix} = ${sp(r)}` }, { text: 'Probe: Das Ergebnis steht senkrecht auf beiden Vektoren.', tex: `\\vec a \\cdot (\\vec a \\times \\vec b) = ${dot(a, r).tex()}, \\quad \\vec b \\cdot (\\vec a \\times \\vec b) = ${dot(b, r).tex()}` }, { text: 'Die Länge ist der Flächeninhalt des Parallelogramms.', tex: `|\\vec a \\times \\vec b| = ${tex(norm(r))}` }] };
    }
    case 'winkel': {
      const d = dot(a, b), na = dot(a, a), nb = dot(b, b); if (na.istNull || nb.istNull) throw new Eingabefehler('Mit dem Nullvektor gibt es keinen Winkel.');
      const c = d.wert() / Math.sqrt(na.wert() * nb.wert()), w = (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI, q = d.mal(d).durch(na.mal(nb)), glatt = [[0, 90], [0.25, 60], [0.5, 45], [0.75, 30], [1, 0]].find(([p]) => q.gleich(br(p * 4, 4))), exaktW = glatt ? (d.istNegativ ? 180 - glatt[1] : glatt[1]) : null;
      return { tex: exaktW !== null ? `${exaktW}^\\circ` : `${dezimal(w, 6)}^\\circ`, exakt: exaktW !== null, schritte: [{ text: 'Skalarprodukt', tex: `\\vec a \\cdot \\vec b = ${d.tex()}` }, l(a, 'a'), l(b, 'b'), { text: 'Kosinusformel nach dem Winkel auflösen', tex: `\\cos\\varphi = \\frac{\\vec a \\cdot \\vec b}{|\\vec a|\\,|\\vec b|} \\approx ${dezimal(c, 6)} \\quad\\Rightarrow\\quad \\varphi ${exaktW !== null ? '=' : '\\approx'} ${exaktW ?? dezimal(w, 6)}^\\circ` }] };
    }
    case 'projektion': { const nb = dot(b, b); if (nb.istNull) throw new Eingabefehler('Auf den Nullvektor kann man nicht projizieren.'); const f = dot(a, b).durch(nb), r = b.map((c) => c.mal(f)); return { tex: sp(r), exakt: true, schritte: [{ text: 'Anteil von $\\vec a$ in Richtung $\\vec b$', tex: `\\frac{\\vec a \\cdot \\vec b}{\\vec b \\cdot \\vec b} = \\frac{${dot(a, b).tex()}}{${nb.tex()}} = ${f.tex()}` }, { text: 'Mit $\\vec b$ multiplizieren', tex: `${f.tex()} \\cdot ${sp(b)} = ${sp(r)}` }] }; }
    default: { const r = rang([a, b]); return { tex: r < 2 ? '\\text{linear abhängig}' : '\\text{linear unabhängig}', exakt: true, schritte: [{ text: 'Beide Vektoren als Zeilen einer Matrix, dann Stufenform', tex: mTex([a, b]) }, ...gauss([a, b]).schritte, { text: r < 2 ? 'Es bleibt höchstens eine Zeile. Ein Vektor ist ein Vielfaches des anderen.' : 'Zwei Zeilen bleiben. Kein Vektor ist ein Vielfaches des anderen.' }] }; }
  }
}

/* ---------- Statistik ---------- */
export const liesDaten = (q: string): number[] => { const d = q.replace(/(\d),(\d)/g, '$1.$2').split(/[\s;]+/).filter(Boolean).map(Number); if (d.some((v) => !Number.isFinite(v))) throw new Eingabefehler('Trenne die Zahlen durch Leerzeichen oder Semikolon.'); if (!d.length) throw new Eingabefehler('Gib mindestens eine Zahl ein.'); return d; };
const genau = (d: number[]) => d.map((v) => Bruch.lies(String(v).includes('e') ? v.toFixed(12) : String(v)));
function kennwerte(q: string): Ergebnis {
  const d = liesDaten(q), n = d.length, B = genau(d), S = B.reduce((s, v) => s.plus(v), NULL), m = S.durch(br(n)), sortiert = [...d].sort((a, b) => a - b), Q = B.reduce((s, v) => s.plus(v.minus(m).mal(v.minus(m))), NULL), vP = Q.durch(br(n)), mod = modalwerte(d), z6 = (v: number) => dezimal(v, 6);
  return {
    tex: `\\bar x ${m.n < 1000n ? '=' : '\\approx'} ${m.n < 1000n ? m.tex() : z6(m.wert())}`, exakt: m.n < 1000n, naeherung: m.istGanz ? undefined : z6(m.wert()), schritte: [
      { text: 'Der Größe nach ordnen', tex: `${sortiert.slice(0, 24).map((v) => z6(v)).join(';\\ ')}${n > 24 ? ';\\ \\dots' : ''}` },
      { text: `Mittelwert: Summe geteilt durch Anzahl (${n} Werte)`, tex: `\\bar x = \\frac{${z6(S.wert())}}{${n}} ${m.istGanz ? '=' : '\\approx'} ${z6(m.wert())}` },
      { text: n % 2 ? 'Median: der Wert in der Mitte' : 'Median: Mittelwert der beiden Werte in der Mitte', tex: `\\tilde x = ${z6(median(d))}` },
      { text: mod.length ? 'Modalwert: am häufigsten' : 'Alle Werte kommen gleich oft vor. Einen Modalwert gibt es nicht.', ...(mod.length ? { tex: mod.map(z6).join(';\\ ') } : {}) },
      { text: 'Spannweite und Quartile (lineare Interpolation)', tex: `R = ${z6(sortiert[n - 1] - sortiert[0])}, \\quad Q_1 = ${z6(quantil(d, 0.25))}, \\quad Q_3 = ${z6(quantil(d, 0.75))}` },
      { text: 'Varianz und Standardabweichung der vorliegenden Daten (geteilt durch $n$)', tex: `s_n^2 = \\frac{1}{${n}}\\sum (x_i - \\bar x)^2 \\approx ${z6(vP.wert())}, \\quad s_n \\approx ${z6(Math.sqrt(vP.wert()))}` },
      ...(n > 1 ? [{ text: 'Als Schätzung aus einer Stichprobe (geteilt durch $n - 1$)', tex: `s^2 \\approx ${z6(Q.wert() / (n - 1))}, \\quad s \\approx ${z6(Math.sqrt(Q.wert() / (n - 1)))}` }] : []),
      { text: 'Häufigkeiten', tex: [...haeufigkeiten(sortiert)].slice(0, 10).map(([v, h]) => `${z6(v)}:\\ ${h}`).join(',\\quad ') },
    ],
  };
}
function regressionE(qx: string, qy: string): Ergebnis {
  const xs = liesDaten(qx), ys = liesDaten(qy); if (xs.length !== ys.length) throw new Eingabefehler(`x hat ${xs.length} Werte, y hat ${ys.length}. Es müssen gleich viele sein.`); if (new Set(xs).size < 2) throw new Eingabefehler('Es braucht mindestens zwei verschiedene x-Werte.');
  const { m, b, r } = regression(xs, ys), n = xs.length, mx = xs.reduce((s, v) => s + v, 0) / n, my = ys.reduce((s, v) => s + v, 0) / n, sxy = xs.reduce((s, v, i) => s + (v - mx) * (ys[i] - my), 0), sxx = xs.reduce((s, v) => s + (v - mx) ** 2, 0), d = (v: number) => dezimal(v, 5);
  return { tex: `y = ${d(m)}\\,x ${b < 0 ? '-' : '+'} ${d(Math.abs(b))}`, exakt: false, schritte: [{ text: 'Mittelwerte', tex: `\\bar x \\approx ${d(mx)}, \\quad \\bar y \\approx ${d(my)}` }, { text: 'Steigung aus den Abweichungen', tex: `m = \\frac{\\sum (x_i-\\bar x)(y_i-\\bar y)}{\\sum (x_i-\\bar x)^2} \\approx \\frac{${d(sxy)}}{${d(sxx)}} \\approx ${d(m)}` }, { text: 'Die Gerade geht durch den Schwerpunkt.', tex: `b = \\bar y - m\\bar x \\approx ${d(b)}` }, { text: 'Korrelationskoeffizient. Er misst nur den linearen Zusammenhang und sagt nichts über Ursachen.', tex: Number.isFinite(r) ? `r \\approx ${d(r)}, \\quad r^2 \\approx ${d(r * r)}` : '\\text{alle y-Werte gleich, } r \\text{ ist nicht definiert}' }] };
}
function verteilung(w: Record<string, string>): Ergebnis {
  const v = (q: string, was: string) => { const x = wertVon(lies(q)); if (!Number.isFinite(x)) throw new Eingabefehler(`${was} muss eine Zahl sein.`); return x; }, d = (x: number) => dezimal(x, 6), P = (x: number, S: Schritt[], h?: string, wz?: Ergebnis['werkzeug']): Ergebnis => ({ tex: d(x), exakt: false, schritte: S, hinweis: h, werkzeug: wz });
  if (w.art === 'binomial') {
    const n = v(w.n, 'n'), p = v(w.p, 'p'), a = v(w.von, 'von'), b = v(w.bis, 'bis'); if (!Number.isInteger(n) || n < 1 || n > 1000 || p < 0 || p > 1) throw new Eingabefehler('n muss eine ganze Zahl von 1 bis 1000 sein, p zwischen 0 und 1.');
    const s = binomialF(n, p, Math.floor(b)) - (a > 0 ? binomialF(n, p, Math.ceil(a) - 1) : 0), eins = a === b;
    return P(eins ? binomialP(n, p, a) : s, [{ text: 'Erwartungswert und Standardabweichung', tex: `\\mu = np = ${d(n * p)}, \\quad \\sigma = \\sqrt{np(1-p)} \\approx ${d(Math.sqrt(n * p * (1 - p)))}` }, eins ? { text: 'Bernoulli-Formel', tex: `P(X = ${a}) = \\binom{${n}}{${a}} \\cdot ${d(p)}^{${a}} \\cdot ${d(1 - p)}^{${n - a}}${n <= 60 ? ` = ${binom(n, a)} \\cdot ${d(p)}^{${a}} \\cdot ${d(1 - p)}^{${n - a}}` : ''} \\approx ${d(binomialP(n, p, a))}` } : { text: 'Einzelwahrscheinlichkeiten addieren', tex: `P(${a} \\le X \\le ${b}) = \\sum_{k=${a}}^{${b}} \\binom{${n}}{k}\\, ${d(p)}^k\\, ${d(1 - p)}^{${n}-k} \\approx ${d(s)}` }], 'Setzt unabhängige Versuche mit gleicher Trefferwahrscheinlichkeit voraus.', n <= 100 ? { id: 'binomial', titel: 'Verteilung ansehen', werte: { n, p, von: Math.max(0, Math.min(100, a)), bis: Math.max(0, Math.min(100, b)) } } : undefined);
  }
  if (w.art === 'normal') {
    const m = v(w.mu, 'μ'), s = v(w.sigma, 'σ'), a = v(w.von, 'von'), b = v(w.bis, 'bis'); if (s <= 0) throw new Eingabefehler('σ muss größer als 0 sein.');
    const x = normalF(b, m, s) - normalF(a, m, s);
    return P(x, [{ text: 'Standardisieren', tex: `z_1 = \\frac{${d(a)} - ${m < 0 ? `(${d(m)})` : d(m)}}{${d(s)}} \\approx ${d((a - m) / s)}, \\quad z_2 \\approx ${d((b - m) / s)}` }, { text: 'Fläche unter der Glockenkurve', tex: `P(${d(a)} \\le X \\le ${d(b)}) = \\Phi(z_2) - \\Phi(z_1) \\approx ${d(normalF(b, m, s))} - ${d(normalF(a, m, s))} \\approx ${d(x)}` }, { text: 'Dichte in der Mitte', tex: `\\varphi(\\mu) \\approx ${d(dichte(m, m, s))}` }]);
  }
  if (w.art === 'poisson') { const l = v(w.lambda, 'λ'), k = v(w.k, 'k'); if (l <= 0 || !Number.isInteger(k) || k < 0) throw new Eingabefehler('λ muss positiv sein, k eine natürliche Zahl.'); return P(poissonP(l, k), [{ text: 'Poisson-Formel', tex: `P(X = ${k}) = \\frac{${d(l)}^{${k}}}{${k}!}\\,\\mathrm{e}^{-${d(l)}} \\approx ${d(poissonP(l, k))}` }]); }
  const p = v(w.quantil, 'p'), f = v(w.fg || '0', 'Freiheitsgrade'); if (p <= 0 || p >= 1) throw new Eingabefehler('p muss zwischen 0 und 1 liegen.');
  const q = f > 0 ? tQuantil(p, f) : normalQuantil(p);
  return P(q, [{ text: f > 0 ? `Gesucht ist die Stelle, links von der die t-Verteilung mit ${f} Freiheitsgraden den Anteil ${d(p)} hat.` : `Gesucht ist die Stelle, links von der die Standardnormalverteilung den Anteil ${d(p)} hat.`, tex: f > 0 ? `t_{${d(p)};\\,${f}} \\approx ${d(q)}, \\quad F(${d(q)}) \\approx ${d(tF(q, f))}` : `z_{${d(p)}} \\approx ${d(q)}, \\quad \\Phi(${d(q)}) \\approx ${d(normalF(q))}` }]);
}

/* ---------- Zahlen und komplexe Zahlen ---------- */
function zahlentheorie(w: Record<string, string>): Ergebnis {
  const ganz = (q: string, was: string) => { const x = wertVon(lies(q)); if (!Number.isSafeInteger(x)) throw new Eingabefehler(`${was} muss eine ganze Zahl sein.`); return x; };
  const n = ganz(w.n, 'n'), g = (t: string, S: Schritt[], h?: string): Ergebnis => ({ tex: t, exakt: true, schritte: S, hinweis: h });
  if (w.op === 'zerlegen') {
    if (n < 2 || n > 1e12) throw new Eingabefehler('Bitte eine ganze Zahl von 2 bis 1 000 000 000 000.');
    const S: Schritt[] = []; let r = n; for (let p = 2; p * p <= r; p += p === 2 ? 1 : 2) while (r % p === 0) { S.push({ text: `Durch ${p} teilbar`, tex: `${r} = ${p} \\cdot ${r / p}` }); r /= p; }
    const T = n <= 1e8 ? teiler(n) : []; if (r > 1) S.push({ text: `${r} ist eine Primzahl.` }); if (T.length) S.push({ text: `${T.length} Teiler`, tex: T.length <= 40 ? T.join(',\\ ') : `${T.slice(0, 40).join(',\\ ')},\\ \\dots` });
    return g(primTex(n), S, istPrim(n) ? `${n} ist eine Primzahl.` : undefined);
  }
  if (w.op === 'basis') {
    const b = ganz(w.m, 'Die Basis'); if (b < 2 || b > 16 || n < 0) throw new Eingabefehler('Basis von 2 bis 16, Zahl ab 0.');
    const S: Schritt[] = []; let r = n; do { S.push({ text: 'Durch die Basis teilen und den Rest notieren', tex: `${r} : ${b} = ${Math.floor(r / b)} \\text{ Rest } ${(r % b).toString(16).toUpperCase()}` }); r = Math.floor(r / b); } while (r > 0 && S.length < 60);
    return g(`\\mathtt{${n.toString(b).toUpperCase()}}_{${b}}`, [...S, { text: 'Die Reste von unten nach oben gelesen ergeben die Ziffern.' }]);
  }
  const m = ganz(w.m, 'm');
  if (w.op === 'ggt') {
    if (!n || !m) throw new Eingabefehler('Beide Zahlen müssen ungleich 0 sein.');
    const e = erweiterterEuklid(Math.abs(n), Math.abs(m));
    return g(`\\operatorname{ggT} = ${ggt(n, m)},\\quad \\operatorname{kgV} = ${kgv(n, m)}`, [...euklid(Math.abs(n), Math.abs(m)).map((s) => ({ text: 'Mit Rest teilen', tex: `${s.a} = ${s.q} \\cdot ${s.b} + ${s.r}` })), { text: 'Der letzte Rest ungleich 0 ist der größte gemeinsame Teiler.' }, { text: 'Als Kombination beider Zahlen (Bézout)', tex: `${e.g} = ${e.s} \\cdot ${Math.abs(n)} + (${e.t}) \\cdot ${Math.abs(m)}` }, { text: 'Produkt geteilt durch ggT', tex: `\\operatorname{kgV} = \\frac{${Math.abs(n)} \\cdot ${Math.abs(m)}}{${ggt(n, m)}} = ${kgv(n, m)}` }]);
  }
  const k = ganz(w.k, 'Der Exponent'); if (m < 1 || k < 0) throw new Eingabefehler('Der Modul muss positiv sein, der Exponent mindestens 0.');
  return g(`${n}^{${k}} \\equiv ${potenzMod(n, k, m)} \\pmod{${m}}`, [{ text: 'Schnelles Potenzieren: Der Exponent wird in Zweierpotenzen zerlegt, nach jedem Quadrieren wird der Rest gebildet.', tex: `${k} = (${k.toString(2)})_2` }, { text: 'Eulersche Phi-Funktion des Moduls', tex: `\\varphi(${m}) = ${m <= 1e9 ? phi(m) : '\\dots'}` }]);
}
function komplex(w: Record<string, string>): Ergebnis {
  const a = komplexWert(w.z), wz = (op: string, extra: Werte = {}) => (Math.abs(a.re) <= 4 && Math.abs(a.im) <= 4 ? { id: 'komplex', titel: 'In der Zahlenebene ansehen', werte: { op, re: a.re, im: a.im, ...extra } } : undefined);
  if (w.op === 'polar') { const S = polarSchritte(a); return { tex: kTex(a), exakt: istExakt(a), schritte: S, naeherung: undefined, werkzeug: wz('zeigen') }; }
  if (w.op === 'wurzel') {
    const n = Number(w.n); if (!Number.isInteger(n) || n < 2 || n > 12) throw new Eingabefehler('Der Wurzelexponent muss zwischen 2 und 12 liegen.'); const W = kWurzeln(a, n);
    return { tex: W.map((q, i) => `w_{${i}} \\approx ${kTex(q)}`).join(',\\ '), exakt: false, schritte: [...polarSchritte(a), { text: `Betrag: ${n}-te Wurzel. Winkel: durch ${n} teilen, dann immer $\\frac{2\\pi}{${n}}$ weiter.`, tex: `|w| = \\sqrt[${n}]{${betragTex(a)}} \\approx ${dezimal(kBetrag(a) ** (1 / n))}, \\quad \\varphi_0 \\approx ${dezimal(kArg(a) / n)}` }, { text: `Die ${n} Lösungen bilden ein regelmäßiges ${n === 2 ? 'Paar gegenüberliegender Punkte' : `${n}-Eck`}.` }], werkzeug: wz('wurzel', { n }) };
  }
  if (w.op === 'potenz') { const n = Number(w.n); if (!Number.isInteger(n) || Math.abs(n) > 200) throw new Eingabefehler('Der Exponent muss eine ganze Zahl bis 200 sein.'); const r = kHoch(a, n); return { tex: kTex(r), exakt: istExakt(r), schritte: [...polarSchritte(a), { text: 'Moivre: Der Betrag wird potenziert, der Winkel vervielfacht.', tex: `|z^{${n}}| = ${dezimal(kBetrag(a) ** n)}, \\quad ${n}\\varphi \\approx ${dezimal(n * kArg(a))}` }] }; }
  const b = komplexWert(w.w), f = { plus: kPlus, minus: kMinus, mal: kMal, geteilt: kDurch }[w.op]!, r = f(a, b), A1 = kTex(a), B1 = kTex(b);
  const text = { plus: 'Real- und Imaginärteile getrennt addieren', minus: 'Real- und Imaginärteile getrennt subtrahieren', mal: 'Ausmultiplizieren und $\\mathrm{i}^2 = -1$ benutzen', geteilt: 'Mit der konjugierten Zahl des Nenners erweitern. Der Nenner wird reell.' }[w.op]!, zeichen = { plus: '+', minus: '-', mal: '\\cdot', geteilt: ':' }[w.op]!;
  const S: Schritt[] = [{ text, tex: `(${A1}) ${zeichen} (${B1}) = ${kTex(r)}` }];
  if (w.op === 'mal' || w.op === 'geteilt') S.push({ text: w.op === 'mal' ? 'Geometrisch: Beträge multiplizieren, Winkel addieren. Das ist eine Drehstreckung.' : 'Geometrisch: Beträge teilen, Winkel subtrahieren.', tex: `|z| \\approx ${dezimal(kBetrag(a))},\\ |w| \\approx ${dezimal(kBetrag(b))},\\ |\\text{Ergebnis}| \\approx ${dezimal(kBetrag(r))}` });
  return { tex: kTex(r), exakt: istExakt(r), schritte: S, werkzeug: w.op === 'minus' ? undefined : wz(w.op, Math.abs(b.re) <= 4 && Math.abs(b.im) <= 4 ? { re2: b.re, im2: b.im } : {}) };
}

export const gleichungErgebnis = (q: string): Ergebnis => {
  const r = loeseGleichung(q);
  return { tex: r.alle ? '\\mathbb{L} = \\mathbb{D}' : r.loesungen.length ? r.loesungen.map((l, i) => `${r.variable}${r.loesungen.length > 1 ? `_{${i + 1}}` : ''} ${l.exakt ? '=' : '\\approx'} ${l.tex}`).join(',\\quad ') : '\\mathbb{L} = \\{\\,\\}', exakt: true, naeherung: r.loesungen.length === 1 && r.loesungen[0].a ? naeher(r.loesungen[0].a) : undefined, schritte: [{ text: `**${r.typ}.** ${r.methode}` }, ...r.schritte], hinweis: r.hinweis ?? (r.alle ? 'Jede Zahl aus dem Definitionsbereich löst die Gleichung.' : undefined), werkzeug: { id: 'gleichung', titel: 'Im Gleichungs-Explorer ansehen', werte: { gleichung: q } } };
};
/** Nullstellen, Extrem- und Wendestellen einer Funktion */
function untersuche(q: string): Ergebnis {
  const a = lies(q), x = einVar(a), d1 = ableiten(a, x), d2 = ableiten(d1, x), d3 = ableiten(d2, x), S: GSchritt[] = [], g = (n: number) => dezimal(n, 6);
  const null0 = (f: A) => { try { return loeseGleichung([f, z(0)], x); } catch { return null; } };
  const punkte = (f: A, w: { tex: string; wert: number; exakt: boolean; a: A | null }) => { const y = w.a ? kurz(ersetze(f, x, w.a)) : null; return `\\left(${w.tex} \\mid ${y ? tex(y) : g(kompiliere(f)({ [x]: w.wert }))}\\right)`; };
  const n0 = null0(a), n1 = null0(d1), n2 = null0(d2), F2 = kompiliere(d2), F3 = kompiliere(d3), F1 = kompiliere(d1);
  S.push({ text: 'Nullstellen: $f(x) = 0$', tex: n0?.loesungen.length ? n0.loesungen.map((l) => `${x} ${l.exakt ? '=' : '\\approx'} ${l.tex}`).join(',\\quad ') : '\\text{keine gefunden}' }, { text: 'Erste und zweite Ableitung', tex: `f'(${x}) = ${tex(d1)}, \\qquad f''(${x}) = ${tex(d2)}` });
  const ext: string[] = [];
  for (const l of n1?.loesungen ?? []) {
    const k = F2({ [x]: l.wert }), h = 1e-3 * Math.max(1, Math.abs(l.wert)), li = F1({ [x]: l.wert - h }), re = F1({ [x]: l.wert + h }), art = Math.abs(k) > 1e-9 ? (k > 0 ? 'Minimum' : 'Maximum') : li * re < 0 ? (re > 0 ? 'Minimum' : 'Maximum') : 'Sattelpunkt';
    S.push({ text: `$f'(${l.tex}) = 0$, ${Math.abs(k) > 1e-9 ? `$f''(${l.tex}) ${k > 0 ? '> 0' : '< 0'}$` : 'die zweite Ableitung ist dort ebenfalls 0, es entscheidet der Vorzeichenwechsel von $f\'$'}: ${art}`, tex: punkte(a, l) }); ext.push(`\\text{${art === 'Sattelpunkt' ? 'Sattelpunkt' : art === 'Minimum' ? 'Min' : 'Max'}}\\,${punkte(a, l)}`);
  }
  if (!ext.length) S.push({ text: 'Die erste Ableitung hat keine Nullstelle. Es gibt keine Extrempunkte im Inneren des Definitionsbereichs.' });
  for (const l of n2?.loesungen ?? []) { const h = 1e-3 * Math.max(1, Math.abs(l.wert)), wechsel = F2({ [x]: l.wert - h }) * F2({ [x]: l.wert + h }) < 0; if (wechsel || Math.abs(F3({ [x]: l.wert })) > 1e-9) { S.push({ text: `$f''(${l.tex}) = 0$ mit Wechsel der Krümmung: Wendepunkt`, tex: punkte(a, l) }); ext.push(`\\text{WP}\\,${punkte(a, l)}`); } }
  return { tex: ext.join(',\\ ') || '\\text{keine besonderen Punkte}', exakt: [...(n0?.loesungen ?? []), ...(n1?.loesungen ?? []), ...(n2?.loesungen ?? [])].every((l) => l.exakt), schritte: S, hinweis: 'Bei Funktionen, die sich nicht exakt lösen lassen, sucht der Rechner numerisch in einem endlichen Bereich.', werkzeug: x === 'x' ? { id: 'funktionen', titel: 'Graph ansehen', werte: { f: q } } : undefined };
}

const A2 = '1 2; 3 4', op = (k: string, ...v: string[]) => (w: Record<string, string>) => v.includes(w[k]);
export const MODI: Modus[] = [
  { id: 'rechnen', titel: 'Rechnen', kurz: 'Grundrechenarten, Brüche, Potenzen, Wurzeln, Logarithmen, Winkelfunktionen. Exakt, mit Näherung daneben.', felder: [{ key: 'q', label: 'Ausdruck', typ: 'ausdruck', start: '(3/4 + 1/6) * 2^3', hinweis: 'Winkel im Bogenmaß: sin(30*pi/180) sind 30 Grad.' }], beispiele: [['Wurzeln', { q: 'sqrt(12) + sqrt(27)' }], ['Logarithmus', { q: 'log(2; 32) + ln(e^3)' }], ['Winkel', { q: 'sin(pi/6) + cos(pi/4)^2' }], ['Term', { q: '(x+3)^2 - (x-3)^2' }]], rechne: (w) => rechnen(w.q) },
  { id: 'brueche', titel: 'Brüche', kurz: 'Zwei Brüche verrechnen oder vergleichen, mit Hauptnenner und Kürzen.', felder: [{ key: 'a', label: 'Erster Bruch', typ: 'ausdruck', start: '5/6' }, { key: 'op', label: 'Rechenart', typ: 'auswahl', start: 'plus', optionen: [['plus', 'plus'], ['minus', 'minus'], ['mal', 'mal'], ['geteilt', 'geteilt durch'], ['vergleich', 'vergleichen']] }, { key: 'b', label: 'Zweiter Bruch', typ: 'ausdruck', start: '3/8' }], beispiele: [['Teilen', { a: '3/2', op: 'geteilt', b: '1/4' }], ['Dezimalzahl', { a: '0,75', op: 'mal', b: '2/3' }]], rechne: (w) => bruchweg(w.op, alsZahl(w.a, 'Der erste Bruch'), alsZahl(w.b, 'Der zweite Bruch')) },
  { id: 'gleichung', titel: 'Gleichungen', kurz: 'Linear, quadratisch, mit Brüchen, Wurzeln, Exponenten oder Logarithmen.', felder: [{ key: 'q', label: 'Gleichung', typ: 'ausdruck', start: 'x^2 - 5x + 6 = 0' }], beispiele: [['Linear', { q: '3(x - 2) = x + 4' }], ['Bruch', { q: '2/x + 1/(x+1) = 1' }], ['Wurzel', { q: 'sqrt(x + 6) = x' }], ['Exponential', { q: '2^x = 10' }], ['Logarithmus', { q: 'ln(x) + ln(x-1) = ln(6)' }]], rechne: (w) => gleichungErgebnis(w.q) },
  { id: 'system', titel: 'Gleichungssysteme', kurz: 'Bis zu sechs lineare Gleichungen mit dem Gauß-Verfahren.', felder: [{ key: 'q', label: 'Gleichungen, eine je Zeile', typ: 'liste', start: '2x + y = 7\nx - y = 2' }], beispiele: [['Drei Unbekannte', { q: 'x + y + z = 6\n2x - y + z = 3\nx + 2y - z = 2' }], ['Unendlich viele', { q: 'x + y = 2\n2x + 2y = 4' }], ['Keine Lösung', { q: 'x + y = 2\nx + y = 3' }]], rechne: (w) => system(w.q.split('\n').map((s) => s.trim()).filter(Boolean)) },
  { id: 'untersuchung', titel: 'Funktion untersuchen', kurz: 'Nullstellen, Extrempunkte, Sattel- und Wendepunkte.', felder: [{ key: 'q', label: 'f(x) =', typ: 'ausdruck', start: 'x^3 - 3x' }], beispiele: [['Vierter Grad', { q: 'x^4 - 2x^2' }], ['Mit e', { q: 'x*e^(-x)' }], ['Sattelpunkt', { q: 'x^3' }]], rechne: (w) => untersuche(w.q) },
  { id: 'ableitung', titel: 'Ableitungen', kurz: 'Jede Regel wird genannt: Potenz-, Produkt-, Quotienten- und Kettenregel.', felder: [{ key: 'q', label: 'f(x) =', typ: 'ausdruck', start: 'x^2 * sin(x)' }, { key: 'n', label: 'Wievielte Ableitung', typ: 'auswahl', start: '1', optionen: [['1', 'erste'], ['2', 'zweite'], ['3', 'dritte'], ['4', 'vierte']] }], beispiele: [['Kettenregel', { q: 'e^(x^2)', n: '1' }], ['Quotient', { q: '(x^2+1)/(x-1)', n: '1' }], ['Zweite', { q: 'ln(x)', n: '2' }]], rechne: (w) => ableitung(w.q, Number(w.n)) },
  { id: 'integral', titel: 'Integrale', kurz: 'Stammfunktion mit Rechenweg, mit Grenzen auch der Flächenwert.', felder: [{ key: 'q', label: 'f(x) =', typ: 'ausdruck', start: 'x*e^x' }, { key: 'von', label: 'Untere Grenze', typ: 'ausdruck', start: '', hinweis: 'Ohne Grenzen kommt die Stammfunktion heraus.' }, { key: 'bis', label: 'Obere Grenze', typ: 'ausdruck', start: '' }], beispiele: [['Fläche', { q: '4 - x^2', von: '-2', bis: '2' }], ['Substitution', { q: 'x*cos(x^2)', von: '', bis: '' }], ['Nur numerisch', { q: 'e^(-x^2)', von: '0', bis: '1' }]], rechne: (w) => integralE(w.q, w.von, w.bis) },
  { id: 'grenzwert', titel: 'Grenzwerte', kurz: 'An einer Stelle oder im Unendlichen, mit Kürzen und der Regel von de l’Hospital.', felder: [{ key: 'q', label: 'Ausdruck', typ: 'ausdruck', start: 'sin(x)/x' }, { key: 'gegen', label: 'x geht gegen', typ: 'text', start: '0', hinweis: 'Für Unendlich oo oder -oo schreiben.' }, { key: 'seite', label: 'Von welcher Seite', typ: 'auswahl', start: 'beide', optionen: [['beide', 'von beiden Seiten'], ['links', 'von links'], ['rechts', 'von rechts']] }], beispiele: [['Kürzen', { q: '(x^2-4)/(x-2)', gegen: '2', seite: 'beide' }], ['Unendlich', { q: '(3x^2+1)/(2x^2-x)', gegen: 'oo', seite: 'beide' }], ['Einseitig', { q: '1/x', gegen: '0', seite: 'rechts' }]], rechne: (w) => grenz(w.q, w.gegen, w.seite as Seite) },
  { id: 'summe', titel: 'Summen und Produkte', kurz: 'Endliche Summen und Produkte, exakt mit Brüchen.', felder: [{ key: 'q', label: 'Ausdruck in k', typ: 'ausdruck', start: 'k^2' }, { key: 'von', label: 'k von', typ: 'ausdruck', start: '1' }, { key: 'bis', label: 'k bis', typ: 'ausdruck', start: '10' }, { key: 'art', label: 'Art', typ: 'auswahl', start: 'summe', optionen: [['summe', 'Summe'], ['produkt', 'Produkt']] }], beispiele: [['Geometrisch', { q: '1/2^k', von: '0', bis: '8', art: 'summe' }], ['Fakultät', { q: 'k', von: '1', bis: '12', art: 'produkt' }]], rechne: (w) => summe(w.q, w.von, w.bis, w.art === 'produkt') },
  { id: 'matrix', titel: 'Matrizen', kurz: 'Addieren, multiplizieren, transponieren, invertieren, Determinante, Rang, Eigenwerte.', felder: [{ key: 'op', label: 'Was rechnen?', typ: 'auswahl', start: 'mal', optionen: [['mal', 'A · B'], ['plus', 'A + B'], ['minus', 'A − B'], ['transponiert', 'Transponierte von A'], ['det', 'Determinante von A'], ['inverse', 'Inverse von A'], ['rang', 'Rang von A'], ['eigen', 'Eigenwerte von A']] }, { key: 'a', label: 'Matrix A', typ: 'matrix', start: A2 }, { key: 'b', label: 'Matrix B', typ: 'matrix', start: '0 1; 1 0', wenn: op('op', 'mal', 'plus', 'minus') }], beispiele: [['Eigenwerte', { op: 'eigen', a: '2 1; 1 2' }], ['Inverse', { op: 'inverse', a: '2 1; 5 3' }], ['Determinante 3 × 3', { op: 'det', a: '1 2 3; 0 1 4; 5 6 0' }]], rechne: (w) => matrixRechnung(w.op, liesMatrix(w.a), op('op', 'mal', 'plus', 'minus')(w) ? liesMatrix(w.b) : undefined) },
  { id: 'vektor', titel: 'Vektoren', kurz: 'Summe, Länge, Skalar- und Kreuzprodukt, Winkel, Projektion, lineare Abhängigkeit.', felder: [{ key: 'op', label: 'Was rechnen?', typ: 'auswahl', start: 'winkel', optionen: [['plus', 'a + b'], ['minus', 'a − b'], ['laenge', 'Länge von a'], ['skalar', 'Skalarprodukt'], ['kreuz', 'Kreuzprodukt'], ['winkel', 'Winkel'], ['projektion', 'Projektion von a auf b'], ['abhaengig', 'linear abhängig?']] }, { key: 'a', label: 'Vektor a', typ: 'text', start: '1 0 1', hinweis: 'Einträge durch Leerzeichen trennen.' }, { key: 'b', label: 'Vektor b', typ: 'text', start: '0 1 1', wenn: (w) => w.op !== 'laenge' }], beispiele: [['Kreuzprodukt', { op: 'kreuz', a: '1 2 3', b: '4 5 6' }], ['Projektion', { op: 'projektion', a: '3 4', b: '1 0' }]], rechne: (w) => vektoren(w.op, w.a, w.op === 'laenge' ? w.a : w.b) },
  { id: 'komplex', titel: 'Komplexe Zahlen', kurz: 'Alle Rechenarten, Polarform, Potenzen und Wurzeln.', felder: [{ key: 'z', label: 'z =', typ: 'ausdruck', start: '2 + i' }, { key: 'op', label: 'Was rechnen?', typ: 'auswahl', start: 'mal', optionen: [['plus', 'z + w'], ['minus', 'z − w'], ['mal', 'z · w'], ['geteilt', 'z : w'], ['polar', 'Polarform von z'], ['potenz', 'Potenz von z'], ['wurzel', 'Alle Wurzeln von z']] }, { key: 'w', label: 'w =', typ: 'ausdruck', start: '1 - 3i', wenn: op('op', 'plus', 'minus', 'mal', 'geteilt') }, { key: 'n', label: 'n =', typ: 'text', start: '3', wenn: op('op', 'potenz', 'wurzel') }], beispiele: [['Einheitswurzeln', { z: '1', op: 'wurzel', n: '5' }], ['Polarform', { z: '1 + i', op: 'polar' }], ['Teilen', { z: '3 + 4i', op: 'geteilt', w: '1 - 2i' }]], rechne: komplex },
  { id: 'statistik', titel: 'Statistik', kurz: 'Mittelwert, Median, Streuung und Quartile einer Datenreihe.', felder: [{ key: 'd', label: 'Daten', typ: 'liste', start: '4 8 6 5 3 7 8 9', hinweis: 'Zahlen durch Leerzeichen trennen.' }], beispiele: [['Mit Ausreißer', { d: '2 3 3 4 4 5 40' }]], rechne: (w) => kennwerte(w.d) },
  { id: 'regression', titel: 'Regression', kurz: 'Ausgleichsgerade und Korrelation zu Wertepaaren.', felder: [{ key: 'x', label: 'x-Werte', typ: 'liste', start: '1 2 3 4 5' }, { key: 'y', label: 'y-Werte', typ: 'liste', start: '2,1 3,9 6,2 7,8 10,1' }], beispiele: [['Fallend', { x: '0 1 2 3', y: '9 7 4 2' }]], rechne: (w) => regressionE(w.x, w.y) },
  { id: 'verteilung', titel: 'Verteilungen', kurz: 'Binomial-, Normal- und Poissonverteilung, dazu Quantile.', felder: [{ key: 'art', label: 'Verteilung', typ: 'auswahl', start: 'binomial', optionen: [['binomial', 'Binomialverteilung'], ['normal', 'Normalverteilung'], ['poisson', 'Poissonverteilung'], ['quantil', 'Quantil (Normal oder t)']] }, { key: 'n', label: 'Anzahl n', typ: 'text', start: '20', wenn: op('art', 'binomial') }, { key: 'p', label: 'Trefferwahrscheinlichkeit p', typ: 'ausdruck', start: '0,4', wenn: op('art', 'binomial') }, { key: 'mu', label: 'Erwartungswert μ', typ: 'ausdruck', start: '100', wenn: op('art', 'normal') }, { key: 'sigma', label: 'Standardabweichung σ', typ: 'ausdruck', start: '15', wenn: op('art', 'normal') }, { key: 'von', label: 'von', typ: 'ausdruck', start: '6', wenn: op('art', 'binomial', 'normal') }, { key: 'bis', label: 'bis', typ: 'ausdruck', start: '10', wenn: op('art', 'binomial', 'normal') }, { key: 'lambda', label: 'Mittlere Anzahl λ', typ: 'ausdruck', start: '3', wenn: op('art', 'poisson') }, { key: 'k', label: 'k', typ: 'text', start: '5', wenn: op('art', 'poisson') }, { key: 'quantil', label: 'Anteil links davon', typ: 'ausdruck', start: '0,975', wenn: op('art', 'quantil') }, { key: 'fg', label: 'Freiheitsgrade (0 für Normalverteilung)', typ: 'text', start: '0', wenn: op('art', 'quantil') }], beispiele: [['IQ über 115 bis 145', { art: 'normal', mu: '100', sigma: '15', von: '115', bis: '145' }], ['Genau 3 Sechsen', { art: 'binomial', n: '10', p: '1/6', von: '3', bis: '3' }]], rechne: verteilung },
  { id: 'zahlentheorie', titel: 'Teiler und Primzahlen', kurz: 'Primfaktoren, ggT und kgV, Zahlensysteme, Potenzen mit Rest.', felder: [{ key: 'op', label: 'Was rechnen?', typ: 'auswahl', start: 'zerlegen', optionen: [['zerlegen', 'Primfaktoren und Teiler'], ['ggt', 'ggT und kgV'], ['basis', 'In ein Zahlensystem umwandeln'], ['modpotenz', 'Potenz modulo m']] }, { key: 'n', label: 'Zahl n', typ: 'text', start: '360' }, { key: 'k', label: 'Exponent k', typ: 'text', start: '100', wenn: op('op', 'modpotenz') }, { key: 'm', label: 'Zweite Zahl, Basis oder Modul', typ: 'text', start: '2', wenn: (w) => w.op !== 'zerlegen' }], beispiele: [['ggT', { op: 'ggt', n: '84', m: '36' }], ['Binär', { op: 'basis', n: '2026', m: '2' }], ['Rest', { op: 'modpotenz', n: '3', k: '200', m: '7' }]], rechne: zahlentheorie },
];
export const modusById = new Map(MODI.map((m) => [m.id, m]));
export const startfelder = (m: Modus): Record<string, string> => Object.fromEntries(m.felder.map((f) => [f.key, f.start]));

export { summe, integralE, grenz, ableitung, rechnen };
