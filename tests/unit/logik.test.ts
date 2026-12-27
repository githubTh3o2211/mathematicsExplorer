import { describe, expect, it } from 'vitest';
import { leer, pruefeStand } from '../../src/app/store';
import { MODI, startfelder } from '../../src/calculators/kern';
import { werteAus } from '../../src/formula-editor/auswerten';
import { deute, latexZuText } from '../../src/formula-editor/latex';
import { ABSTAND, datum, faellige, lerne, nachAntwort, passenderGrad, serie, ziehe } from '../../src/learning/plan';
import { ersterFehler, pruefeFormel, pruefePunkte, pruefeText, pruefeZahl } from '../../src/learning/pruefen';
import { gleichwertig, lies } from '../../src/mathe/ausdruck';
import { komplexWert, kTex, kWurzeln } from '../../src/mathe/komplex';
import { pruefeRechenweg } from '../../src/services/tutor';

const rechne = (id: string, w: Record<string, string>) => { const m = MODI.find((x) => x.id === id)!; return m.rechne({ ...startfelder(m), ...w }); };

describe('Antworten prüfen', () => {
  it.each([['11/12', '3/4+1/6', true], ['0,75', '3/4', true], ['6/8', '3/4', true], ['1 5/24', '29/24', true], ['-1 1/2', '-3/2', true], ['3/4+1/6', '3/4+1/6', false], ['0,33', '1/3', false], ['1.250', '1250', true], ['1 250', '1250', true], ['2*sqrt(3)', 'sqrt(12)', true], ['x = 5', '5', true], ['4/3', '3/4', false]])('%s gegen %s', (e, s, ok) => expect(pruefeZahl(e, s).ok).toBe(ok));
  it('nutzt Toleranz und Einheit', () => { expect(pruefeZahl('3,14 cm', 'pi', { toleranz: 0.01, einheit: 'cm' }).ok).toBe(true); expect(pruefeZahl('15 %', '15', { einheit: '%' }).ok).toBe(true); expect(pruefeZahl('3,2', 'pi', { toleranz: 0.01 }).ok).toBe(false); });
  it('gibt hilfreiche Rückmeldungen', () => { expect(pruefeZahl('-5', '5').text).toContain('Vorzeichen'); expect(pruefeZahl('50', '5').text).toContain('Komma'); expect(pruefeZahl('0,33', '1/3').text).toContain('gerundet'); expect(pruefeZahl('4/3', '3/4').text).toContain('Kehrwert'); expect(pruefeFormel('x^2', 'x^2+C').text).toContain('Konstante'); expect(pruefeFormel('2x', 'x').text).toContain('Faktor'); });
  it('erkennt gleichwertige Formeln, aber kein Abschreiben', () => { expect(pruefeFormel('(1+2x)/(x^2+x)', '(2x+1)/(x(x+1))').ok).toBe(true); expect(pruefeFormel('1/x+1/(x+1)', '(2x+1)/(x(x+1))', 'Fasse zusammen: $\\frac{1}{x} + \\frac{1}{x+1}$.').ok).toBe(false); });
  it('prüft Text, Reihenfolge und Punkte', () => { expect(pruefeText('Hypotenuze', ['Hypotenuse']).ok).toBe(true); expect(pruefeText('Kathete', ['Hypotenuse']).ok).toBe(false); expect(ersterFehler([0, 2, 1])).toBe(1); expect(ersterFehler([0, 1, 2])).toBeNull(); expect(pruefePunkte([[3, 2]], [[2, 3]]).text).toContain('vertauscht'); expect(pruefePunkte([[2, 3], [1, 1]], [[1, 1], [2, 3]]).ok).toBe(true); });
});

describe('Lernplan', () => {
  const a = { id: 'x-0', thema: 'x', grad: 1 as const }, jetzt = new Date(2026, 11, 26, 12).getTime();
  it('verschiebt Karteikarten und Können', () => {
    let s = { ...leer, ...nachAntwort(leer, a, true, false, jetzt) };
    expect(s.aufgaben['x-0']).toEqual({ richtig: 1, falsch: 0, fach: 1, faellig: jetzt + ABSTAND[1] }); expect(s.koennen.x).toBeGreaterThan(0.3); expect(s.tage[datum(jetzt)]).toBe(1);
    expect(faellige([a], s, jetzt)).toHaveLength(0); expect(faellige([a], s, jetzt + ABSTAND[1])).toHaveLength(1);
    s = { ...s, ...nachAntwort(s, a, false, false, jetzt) }; expect(s.aufgaben['x-0'].fach).toBe(0);
  });
  it('mit Hilfe gelöst erhöht das Können nicht', () => expect(nachAntwort(leer, a, true, true, jetzt).koennen).toEqual({}));
  it('passt die Schwierigkeit an', () => { let k = 0.3; for (let i = 0; i < 12; i++) k = lerne(k, passenderGrad(k), true); expect(passenderGrad(k)).toBe(3); for (let i = 0; i < 12; i++) k = lerne(k, passenderGrad(k), false); expect(passenderGrad(k)).toBe(1); });
  it('zieht ohne Wiederholung und zählt Serien', () => {
    const pool = Array.from({ length: 30 }, (_, i) => ({ id: `t-${i}`, thema: 't', grad: ((i % 3) + 1) as 1 | 2 | 3 })), z = ziehe(pool, leer, 10);
    expect(new Set(z.map((x) => x.id)).size).toBe(10);
    expect(serie({ ...leer, tage: { '2026-12-25': 2, '2026-12-24': 1, '2026-12-22': 1 } }, jetzt)).toBe(2);
  });
  it('repariert kaputte Speicherstände', () => { const s = pruefeStand({ stufe: 9 as any, aufgaben: 'x' as any, tagesziel: -3 }); expect(s.stufe).toBe(0); expect(s.aufgaben).toEqual({}); expect(s.tagesziel).toBe(1); });
});

