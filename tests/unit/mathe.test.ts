import * as mathjs from 'mathjs';
import { describe, expect, test } from 'vitest';
import { ableiten, grenzwert, integriere, istUnbeschraenkt, taylor } from '../../src/mathe/analysis';
import { alsText, entwickle, funktion, gleichwertig, lies, tex, vereinfache, wertVon, z } from '../../src/mathe/ausdruck';
import { Bruch, alsBruch, br } from '../../src/mathe/bruch';
import { loeseGleichung } from '../../src/mathe/gleichung';
import { charPoly, determinante, eigen, inverse, loeseSystem, mMal, matrix, rang, zahlen } from '../../src/mathe/matrix';
import { ableitung, bisektion, dglSchritt, extremstellen, integral, interpoliere, loeseDgl, newton, nullstellen, spline, summenregel } from '../../src/mathe/numerik';
import { faktorisiere, polynom, reelleNullstellen } from '../../src/mathe/polynom';
import { binom, binomialF, binomialP, erf, median, modalwerte, normalF, normalQuantil, quantil, regression, tQuantil, varianz } from '../../src/mathe/statistik';
import { erweiterterEuklid, fibonacci, ggt, inWorten, istPrim, kgv, phi, potenzMod, primfaktoren, primzahlenBis, teiler } from '../../src/mathe/zahlen';

const v = (s: string) => alsText(vereinfache(lies(s)));
const gleich = (a: string, b: string) => expect(alsText(entwickle(lies(a))), `${a} = ${b}`).toBe(alsText(entwickle(lies(b))));

describe('Brüche', () => {
  test('rechnen exakt', () => {
    expect(br(1, 3).plus(br(1, 6)).text()).toBe('1/2');
    expect(br(3, 4).durch(br(-9, 8)).text()).toBe('-2/3');
    expect(Bruch.lies('0,1').plus(Bruch.lies('0,2')).text()).toBe('3/10');
    expect(br(2, 3).hoch(-3).text()).toBe('27/8');
    expect(alsBruch(0.3333333333333333)!.text()).toBe('1/3');
    expect(alsBruch(Math.PI)).toBeNull();
    expect(() => br(1, 0)).toThrow('null');
  });
});

describe('Ausdrücke lesen und auswerten', () => {
  test('Rechenreihenfolge und Schreibweisen', () => {
    for (const [q, w] of [['2+3*4', 14], ['-3^2', -9], ['(-3)^2', 9], ['2^3^2', 512], ['1/2*4', 2], ['10-4-3', 3], ['24:4:2', 3], ['3,5*2', 7], ['√16', 4], ['wurzel(3; 27)', 3], ['5!', 120], ['20%', 0.2], ['|3-7|', 4], ['log(1000)', 3], ['log_2(8)', 3], ['log(3; 81)', 4], ['2(3+4)', 14], ['2^-1', 0.5], ['sin(pi/2)', 1], ['sin 0', 0], ['e^0', 1], ['ln(e^3)', 3], ['max(3;7)', 7], ['wenn(1<2; 5; 6)', 5], ['3²', 9]] as const) expect(wertVon(lies(q)), q).toBeCloseTo(w, 12);
    expect(funktion('2x^2-3x+1')(2)).toBe(3);
    expect(funktion('xsin(x)')(2)).toBeCloseTo(2 * Math.sin(2));
    expect(wertVon(lies('a_1+a_2'), { a_1: 1, a_2: 2 })).toBe(3);
  });
  test('Eingabefehler werden erklärt', () => { for (const q of ['', '2+', '(3', '3)', '2*/3', 'x$', 'sin()', '2 = 3', 'wenn(x)']) expect(() => lies(q), q).toThrow(); });
  test('stimmt mit mathjs überein', () => {
    const q = ['x^3-2x+1', '(x+1)/(x-3)', 'sin(x)*cos(2x)', 'e^(-x^2)', 'sqrt(x^2+1)', 'ln(x+5)*x', '2^x-x^2', 'tan(x/3)', '1/(1+e^(-x))', 'atan(x)+asin(x/10)', 'x^2/(x^2+1)^2', 'abs(x-2)^3', '-x^2+3*x^(1/2)', 'sinh(x)/cosh(x)'];
    for (const a of q) { const g = mathjs.compile(a.replace(/ln/g, 'log')); for (const x of [0.3, 1.7, 2.9, 4.4]) expect(funktion(a)(x), `${a} bei ${x}`).toBeCloseTo(g.evaluate({ x }), 9); }
  });
});

