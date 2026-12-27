import type { Schritt } from './analysis';
import { type A, E, PI, alsText, durch, enthaelt, entwickle, ersetze, f, hoch, istZahl, kompiliere, kurz, liesGleichung, mal, minus, neg, plus, s, tex, variablen, vereinfache, wertVon, wurzel, z } from './ausdruck';
import { Bruch, EINS, NULL, br } from './bruch';
import { nullstellen } from './numerik';
import { type Poly, alsAusdruck, faktorisiere, pGgT, pDurch, pMal, pMinus, pSkal, pWert, primitiv, rational, rationaleNullstellen, reelleNullstellen } from './polynom';

export interface GSchritt extends Schritt { /** Umformung, die auf beiden Seiten geschieht, etwa „− 3x“ */ op?: string }
export interface Wurzel { a: A | null; tex: string; wert: number; exakt: boolean }
export interface Gleichungsloesung {
  typ: string;
  /** Welche Methode passt und warum */
  methode: string;
  schritte: GSchritt[];
  loesungen: Wurzel[];
  /** jede Zahl aus dem Definitionsbereich löst die Gleichung */
  alle?: boolean;
  hinweis?: string;
  variable: string;
}
const gl = (l: A, r: A) => `${tex(l)} = ${tex(r)}`;
const P = (p: Poly, x: string) => alsAusdruck(p, x);
export const dezimal = (w: number, n = 6) => { const r = Number(w.toPrecision(n)); return String(r === 0 ? 0 : r).replace('.', '{,}').replace(/e\+?(-?\d+)/, ' \\cdot 10^{$1}'); };
const exakt = (a: A): Wurzel => ({ a, tex: tex(a), wert: wertVon(a), exakt: true });
const genaehert = (w: number): Wurzel => ({ a: null, tex: dezimal(w), wert: w, exakt: false });
const vorkommen = (a: A, x: string): number => a.t === 's' ? +(a.n === x) : a.t === 'z' ? 0 : a.t === '^' ? vorkommen(a.b, x) + vorkommen(a.e, x) : a.a.reduce((n, k) => n + vorkommen(k, x), 0);
const teile = (a: A, test: (k: A) => boolean, out: A[] = []): A[] => { if (test(a)) out.push(a); if (a.t === '^') { teile(a.b, test, out); teile(a.e, test, out); } else if (a.t !== 'z' && a.t !== 's') a.a.forEach((k) => teile(k, test, out)); return out; };

/** Löst eine Gleichung in einer Variablen und zeigt jeden Schritt. Alle Kandidaten werden in die Ausgangsgleichung eingesetzt. */
export function loeseGleichung(eingabe: string | [A, A], xWunsch?: string): Gleichungsloesung {
  const [l, r] = typeof eingabe === 'string' ? liesGleichung(eingabe) : eingabe;
  const v = [...new Set([...variablen(l), ...variablen(r)])].sort(), x = xWunsch && v.includes(xWunsch) ? xWunsch : v.includes('x') ? 'x' : v[0];
  if (!x) {
    const wahr = Math.abs(wertVon(l) - wertVon(r)) < 1e-12;
    return { typ: 'Aussage', methode: 'Es kommt keine Variable vor. Die Gleichung ist entweder wahr oder falsch.', schritte: [{ text: wahr ? 'Beide Seiten sind gleich.' : 'Die Seiten sind verschieden.', tex: gl(l, r) }], loesungen: [], alle: wahr, variable: 'x' };
  }
  if (v.length > 1) throw new Error(`Die Gleichung enthält mehrere Variablen (${v.join(', ')}). Für zwei oder drei Unbekannte gibt es das Gleichungssystem.`);
  const e: Gleichungsloesung = { typ: '', methode: '', schritte: [{ text: 'Ausgangsgleichung', tex: gl(l, r) }], loesungen: [], variable: x };
  loese(l, r, x, e, 0);
  if (e.alle) return e;
  // Probe in der Ausgangsgleichung: Scheinlösungen fallen heraus
  const L = kompiliere(l), R = kompiliere(r), gut: Wurzel[] = [];
  for (const w of e.loesungen) {
    const a = L({ [x]: w.wert }), b = R({ [x]: w.wert }), ok = Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
    if (ok) { if (!gut.some((g) => Math.abs(g.wert - w.wert) < 1e-9 * Math.max(1, Math.abs(g.wert)))) gut.push(w); }
    else e.schritte.push({ text: `Probe: $${x} = ${w.tex}$ erfüllt die Ausgangsgleichung nicht. Das ist eine **Scheinlösung**, sie fällt weg.` });
  }
  e.loesungen = gut.sort((a, b) => a.wert - b.wert);
  e.schritte.push(gut.length ? { text: 'Probe durch Einsetzen bestanden. Lösungsmenge:', tex: `\\mathbb{L} = \\left\\{${gut.map((w) => (w.exakt ? '' : '\\approx ') + w.tex).join(';\\ ')}\\right\\}` } : { text: 'Es gibt keine reelle Lösung.', tex: '\\mathbb{L} = \\{\\,\\}' });
  return e;
}

