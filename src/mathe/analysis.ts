import { type A, E, PI, alsText, durch, enthaelt, entwickle, ersetze, f, gleichwertig, hoch, istZahl, kompiliere, kurz, lies, mal, minus, neg, plus, s, tex, vereinfache, wertVon, wurzel, z } from './ausdruck';
import { type Bruch, EINS, NULL, br } from './bruch';
import { type Poly, alsAusdruck, faktorisiere, grad, pDurch, pGgT, pMal, pSkal, pWert, polynom, rational, rationaleNullstellen, reelleNullstellen } from './polynom';

/** Ein Rechenschritt: Satz in Worten (darf $Formeln$ enthalten) und die Zeile dazu */
export interface Schritt { text: string; tex?: string }

/* ---------- Ableitung ---------- */
const AUSSEN: Record<string, (u: A) => A> = {
  sin: (u) => f('cos', u), cos: (u) => neg(f('sin', u)), tan: (u) => hoch(f('cos', u), -2),
  asin: (u) => hoch(minus(z(1), hoch(u, 2)), z(-1, 2)), acos: (u) => neg(hoch(minus(z(1), hoch(u, 2)), z(-1, 2))), atan: (u) => hoch(plus(z(1), hoch(u, 2)), -1),
  sinh: (u) => f('cosh', u), cosh: (u) => f('sinh', u), tanh: (u) => hoch(f('cosh', u), -2),
  ln: (u) => hoch(u, -1), abs: (u) => f('sign', u), sign: () => z(0), floor: () => z(0), ceil: () => z(0),
};
/** Exakte Ableitung nach x */
export function ableiten(a: A, x = 'x'): A { return kurz(roh(vereinfache(a), x)); }

function roh(a: A, x: string): A {
  if (!enthaelt(a, x)) return z(0);
  switch (a.t) {
    case 'z': return z(0);
    case 's': return z(1);
    case '+': return plus(...a.a.map((k) => roh(k, x)));
    case '*': return plus(...a.a.map((k, i) => mal(roh(k, x), ...a.a.filter((_, j) => j !== i))));
    case '^': {
      if (!enthaelt(a.e, x)) return mal(a.e, hoch(a.b, minus(a.e, z(1))), roh(a.b, x));
      if (!enthaelt(a.b, x)) return mal(a, f('ln', a.b), roh(a.e, x));
      return mal(a, plus(mal(roh(a.e, x), f('ln', a.b)), mal(a.e, roh(a.b, x), hoch(a.b, -1))));
    }
    case 'f': {
      if (a.n === 'log') return enthaelt(a.a[0], x) ? roh(durch(f('ln', a.a[1]), f('ln', a.a[0])), x) : durch(roh(a.a[1], x), mal(a.a[1], f('ln', a.a[0])));
      if (a.n === 'wenn') return f('wenn', a.a[0], roh(a.a[1], x), roh(a.a[2], x));
      const g = AUSSEN[a.n];
      if (!g) throw new Error(`${a.n} lässt sich hier nicht ableiten.`);
      return mal(g(a.a[0]), roh(a.a[0], x));
    }
  }
}