describe('Vereinfachen', () => {
  test('exakte Formen', () => {
    expect(v('x+x')).toBe('2*x'); expect(v('x*x^2')).toBe('x^3'); expect(v('sqrt(8)')).toBe('2*2^(1/2)'); expect(v('1/sqrt(2)')).toBe('(1/2)*2^(1/2)');
    expect(v('sqrt(2)*sqrt(3)')).toBe('6^(1/2)'); expect(v('sqrt(2)*sqrt(2)')).toBe('2'); expect(v('sqrt(x^2)')).toBe('abs(x)'); expect(v('sin(pi/6)')).toBe('(1/2)'); expect(v('cos(3pi/4)')).toBe('(-1/2)*2^(1/2)'); expect(v('tan(pi/3)')).toBe('3^(1/2)');
    expect(v('sin(-pi/2)')).toBe('(-1)'); expect(v('sin(7pi/6)')).toBe('(-1/2)'); expect(v('cos(-3pi)')).toBe('(-1)'); expect(v('sin(x)^2+cos(x)^2')).toBe('1'); expect(v('ln(e^x)')).toBe('x'); expect(v('e^(2ln(x))')).toBe('x^2'); expect(v('8^(2/3)')).toBe('4'); expect(v('(-8)^(1/3)')).toBe('(-2)'); expect(v('log(2;8)')).toBe('3'); expect(v('0*x')).toBe('0');
  });
  test('Ausmultiplizieren', () => { gleich('(a+b)^2', 'a^2+2a*b+b^2'); gleich('(a-b)(a+b)', 'a^2-b^2'); gleich('(x+2)(x-3)', 'x^2-x-6'); gleich('(a+b)^3', 'a^3+3a^2*b+3a*b^2+b^3'); gleich('2(x+1)-2x', '2'); });
  test('Gleichwertigkeit', () => {
    for (const [a, b] of [['(x^2-1)/(x-1)', 'x+1'], ['sin(2x)', '2sin(x)cos(x)'], ['1/sqrt(2)', 'sqrt(2)/2'], ['ln(x^3)', '3ln(x)'], ['x/2+x/3', '5x/6']]) expect(gleichwertig(lies(a), lies(b)), `${a} ~ ${b}`).toBe(true);
    for (const [a, b] of [['x^2', 'x'], ['sqrt(x^2)', 'x'], ['x+1', 'x+1,001'], ['1/3', '0,333'], ['2x', '2y']]) expect(gleichwertig(lies(a), lies(b)), `${a} !~ ${b}`).toBe(false);
  });
  test('Formelsatz', () => {
    expect(tex(lies('x/2'))).toBe('\\frac{x}{2}'); expect(tex(lies('-x^2+3'))).toBe('-x^{2} + 3'); expect(tex(lies('2*3'))).toBe('2 \\cdot 3'); expect(tex(lies('(x+1)^2'))).toBe('\\left(x + 1\\right)^{2}'); expect(tex(lies('sqrt(x)'))).toBe('\\sqrt{x}'); expect(tex(lies('a-(b+c)'))).toBe('a - \\left(b + c\\right)'); expect(tex(lies('2*x'))).toBe('2 x'); expect(tex(lies('3-(-2)'))).toContain('2');
  });
  test('Faktorisieren', () => { for (const q of ['x^2-5x+6', '6x^2+x-2', 'x^3-x', 'x^4-1', '2x^2-8', 'x^2+1']) expect(gleichwertig(faktorisiere(polynom(lies(q), 'x')!), lies(q)), q).toBe(true); expect(tex(faktorisiere(polynom(lies('x^2-5x+6'), 'x')!))).toBe('\\left(x - 2\\right) \\left(x - 3\\right)'); });
});