function loese(l: A, r: A, x: string, e: Gleichungsloesung, tiefe: number): void {
  const setze = (typ: string, methode: string) => { if (!e.typ) { e.typ = typ; e.methode = methode; } };
  if (tiefe > 6) return numerisch(l, r, x, e);
  const Lr = rational(l, x), Rr = rational(r, x);
  if (Lr && Rr) {
    if (Lr.n.length === 1 && Rr.n.length === 1) return polynomgleichung(pSkal(Lr.z, EINS.durch(Lr.n[0])), pSkal(Rr.z, EINS.durch(Rr.n[0])), l, r, x, e);
    setze('Bruchgleichung', 'Die Variable steht im Nenner. Man multipliziert mit dem Hauptnenner und erhält eine Gleichung ohne Brüche. Vorher schließt man alle Zahlen aus, für die ein Nenner null wird.');
    const nenner = teile(plus(l, r), (k) => k.t === '^' && k.e.t === 'z' && k.e.w.istNegativ && enthaelt(k.b, x)).map((k) => rational((k as Extract<A, { t: '^' }>).b, x)!.z);
    const verboten = [...new Set(nenner.flatMap((n) => reelleNullstellen(n)).map((w) => Number(w.toPrecision(12))))].sort((a, b) => a - b), exakte = nenner.flatMap((n) => rationaleNullstellen(n).map((k) => k.x));
    if (verboten.length) e.schritte.push({ text: 'Definitionsmenge: Kein Nenner darf null sein.', tex: `${x} \\ne ${verboten.map((w) => exakte.find((k) => Math.abs(k.wert() - w) < 1e-9)?.tex() ?? dezimal(w)).join(`, \\quad ${x} \\ne `)}` });
    const g = pGgT(Lr.n, Rr.n), hn = pMal(pDurch(Lr.n, g)[0], Rr.n), neuL = pMal(Lr.z, pDurch(hn, Lr.n)[0]), neuR = pMal(Rr.z, pDurch(hn, Rr.n)[0]);
    e.schritte.push({ text: 'Mit dem Hauptnenner multiplizieren und kürzen.', op: `\\cdot\\, ${tex(faktorisiere(primitiv(hn)[1], x), 1)}`, tex: gl(P(neuL, x), P(neuR, x)) });
    polynomgleichung(neuL, neuR, P(neuL, x), P(neuR, x), x, e);
    if (e.alle) { e.hinweis = `Ausgenommen sind die Zahlen, für die ein Nenner null wird.`; return; }
    const raus = e.loesungen.filter((w) => verboten.some((n) => Math.abs(n - w.wert) < 1e-9));
    for (const w of raus) e.schritte.push({ text: `$${x} = ${w.tex}$ gehört nicht zur Definitionsmenge und fällt weg.` });
    e.loesungen = e.loesungen.filter((w) => !raus.includes(w));
    return;
  }
  const d = vereinfache(minus(l, r));
  if (!enthaelt(d, x)) { const wahr = istZahl(d, 0); setze('Aussage', 'Die Variable fällt heraus.'); e.schritte.push({ text: wahr ? 'Beide Seiten stimmen immer überein.' : 'Das ist nie erfüllt.', tex: `${tex(d)} = 0` }); e.alle = wahr; return; }
  const seiten = [vereinfache(l), vereinfache(r)];
  // Variable kommt nur einmal vor: von außen nach innen rückgängig machen
  if (vorkommen(seiten[0], x) + vorkommen(seiten[1], x) === 1) return enthaelt(seiten[0], x) ? umkehren(seiten[0], seiten[1], x, e) : umkehren(seiten[1], seiten[0], x, e);
  const terme = d.t === '+' ? d.a : [d], hatX = terme.filter((t) => enthaelt(t, x));
  if (hatX.length === 1 && vorkommen(hatX[0], x) === 1) { const rechts = kurz(neg(plus(z(0), ...terme.filter((t) => t !== hatX[0])))); e.schritte.push({ text: 'Alles mit der Variablen auf eine Seite bringen.', tex: gl(hatX[0], rechts) }); return umkehren(hatX[0], rechts, x, e); }

  // Wurzelgleichung
  const istWurzel = (k: A) => k.t === '^' && k.e.t === 'z' && k.e.w.n === 2n && enthaelt(k.b, x), w = terme.filter((t) => teile(t, istWurzel).length > 0);
  if (w.length && w.every((t) => (t.t === '*' ? t.a : [t]).filter((k) => enthaelt(k, x)).every((k) => istWurzel(k)))) {
    setze('Wurzelgleichung', 'Eine Wurzel wird man durch Quadrieren los. Dafür muss sie allein auf einer Seite stehen. Quadrieren ist keine Äquivalenzumformung, deshalb ist die Probe Pflicht.');
    const a = w[0], b = kurz(neg(plus(z(0), ...terme.filter((t) => t !== a))));
    e.schritte.push({ text: 'Eine Wurzel allein stellen.', tex: gl(a, b) });
    const a2 = entwickle(hoch(a, 2)), b2 = entwickle(hoch(b, 2));
    e.schritte.push({ text: 'Beide Seiten quadrieren. Dabei können Scheinlösungen dazukommen.', op: '(\\ldots)^2', tex: gl(a2, b2) });
    return loese(a2, b2, x, e, tiefe + 1);
  }
  // Summe von Logarithmen zusammenfassen
  const logs = hatX.map((t) => { const ks = t.t === '*' ? t.a : [t], lg = ks.find((k) => k.t === 'f' && (k.n === 'ln' || k.n === 'log') && enthaelt(k, x)), rest = ks.filter((k) => k !== lg); return lg?.t === 'f' && (rest.length === 0 || (rest.length === 1 && rest[0].t === 'z' && rest[0].w.istGanz)) ? { lg, k: rest.length ? (rest[0] as { w: Bruch }).w : EINS } : null; });
  if (logs.length && logs.every(Boolean)) {
    const L = logs as { lg: Extract<A, { t: 'f' }>; k: Bruch }[], basis = L[0].lg.n === 'ln' ? E : L[0].lg.a[0], arg = (q: Extract<A, { t: 'f' }>) => q.a[q.a.length - 1];
    if (L.every((q) => q.lg.n === L[0].lg.n && (q.lg.n === 'ln' || alsText(q.lg.a[0]) === alsText(basis)))) {
      setze('Logarithmusgleichung', 'Die Logarithmengesetze fassen alles zu einem einzigen Logarithmus zusammen. Danach löst die Exponentialfunktion ihn auf. Die Argumente müssen positiv sein, deshalb folgt eine Probe.');
      const prod = vereinfache(mal(z(1), ...L.map((q) => hoch(arg(q.lg), z(q.k))))), rechts = kurz(neg(plus(z(0), ...terme.filter((t) => !enthaelt(t, x))))), lg = f(L[0].lg.n, ...(L[0].lg.n === 'ln' ? [prod] : [basis, prod]));
      e.schritte.push({ text: 'Logarithmen zusammenfassen: $\\log a + \\log b = \\log(ab)$ und $k \\log a = \\log a^k$.', tex: gl(lg, rechts) });
      const pot = vereinfache(hoch(basis, rechts));
      e.schritte.push({ text: 'Beide Seiten als Exponent zur Basis nehmen.', op: `${tex(basis)}^{(\\ldots)}`, tex: gl(prod, pot) });
      return loese(prod, pot, x, e, tiefe + 1);
    }
  }
  // Exponentialgleichung: gleiche Potenz ersetzen oder logarithmieren
  const pot = teile(d, (k) => k.t === '^' && enthaelt(k.e, x) && !enthaelt(k.b, x)) as Extract<A, { t: '^' }>[];
  if (pot.length) {
    setze('Exponentialgleichung', 'Die Variable steht im Exponenten. Entweder man ersetzt die Potenz durch eine neue Variable oder man logarithmiert beide Seiten.');
    if (hatX.length === 2 && hatX.length === terme.length) {
      const [a, b] = [hatX[0], vereinfache(neg(hatX[1]))], pos = wertVon(a, { [x]: 0.3 }) > 0 ? 1 : -1, A1 = vereinfache(mal(z(pos), a)), B1 = vereinfache(mal(z(pos), b));
      if (wertVon(B1, { [x]: 0.3 }) > 0 && [A1, B1].every((q) => (q.t === '*' ? q.a : [q]).every((k) => k.t === 'z' || (k.t === '^' && !enthaelt(k.b, x)) || !enthaelt(k, x)))) {
        const ln = (q: A) => entwickle(plus(z(0), ...(q.t === '*' ? q.a : [q]).map((k) => (k.t === '^' ? mal(k.e, f('ln', k.b)) : f('ln', k)))));
        const la = ln(A1), lb = ln(B1);
        e.schritte.push({ text: 'Auf jede Seite eine Potenz.', tex: gl(A1, B1) }, { text: 'Logarithmieren. Die Exponenten kommen als Faktoren nach vorn.', op: '\\ln', tex: gl(la, lb) });
        const diff = entwickle(minus(la, lb)), m = kurz(ersetze(diff, x, z(1))), c = entwickle(ersetze(diff, x, z(0))), st = kurz(minus(m, c));
        if (!istZahl(st, 0)) { const lsg = kurz(durch(neg(c), st)); e.schritte.push({ text: `Nach $${x}$ auflösen.`, tex: gl(s(x), lsg) }); e.loesungen.push(exakt(lsg)); return; }
      }
    }
    const kern = pot.map((k) => k).sort((a, b) => Math.abs(wertVon(kurz(minus(ersetze(a.e, x, z(1)), ersetze(a.e, x, z(0)))))) - Math.abs(wertVon(kurz(minus(ersetze(b.e, x, z(1)), ersetze(b.e, x, z(0)))))))[0];
    const st = kurz(minus(ersetze(kern.e, x, z(1)), ersetze(kern.e, x, z(0)))), grund = hoch(kern.b, mal(st, s(x))), T = 'u';
    const tausche = (a: A): A => {
      if (a.t === '^' && enthaelt(a.e, x) && !enthaelt(a.b, x)) {
        const m = kurz(minus(ersetze(a.e, x, z(1)), ersetze(a.e, x, z(0)))), c = kurz(ersetze(a.e, x, z(0))), k = Math.round((wertVon(m) * Math.log(wertVon(a.b))) / (wertVon(st) * Math.log(wertVon(kern.b)))), test = Math.abs(k * wertVon(st) * Math.log(wertVon(kern.b)) - wertVon(m) * Math.log(wertVon(a.b))) < 1e-10;
        return test && k !== 0 && !enthaelt(minus(a.e, mal(m, s(x))), T) ? mal(hoch(a.b, c), hoch(s(T), k)) : a;
      }
      return a.t === 'z' || a.t === 's' ? a : a.t === '^' ? hoch(tausche(a.b), tausche(a.e)) : ({ ...a, a: a.a.map(tausche) } as A);
    };
    const neu = vereinfache(tausche(d));
    if (!enthaelt(neu, x) && rational(neu, T)) {
      e.schritte.push({ text: `Substitution $u = ${tex(vereinfache(grund))}$. Weil Potenzen positiv sind, muss $u > 0$ gelten.`, tex: `${tex(neu)} = 0` });
      const h: Gleichungsloesung = { typ: 'x', methode: '', schritte: [], loesungen: [], variable: T };
      loese(neu, z(0), T, h, tiefe + 1);
      e.schritte.push(...h.schritte);
      for (const u of h.loesungen) {
        if (u.wert <= 1e-12) { e.schritte.push({ text: `$u = ${u.tex}$ ist nicht positiv und entfällt.` }); continue; }
        if (!u.a) { e.loesungen.push(genaehert(Math.log(u.wert) / (wertVon(st) * Math.log(wertVon(kern.b))))); continue; }
        const lsg = kurz(durch(f('log', kern.b, u.a), st));
        e.schritte.push({ text: `Zurück einsetzen: $${tex(vereinfache(grund))} = ${u.tex}$ logarithmieren.`, tex: gl(s(x), lsg) }); e.loesungen.push(exakt(lsg));
      }
      return;
    }
  }
  numerisch(l, r, x, e);
}