describe('LaTeX verstehen', () => {
  it.each([['\\frac{3}{4}+x^{2}', '3/4+x^2'], ['\\sqrt[3]{8x}', 'cbrt(8x)'], ['\\sin 2x', 'sin(2x)'], ['\\sin\\left(x\\right)^2', 'sin(x)^2'], ['\\sin^{2}x', 'sin(x)^2'], ['3{,}5x', '3,5x'], ['\\left|x-1\\right|', '|x-1|'], ['\\log_{2}\\left(8\\right)', 'log(2;8)'], ['2\\cdot\\pi', '2pi'], ['\\exponentialE^{x}', 'e^x'], ['\\binom{5}{2}', '10'], ['\\frac12', '1/2'], ['ab', 'a*b'], ['\\sin^{-1}\\left(x\\right)', 'asin(x)']])('%s', (l, t) => expect(gleichwertig(lies(latexZuText(l)), lies(t)), latexZuText(l)).toBe(true));
  it('erkennt Aufträge', () => {
    expect(deute('\\int_{0}^{1}x^{2}\\,dx')).toMatchObject({ art: 'integral', x: 'x', von: '0', bis: '1' });
    expect(deute('\\int x\\sin\\left(x\\right)\\differentialD x')).toMatchObject({ art: 'integral', x: 'x' });
    expect(deute('\\lim_{x\\to\\infty}\\frac{1}{x}')).toMatchObject({ art: 'grenzwert', gegen: 'oo' });
    expect(deute('\\lim_{x\\to 0^+}\\frac{1}{x}')).toMatchObject({ seite: 'rechts', gegen: '0' });
    expect(deute('\\frac{d}{dx}x^{3}')).toMatchObject({ art: 'ableitung', n: 1 }); expect(deute('\\frac{d^{2}}{dx^{2}}x^{3}')).toMatchObject({ n: 2 });
    expect(deute('\\sum_{k=1}^{10}k')).toMatchObject({ art: 'summe', k: 'k' });
    expect(deute('\\begin{cases}x+y=3\\\\x-y=1\\end{cases}')).toMatchObject({ art: 'system' });
  });
  it.each([['\\int_{0}^{1}x^{2}dx', '\\frac{1}{3}'], ['\\sum_{k=1}^{10}k', '55'], ['\\frac{d}{dx}x^3', '3 x^{2}'], ['\\lim_{x\\to0}\\frac{\\sin x}{x}', '1'], ['\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}\\cdot\\begin{pmatrix}0&1\\\\1&0\\end{pmatrix}', '\\begin{pmatrix} 2 & 1 \\\\ 4 & 3 \\end{pmatrix}'], ['\\det\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}', '-2'], ['2\\cdot\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}^{T}', '\\begin{pmatrix} 2 & 6 \\\\ 4 & 8 \\end{pmatrix}'], ['\\begin{cases}x+y=3\\\\x-y=1\\end{cases}', 'x = 2,\\quad y = 1']])('rechnet %s', (l, t) => expect(werteAus(l).ergebnis.tex.replace(/\s+/g, '')).toBe(t.replace(/\s+/g, '')));
  it('meldet leere Felder', () => expect(() => werteAus('\\frac{\\placeholder{}}{2}')).toThrow('leer'));
});