describe('Ableiten', () => {
  const q = ['x^5-3x^2+7', 'sin(x)*x^2', 'x/(x^2+1)', 'e^(3x)*cos(x)', 'ln(x^2+1)', 'sqrt(4+x^2)', 'atan(2x)', 'x^x', '2^x', 'tan(x)', '1/x^3', 'log(2;x)', 'sin(cos(x))', 'tanh(x)', '(x^2+1)^5', 'asin(x/9)', 'x*ln(x)-x'];
  test('stimmt mit mathjs und mit dem Differenzenquotienten überein', () => {
    for (const a of q) {
      const d = ableiten(lies(a)), m = mathjs.derivative(a.replace('log(2;x)', 'log(x,2)').replace(/ln/g, 'log'), 'x');
      for (const x of [0.4, 1.3, 2.6]) { const w = wertVon(d, { x }); expect(w, a).toBeCloseTo(m.evaluate({ x, e: Math.E }), 7); expect(w, a).toBeCloseTo(ableitung(funktion(a), x), 5); }
    }
  });
  test('bekannte Ergebnisse', () => { expect(alsText(ableiten(lies('x^3')))).toBe('3*x^2'); expect(alsText(ableiten(lies('e^x')))).toBe('e^x'); expect(alsText(ableiten(lies('5')))).toBe('0'); expect(alsText(ableiten(lies('ln(x)')))).toBe('x^(-1)'); });
});

describe('Integrieren', () => {
  const koennen = ['x^2', '3x^2-4x+1', '1/x', '1/(2x+3)', 'e^(2x)', 'sin(3x)', 'cos(x)^2', 'x*e^x', 'x^2*e^x', 'x*sin(x)', 'ln(x)', 'x*ln(x)', '1/(x^2+1)', '1/(x^2-1)', 'x/(x^2+1)', '2x*e^(x^2)', 'sin(x)*cos(x)', 'e^x*sin(x)', 'sqrt(x)', 'sqrt(4-x^2)', '1/sqrt(1-x^2)', '(2x+1)^5', 'x^3/(x^2+1)', '(x+1)/(x^2-5x+6)', '1/(x^2+2x+5)', 'tan(x)', '1/(x*(x+1)^2)', 'cos(x)*e^(sin(x))', '2^x', 'atan(x)', 'x^2*cos(2x)', 'ln(x)/x', '1/(x*ln(x))', 'x*(x^2+3)^4', '(x+1)^2', '1/x^2', 'ln(x)^2', 'x*sqrt(x^2+1)'];
  test('Ableitung der Stammfunktion ergibt den Integranden', () => {
    for (const a of koennen) {
      const r = integriere(lies(a));
      expect(r, `keine Stammfunktion für ${a}`).not.toBeNull();
      const g = funktion(a); let n = 0;
      for (const x of [0.23, 0.61, 0.87, 1.4, 2.3, 3.6]) { const w = g(x), d = ableitung((t) => wertVon(r!.F, { x: t }), x); if (!Number.isFinite(w) || !Number.isFinite(d)) continue; expect(d, a).toBeCloseTo(w, 4); n++; }
      expect(n, a).toBeGreaterThan(1);
    }
  });
  test('gibt zu, was elementar nicht geht', () => { for (const a of ['e^(x^2)', 'sin(x)/x', 'e^(-x^2)', '1/ln(x)', 'sqrt(sin(x))']) expect(integriere(lies(a)), a).toBeNull(); });
  test('Polstellen im Intervall werden erkannt', () => { expect(istUnbeschraenkt(lies('1/x'), 'x', -1, 1)).toBe(true); expect(istUnbeschraenkt(lies('1/x^2'), 'x', -1, 2)).toBe(true); expect(istUnbeschraenkt(lies('tan(x)'), 'x', 1, 2)).toBe(true); expect(istUnbeschraenkt(lies('x^2'), 'x', -1, 1)).toBe(false); expect(istUnbeschraenkt(lies('1/(x^2+1)'), 'x', -5, 5)).toBe(false); });
});

