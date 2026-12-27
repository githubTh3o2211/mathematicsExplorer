import * as mathjs from 'mathjs';
import { describe, expect, it } from 'vitest';
import { lies, wertVon } from '../../src/mathe/ausdruck';
import { ableiten, integriere } from '../../src/mathe/analysis';
import { alsText } from '../../src/mathe/ausdruck';
import { bereich } from '../../src/visualizations/sim/binomial';
import { teilsumme, SIGNALE } from '../../src/visualizations/sim/fourier';
import { stueckelung } from '../../src/visualizations/sim/geld';
import { breitensuche, chromatisch, dijkstra, eulerweg, faerbe, liesGraph, spannbaum } from '../../src/visualizations/sim/graph';
import { gruppe, istNormal, nebenklassen, untergruppen } from '../../src/visualizations/sim/gruppen';
import { binomialtest } from '../../src/visualizations/sim/hypothesentest';
import { kugeldreieck } from '../../src/visualizations/sim/kugeldreieck';
import { eigen, mal, type M2 } from '../../src/visualizations/sim/matrix';
import { zahlwort } from '../../src/visualizations/sim/rechenbrett';
import { rechenweg } from '../../src/visualizations/sim/schriftlich';
import { sortiere } from '../../src/visualizations/sim/sortieren';
import { euler, netzVon } from '../../src/visualizations/sim/topologie';
import { huffman, entropie } from '../../src/visualizations/sim/entropie';
import { nash, SPIELE } from '../../src/visualizations/sim/spieltheorie';
import { viereckArt } from '../../src/visualizations/sim/viereck';
import { aufKurve, addiere } from '../../src/visualizations/sim/elliptische-kurve';
import { sprechzeit } from '../../src/visualizations/sim/uhr';

/** Fester Zufall, damit ein Fehler wiederholbar ist */
const zufall = (saat: number) => () => { saat = (saat * 1664525 + 1013904223) % 4294967296; return saat / 4294967296; };

describe('Zahlen', () => {
  it('schriftliches Rechnen trifft das Ergebnis', () => { const r = zufall(7); for (let i = 0; i < 1500; i++) { const a = Math.floor(r() * 99999), b = 1 + Math.floor(r() * 9998); expect(rechenweg('plus', a, b).ergebnis.replace(/\D/g, '')).toBe(String(a + b)); expect(rechenweg('mal', a, b).ergebnis.replace(/\D/g, '')).toBe(String(a * b)); if (a >= b) expect(rechenweg('minus', a, b).ergebnis.replace(/\D/g, '')).toBe(String(a - b)); const g = Math.floor(a / b), q = a % b; expect(rechenweg('geteilt', a, b).ergebnis.replace(/[^\dR]/g, '')).toBe(q ? `${g}R${q}` : String(g)); } });
  it('Zahlwörter', () => { for (const [n, w] of [[0, 'null'], [17, 'siebzehn'], [21, 'einundzwanzig'], [101, 'einhunderteins'], [1066, 'eintausendsechsundsechzig']] as const) expect(zahlwort(n)).toBe(w); });
  it('Münzen ergeben genau den Betrag', () => { for (let c = 1; c < 5000; c += 7) expect(stueckelung(c).reduce((a, b) => a + b, 0)).toBe(c); });
  it('spricht Uhrzeiten', () => { expect(sprechzeit(8, 30)).toMatch(/halb neun/i); expect(sprechzeit(20, 15, true)).toMatch(/viertel neun/i); });
});

describe('Rechenkern mit Fallunterscheidung', () => {
  it('Text und Wert bleiben beim Einlesen gleich', () => { const a = lies('wenn(x<1; x^2; 2x-1)'), b = lies(alsText(a)); for (const x of [-2, 0.5, 1, 3]) expect(wertVon(b, { x })).toBe(wertVon(a, { x })); expect(wertVon(ableiten(a), { x: 0.5 })).toBeCloseTo(1); expect(wertVon(ableiten(a), { x: 3 })).toBeCloseTo(2); });
  it('ohne Regel gibt es keine Stammfunktion statt eines Fehlers', () => expect(() => integriere(lies('wenn(x<1; x; 1)'))).not.toThrow());
});

describe('Stochastik', () => {
  it('Binomialsummen stimmen mit mathjs überein', () => { for (const [n, p, a, b] of [[20, 0.3, 4, 9], [100, 0.5, 40, 60], [7, 0.9, 0, 6]]) { let s = 0; for (let k = a; k <= b; k++) s += Number(mathjs.combinations(n, k)) * p ** k * (1 - p) ** (n - k); expect(bereich(n, p, a, b)).toBeCloseTo(s, 10); } });
  it('Ein Test hält sein Niveau ein und schöpft es aus', () => { for (const seite of ['links', 'rechts', 'zweiseitig'] as const) for (const n of [10, 50, 100]) { const t = binomialtest(n, 0.5, 0.6, 0.05, seite), w = (l: number, r: number) => bereich(n, 0.5, 0, l) + bereich(n, 0.5, r, n), a = seite === 'zweiseitig' ? 0.025 : 0.05; expect(w(t.links, t.rechts)).toBeLessThanOrEqual(0.05 + 1e-9); if (seite !== 'rechts') expect(bereich(n, 0.5, 0, t.links + 1)).toBeGreaterThan(a); if (seite !== 'links') expect(bereich(n, 0.5, t.rechts - 1, n)).toBeGreaterThan(a); } });
  it('Entropie und Huffman', () => { expect(entropie([0.5, 0.25, 0.25])).toBe(1.5); const g = [5, 9, 12, 13, 16, 45], c = huffman(g).codes; expect(c.reduce((s, w, i) => s + w.length * g[i], 0)).toBe(224); for (const a of c) for (const b of c) if (a !== b) expect(b.startsWith(a)).toBe(false); });
});