function numerisch(l: A, r: A, x: string, e: Gleichungsloesung) {
  if (!e.typ) { e.typ = 'Gleichung ohne Lösungsformel'; e.methode = 'Diese Gleichung lässt sich mit den eingebauten Umformungen nicht exakt auflösen. Man sucht die Schnittpunkte beider Seiten näherungsweise.'; }
  const L = kompiliere(l), R = kompiliere(r), g = (t: number) => L({ [x]: t }) - R({ [x]: t }), w = [...new Set([...nullstellen(g, -10, 10, 4000), ...nullstellen(g, -100, 100, 8000)].map((v) => Number(v.toPrecision(10))))];
  const einzeln = w.sort((a, b) => a - b).filter((v, i) => i === 0 || v - w[i - 1] > 1e-6);
  e.schritte.push({ text: `Numerische Suche zwischen −100 und 100 durch Vorzeichenwechsel und Halbieren. Die Werte sind **Näherungen**.${einzeln.length > 12 ? ' Gezeigt werden die zwölf Lösungen, die der Null am nächsten liegen.' : ''}` });
  e.hinweis = 'Näherungsweise gelöst. Außerhalb von −100 bis 100 kann es weitere Lösungen geben.';
  e.loesungen.push(...[...einzeln].sort((a, b) => Math.abs(a) - Math.abs(b)).slice(0, 12).map(genaehert));
}