describe('Grenzwerte', () => {
  test('exakt', () => {
    for (const [a, x, w] of [['(x^2-1)/(x-1)', '1', 2], ['sin(x)/x', '0', 1], ['(3x^2+1)/(2x^2-5)', 'oo', 1.5], ['1/x', 'oo', 0], ['(1-cos(x))/x^2', '0', 0.5], ['x^2+1', '3', 10], ['(e^x-1)/x', '0', 1], ['(1+1/x)^x', 'oo', Math.E], ['x*e^(-x)', 'oo', 0], ['ln(x)/x', 'oo', 0], ['atan(x)', 'oo', Math.PI / 2], ['(x-2)/(x^2-4)', '2', 0.25]] as const) {
      const g = grenzwert(lies(a), 'x', x); expect(g.art, `${a} → ${x}`).toBe('exakt'); expect(g.zahl, a).toBeCloseTo(w, 9);
    }
  });
  test('unendlich und nicht vorhanden', () => {
    expect(grenzwert(lies('1/x^2'), 'x', '0')).toMatchObject({ art: 'unendlich', zahl: Infinity }); expect(grenzwert(lies('1/x'), 'x', '0').art).toBe('keiner'); expect(grenzwert(lies('1/x'), 'x', '0', 'links').zahl).toBe(-Infinity); expect(grenzwert(lies('abs(x)/x'), 'x', '0').art).toBe('keiner'); expect(grenzwert(lies('x^3'), 'x', '-oo').zahl).toBe(-Infinity); expect(grenzwert(lies('sin(x)'), 'x', 'oo').art).toBe('keiner'); expect(grenzwert(lies('e^x/x^3'), 'x', 'oo').zahl).toBe(Infinity);
  });
  test('Taylorreihe', () => { expect(taylor(lies('sin(x)'), 'x', z(0), 5).map((t) => alsText(t.koeff))).toEqual(['0', '1', '0', '(-1/6)', '0', '(1/120)']); expect(taylor(lies('e^x'), 'x', z(0), 4).map((t) => alsText(t.koeff))).toEqual(['1', '1', '(1/2)', '(1/6)', '(1/24)']); });
});

describe('Gleichungen', () => {
  const loes = (q: string) => loeseGleichung(q).loesungen.map((l) => l.wert);
  const faelle: [string, number[]][] = [
    ['2x+3=11', [4]], ['5x-7=2x+8', [5]], ['x/3+1=x/2', [6]], ['3(x-2)=2(x+1)', [8]], ['x^2=9', [-3, 3]], ['x^2-5x+6=0', [2, 3]], ['2x^2-4x-6=0', [-1, 3]], ['x^2-2x-1=0', [1 - Math.SQRT2, 1 + Math.SQRT2]], ['x^2+4x+4=0', [-2]], ['x^2+1=0', []], ['x^2=5x', [0, 5]], ['x^3-6x^2+11x-6=0', [1, 2, 3]], ['x^4-5x^2+4=0', [-2, -1, 1, 2]], ['x^4-x^2-1=0', [-1.2720196495140690, 1.2720196495140690]],
    ['1/x+1/(x+1)=3/2', [-2 / 3, 1]], ['(x+1)/(x-2)=3', [3.5]], ['x/(x-1)=1/(x-1)', []], ['sqrt(x+3)=5', [22]], ['sqrt(x+2)=x', [2]], ['sqrt(x)=-2', []], ['sqrt(2x+3)-sqrt(x+1)=1', [-1, 3]], ['2^x=32', [5]], ['3*2^(x-1)+5=29', [4]], ['e^(2x)=7', [Math.log(7) / 2]], ['2^x=3^(x-1)', [Math.log(3) / Math.log(1.5)]], ['e^(2x)-3e^x+2=0', [0, Math.log(2)]], ['4^x-6*2^x+8=0', [1, 2]], ['2^x=-1', []], ['ln(x)=2', [Math.exp(2)]], ['log(x)=3', [1000]], ['ln(x)+ln(x-3)=ln(10)', [5]], ['log(2;x)+log(2;x-2)=3', [4]], ['|x-3|=5', [-2, 8]], ['(x-1)^2=16', [-3, 5]], ['x^3=-8', [-2]], ['cos(x)=x', [0.7390851332151607]], ['2(x+1)=2x+3', []],
  ];
  test.each(faelle)('%s', (q, w) => { const l = loes(q); expect(l, JSON.stringify(l)).toHaveLength(w.length); w.forEach((a, i) => expect(l[i]).toBeCloseTo(a, 8)); });
  test('Sonderfälle', () => { expect(loeseGleichung('2(x+1)=2x+2').alle).toBe(true); expect(loes('sin(x)=1/2')).toEqual([expect.closeTo(Math.PI / 6, 10), expect.closeTo((5 * Math.PI) / 6, 10)]); expect(() => loeseGleichung('x+y=2')).toThrow('mehrere'); expect(() => loeseGleichung('x+2')).toThrow('Gleichheitszeichen'); expect(loeseGleichung('cos(x)=x').loesungen[0].exakt).toBe(false); });
});

