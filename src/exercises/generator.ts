import type { Aufgabe, Grad, StufeNr } from '../content/schema';
import { ableitungsSchritte } from '../mathe/analysis';
import { alsText, entwickle, lies, tex } from '../mathe/ausdruck';
import { br } from '../mathe/bruch';
import { loeseGleichung } from '../mathe/gleichung';
import { determinanteSchritte, determinante, matrix, mTex } from '../mathe/matrix';
import { binom } from '../mathe/statistik';
import { euklid, ggt, kgv, primTex, primfaktoren } from '../mathe/zahlen';

/** Zufallsaufgaben mit vollständigem Lösungsweg. Der Rechenkern liefert Ergebnis und Schritte, nichts ist von Hand eingetragen. */
export interface Generator { id: string; titel: string; thema: string; stufe: StufeNr; erzeuge: (grad: Grad, r: () => number) => Aufgabe }
type Zufall = () => number;
const ganz = (r: Zufall, a: number, b: number) => a + Math.floor(r() * (b - a + 1));
const nicht0 = (r: Zufall, n: number) => ganz(r, 1, n) * (r() < 0.5 ? -1 : 1);
const eins = <T,>(r: Zufall, l: T[]) => l[Math.floor(r() * l.length)];
const basis = (grad: Grad, aufgabe: string, hinweise: string[], loesung: Aufgabe['loesung'], irrtum?: string) => ({ grad, aufgabe, hinweise, loesung, ...(irrtum ? { irrtum } : {}) });
const zahl = (grad: Grad, aufgabe: string, ergebnis: string, hinweise: string[], loesung: Aufgabe['loesung'], extra: { einheit?: string; toleranz?: number; irrtum?: string } = {}): Aufgabe => { const { irrtum, ...rest } = extra; return { art: 'zahl', ...basis(grad, aufgabe, hinweise, loesung, irrtum), ergebnis, ...rest }; };
/** Formelschritte des Rechenkerns als Lösungszeilen */
const zeilen = (s: { text: string; tex?: string }[]) => s.map((x) => ({ text: x.text, ...(x.tex ? { latex: x.tex } : {}) }));
const term = (a: number, x: string) => (a === 1 ? x : a === -1 ? `-${x}` : `${a}${x}`), dazu = (b: number) => (b < 0 ? ` - ${-b}` : ` + ${b}`);