function polynomgleichung(L: Poly, R: Poly, l: A, r: A, x: string, e: Gleichungsloesung) {
  const d = pMinus(L, R), X = s(x), setze = (t: string, m: string) => { if (!e.typ) { e.typ = t; e.methode = m; } };
  const zeig = (text: string, a: Poly, b: Poly, op?: string) => e.schritte.push({ text, op, tex: gl(P(a, x), P(b, x)) });
  if (alsText(P(L, x)) !== alsText(l) || alsText(P(R, x)) !== alsText(r)) if (tex(P(L, x)) !== tex(l) || tex(P(R, x)) !== tex(r)) zeig('Beide Seiten zusammenfassen.', L, R);
  if (d.length <= 1) {
    setze('Lineare Gleichung', 'Die Variable fällt beim Umformen heraus.');
    e.alle = d.length === 0;
    e.schritte.push({ text: e.alle ? 'Diese Aussage ist immer wahr. Jede Zahl ist Lösung.' : 'Das ist ein Widerspruch. Es gibt keine Lösung.', tex: e.alle ? '0 = 0' : `${d[0].tex()} = 0` });
    return;
  }
  if (d.length === 2) {
    setze('Lineare Gleichung', 'Die Variable kommt nur in der ersten Potenz vor. Man bringt alles mit der Variablen auf eine Seite, alle Zahlen auf die andere und teilt am Ende durch den Vorfaktor.');
    let a = L, b = R;
    const op = (p: Poly) => { const t = tex(P(p, x)); return t.startsWith('-') ? `+ ${t.slice(1)}` : `- ${t}`; };
    if (b.length === 2) { const t: Poly = [NULL, b[1]]; a = pMinus(a, t); b = pMinus(b, t); zeig(`Alle Vielfachen von $${x}$ nach links holen.`, a, b, op(t)); }
    if (a[0] && !a[0].istNull) { const t: Poly = [a[0]]; a = pMinus(a, t); b = pMinus(b, t); zeig('Alle Zahlen nach rechts bringen.', a, b, op(t)); }
    const m = a[1], c = b[0] ?? NULL, w = z(c.durch(m));
    if (!m.istEins) e.schritte.push({ text: `Durch den Vorfaktor von $${x}$ teilen.`, op: `: ${m.istNegativ || !m.istGanz ? `\\left(${m.tex()}\\right)` : m.tex()}`, tex: gl(X, w) });
    e.loesungen.push(exakt(w));
    return;
  }
  if (d.length === 3) {
    const n = pSkal(d, EINS.durch(d[2])), [q, p] = n;
    if (p.istNull) {
      setze('Rein quadratische Gleichung', 'Es gibt keinen linearen Term. Man löst nach dem Quadrat auf und zieht die Wurzel.');
      const c = z(q.neg());
      e.schritte.push({ text: `Nach $${x}^2$ auflösen.`, tex: gl(hoch(X, 2), c) });
      if (q.neg().istNegativ) { e.schritte.push({ text: 'Ein Quadrat ist nie negativ. Im Reellen gibt es keine Lösung.' }); e.hinweis = `Mit komplexen Zahlen: $${x} = \\pm ${tex(vereinfache(wurzel(z(q))))}\\,\\mathrm{i}$`; return; }
      const w = vereinfache(wurzel(c));
      e.schritte.push({ text: 'Wurzel ziehen. Es gibt eine positive und eine negative Lösung.', op: '\\pm\\sqrt{\\ }', tex: `${x} = \\pm ${tex(w)}` });
      e.loesungen.push(exakt(w), exakt(vereinfache(neg(w))));
      return;
    }
    if (q.istNull) {
      setze('Quadratische Gleichung ohne Absolutglied', 'Jeder Summand enthält die Variable. Man klammert sie aus. Ein Produkt ist genau dann null, wenn ein Faktor null ist.');
      e.schritte.push({ text: 'Alles auf eine Seite bringen und ausklammern.', tex: `${tex(mal(X, P([p, EINS], x)))} = 0` }, { text: 'Satz vom Nullprodukt.', tex: `${x} = 0 \\quad\\text{oder}\\quad ${tex(P([p, EINS], x))} = 0` });
      e.loesungen.push(exakt(z(0)), exakt(z(p.neg())));
      return;
    }
    setze('Quadratische Gleichung', 'Die höchste Potenz ist 2. In der Normalform $x^2 + px + q = 0$ liefert die pq-Formel alle Lösungen. Sie entsteht aus der quadratischen Ergänzung.');
    e.schritte.push({ text: 'Alles auf eine Seite bringen und durch den Vorfaktor des Quadrats teilen.', tex: `${tex(P(n, x))} = 0` });
    loeseNormal(p, q, x, e);
    return;
  }
  setze(`Gleichung ${d.length - 1}. Grades`, 'Man sucht zuerst rationale Nullstellen. Sie müssen Teiler des Absolutglieds durch Teiler des Leitkoeffizienten sein. Jede gefundene Lösung spaltet einen Linearfaktor ab.');
  const [, g] = primitiv(d);
  e.schritte.push({ text: 'Alles auf eine Seite bringen.', tex: `${tex(P(g, x))} = 0` });
  const ns = rationaleNullstellen(g), rest = ns.rest!;
  if (ns.length) {
    e.schritte.push({ text: `Rationale Nullstellen durch Probieren und Polynomdivision: ${ns.map((n) => `$${n.x.tex()}$${n.k > 1 ? ` (${n.k}-fach)` : ''}`).join(', ')}.`, tex: `${tex(faktorisiere(g, x))} = 0` });
    e.loesungen.push(...ns.map((n) => exakt(z(n.x))));
  }
  if (rest.length === 3) { const n = pSkal(rest, EINS.durch(rest[2])); e.schritte.push({ text: 'Der übrige Faktor ist quadratisch.', tex: `${tex(P(n, x))} = 0` }); loeseNormal(n[1], n[0], x, e); return; }
  if (rest.length > 3) {
    if (rest.length === 5 && rest[1].istNull && rest[3].istNull) {
      e.schritte.push({ text: `Nur gerade Potenzen: Substitution $u = ${x}^2$.`, tex: `${tex(P([rest[0], rest[2], rest[4]], 'u'))} = 0` });
      const h: Gleichungsloesung = { typ: 'x', methode: '', schritte: [], loesungen: [], variable: 'u' }, n = pSkal([rest[0], rest[2], rest[4]], EINS.durch(rest[4]));
      loeseNormal(n[1], n[0], 'u', h);
      e.schritte.push(...h.schritte);
      for (const u of h.loesungen) {
        if (u.wert < 0) { e.schritte.push({ text: `$${x}^2 = ${u.tex}$ hat keine reelle Lösung.` }); continue; }
        const w = vereinfache(wurzel(u.a!));
        e.schritte.push({ text: 'Rücksubstitution.', tex: `${x}^2 = ${u.tex} \\;\\Rightarrow\\; ${x} = \\pm ${tex(w)}` });
        e.loesungen.push(exakt(w), exakt(vereinfache(neg(w))));
      }
      return;
    }
    const num = reelleNullstellen(rest);
    e.schritte.push({ text: num.length ? 'Der übrige Faktor hat keine rationale Nullstelle. Seine reellen Nullstellen sind hier **numerisch** bestimmt.' : 'Der übrige Faktor hat keine reelle Nullstelle.', tex: `${tex(P(rest, x))} = 0` });
    e.loesungen.push(...num.map(genaehert));
  }
}
/** x² + px + q = 0 */
function loeseNormal(p: Bruch, q: Bruch, x: string, e: Gleichungsloesung) {
  const h = p.durch(br(-2)), D = h.mal(h).minus(q), w = vereinfache(wurzel(z(D.betrag())));
  e.schritte.push({ text: `pq-Formel mit $p = ${p.tex()}$ und $q = ${q.tex()}$.`, tex: `${x}_{1,2} = -\\frac{p}{2} \\pm \\sqrt{\\left(\\frac{p}{2}\\right)^2 - q} = ${h.tex()} \\pm \\sqrt{${D.tex()}}` });
  if (D.istNegativ) { e.schritte.push({ text: 'Unter der Wurzel steht eine negative Zahl. Im Reellen gibt es keine Lösung.' }); e.hinweis = `Mit komplexen Zahlen: $${x} = ${h.istNull ? '' : h.tex()} \\pm ${tex(w)}\\,\\mathrm{i}$`; return; }
  if (D.istNull) { e.schritte.push({ text: 'Unter der Wurzel steht 0. Es gibt genau eine (doppelte) Lösung.' }); e.loesungen.push(exakt(z(h))); return; }
  const a = vereinfache(minus(z(h), w)), b = vereinfache(plus(z(h), w));
  e.schritte.push({ text: 'Die Diskriminante ist positiv, also gibt es zwei Lösungen.', tex: `${x}_1 = ${tex(a)}, \\qquad ${x}_2 = ${tex(b)}` });
  e.loesungen.push(exakt(a), exakt(b));
}