describe('Matrizen', () => {
  const A = matrix([[2, 1, -1], [-3, -1, 2], [-2, 1, 2]]);
  test('Grundoperationen gegen mathjs', () => {
    const r = (n: number, k: number) => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => ((i * 7 + j * 5 + k * 3 + i * j) % 11) - 5));
    for (let k = 0; k < 6; k++) for (const n of [2, 3, 4]) { const a = r(n, k), b = r(n, k + 4); expect(zahlen(mMal(matrix(a), matrix(b)))).toEqual((mathjs.multiply(a, b) as number[][])); expect(determinante(matrix(a)).wert()).toBeCloseTo(mathjs.det(a), 8); }
  });
  test('Gleichungssysteme', () => { const g = loeseSystem(A, matrix([[8], [-11], [-3]]).map((q) => q[0])); expect(g.art).toBe('eindeutig'); expect(g.loesung.map((c) => c.wert())).toEqual([2, 3, -1]); expect(loeseSystem(matrix([[1, 1], [2, 2]]), [br(1), br(3)]).art).toBe('keine'); const u = loeseSystem(matrix([[1, 1], [2, 2]]), [br(1), br(2)]); expect(u.art).toBe('unendlich'); expect(u.richtungen).toHaveLength(1); });
  test('Inverse und Rang', () => { expect(zahlen(mMal(A, inverse(A).inv!))).toEqual([[1, 0, 0], [0, 1, 0], [0, 0, 1]]); expect(inverse(matrix([[1, 2], [2, 4]])).inv).toBeNull(); expect(rang(matrix([[1, 2, 3], [4, 5, 6], [7, 8, 9]]))).toBe(2); });
  test('Eigenwerte', () => {
    expect(eigen(matrix([[2, 1], [1, 2]])).werte.map((w) => w.wert)).toEqual([1, 3]); expect(charPoly(matrix([[2, 1], [1, 2]])).map((c) => c.wert())).toEqual([3, -4, 1]); expect(eigen(matrix([[0, -1], [1, 0]]))).toMatchObject({ werte: [], komplex: [expect.any(String)] }); expect(eigen(matrix([[1, 1], [0, 1]])).werte[0]).toMatchObject({ vielfachheit: 2, numVektoren: [[1, 0]] });
    for (const m of [[[4, 1], [2, 3]], [[2, 0, 0], [0, 3, 4], [0, 4, 9]], [[1, 2], [3, 4]], [[2, -1, 0], [-1, 2, -1], [0, -1, 2]]]) for (const w of eigen(matrix(m)).werte) for (const x of w.numVektoren) m.forEach((z, i) => expect(z.reduce((s, c, j) => s + c * x[j], 0)).toBeCloseTo(w.wert * x[i], 6));
  });
});