describe('Rechner', () => {
  it('jede Voreinstellung und jedes Beispiel liefert ein Ergebnis mit Weg', () => { for (const m of MODI) for (const [t, w] of [['Start', {}], ...m.beispiele] as [string, Record<string, string>][]) { const r = m.rechne({ ...startfelder(m), ...w }); expect(r.tex.length, `${m.id} ${t}`).toBeGreaterThan(0); expect(r.schritte.length, `${m.id} ${t}`).toBeGreaterThan(0); } });
  it('rechnet richtig', () => {
    expect(rechne('rechnen', { q: '(3/4+1/6)*2^3' }).tex).toBe('\\frac{22}{3}'); expect(rechne('brueche', { a: '5/6', b: '3/8', op: 'plus' }).tex).toBe('\\frac{29}{24}'); expect(rechne('brueche', { a: '3/2', b: '1/4', op: 'geteilt' }).tex).toBe('6');
    expect(rechne('matrix', { op: 'det', a: '1 2 3; 0 1 4; 5 6 0' }).tex).toBe('1'); expect(rechne('vektor', { op: 'kreuz', a: '1 2 3', b: '4 5 6' }).tex).toContain('-3 \\\\ 6 \\\\ -3'); expect(rechne('vektor', { op: 'winkel', a: '1 0 1', b: '0 1 1' })).toMatchObject({ tex: '60^\\circ', exakt: true });
    expect(rechne('system', { q: 'x + y = 2\n2x + 2y = 4' }).tex).toContain('unendlich'); expect(rechne('system', { q: 'x + y = 2\nx + y = 3' }).tex).toContain('{\\,'); expect(() => rechne('system', { q: 'x*y = 2\nx = 1' })).toThrow('linear');
    expect(rechne('statistik', { d: '4 8 6 5 3 7 8 9' }).tex).toContain('\\frac{25}{4}'); expect(rechne('verteilung', { art: 'normal', mu: '0', sigma: '1', von: '-1', bis: '1' }).tex).toBe('0{,}682689'); expect(rechne('zahlentheorie', { op: 'ggt', n: '84', m: '36' }).tex).toContain('= 12'); expect(rechne('zahlentheorie', { op: 'modpotenz', n: '3', k: '200', m: '7' }).tex).toContain('equiv 2');
    expect(rechne('untersuchung', { q: 'x^3 - 3x' }).tex).toContain('Max'); expect(rechne('untersuchung', { q: 'x^3' }).tex).toContain('Sattelpunkt'); expect(rechne('integral', { q: '4-x^2', von: '-2', bis: '2' }).tex).toBe('\\frac{32}{3}');
  });
  it('lehnt Unsinn verständlich ab', () => { expect(() => rechne('integral', { q: '1/x', von: '-1', bis: '1' })).toThrow('uneigentlich'); expect(() => rechne('rechnen', { q: '1/0' })).toThrow(); expect(() => rechne('rechnen', { q: 'sqrt(-1)' })).toThrow('Komplexe'); expect(() => rechne('matrix', { op: 'det', a: '1 2 3; 4 5 6' })).toThrow('quadratisch'); });
});

describe('Komplexe Zahlen', () => {
  it('rechnet exakt mit rationalen Teilen', () => { expect(kTex(komplexWert('(2+i)*(1-3i)'))).toBe('5-5\\mathrm{i}'); expect(kTex(komplexWert('(3+4i)/(1-2i)'))).toBe('-1+2\\mathrm{i}'); expect(kTex(komplexWert('i^2'))).toBe('-1'); });
  it('Eulersche Identität und Wurzeln', () => { const w = komplexWert('e^(i*pi)+1'); expect(Math.hypot(w.re, w.im)).toBeLessThan(1e-12); for (const q of kWurzeln(komplexWert('-8'), 3)) { const h = [q, q].reduce((a, b) => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re }), q); expect(h.re).toBeCloseTo(-8, 9); expect(h.im).toBeCloseTo(0, 9); } });
});

describe('Rechenwege prüfen', () => {
  const erster = (z: string[]) => pruefeRechenweg(z).zeilen.find((x) => !x.ok)?.text ?? 'ok';
  it('lässt richtige Wege gelten', () => { expect(erster(['2x + 3 = 11', '2x = 8', 'x = 4'])).toBe('ok'); expect(erster(['(x+3)^2', 'x^2 + 6x + 9'])).toBe('ok'); expect(erster(['x^2 = 9', 'x = 3 oder x = -3'])).toBe('ok'); expect(erster(['1/2 + 1/3', '3/6 + 2/6', '5/6'])).toBe('ok'); expect(erster(['a*x = b + a', 'a*x - a = b'])).toBe('ok'); });
  it('findet typische Fehler', () => {
    expect(erster(['2x + 3 = 11', '2x = 14'])).toContain('Vorzeichen'); expect(erster(['(x+3)^2', 'x^2 + 9'])).toContain('gemischte Term'); expect(erster(['2(x+3) = 10', '2x + 3 = 10'])).toContain('jeden Summanden'); expect(erster(['1/2 + 1/3', '2/5'])).toContain('gemeinsamen Nenner'); expect(erster(['sqrt(x^2+9)', 'x + 3'])).toContain('Wurzel');
    expect(erster(['x^2 = 3x', 'x = 3'])).toContain('verloren'); expect(erster(['2x = 8', 'x = 6'])).toContain('nicht durch Subtrahieren'); expect(erster(['-(x - 2)', '-x - 2'])).toContain('Minus'); expect(erster(['x^2 = 9', 'x = 3'])).toMatch(/zwei Lösungen|verloren/); expect(erster(['4x + 8 = 20', 'x + 8 = 5'])).not.toBe('ok');
  });
});