export const GENERATOREN: Generator[] = [
  { id: 'plus-minus', titel: 'Plus und Minus', thema: 'plus-und-minus', stufe: 1, erzeuge: (g, r) => {
    const max = [20, 100, 1000][g - 1], a = ganz(r, Math.ceil(max / 5), max - Math.ceil(max / 10)), plus = r() < 0.5, b = plus ? ganz(r, 1, max - a) : ganz(r, 1, a), e = plus ? a + b : a - b, zehner = Math.ceil(a / 10) * 10;
    const w: Aufgabe['loesung'] = plus && zehner > a && zehner - a < b ? [{ text: 'Erst bis zum nächsten Zehner.', latex: `${a} + ${zehner - a} = ${zehner}` }, { text: 'Dann den Rest dazu.', latex: `${zehner} + ${b - (zehner - a)} = ${e}` }] : !plus && a % 10 && a % 10 < b ? [{ text: 'Erst zurück bis zum Zehner.', latex: `${a} - ${a % 10} = ${a - (a % 10)}` }, { text: 'Dann den Rest weg.', latex: `${a - (a % 10)} - ${b - (a % 10)} = ${e}` }] : [{ text: 'Ausrechnen', latex: `${a} ${plus ? '+' : '-'} ${b} = ${e}` }];
    return zahl(g, `$${a} ${plus ? '+' : '-'} ${b}$`, String(e), ['Rechne in zwei Schritten: erst bis zum Zehner.', `Prüfe mit der Umkehraufgabe: Was ergibt dein Ergebnis ${plus ? 'minus' : 'plus'} ${b}?`], w);
  } },
  { id: 'einmaleins', titel: 'Einmaleins', thema: 'einmaleins', stufe: 1, erzeuge: (g, r) => {
    const a = ganz(r, 2, [5, 10, 20][g - 1]), b = ganz(r, 2, 10);
    if (r() < 0.6) return zahl(g, `$${a} \\cdot ${b}$`, String(a * b), [`Kennst du $${a} \\cdot ${b > 5 ? 5 : 2}$? Von dort geht es weiter.`, `Zähle in ${b}er-Schritten.`], [{ text: 'Zerlegen in leichte Aufgaben', latex: b > 5 ? `${a} \\cdot 5 + ${a} \\cdot ${b - 5} = ${a * 5} + ${a * (b - 5)} = ${a * b}` : `${a} \\cdot ${b} = ${a * b}` }]);
    return zahl(g, `$${a * b} : ${a}$`, String(b), [`Welche Zahl mal ${a} ergibt ${a * b}?`, 'Denke an die Umkehraufgabe.'], [{ text: 'Umkehraufgabe', latex: `${b} \\cdot ${a} = ${a * b}` }]);
  } },
  { id: 'rest', titel: 'Teilen mit Rest', thema: 'einmaleins', stufe: 1, erzeuge: (g, r) => {
    const b = ganz(r, 3, [6, 9, 15][g - 1]), q = ganz(r, 2, [6, 10, 20][g - 1]), re = ganz(r, 1, b - 1), a = b * q + re;
    return { art: 'schritte', ...basis(g, `Teile ${a} Murmeln gerecht auf ${b} Kinder auf.`, [`Welche Zahl aus der ${b}er-Reihe liegt knapp unter ${a}?`, `$${q} \\cdot ${b} = ${q * b}$`], [{ text: 'Größtes Vielfaches suchen', latex: `${q} \\cdot ${b} = ${q * b}` }, { text: 'Der Rest', latex: `${a} - ${q * b} = ${re}` }], 'Der Rest muss kleiner sein als die Zahl, durch die geteilt wird.'), teile: [{ frage: 'Wie viele bekommt jedes Kind?', ergebnis: String(q) }, { frage: 'Wie viele bleiben übrig?', ergebnis: String(re) }] };
  } },
  { id: 'brueche', titel: 'Bruchrechnung', thema: 'bruchrechnung', stufe: 2, erzeuge: (g, r) => {
    const N = [[2, 3, 4, 5, 6], [3, 4, 6, 8, 9, 10], [6, 8, 9, 12, 14, 15]][g - 1], n1 = eins(r, N), n2 = eins(r, N.filter((n) => n !== n1)), a = br(ganz(r, 1, n1 - 1), n1), b = br(ganz(r, 1, n2 - 1), n2), op = eins(r, g === 1 ? ['+'] : ['+', '-', '*', '/']), e = op === '+' ? a.plus(b) : op === '-' ? a.minus(b) : op === '*' ? a.mal(b) : a.durch(b), k = kgv(Number(a.n), Number(b.n)), o = { '+': '+', '-': '-', '*': '\\cdot', '/': ':' }[op]!, za = Number(a.z) * (k / Number(a.n)), zb = Number(b.z) * (k / Number(b.n));
    const strich = op === '+' || op === '-';
    return zahl(g, `Berechne $${a.tex()} ${o} ${b.tex()}$ und kürze.`, e.text(), strich ? ['Sind die Stücke gleich groß?', `Der Hauptnenner ist ${k}.`] : op === '*' ? ['Zähler mal Zähler, Nenner mal Nenner.', 'Kürze möglichst schon vorher.'] : ['Teilen heißt mit dem Kehrwert malnehmen.', `Der Kehrwert von $${b.tex()}$ ist $\\frac{${b.n}}{${b.z}}$.`],
      strich ? [{ text: 'Auf den Hauptnenner erweitern', latex: `\\frac{${za}}{${k}} ${op} \\frac{${zb}}{${k}}` }, { text: 'Zähler verrechnen und kürzen', latex: `\\frac{${op === '+' ? za + zb : za - zb}}{${k}} = ${e.tex()}` }] : [{ text: op === '*' ? 'Multiplizieren' : 'Mit dem Kehrwert malnehmen', latex: op === '*' ? `\\frac{${a.z} \\cdot ${b.z}}{${a.n} \\cdot ${b.n}}` : `\\frac{${a.z} \\cdot ${b.n}}{${a.n} \\cdot ${b.z}}` }, { text: 'Kürzen', latex: `= ${e.tex()}` }], { irrtum: strich ? 'Zähler und Nenner getrennt zu addieren ergibt etwas anderes. Der Nenner nennt nur die Größe der Stücke.' : undefined });
  } },
  { id: 'prozent', titel: 'Prozentrechnung', thema: 'prozent-zins', stufe: 2, erzeuge: (g, r) => {
    const p = eins(r, [[10, 20, 25, 50], [5, 15, 30, 40, 75], [3, 12, 17, 35, 120]][g - 1]), G = ganz(r, 2, 30) * [20, 20, 25][g - 1], W = br(p * G, 100), art = g === 1 ? 0 : ganz(r, 0, 2), w = W.text().includes('/') ? String(W.wert()).replace('.', '{,}') : W.text(), wq = `${p}*${G}/100`;
    if (art === 1) return zahl(g, `Wie viel Prozent sind ${w.replace('{,}', ',')} € von ${G} €?`, String(p), ['Teile den Prozentwert durch den Grundwert.', 'Das Ergebnis mal 100 sind die Prozent.'], [{ text: 'Anteil als Bruch', latex: `\\frac{${w}}{${G}} = ${String(p / 100).replace('.', '{,}')} = ${p}\\,\\%` }], { einheit: '%' });
    if (art === 2) return zahl(g, `${p} % eines Betrags sind ${w.replace('{,}', ',')} €. Wie groß ist der ganze Betrag?`, String(G), [`Wie viel ist 1 %? Teile durch ${p}.`, 'Dann mal 100.'], [{ text: 'Dreisatz über 1 %', latex: `${w} : ${p} \\cdot 100 = ${G}` }], { einheit: '€' });
    return zahl(g, `Wie viel sind ${p} % von ${G} €?`, wq, ['Berechne zuerst 10 % oder 1 %.', `1 % von ${G} sind ${String(G / 100).replace('.', ',')}.`], [{ text: 'Prozent als Hundertstel schreiben', latex: `\\frac{${p}}{100} \\cdot ${G} = ${w}` }], { einheit: '€' });
  } },
  { id: 'lineare-gleichung', titel: 'Lineare Gleichungen', thema: 'lineare-gleichungen', stufe: 2, erzeuge: (g, r) => {
    const x = nicht0(r, 9), a = ganz(r, 2, 9), b = nicht0(r, 12), c = g > 1 ? eins(r, [1, 2, 3, 4, 5].filter((n) => n !== a)) : 0;
    const l = g === 3 ? `${a}(x${dazu(b)})` : `${a}x${dazu(b)}`, rhs = (g === 3 ? a * (x + b) : a * x + b) - c * x, re = c ? `${term(c, 'x')}${dazu(rhs)}` : String(rhs);
    return zahl(g, `Löse die Gleichung $${l} = ${re}$.`, String(x), [g === 3 ? 'Löse zuerst die Klammer auf.' : 'Bringe alle Terme mit x auf eine Seite und alle Zahlen auf die andere.', 'Was du links tust, tust du auch rechts.', 'Teile am Ende durch die Zahl vor x.'], zeilen(loeseGleichung(`${l} = ${re}`).schritte.slice(1)), { irrtum: 'Beim Wechsel der Seite dreht sich das Vorzeichen um, weil auf beiden Seiten dasselbe abgezogen wird.' });
  } },
  { id: 'binom', titel: 'Binomische Formeln', thema: 'binomische-formeln', stufe: 2, erzeuge: (g, r) => {
    const k = g === 1 ? 1 : ganz(r, 2, 4), b = ganz(r, 1, 9), art = ganz(r, 0, 2), X = term(k, 'x'), q = art === 2 ? `(${X}+${b})(${X}-${b})` : `(${X}${art ? '-' : '+'}${b})^2`, e = entwickle(lies(q));
    return { art: 'formel', ...basis(g, `Multipliziere aus: $${q}$.`, [`Welche binomische Formel passt? Hier ist $a = ${X}$ und $b = ${b}$.`, art === 2 ? 'Die gemischten Terme heben sich auf.' : `Der gemischte Term ist $2 \\cdot ${X} \\cdot ${b}$.`], [{ text: art === 2 ? 'Dritte binomische Formel' : `${art ? 'Zweite' : 'Erste'} binomische Formel`, latex: art === 2 ? '(a+b)(a-b) = a^2 - b^2' : `(a ${art ? '-' : '+'} b)^2 = a^2 ${art ? '-' : '+'} 2ab + b^2` }, { text: 'Einsetzen', latex: `${q} = ${tex(e)}` }], art === 2 ? undefined : 'Der gemischte Term wird gern vergessen.'), ergebnis: alsText(e) };
  } },
  { id: 'quadratisch', titel: 'Quadratische Gleichungen', thema: 'quadratische-gleichungen', stufe: 2, erzeuge: (g, r) => {
    const x1 = nicht0(r, [5, 8, 9][g - 1]); let x2 = nicht0(r, [5, 8, 9][g - 1]); if (x1 === x2) x2 = -x1; const a = g === 3 ? ganz(r, 2, 3) : 1, p = -a * (x1 + x2), q = a * x1 * x2, gl = `${term(a, 'x^2')}${p ? ` ${p < 0 ? '-' : '+'} ${term(Math.abs(p), 'x')}` : ''}${dazu(q)} = 0`;
    return { art: 'schritte', ...basis(g, `Löse $${gl}$.`, [a > 1 ? `Teile zuerst durch ${a}.` : 'Suche zwei Zahlen mit passendem Produkt und passender Summe, oder nimm die pq-Formel.', `Das Produkt der Lösungen ist $${q / a}$, ihre Summe $${-p / a}$.`], zeilen(loeseGleichung(gl).schritte.slice(1)), 'In der pq-Formel steht $-\\frac{p}{2}$. Das Minus geht leicht verloren.'), teile: [{ frage: 'Die kleinere Lösung', ergebnis: String(Math.min(x1, x2)) }, { frage: 'Die größere Lösung', ergebnis: String(Math.max(x1, x2)) }] };
  } },
  { id: 'ggt', titel: 'ggT und kgV', thema: 'teilbarkeit-primzahlen', stufe: 2, erzeuge: (g, r) => {
    const t = ganz(r, 2, [6, 12, 24][g - 1]), a = t * ganz(r, 2, [5, 9, 14][g - 1]); let b = t * ganz(r, 2, [5, 9, 14][g - 1]); if (a === b) b += t; const G = ggt(a, b), kg = r() < 0.4;
    return zahl(g, `Bestimme ${kg ? 'das kleinste gemeinsame Vielfache' : 'den größten gemeinsamen Teiler'} von ${a} und ${b}.`, String(kg ? kgv(a, b) : G), ['Zerlege beide Zahlen in Primfaktoren.', `$${a} = ${primTex(a)}$ und $${b} = ${primTex(b)}$`], [...euklid(Math.max(a, b), Math.min(a, b)).map((s) => ({ text: 'Mit Rest teilen', latex: `${s.a} = ${s.q} \\cdot ${s.b} + ${s.r}` })), { text: 'Der letzte Rest ungleich 0', latex: `\\operatorname{ggT} = ${G}` }, ...(kg ? [{ text: 'Produkt durch ggT', latex: `\\operatorname{kgV} = \\frac{${a} \\cdot ${b}}{${G}} = ${kgv(a, b)}` }] : [])]);
  } },
  { id: 'primfaktoren', titel: 'Primfaktoren', thema: 'teilbarkeit-primzahlen', stufe: 2, erzeuge: (g, r) => {
    const n = Array.from({ length: g + 2 }, () => eins(r, g === 1 ? [2, 3, 5] : [2, 3, 5, 7])).reduce((a, b) => a * b, 1), f = primfaktoren(n);
    return zahl(g, `Was ist der größte Primfaktor von ${n}?`, String(f[f.length - 1][0]), ['Teile so lange durch 2, wie es geht. Dann durch 3, 5, 7 …', 'Der letzte Teiler ist gesucht.'], [{ text: 'Primfaktorzerlegung', latex: `${n} = ${primTex(n)}` }]);
  } },
  { id: 'pythagoras', titel: 'Satz des Pythagoras', thema: 'pythagoras', stufe: 2, erzeuge: (g, r) => {
    // Grad 1 und 2 mit ganzzahligen Seiten, Grad 3 mit einer Wurzel als Ergebnis
    const f = ganz(r, 1, g), [a, b, c] = g === 3 ? [ganz(r, 2, 9), ganz(r, 2, 9), 0] : eins(r, [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25]]).map((v) => v * f), hyp = g === 1 || r() < 0.5, k = c * c === a * a + b * b;
    const frage = hyp || !k ? `Ein rechtwinkliges Dreieck hat die Katheten ${a} cm und ${b} cm. Wie lang ist die Hypotenuse?${k ? '' : ' Gib den genauen Wert an.'}` : `Die Hypotenuse ist ${c} cm lang, eine Kathete ${a} cm. Wie lang ist die andere Kathete?`;
    return zahl(g, frage, hyp || !k ? `sqrt(${a}^2+${b}^2)` : String(b), ['Welche Seite liegt dem rechten Winkel gegenüber?', hyp || !k ? '$c^2 = a^2 + b^2$' : '$b^2 = c^2 - a^2$'], [{ text: 'Einsetzen und Wurzel ziehen', latex: hyp || !k ? `c = \\sqrt{${a}^2 + ${b}^2} = \\sqrt{${a * a + b * b}} = ${tex(entwickle(lies(`sqrt(${a * a + b * b})`)))}` : `b = \\sqrt{${c}^2 - ${a}^2} = ${b}` }], { einheit: 'cm', irrtum: '$\\sqrt{a^2 + b^2}$ ist nicht $a + b$.' });
  } },
  { id: 'ableitung', titel: 'Ableitungen', thema: 'ableitung', stufe: 3, erzeuge: (g, r) => {
    const a = nicht0(r, 5), b = nicht0(r, 6), n = ganz(r, 2, 4), f = g === 1 ? `${term(a, `x^${n}`)}${dazu(b)}x` : g === 2 ? eins(r, [`x^${n}*sin(x)`, `x^${n}*e^x`, `sin(${ganz(r, 2, 5)}x)`, `e^(${ganz(r, 2, 4)}x)+x^${n}`]) : eins(r, [`e^(x^2)*x`, `ln(x^2+${Math.abs(b)})`, `(x+${Math.abs(b)})/(x^2+1)`, `sin(x)^${n}`, `sqrt(x^2+${Math.abs(a)})`]), d = ableitungsSchritte(lies(f));
    return { art: 'formel', ...basis(g, `Bestimme die Ableitung von $f(x) = ${tex(lies(f))}$.`, [g === 1 ? 'Potenzregel: Exponent nach vorn, dann um 1 verkleinern.' : 'Ist es ein Produkt, ein Quotient oder eine Verkettung?', d.schritte[0].text], zeilen(d.schritte)), ergebnis: alsText(d.ergebnis) };
  } },
  { id: 'integral', titel: 'Bestimmte Integrale', thema: 'integral', stufe: 3, erzeuge: (g, r) => {
    const n = ganz(r, 1, g + 1), a = ganz(r, 1, 4) * (n + 1), b = g === 1 ? 0 : nicht0(r, 5), u = g === 3 ? -ganz(r, 1, 2) : 0, o = ganz(r, 1, 3), X = n === 1 ? 'x' : `x^${n}`, F = (x: number) => (a / (n + 1)) * x ** (n + 1) + b * x;
    return zahl(g, `Berechne $\\displaystyle\\int_{${u}}^{${o}} ${b ? `\\left(${term(a, X)}${dazu(b)}\\right)` : term(a, X)}\\,\\mathrm{d}x$.`, String(F(o) - F(u)), ['Suche zuerst eine Stammfunktion.', 'Dann obere Grenze minus untere Grenze.'], [{ text: 'Stammfunktion', latex: `F(x) = ${term(a / (n + 1), `x^${n + 1}`)}${b ? `${dazu(b)}x` : ''}` }, { text: 'Grenzen einsetzen', latex: `F(${o}) - F(${u}) = ${F(o)} - ${F(u) < 0 ? `(${F(u)})` : F(u)} = ${F(o) - F(u)}` }], { irrtum: 'Oben minus unten, nicht umgekehrt.' });
  } },
  { id: 'skalarprodukt', titel: 'Skalarprodukt', thema: 'skalar-kreuzprodukt', stufe: 3, erzeuge: (g, r) => {
    const n = g === 1 ? 2 : 3, a = Array.from({ length: n }, () => nicht0(r, 5)), b = Array.from({ length: n }, () => nicht0(r, 5)), sp = (v: (number | string)[]) => `\\begin{pmatrix} ${v.join(' \\\\ ')} \\end{pmatrix}`, d = a.reduce((s, x, i) => s + x * b[i], 0);
    if (g === 3) { const t = d - a[2] * b[2]; return zahl(g, `Für welches $t$ stehen $${sp(a)}$ und $${sp([b[0], b[1], 't'])}$ senkrecht aufeinander?`, `(${-t})/(${a[2]})`, ['Senkrecht heißt: Skalarprodukt gleich 0.', 'Stelle die Gleichung auf und löse nach t auf.'], [{ text: 'Skalarprodukt null setzen', latex: `${t} ${a[2] < 0 ? '-' : '+'} ${term(Math.abs(a[2]), 't')} = 0` }, { text: 'Auflösen', latex: `t = ${br(-t, a[2]).tex()}` }]); }
    return zahl(g, `Berechne $${sp(a)} \\cdot ${sp(b)}$.`, String(d), ['Gleiche Einträge multiplizieren.', 'Dann alles addieren.'], [{ text: 'Eintrag mal Eintrag', latex: `${a.map((x, i) => `${x < 0 ? `(${x})` : x} \\cdot ${b[i] < 0 ? `(${b[i]})` : b[i]}`).join(' + ')} = ${d}` }], { irrtum: 'Das Ergebnis ist eine Zahl, kein Vektor.' });
  } },
  { id: 'determinante', titel: 'Determinanten', thema: 'determinanten', stufe: 4, erzeuge: (g, r) => {
    const n = g === 1 ? 2 : 3, m = matrix(Array.from({ length: n }, () => Array.from({ length: n }, () => ganz(r, g === 3 ? -4 : -1, 4))));
    return zahl(g, `Berechne $\\det ${mTex(m)}$.`, determinante(m).text(), [n === 2 ? 'Hauptdiagonale minus Nebendiagonale.' : 'Entwickle nach einer Zeile oder Spalte mit vielen Nullen.', 'Achte auf die Vorzeichen.'], zeilen(determinanteSchritte(m)));
  } },
  { id: 'binomial', titel: 'Binomialverteilung', thema: 'binomialverteilung', stufe: 3, erzeuge: (g, r) => {
    const n = ganz(r, 3, [5, 8, 12][g - 1]), k = ganz(r, 1, n - 1), [z, m] = eins(r, [[1, 2], [1, 4], [1, 6], [2, 5]]), q = m - z, mind = g === 3;
    return zahl(g, mind ? `Ein Versuch gelingt mit Wahrscheinlichkeit $\\frac{${z}}{${m}}$ und wird ${n}-mal unabhängig wiederholt. Wie wahrscheinlich ist mindestens ein Treffer? Runde auf drei Stellen nach dem Komma.` : `Ein Versuch gelingt mit Wahrscheinlichkeit $\\frac{${z}}{${m}}$ und wird ${n}-mal unabhängig wiederholt. Wie wahrscheinlich sind genau ${k} Treffer? Runde auf drei Stellen nach dem Komma.`, mind ? `1-(${q}/${m})^${n}` : `${binom(n, k)}*(${z}/${m})^${k}*(${q}/${m})^${n - k}`, mind ? ['Das Gegenteil von mindestens einem Treffer ist kein Treffer.', 'Rechne 1 minus die Wahrscheinlichkeit für keinen Treffer.'] : ['Wie viele Reihenfolgen gibt es?', `$\\binom{${n}}{${k}} = ${binom(n, k)}$`], [{ text: mind ? 'Gegenereignis' : 'Bernoulli-Formel', latex: mind ? `1 - \\left(\\frac{${q}}{${m}}\\right)^{${n}} \\approx ${(1 - (q / m) ** n).toFixed(3).replace('.', '{,}')}` : `\\binom{${n}}{${k}} \\left(\\frac{${z}}{${m}}\\right)^{${k}} \\left(\\frac{${q}}{${m}}\\right)^{${n - k}} \\approx ${(binom(n, k) * (z / m) ** k * (q / m) ** (n - k)).toFixed(3).replace('.', '{,}')}` }], { toleranz: 0.0006 });
  } },
  { id: 'modulo', titel: 'Rechnen mit Resten', thema: 'zahlentheorie', stufe: 4, erzeuge: (g, r) => {
    const m = ganz(r, 5, [9, 13, 23][g - 1]), a = ganz(r, 2, m - 1), k = g === 1 ? 2 : ganz(r, 3, g === 2 ? 5 : 12); let e = 1; const w = [] as string[]; for (let i = 1; i <= k; i++) { e = (e * a) % m; w.push(`${a}^{${i}} \\equiv ${e}`); }
    return zahl(g, `Welchen Rest lässt $${a}^{${k}}$ beim Teilen durch ${m}?`, String(e), ['Bilde nach jeder Multiplikation sofort den Rest.', `$${a}^2 = ${a * a}$, also Rest ${(a * a) % m}.`], [{ text: `Schrittweise modulo ${m}`, latex: w.join(',\\ ') }]);
  } },
];
export const generatorById = new Map(GENERATOREN.map((g) => [g.id, g]));