/** x kommt links genau einmal vor. Jede Operation wird durch ihre Umkehrung aufgelöst. */
function umkehren(l: A, r: A, x: string, e: Gleichungsloesung): void {
  const setze = (t: string, m: string) => { if (!e.typ) { e.typ = t; e.methode = m; } }, weiter = (nl: A, nr: A, text: string, op?: string) => { const R = kurz(nr); e.schritte.push({ text, op, tex: gl(nl, R) }); umkehren(nl, R, x, e); };
  const keine = (text: string) => { e.schritte.push({ text }); };
  if (l.t === 's') { e.loesungen.push(exakt(r)); return; }
  if (l.t === '+') { const m = l.a.find((k) => enthaelt(k, x))!, rest = vereinfache(plus(z(0), ...l.a.filter((k) => k !== m))), t = tex(rest); return weiter(m, minus(r, rest), 'Den Summanden ohne Variable auf die andere Seite bringen.', t.startsWith('-') ? `+ ${t.slice(1)}` : `- ${t}`); }
  if (l.t === '*') { const m = l.a.find((k) => enthaelt(k, x))!, rest = vereinfache(mal(z(1), ...l.a.filter((k) => k !== m))); return weiter(m, durch(r, rest), 'Durch den Vorfaktor teilen.', `: ${tex(rest, 1)}`); }
  const w = wertVon(r);
  if (l.t === '^') {
    if (enthaelt(l.e, x)) {
      setze('Exponentialgleichung', 'Die Variable steht im Exponenten. Der Logarithmus ist die Umkehrung der Exponentialfunktion und holt sie herunter.');
      if (w <= 0) return keine('Eine Potenz mit positiver Basis ist immer positiv. Es gibt keine Lösung.');
      return weiter(l.e, f('log', l.b, r), `Logarithmus zur Basis $${tex(l.b)}$ auf beiden Seiten.`, l.b.t === 's' ? '\\ln' : `\\log_{${tex(l.b)}}`);
    }
    if (l.e.t === 'z') {
      const { z: p, n } = l.e.w, kehr = z(new Bruch(n, p));
      if (n % 2n === 0n) {
        setze('Wurzelgleichung', 'Eine Wurzel wird man durch Potenzieren los. Weil Quadrieren keine Äquivalenzumformung ist, gehört eine Probe dazu.');
        if (w < 0) return keine('Eine Wurzel ist nie negativ. Es gibt keine Lösung.');
        return weiter(l.b, hoch(r, kehr), 'Beide Seiten potenzieren.', `(\\ldots)^{${tex(kehr)}}`);
      }
      if (n === 1n && p % 2n === 0n) {
        setze('Potenzgleichung', 'Die Variable steht in einer geraden Potenz. Beim Wurzelziehen gibt es zwei Vorzeichen.');
        if (w < 0 || (w === 0 && p < 0n)) return keine('Eine gerade Potenz ist nie negativ. Im Reellen gibt es keine Lösung.');
        const W = kurz(hoch(r, kehr));
        e.schritte.push({ text: 'Wurzel ziehen. Beide Vorzeichen sind möglich.', op: `\\sqrt${p === 2n ? '' : `[${p}]`}{\\ }`, tex: `${tex(l.b)} = \\pm ${tex(W, 1)}` });
        if (w > 0) umkehren(l.b, kurz(neg(W)), x, e);
        umkehren(l.b, W, x, e);
        return;
      }
      setze(n === 1n ? 'Potenzgleichung' : 'Wurzelgleichung', 'Man macht die Potenz durch die passende Wurzel rückgängig, oder umgekehrt.');
      if (n === 1n && w < 0) return weiter(l.b, neg(hoch(neg(r), kehr)), 'Ungerade Wurzel ziehen. Das Vorzeichen bleibt erhalten.');
      return weiter(l.b, hoch(r, kehr), n === 1n ? 'Ungerade Wurzel ziehen.' : 'Beide Seiten potenzieren.');
    }
    return numerisch(l, r, x, e);
  }
  if (l.t === 'f') {
    const u = l.a[l.a.length - 1];
    if (l.n === 'ln') { setze('Logarithmusgleichung', 'Die e-Funktion ist die Umkehrung des natürlichen Logarithmus.'); return weiter(u, hoch(E, r), 'Beide Seiten in den Exponenten zur Basis e heben.', '\\mathrm{e}^{(\\ldots)}'); }
    if (l.n === 'log' && !enthaelt(l.a[0], x)) { setze('Logarithmusgleichung', 'Potenzieren mit der Basis hebt den Logarithmus auf.'); return weiter(u, hoch(l.a[0], r), `Beide Seiten in den Exponenten zur Basis $${tex(l.a[0])}$ heben.`, `${tex(l.a[0])}^{(\\ldots)}`); }
    if (l.n === 'abs') {
      setze('Betragsgleichung', 'Der Betrag ist der Abstand von null. Es gibt zwei Fälle.');
      if (w < 0) return keine('Ein Betrag ist nie negativ. Es gibt keine Lösung.');
      e.schritte.push({ text: 'Fallunterscheidung.', tex: `${tex(u)} = ${tex(vereinfache(neg(r)))} \\quad\\text{oder}\\quad ${tex(u)} = ${tex(r)}` });
      if (w > 0) umkehren(u, kurz(neg(r)), x, e);
      return umkehren(u, r, x, e);
    }
    if (l.n === 'sin' || l.n === 'cos' || l.n === 'tan') {
      setze('Trigonometrische Gleichung', 'Winkelfunktionen wiederholen sich. Eine Lösung findet man mit der Umkehrfunktion, alle weiteren durch Symmetrie und Periode.');
      if (l.n !== 'tan' && Math.abs(w) > 1) return keine('Sinus und Kosinus liegen immer zwischen −1 und 1. Es gibt keine Lösung.');
      const k = [z(0), z(1, 6), z(1, 4), z(1, 3), z(1, 2), z(2, 3), z(3, 4), z(5, 6), z(1), z(-1, 6), z(-1, 4), z(-1, 3), z(-1, 2)].find((q) => Math.abs(wertVon(f(l.n, mal(q, PI))) - w) < 1e-12), a0 = k ? vereinfache(mal(k, PI)) : f(`a${l.n}`, r);
      const a = vereinfache(a0), b = l.n === 'sin' ? vereinfache(minus(PI, a)) : l.n === 'cos' ? vereinfache(neg(a)) : null, per = l.n === 'tan' ? '\\pi' : '2\\pi', einer = !b || Math.abs(Math.cos(wertVon(a)) - Math.cos(wertVon(b))) + Math.abs(Math.sin(wertVon(a)) - Math.sin(wertVon(b))) < 1e-9;
      e.schritte.push({ text: 'Umkehrfunktion anwenden. $k$ steht für jede ganze Zahl.', tex: `${tex(u)} = ${tex(a)} + ${l.n === 'tan' ? 'k\\pi' : '2k\\pi'}${einer ? '' : ` \\quad\\text{oder}\\quad ${tex(u)} = ${tex(b!)} + 2k\\pi`}` });
      e.hinweis = `Gezeigt ist je eine Lösung für $k = 0$. Alle weiteren entstehen, wenn man zum Argument Vielfache von $${per}$ addiert.`;
      umkehren(u, a, x, e);
      if (!einer) umkehren(u, b!, x, e);
      return;
    }
  }
  numerisch(l, r, x, e);
}

/** Prüft, ob ein Bruch ein Polynom löst (für Tests und Aufgaben) */
export const istNullstelle = (p: Poly, w: Bruch) => pWert(p, w).istNull;