describe('Numerik', () => {
  test('Integration', () => { expect(integral(Math.sin, 0, Math.PI)).toBeCloseTo(2, 10); expect(integral((x) => Math.exp(-x * x), -6, 6)).toBeCloseTo(Math.sqrt(Math.PI), 9); expect(summenregel((x) => x ** 3, 0, 2, 3, 'simpson')).toBeCloseTo(4, 12); expect(summenregel((x) => x * x, 0, 1, 1000, 'mitte')).toBeCloseTo(1 / 3, 6); expect(summenregel((x) => x, 0, 1, 4, 'links')).toBeCloseTo(0.375, 12); });
  test('Nullstellen und Extremstellen', () => { expect(nullstellen((x) => x * x - 2, -5, 5).map((x) => x.toFixed(6))).toEqual(['-1.414214', '1.414214']); expect(nullstellen((x) => (x - 1) ** 2, -5, 5)).toEqual([1]); expect(nullstellen((x) => 1 / x, -5, 5.3)).toEqual([]); expect(nullstellen(Math.tan, 1, 2)).toEqual([]); expect(extremstellen((x) => x ** 3 - 3 * x, -3, 3)).toEqual([{ x: -1, art: 'max' }, { x: 1, art: 'min' }]); expect(newton((x) => x * x - 2, 1, 6).at(-1)!.x).toBeCloseTo(Math.SQRT2, 12); expect(bisektion((x) => x * x - 2, 0, 2, 40).at(-1)!.x).toBeCloseTo(Math.SQRT2, 9); expect(reelleNullstellen(polynom(lies('x^5-x-1'), 'x')!)[0]).toBeCloseTo(1.1673039782614187, 10); });
  test('Differentialgleichungen: Fehlerordnung', () => { const f = (_t: number, y: number[]) => [y[0]], fehler = (h: number, v: 'euler' | 'heun' | 'rk4') => Math.abs(loeseDgl(f, 0, [1], h, Math.round(1 / h), v).at(-1)!.y[0] - Math.E); for (const [v, p] of [['euler', 1], ['heun', 2], ['rk4', 4]] as const) expect(Math.log2(fehler(0.1, v) / fehler(0.05, v))).toBeCloseTo(p, 0); expect(dglSchritt(f, 0, [1], 0.5, 'euler')).toEqual([1.5]); });
  test('Interpolation trifft die Punkte', () => { const x = [0, 1, 2.5, 4], y = [1, 3, -1, 2], p = interpoliere(x, y), s = spline(x, y); x.forEach((q, i) => { expect(p(q)).toBeCloseTo(y[i], 10); expect(s(q)).toBeCloseTo(y[i], 10); }); });
});

describe('Statistik', () => {
  test('Kennwerte', () => { const d = [2, 4, 4, 4, 5, 5, 7, 9]; expect(varianz(d)).toBe(4); expect(median(d)).toBe(4.5); expect(modalwerte(d)).toEqual([4]); expect(modalwerte([1, 2, 3])).toEqual([]); expect(quantil([1, 2, 3, 4], 0.25)).toBe(1.75); });
  test('Verteilungen gegen Tabellenwerte', () => { expect(binom(49, 6)).toBe(13983816); expect(binomialP(10, 0.5, 5)).toBeCloseTo(0.24609375, 12); expect(binomialF(100, 0.5, 100)).toBeCloseTo(1, 10); expect(binomialF(100, 0.3, 35)).toBeCloseTo(0.88392, 4); expect(normalF(1.96)).toBeCloseTo(0.9750021048517795, 10); expect(normalQuantil(0.975)).toBeCloseTo(1.959963984540054, 8); expect(erf(1)).toBeCloseTo(0.8427007929497149, 12); expect(erf(3)).toBeCloseTo(0.9999779095030014, 12); expect(tQuantil(0.975, 10)).toBeCloseTo(2.228, 3); });
  test('Regression', () => { expect(regression([1, 2, 3], [2, 4, 6])).toMatchObject({ m: 2, b: 0, r: expect.closeTo(1, 12) }); });
});

describe('Zahlentheorie', () => {
  test('Referenzwerte', () => { expect(primfaktoren(360)).toEqual([[2, 3], [3, 2], [5, 1]]); expect(primzahlenBis(100)).toHaveLength(25); expect(primzahlenBis(10000)).toHaveLength(1229); expect(istPrim(7919)).toBe(true); expect(istPrim(1)).toBe(false); expect(teiler(36)).toEqual([1, 2, 3, 4, 6, 9, 12, 18, 36]); expect(ggt(84, 126)).toBe(42); expect(kgv(12, 18)).toBe(36); expect(phi(36)).toBe(12); expect(potenzMod(7, 222, 11)).toBe(5); expect(fibonacci(30)).toBe(832040); const { g, s, t } = erweiterterEuklid(240, 46); expect([g, s * 240 + t * 46]).toEqual([2, 2]); });
  test('Zahlwörter', () => { for (const [n, w] of [[0, 'null'], [1, 'eins'], [16, 'sechzehn'], [21, 'einundzwanzig'], [101, 'einhunderteins'], [342, 'dreihundertzweiundvierzig'], [1001, 'eintausendeins'], [21000, 'einundzwanzigtausend'], [999999, 'neunhundertneunundneunzigtausendneunhundertneunundneunzig']] as const) expect(inWorten(n)).toBe(w); });
});