/** Ableitung mit benannten Regeln, von außen nach innen */
export function ableitungsSchritte(ein: A, x = 'x'): { schritte: Schritt[]; ergebnis: A } {
  const a = vereinfache(ein), schritte: Schritt[] = [], gesehen = new Set<string>();
  const strich = (k: A) => `\\left(${tex(k)}\\right)'`;
  const gehe = (a: A) => {
    if (a.t === 'z' || a.t === 's' || !enthaelt(a, x) || gesehen.has(alsText(a))) return;
    gesehen.add(alsText(a));
    const d = (k: A) => tex(ableiten(k, x)), zeile = (t: string) => `${strich(a)} = ${t}`;
    if (a.t === '+') {
      schritte.push({ text: 'Summenregel: Jeder Summand wird einzeln abgeleitet, Konstanten fallen weg.', tex: zeile(a.a.map(strich).join(' + ')) });
      a.a.forEach(gehe);
      return;
    }
    if (a.t === '*') {
      const fest = a.a.filter((k) => !enthaelt(k, x)), rest = a.a.filter((k) => enthaelt(k, x));
      if (fest.length) {
        const r = mal(...rest);
        schritte.push({ text: 'Faktorregel: Ein konstanter Faktor bleibt stehen.', tex: zeile(`${tex(mal(...fest), 1)} \\cdot ${strich(r)} = ${d(a)}`) });
        gehe(vereinfache(r));
        return;
      }
      const nenner = rest.filter((k) => k.t === '^' && k.e.t === 'z' && k.e.w.istNegativ);
      if (nenner.length && nenner.length < rest.length) {
        const u = vereinfache(mal(...rest.filter((k) => !nenner.includes(k)))), v = vereinfache(hoch(mal(...nenner), -1));
        schritte.push({ text: `Quotientenregel $\\left(\\frac{u}{v}\\right)' = \\frac{u'v - uv'}{v^2}$ mit $u = ${tex(u)}$ und $v = ${tex(v)}$.`, tex: zeile(`\\frac{${tex(ableiten(u, x), 1)} \\cdot ${tex(v, 1)} - ${tex(u, 1)} \\cdot ${tex(ableiten(v, x), 1)}}{${tex(hoch(v, 2))}}`) });
        gehe(u); gehe(v);
        return;
      }
      const u = rest[0], v = vereinfache(mal(...rest.slice(1)));
      schritte.push({ text: `Produktregel $(uv)' = u'v + uv'$ mit $u = ${tex(u)}$ und $v = ${tex(v)}$.`, tex: zeile(`${tex(ableiten(u, x), 1)} \\cdot ${tex(v, 1)} + ${tex(u, 1)} \\cdot ${tex(ableiten(v, x), 1)}`) });
      gehe(u); gehe(v);
      return;
    }
    if (a.t === '^') {
      if (!enthaelt(a.e, x)) {
        const innen = a.b.t !== 's';
        schritte.push({ text: innen ? `Potenzregel mit Kettenregel: äußere Funktion $u^{${tex(a.e)}}$, innere Funktion $u = ${tex(a.b)}$ mit $u' = ${d(a.b)}$.` : 'Potenzregel: Der Exponent kommt als Faktor nach vorn und wird um 1 kleiner.', tex: zeile(d(a)) });
        if (innen) gehe(a.b);
        return;
      }
      if (!enthaelt(a.b, x)) {
        const e = a.b.t === 's' && a.b.n === 'e', innen = a.e.t !== 's';
        schritte.push({ text: (e ? 'Die e-Funktion bleibt beim Ableiten erhalten.' : `Exponentialfunktion: Beim Ableiten kommt der Faktor $\\ln\\left(${tex(a.b)}\\right)$ hinzu.`) + (innen ? ` Kettenregel: mal innere Ableitung $${tex(ableiten(a.e, x))}$.` : ''), tex: zeile(d(a)) });
        if (innen) gehe(a.e);
        return;
      }
      schritte.push({ text: 'Basis und Exponent hängen beide von der Variablen ab. Umschreiben mit $u^v = \\mathrm{e}^{v \\ln u}$ und Kettenregel.', tex: zeile(d(a)) });
      gehe(a.b); gehe(a.e);
      return;
    }
    const u = a.a[a.n === 'log' ? 1 : a.n === 'wenn' ? 1 : 0], innen = u.t !== 's';
    schritte.push({ text: a.n === 'wenn' ? 'Jeder Abschnitt wird für sich abgeleitet. An der Nahtstelle muss man die Differenzierbarkeit eigens prüfen.' : innen ? `Kettenregel: äußere Ableitung mal innere Ableitung, innen steht $u = ${tex(u)}$ mit $u' = ${d(u)}$.` : 'Ableitung der Grundfunktion.', tex: zeile(d(a)) });
    if (innen && a.n !== 'wenn') gehe(u);
  };
  gehe(a);
  const ergebnis = ableiten(a, x);
  schritte.push({ text: 'Alles zusammengefasst ergibt die Ableitung.', tex: `f'(${x}) = ${tex(ergebnis)}` });
  return { schritte, ergebnis };
}

/* ---------- Unbestimmtes Integral ---------- */
/** u = m·x + b? Liefert [m, b]. */
const linear = (u: A, x: string): [A, A] | null => {
  const e = entwickle(u), m = kurz(roh(e, x));
  return enthaelt(m, x) || istZahl(m, 0) ? null : [m, entwickle(ersetze(e, x, z(0)))];
};
type Weg = Schritt[];
const STAMM: Record<string, (u: A) => A> = {
  sin: (u) => neg(f('cos', u)), cos: (u) => f('sin', u), tan: (u) => neg(f('ln', f('abs', f('cos', u)))),
  sinh: (u) => f('cosh', u), cosh: (u) => f('sinh', u), tanh: (u) => f('ln', f('cosh', u)),
  ln: (u) => minus(mal(u, f('ln', u)), u), asin: (u) => plus(mal(u, f('asin', u)), wurzel(minus(z(1), hoch(u, 2)))),
  acos: (u) => minus(mal(u, f('acos', u)), wurzel(minus(z(1), hoch(u, 2)))), atan: (u) => minus(mal(u, f('atan', u)), mal(z(1, 2), f('ln', plus(z(1), hoch(u, 2))))),
};
const int = (a: A, x: string) => `\\int ${tex(a, 1)}\\,\\mathrm{d}${x}`;
const aufgeleitet = (p: Poly, x: string) => alsAusdruck([NULL, ...p.map((c, i) => c.durch(br(i + 1)))], x);