describe('Diskrete Mathematik', () => {
  const g = liesGraph('A-B 4; A-C 2; C-B 1; B-D 5; C-D 8; D-E 3');
  it('kürzeste Wege und Spannbaum', () => { expect(dijkstra(g, 0).abstand).toEqual(g.knoten.map((k) => ({ A: 0, B: 3, C: 2, D: 8, E: 11 })[k])); expect(spannbaum(g).gewicht).toBe(11); expect(breitensuche(g, 0).abstand[g.knoten.indexOf('E')]).toBe(3); });
  it('Eulerweg benutzt jede Kante einmal, Färbungen sind gültig', () => { const h = liesGraph('A-B; B-C; C-D; D-A; A-C'), e = eulerweg(h, 0)!; expect(new Set(e.kanten).size).toBe(5); expect(e.kreis).toBe(false); expect(eulerweg(liesGraph('A-B; A-C; A-D'), 0)).toBeNull(); const f = faerbe(h); for (const k of h.kanten) expect(f.farbe[k.a]).not.toBe(f.farbe[k.b]); expect(chromatisch(h)).toBe(3); });
  it('Sortierverfahren sortieren', () => { const r = zufall(3), d = Array.from({ length: 40 }, () => Math.floor(r() * 99)); for (const v of ['einfuegen', 'verschmelzen', 'quicksort'] as const) { expect(sortiere(v, d).sortiert).toEqual([...d].sort((a, b) => a - b)); } });
  it('Gruppen: Lagrange und Normalteiler in der Symmetriegruppe des Dreiecks', () => { const t = gruppe('dieder', 3).tafel, u = untergruppen(t); expect(u).toHaveLength(6); for (const h of u) expect(nebenklassen(t, h).length * h.length).toBe(6); expect(u.filter((h) => istNormal(t, h))).toHaveLength(3); for (const x of t.keys()) for (const y of t.keys()) for (const z of t.keys()) expect(t[t[x][y]][z]).toBe(t[x][t[y][z]]); });
  it('Spieltheorie: Zahl der Gleichgewichte', () => { for (const [n, k] of [['gefangene', 1], ['feigling', 3], ['abstimmung', 3], ['elfmeter', 1]] as const) expect(nash(SPIELE[n].A, SPIELE[n].B).liste, n).toHaveLength(k); const e = nash(SPIELE.elfmeter.A, SPIELE.elfmeter.B).liste[0]; expect(e.art).toBe('gemischt'); expect(e.x.wert()).toBeCloseTo(23 / 60, 12); });
});

describe('Geometrie, Algebra und Analysis', () => {
  it('Eigenwerte erfüllen A v = λ v', () => { const r = zufall(11); for (let i = 0; i < 300; i++) { const m = [0, 0, 0, 0].map(() => Math.round(r() * 8 - 4)) as M2; for (const { l, v } of eigen(m)) { expect(m[0] * v[0] + m[1] * v[1]).toBeCloseTo(l * v[0], 7); expect(m[2] * v[0] + m[3] * v[1]).toBeCloseTo(l * v[1], 7); } } });
  it('Matrizen multiplizieren wie mathjs', () => expect(mal([1, 2, 3, 4], [5, 6, 7, 8])).toEqual((mathjs.multiply([[1, 2], [3, 4]], [[5, 6], [7, 8]]) as number[][]).flat()));
  it('Vierecke heißen richtig', () => { const f: [string, [number, number][]][] = [['Quadrat', [[0, 0], [2, 0], [2, 2], [0, 2]]], ['Rechteck', [[0, 0], [3, 0], [3, 2], [0, 2]]], ['Parallelogramm', [[0, 0], [3, 0], [4, 2], [1, 2]]]]; for (const [n, p] of f) expect(viereckArt(p)).toContain(n); });
  it('Kugeldreieck: drei rechte Winkel haben 90 Grad Überschuss', () => { const t = kugeldreieck(90, 90, 90); expect(t.a).toBeCloseTo(90, 9); expect(t.exzess).toBeCloseTo(90, 9); });
  it('Punkte auf der elliptischen Kurve bleiben beim Addieren darauf', () => { const a = -2, b = 3, y = (x: number) => Math.sqrt(x ** 3 + a * x + b), s = addiere([0, y(0)], [1, y(1)], a).summe!; expect(s[1] ** 2).toBeCloseTo(s[0] ** 3 + a * s[0] + b, 8); expect(Number.isFinite(aufKurve(a, b, 1))).toBe(true); });
  it('Euler-Charakteristik der Flächen', () => expect((['kugel', 'torus', 'doppeltorus', 'moebius', 'klein'] as const).map((n) => euler(netzVon(n)))).toEqual([2, 0, -2, 0, 0]));
  it('Fourier-Teilsummen nähern sich dem Signal', () => { for (const n of Object.keys(SIGNALE) as (keyof typeof SIGNALE)[]) { const s = SIGNALE[n], fehler = (k: number) => { const q = teilsumme(n, k); let e = 0; for (let i = 0; i < 400; i++) { const x = -Math.PI + (2 * Math.PI * (i + 0.5)) / 400; e += (q(x) - s.f(x)) ** 2 / 400; } return Math.sqrt(e); }; expect(fehler(60), n).toBeLessThan(Math.max(1e-6, fehler(4))); } });
});