/** Gebrochenrationale Funktionen: Polynomdivision, Partialbruchzerlegung, Logarithmus und Arkustangens */
function rationalInt(zp: Poly, np: Poly, x: string, weg: Weg): A | null {
  const teile: A[] = [], g = pGgT(zp, np);
  if (g.length > 1) { zp = pDurch(zp, g)[0]; np = pDurch(np, g)[0]; }
  const [q, r0] = pDurch(zp, np);
  if (q.length) {
    teile.push(aufgeleitet(q, x));
    if (np.length > 1) weg.push({ text: 'Polynomdivision spaltet den ganzen Teil ab.', tex: `\\frac{${tex(alsAusdruck(zp, x))}}{${tex(alsAusdruck(np, x))}} = ${tex(alsAusdruck(q, x))}${r0.length ? ` + \\frac{${tex(alsAusdruck(r0, x))}}{${tex(alsAusdruck(np, x))}}` : ''}` });
  }
  if (!r0.length) return plus(...teile);
  const lk = np[np.length - 1], n = pSkal(np, EINS.durch(lk)), r = pSkal(r0, EINS.durch(lk)), ns = rationaleNullstellen(n), rest = ns.rest!;
  if (rest.length > 3) return null;
  const G = n.length - 1;
  // Jede Spalte ist ein Ansatzbruch, auf den Hauptnenner gebracht
  const spalten: { p: Poly; a?: Bruch; k?: number }[] = [];
  const ohne = (a: Bruch | null, j: number) => { let p: Poly = [EINS]; for (const o of ns) for (let m = 0; m < (a && o.x.gleich(a) ? o.k - j : o.k); m++) p = pMal(p, [o.x.neg(), EINS]); return p; };
  for (const { x: a, k } of ns) for (let j = 1; j <= k; j++) spalten.push({ p: pMal(ohne(a, j), rest), a, k: j });
  if (rest.length === 3) { const p = pSkal(ohne(null, 0), rest[2]); spalten.push({ p }, { p: pMal(p, [NULL, EINS]) }); }
  const M = Array.from({ length: G }, (_, i) => [...spalten.map((c) => c.p[i] ?? NULL), r[i] ?? NULL]);
  for (let i = 0; i < G; i++) {
    const p = M.findIndex((w, k) => k >= i && !w[i].istNull);
    if (p < 0) return null;
    [M[i], M[p]] = [M[p], M[i]];
    const v = M[i][i];
    M[i] = M[i].map((c) => c.durch(v));
    M.forEach((w, k) => { if (k !== i && !w[i].istNull) { const q = w[i]; M[k] = w.map((c, j) => c.minus(q.mal(M[i][j]))); } });
  }
  const k = M.map((w) => w[G]), bruchteile: A[] = [];
  spalten.forEach((c, i) => {
    if (!c.a || k[i].istNull) return;
    const l = alsAusdruck([c.a.neg(), EINS], x);
    bruchteile.push(mal(z(k[i]), hoch(l, -c.k!)));
    teile.push(c.k === 1 ? mal(z(k[i]), f('ln', f('abs', l))) : mal(z(k[i].durch(br(1 - c.k!))), hoch(l, 1 - c.k!)));
  });
  let arcus = false;
  if (rest.length === 3) {
    const c0 = k[G - 2], c1 = k[G - 1], m = rest[2], Q = alsAusdruck(pSkal(rest, EINS.durch(m)), x), b = rest[1].durch(m), c = rest[0].durch(m);
    if (!c0.istNull || !c1.istNull) {
      bruchteile.push(durch(alsAusdruck([c0, c1], x), Q));
      if (!c1.istNull) teile.push(mal(z(c1.durch(br(2))), f('ln', f('abs', Q))));
      const h = c0.minus(c1.mal(b).durch(br(2))), d = c.minus(b.mal(b).durch(br(4))), mitte = plus(s(x), z(b.durch(br(2))));
      if (!h.istNull) {
        if (!d.istNegativ) { const w = wurzel(z(d)); arcus = true; teile.push(mal(z(h), hoch(w, -1), f('atan', durch(mitte, w)))); }
        else { const w = wurzel(z(d.neg())); teile.push(mal(z(h), hoch(mal(z(2), w), -1), f('ln', f('abs', durch(minus(mitte, w), plus(mitte, w)))))); }
      }
    }
  }
  if (bruchteile.length > 1) weg.push({ text: 'Partialbruchzerlegung: Der Bruch wird zu einer Summe einfacher Brüche.', tex: `\\frac{${tex(alsAusdruck(r, x))}}{${tex(faktorisiere(n, x))}} = ${tex(plus(...bruchteile))}` });
  weg.push({ text: arcus ? 'Ein Nenner ohne reelle Nullstelle führt auf den Arkustangens, die übrigen Teile auf Logarithmen und Potenzen.' : 'Die einfachen Brüche ergeben Logarithmen und Potenzen.', tex: `F(${x}) = ${tex(vereinfache(plus(...teile)))}` });
  return plus(...teile);
}

function stamm(a: A, x: string, weg: Weg, tiefe: number): A | null {
  if (tiefe > 7) return null;
  const X = s(x), fertig = (F: A, text: string) => { weg.push({ text, tex: `${int(a, x)} = ${tex(vereinfache(F))}` }); return F; };
  if (!enthaelt(a, x)) return mal(a, X);
  if (a.t === 's') return fertig(mal(z(1, 2), hoch(X, 2)), 'Potenzregel rückwärts: Exponent um 1 erhöhen, durch den neuen Exponenten teilen.');
  if (a.t === '+') {
    const p = polynom(a, x);
    if (p) return fertig(aufgeleitet(p, x), 'Potenzregel rückwärts für jeden Summanden: Exponent um 1 erhöhen, durch den neuen Exponenten teilen.');
    weg.push({ text: 'Summenregel: Jeder Summand wird einzeln integriert.', tex: `${int(a, x)} = ${a.a.map((k) => int(k, x)).join(' + ')}` });
    const t = a.a.map((k) => stamm(k, x, weg, tiefe + 1));
    return t.every(Boolean) ? plus(...(t as A[])) : null;
  }
  if (a.t === '*') {
    const fest = a.a.filter((k) => !enthaelt(k, x));
    if (fest.length) { const r = stamm(vereinfache(mal(...a.a.filter((k) => enthaelt(k, x)))), x, weg, tiefe); return r && mal(...fest, r); }
  }
  const rat = rational(a, x);
  if (rat && rat.n.length > 1 && !(a.t === '^' && linear(a.b, x))) return rationalInt(rat.z, rat.n, x, weg);
  if (rat && rat.n.length === 1 && a.t !== '^') { const e = entwickle(a); return alsText(e) === alsText(a) ? null : stamm(e, x, weg, tiefe + 1); }
  if (a.t === '^') {
    const lb = enthaelt(a.e, x) ? null : linear(a.b, x), le = enthaelt(a.b, x) ? null : linear(a.e, x);
    if (lb) {
      if (istZahl(a.e, -1)) return fertig(mal(hoch(lb[0], -1), f('ln', f('abs', a.b))), 'Der Kehrwert einer linearen Funktion hat den natürlichen Logarithmus als Stammfunktion.');
      const e1 = vereinfache(plus(a.e, z(1)));
      return fertig(mal(hoch(mal(lb[0], e1), -1), hoch(a.b, e1)), a.b.t === 's' ? 'Potenzregel rückwärts: Exponent um 1 erhöhen, durch den neuen Exponenten teilen.' : `Lineare Substitution: Potenzregel rückwärts, danach durch die innere Ableitung $${tex(lb[0])}$ teilen.`);
    }
    if (le) return fertig(mal(hoch(mal(le[0], f('ln', a.b)), -1), a), istZahl(le[0], 1) ? 'Exponentialfunktion integrieren.' : `Exponentialfunktion: durch die innere Ableitung $${tex(le[0])}$ teilen.`);
    if (istZahl(a.e, 2) && a.b.t === 'f' && (a.b.n === 'sin' || a.b.n === 'cos') && linear(a.b.a[0], x)) {
      const v = a.b.n === 'sin' ? -1 : 1, neu = plus(z(1, 2), mal(z(v, 2), f('cos', mal(z(2), a.b.a[0]))));
      weg.push({ text: `Umformung mit dem Additionstheorem: $\\${a.b.n}^2(u) = \\frac{1 ${v < 0 ? '-' : '+'} \\cos(2u)}{2}$.`, tex: `${tex(a)} = ${tex(vereinfache(neu))}` });
      return stamm(entwickle(neu), x, weg, tiefe + 1);
    }
    if (a.e.t === 'z' && a.e.w.istGanz && !a.e.w.istNegativ && a.b.t === 'f' && a.b.n === 'ln' && a.b.a[0].t === 's') {
      const du = ableiten(a, x), neu = kurz(mal(X, du));
      weg.push({ text: `Partielle Integration mit dem Faktor 1: $u = ${tex(a)}$, $v' = 1$, also $v = ${x}$.`, tex: `${int(a, x)} = ${tex(vereinfache(mal(X, a)))} - ${int(neu, x)}` });
      const Rest = stamm(neu, x, weg, tiefe + 1);
      return Rest && minus(mal(X, a), Rest);
    }
    // √(r² − x²) und 1/√(r² ± x²)
    const p = polynom(a.b, x);
    if (p && p.length === 3 && p[1].istNull && a.e.t === 'z' && a.e.w.n === 2n) {
      const c = p[0], m = p[2];
      if (!c.istNegativ && !c.istNull && m.istNegativ) {
        const k = wurzel(z(m.neg())), as = f('asin', durch(mal(k, X), wurzel(z(c))));
        if (a.e.w.z === -1n) return fertig(durch(as, k), 'Grundintegral des Arkussinus.');
        if (a.e.w.z === 1n) return fertig(plus(mal(z(1, 2), X, a), mal(z(c.durch(br(2))), hoch(k, -1), as)), 'Substitution mit dem Sinus. Geometrisch ist das die Fläche unter einem Kreis- oder Ellipsenbogen.');
      }
      if (!m.istNegativ && a.e.w.z === -1n && !c.istNull) { const k = wurzel(z(m)); return fertig(mal(hoch(k, -1), f('ln', f('abs', plus(mal(k, X), wurzel(a.b))))), 'Grundintegral des Areasinus oder Areakosinus, als Logarithmus geschrieben.'); }
    }
  }
  if (a.t === 'f') {
    if (a.n === 'log' && !enthaelt(a.a[0], x)) return stamm(vereinfache(durch(f('ln', a.a[1]), f('ln', a.a[0]))), x, weg, tiefe + 1);
    const l = linear(a.a[0], x), S = STAMM[a.n];
    if (l && S) return fertig(mal(hoch(l[0], -1), S(a.a[0])), (['ln', 'asin', 'acos', 'atan'].includes(a.n) ? 'Partielle Integration mit dem Faktor 1.' : 'Grundintegral.') + (istZahl(l[0], 1) ? '' : ` Durch die innere Ableitung $${tex(l[0])}$ teilen.`));
  }
  // Substitution: Kandidaten u, für die der Integrand geteilt durch u' nur noch von u abhängt
  const kand = new Map<string, A>();
  const sammle = (k: A) => { if (k.t === 'z' || k.t === 's' || !enthaelt(k, x)) return; if (k !== a) kand.set(alsText(k), k); if (k.t === '^') { sammle(k.b); sammle(k.e); } else k.a.forEach(sammle); };
  sammle(a);
  for (const u of [...kand.values()].sort((p, q) => alsText(q).length - alsText(p).length)) {
    let du: A;
    try { du = ableiten(u, x); } catch { continue; }
    if (istZahl(du, 0)) continue;
    const U = 'u', key = alsText(u);
    let ers = tausche(vereinfache(durch(a, du)), key, s(U));
    if (enthaelt(ers, x)) { const g = kuerzePoly(durch(a, du), x); if (g) ers = tausche(g, key, s(U)); }
    if (enthaelt(ers, x)) continue;
    const w: Weg = [], v = vereinfache(ers), F = stamm(v, U, w, tiefe + 1);
    if (F) {
      weg.push({ text: `Substitution $u = ${tex(u)}$ mit $\\mathrm{d}u = ${tex(du, 1)}\\,\\mathrm{d}${x}$.`, tex: `${int(a, x)} = ${int(v, U)}` }, ...w, { text: 'Zurück zur ursprünglichen Variablen.', tex: tex(vereinfache(ersetze(F, U, u))) });
      return ersetze(F, U, u);
    }
  }
  if (a.t === '*') {
    // e^(ax)·sin(bx) und e^(ax)·cos(bx): zweimal partiell, dann nach dem Integral auflösen
    const fs = a.a, ex = fs.find((k) => k.t === '^' && !enthaelt(k.b, x)), tr = fs.find((k) => k.t === 'f' && (k.n === 'sin' || k.n === 'cos'));
    if (ex?.t === '^' && tr?.t === 'f' && fs.length === 2) {
      const le = linear(ex.e, x), lt = linear(tr.a[0], x);
      if (le && lt) {
        const p = vereinfache(mal(le[0], f('ln', ex.b))), q = lt[0], u = tr.a[0], N = hoch(plus(hoch(p, 2), hoch(q, 2)), -1);
        return fertig(mal(ex, N, tr.n === 'sin' ? minus(mal(p, f('sin', u)), mal(q, f('cos', u))) : plus(mal(p, f('cos', u)), mal(q, f('sin', u)))), 'Zweimal partiell integrieren. Danach steht das gesuchte Integral auf beiden Seiten und lässt sich ausrechnen.');
      }
    }
    // Partielle Integration: Polynom mal e-, Winkel- oder Logarithmusfunktion
    const i = fs.findIndex((k) => k.t === 'f' && ['ln', 'atan', 'asin'].includes(k.n)), i2 = i >= 0 ? i : fs.findIndex((k) => k.t === '^' && k.b.t === 'f' && k.b.n === 'ln'), j = i2 >= 0 ? i2 : fs.findIndex((k) => !!polynom(k, x));
    if (j >= 0) {
      const u = fs[j], v1 = vereinfache(mal(...fs.filter((_, k) => k !== j))), v = stamm(v1, x, [], tiefe + 1);
      if (v) {
        const V = vereinfache(v), du = ableiten(u, x), neu = kuerzePoly(mal(du, V), x) ?? kurz(mal(du, V));
        if (alsText(neu).length < alsText(a).length * 2.2 + 8) {
          weg.push({ text: `Partielle Integration $\\int u\\,v' = u\\,v - \\int u'\\,v$ mit $u = ${tex(u)}$ und $v' = ${tex(v1)}$, also $u' = ${tex(du)}$ und $v = ${tex(V)}$.`, tex: `${int(a, x)} = ${tex(vereinfache(mal(u, V)))} - ${int(neu, x)}` });
          const R = stamm(neu, x, weg, tiefe + 1);
          if (R) return minus(mal(u, V), R);
        }
      }
    }
  }
  const e = entwickle(a);
  if (alsText(e) === alsText(a) || e.t !== '+') return null;
  weg.push({ text: 'Ausmultiplizieren.', tex: `${tex(a)} = ${tex(e)}` });
  return stamm(e, x, weg, tiefe + 1);
}
function tausche(a: A, key: string, d: A): A {
  if (alsText(a) === key) return d;
  switch (a.t) {
    case 'z': case 's': return a;
    case '^': return hoch(tausche(a.b, key, d), tausche(a.e, key, d));
    default: return { ...a, a: a.a.map((k) => tausche(k, key, d)) } as A;
  }
}
/** Kürzt gemeinsame Polynomfaktoren, lässt übrige Faktoren stehen */
function kuerzePoly(a: A, x: string): A | null {
  const v = vereinfache(a), l = v.t === '*' ? v.a : [v], r = l.map((k) => rational(k, x)), R = rational(mal(z(1), ...l.filter((_, i) => r[i])), x);
  if (!R || !R.z.length) return null;
  const g = pGgT(R.z, R.n);
  return vereinfache(mal(alsAusdruck(pDurch(R.z, g)[0], x), hoch(alsAusdruck(pDurch(R.n, g)[0], x), -1), ...l.filter((_, i) => !r[i])));
}
/** Stammfunktion mit Rechenweg. Jedes Ergebnis wird durch Ableiten geprüft. null, wenn keine der Regeln greift. */
export function integriere(ein: A, x = 'x'): { F: A; schritte: Schritt[] } | null {
  const a = vereinfache(ein), schritte: Weg = [];
  let roheF: A | null; try { roheF = stamm(a, x, schritte, 0); } catch { return null; } // etwa bei Fallunterscheidungen, für die keine Regel gilt
  if (!roheF) return null;
  const v0 = kurz(roheF), F = v0.t === '+' ? vereinfache(plus(z(0), ...v0.a.filter((k) => enthaelt(k, x)))) : v0;
  const d = kompiliere(ableiten(F, x)), g = kompiliere(a);
  let ok = 0;
  for (let i = 0; i < 60; i++) {
    const v = { a: 1.3, b: 0.7, c: 1.9, k: 1.1, n: 2, [x]: (i % 2 ? 0.05 : 1) * (-4.17 + i * 0.1413) }, p = d(v), q = g(v);
    if (!Number.isFinite(p) || !Number.isFinite(q)) continue;
    if (Math.abs(p - q) > 1e-6 * Math.max(1, Math.abs(p), Math.abs(q))) return null;
    ok++;
  }
  if (!ok) return null;
  schritte.push({ text: 'Probe: Leitet man das Ergebnis ab, kommt der Integrand heraus. Die Konstante $C$ ist beliebig.', tex: `F(${x}) = ${tex(F)} + C` });
  return { F, schritte };
}
/** Hat der Integrand im Intervall eine Polstelle oder ist er dort nicht überall definiert? */
export function istUnbeschraenkt(a: A, x: string, u: number, o: number): boolean {
  const g = kompiliere(a), F = (t: number) => g({ [x]: t }), N = 2000, R = rational(vereinfache(a), x);
  if (R && R.n.length > 1) return reelleNullstellen(pDurch(R.n, pGgT(R.z, R.n))[0]).some((w) => w >= Math.min(u, o) - 1e-12 && w <= Math.max(u, o) + 1e-12);
  let vor = F(u);
  if (!Number.isFinite(vor)) return true;
  for (let i = 1; i <= N; i++) {
    const p0 = u + ((o - u) * (i - 1)) / N, q0 = u + ((o - u) * i) / N, y = F(q0);
    if (!Number.isFinite(y) || Math.abs(y) > 1e8) return true;
    if (vor * y < 0 && Math.abs(vor) + Math.abs(y) > 50) { let p = p0, q = q0; for (let k = 0; k < 50; k++) { const m = (p + q) / 2; if (F(p) * F(m) <= 0) q = m; else p = m; } if (Math.abs(F(p)) > 1e6) return true; }
    vor = y;
  }
  return false;
}

/* ---------- Grenzwert ---------- */
export type Seite = 'beide' | 'links' | 'rechts';
export interface Grenzwert { art: 'exakt' | 'unendlich' | 'numerisch' | 'keiner'; wert?: A; zahl: number; schritte: Schritt[] }
const UNENDLICH = /^([+-]?)\s*(oo|∞|inf|unendlich)$/i;
const zahlTex = (v: number) => (Number.isNaN(v) ? '\\text{kein Wert}' : v === Infinity ? '\\infty' : v === -Infinity ? '-\\infty' : `${Math.round(v * 1e4) / 1e4}`.replace('.', '{,}'));

/** Schätzt aus einer Folge von Werten, wohin sie läuft. NaN, wenn nichts zu erkennen ist */
function deute(w: number[]): number {
  const e = w.filter((v) => !Number.isNaN(v));
  if (e.length < 3) return NaN;
  const [vv, v, l] = e.slice(-3);
  if (!Number.isFinite(l)) return l;
  if (Math.abs(l - v) <= 2e-3 * Math.max(1, Math.abs(l)) && Math.abs(v - vv) <= 3e-2 * Math.max(1, Math.abs(l))) return Math.abs(l) < 1e-5 ? 0 : l;
  if (Math.abs(l) > Math.abs(v) && Math.abs(v) > Math.abs(vv) && Math.sign(l) === Math.sign(v) && Math.abs(l) > 5) return Math.sign(l) * Infinity;
  if (Math.abs(l) < Math.abs(v) && Math.abs(v) < Math.abs(vv) && Math.abs(l) < 0.2) return 0;
  return NaN;
}
/** Grenzwert von a für x gegen `gegen` („2“, „pi/2“, „oo“, „-oo“) */
export function grenzwert(ein: A, x: string, gegen: string, seite: Seite = 'beide', tiefe = 0): Grenzwert {
  const inf = UNENDLICH.exec(gegen.trim()), vz = inf?.[1] === '-' ? -1 : 1, p = inf ? null : vereinfache(lies(gegen)), P = p ? wertVon(p) : vz * Infinity;
  const a = vereinfache(ein), ziel = inf ? `${vz < 0 ? '-' : ''}\\infty` : tex(p!), unter = (sfx: string) => `\\lim_{${x} \\to ${ziel}${sfx}}`, lim = (t: string) => `${unter(seite === 'links' ? '^-' : seite === 'rechts' ? '^+' : '')} ${t}`, schritte: Schritt[] = [];
  const folge = (b: A, r: number, weit: number[], nah: number[]) => { const g = kompiliere(b); return deute(inf ? weit.map((k) => g({ [x]: vz * k })) : nah.map((h) => g({ [x]: P + r * h }))); };
  const WEIT = [30, 100, 300, 1000, 3000, 1e4, 1e5, 1e6], NAH = [1e-1, 1e-2, 1e-3, 1e-4, 1e-5, 1e-6];
  const links = inf || seite === 'rechts' ? NaN : folge(a, -1, WEIT, NAH), rechts = inf || seite !== 'links' ? folge(a, 1, WEIT, NAH) : NaN;
  if (!inf && seite === 'beide' && !(links === rechts || Math.abs(links - rechts) < 1e-2 * Math.max(1, Math.abs(links)))) {
    schritte.push({ text: 'Von links und von rechts kommt etwas Verschiedenes heraus, oder die Funktion ist nur auf einer Seite definiert. Einen gemeinsamen Grenzwert gibt es nicht.', tex: `${unter('^-')} ${tex(a, 1)} = ${zahlTex(links)}, \\qquad ${unter('^+')} ${tex(a, 1)} = ${zahlTex(rechts)}` });
    return { art: 'keiner', zahl: NaN, schritte };
  }
  const num = seite === 'links' ? links : rechts;
  const exakt = (w: A, t: string): Grenzwert => { schritte.push({ text: t, tex: `${lim(tex(a, 1))} = ${tex(w)}` }); return { art: 'exakt', wert: w, zahl: wertVon(w), schritte }; };
  const unendlich = (v: number, t: string): Grenzwert => { schritte.push({ text: t, tex: `${lim(tex(a, 1))} = ${v < 0 ? '-' : ''}\\infty` }); return { art: 'unendlich', zahl: v * Infinity, schritte }; };
  const passt = (w: A) => { const v = wertVon(w); return Number.isFinite(v) && (Number.isNaN(num) || Math.abs(v - num) < 2e-2 * Math.max(1, Math.abs(v))); };
  if (!enthaelt(a, x)) return exakt(a, 'Der Ausdruck ist konstant.');
  const R = rational(a, x);
  if (R && R.z.length) {
    const q = pGgT(R.z, R.n), Z = pDurch(R.z, q)[0], N = pDurch(R.n, q)[0];
    if (inf) {
      const d = grad(Z) - grad(N), l = Z[Z.length - 1].durch(N[N.length - 1]);
      if (N.length > 1) schritte.push({ text: `Zähler und Nenner durch die höchste Nennerpotenz $${tex(vereinfache(hoch(s(x), grad(N))))}$ teilen. Alle Terme mit $${x}$ im Nenner gehen gegen 0.` });
      if (d < 0) return exakt(z(0), 'Der Nenner wächst schneller als der Zähler.');
      if (d === 0) return exakt(z(l), 'Zähler und Nenner haben denselben Grad. Es bleibt das Verhältnis der Leitkoeffizienten.');
      return unendlich((l.istNegativ ? -1 : 1) * (vz < 0 && d % 2 ? -1 : 1), 'Die höchste Potenz bestimmt das Verhalten.');
    }
    if (p && p.t === 'z') {
      const o = pWert(Z, p.w), u = pWert(N, p.w);
      if (q.length > 1 && pWert(q, p.w).istNull) schritte.push({ text: `Direktes Einsetzen ergibt $\\frac{0}{0}$. Den gemeinsamen Faktor $${tex(alsAusdruck(q, x), 1)}$ kürzen.`, tex: `${tex(a)} = ${tex(N.length > 1 ? durch(alsAusdruck(Z, x), alsAusdruck(N, x)) : vereinfache(durch(alsAusdruck(Z, x), alsAusdruck(N, x))))}` });
      if (!u.istNull) return exakt(z(o.durch(u)), 'Jetzt lässt sich der Wert einsetzen.');
      const g = kompiliere(a)({ [x]: P + (seite === 'links' ? -1e-7 : 1e-7) });
      return unendlich(Math.sign(g), 'Der Zähler bleibt ungleich 0, der Nenner geht gegen 0. Der Betrag wächst über alle Grenzen.');
    }
  }
  if (p) { const w = kurz(ersetze(a, x, p)); if (Number.isFinite(num) && passt(w)) return exakt(w, 'Die Funktion ist an dieser Stelle stetig. Also darf man einsetzen.'); }
  if (inf) for (const w of [z(0), E, mal(z(1, 2), PI), mal(z(-1, 2), PI), z(1), z(-1)]) if (Math.abs(wertVon(w) - num) < 1e-5 && bekannt(a, x, w)) return exakt(w, 'Das ist ein bekannter Grundgrenzwert.');
  // Regel von de l'Hospital, solange 0/0 oder ∞/∞ vorliegt
  const ls = a.t === '*' ? a.a : [a], nenner = ls.filter((k) => k.t === '^' && wertVon(k.e) < 0);
  let zae = vereinfache(mal(z(1), ...ls.filter((k) => !nenner.includes(k)))), nen = vereinfache(hoch(mal(z(1), ...nenner), -1));
  if (!nenner.length && a.t === '*') {
    // 0·∞ als Bruch schreiben: der Logarithmus bleibt im Zähler
    const i = a.a.findIndex((k) => k.t === '^' ? k.b.t !== 's' || k.b.n !== 'e' : k.t === 's' || k.t === '+');
    if (i >= 0) { zae = vereinfache(mal(...a.a.filter((_, j) => j !== i))); nen = vereinfache(hoch(a.a[i], -1)); }
  }
  const e = a.t === '*' ? a.a.filter((k) => k.t === '^' && k.b.t === 's' && k.b.n === 'e') : [];
  if (e.length === 1 && inf && folge(e[0], 1, WEIT, NAH) === 0) { zae = vereinfache(mal(...(a as { a: A[] }).a.filter((k) => k !== e[0]))); nen = vereinfache(hoch(e[0], -1)); }
  if (a.t === '+') { const c = gemeinsam(a); if (c) [zae, nen] = c; }
  if (!istZahl(nen, 1) && tiefe < 4) for (let i = 0; i < 6; i++) {
    const r = seite === 'links' ? -1 : 1, W2 = [30, 60, 120, 250, 500, 700], N2 = [1e-2, 1e-3, 1e-4, 1e-5, 1e-6], gz = folge(zae, r, W2, N2), gn = folge(nen, r, W2, N2), null0 = gz === 0 && gn === 0;
    if (!null0 && !(Math.abs(gz) === Infinity && Math.abs(gn) === Infinity)) break;
    let dz: A, dn: A;
    try { dz = ableiten(zae, x); dn = ableiten(nen, x); } catch { break; }
    if (istZahl(dn, 0)) break;
    const art = null0 ? '\\frac{0}{0}' : '\\frac{\\infty}{\\infty}';
    schritte.push({ text: `Es liegt die Form $${art}$ vor. Regel von de l’Hospital: Zähler und Nenner getrennt ableiten.`, tex: `${lim(`\\frac{${tex(zae)}}{${tex(nen)}}`)} = ${lim(`\\frac{${tex(dz)}}{${tex(dn)}}`)}` });
    const neu = kurz(durch(dz, dn));
    if (!enthaelt(neu, x) && passt(neu)) return exakt(neu, 'Der Ausdruck hängt nicht mehr von der Variablen ab.');
    if (p) {
      const w = kurz(ersetze(neu, x, p)), nw = wertVon(ersetze(dn, x, p));
      if (Math.abs(nw) > 1e-9 && passt(w)) return exakt(w, 'Jetzt lässt sich der Wert einsetzen.');
    }
    const h = grenzwert(neu, x, gegen, seite, tiefe + 1);
    if (h.art === 'exakt' && passt(h.wert!)) return exakt(h.wert!, 'Dieser Grenzwert lässt sich direkt angeben.');
    if (h.art === 'unendlich' && (Number.isNaN(num) || h.zahl === num)) return unendlich(Math.sign(h.zahl), 'Der Quotient wächst über alle Grenzen.');
    zae = dz; nen = dn;
  }
  schritte.push({ text: 'Keine der exakten Regeln greift. Der Wert ist aus vielen Stellen nahe am Ziel geschätzt. Das ist kein Beweis.' });
  return { art: Number.isNaN(num) ? 'keiner' : 'numerisch', zahl: num, schritte };
}
/** Grundgrenzwerte für x → ±∞, die ohne weitere Rechnung zitiert werden dürfen */
function bekannt(a: A, x: string, w: A): boolean {
  const muster: [string, string][] = [['e^(-x)', '0'], ['e^x', '0'], ['atan(x)', 'pi/2'], ['atan(x)', '-pi/2'], ['(1+1/x)^x', 'e'], ['e^(-x^2)', '0'], ['sin(x)/x', '0'], ['cos(x)/x', '0'], ['tanh(x)', '1'], ['tanh(x)', '-1']];
  return muster.some(([m, v]) => gleichwertig(lies(v), w) && alsText(vereinfache(ersetze(lies(m), 'x', s(x)))) === alsText(a));
}
/** Schreibt eine Summe mit Nennern als einen Bruch: [Zähler, Nenner] */
function gemeinsam(a: Extract<A, { t: '+' }>): [A, A] | null {
  const n = a.a.flatMap((k) => (k.t === '*' ? k.a : [k]).filter((q) => q.t === '^' && q.e.t === 'z' && q.e.w.istNegativ));
  if (!n.length) return null;
  const nen = vereinfache(hoch(mal(z(1), ...new Map(n.map((k) => [alsText(k), k])).values()), -1));
  return [entwickle(mal(a, nen)), nen];
}
/** Taylorkoeffizienten f^(k)(x0)/k! bis zum Grad n */
export function taylor(a: A, x: string, x0: A, n: number): { k: number; koeff: A }[] {
  const out: { k: number; koeff: A }[] = [];
  let d = vereinfache(a), fak = 1n;
  for (let k = 0; k <= n; k++) { if (k) { fak *= BigInt(k); d = ableiten(d, x); } out.push({ k, koeff: kurz(durch(ersetze(d, x, x0), z(fak))) }); }
  return out;
}
