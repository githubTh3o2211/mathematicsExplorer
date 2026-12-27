import { describe, expect, it } from 'vitest';
import { angaben, flaeche, kanten, laenge, minus, netz, polytop, schnitt, schnittName, vielflach, type KoerperId, type P3 } from '../../src/geometry/koerper';
import { VORLAGEN, berechne, bewege, entferne, inhalt, schneide, ueberschlagen, type Lage, type Objekt, type P } from '../../src/geometry/konstruktion';

const m = { a: 2, b: 3, h: 2.5, n: 4 }, w5 = Math.sqrt(5);
const ECKIG: [KoerperId, number, number, number, number, number][] = [
  // Körper, Ecken, Kanten, Flächen, Volumen und Oberfläche aus den Formeln der Formelsammlung mit a = 2
  ['wuerfel', 8, 12, 6, 8, 24], ['quader', 8, 12, 6, 15, 2 * (6 + 5 + 7.5)], ['tetraeder', 4, 6, 4, (Math.SQRT2 / 12) * 8, Math.sqrt(3) * 4], ['oktaeder', 6, 12, 8, (Math.SQRT2 / 3) * 8, 2 * Math.sqrt(3) * 4],
  ['dodekaeder', 20, 30, 12, ((15 + 7 * w5) / 4) * 8, 3 * Math.sqrt(25 + 10 * w5) * 4], ['ikosaeder', 12, 30, 20, ((5 * (3 + w5)) / 12) * 8, 5 * Math.sqrt(3) * 4], ['pyramide', 5, 8, 5, (4 * 2.5) / 3, 4 + 4 * Math.hypot(2.5, 1)], ['prisma', 8, 12, 6, 10, 8 + 8 * 2.5],
];
describe('Körper', () => {
  it.each(ECKIG)('%s: Ecken, Kanten, Flächen, Volumen, Oberfläche', (id, E, K, F, V, O) => { const a = angaben(id, m)!; expect([a.E, a.K, a.F, a.E! - a.K! + a.F!]).toEqual([E, K, F, 2]); expect(a.V).toBeCloseTo(V, 9); expect(a.O).toBeCloseTo(O, 9); });
  it('Platonische Körper haben lauter gleiche Kanten', () => { for (const id of ['wuerfel', 'tetraeder', 'oktaeder', 'dodekaeder', 'ikosaeder'] as const) { const k = vielflach(id, m)!; for (const [a, b] of kanten(k)) expect(laenge(minus(k.ecken[a], k.ecken[b]))).toBeCloseTo(2, 9); } });
  it.each(ECKIG.map((x) => x[0]))('%s: Das Netz ist flach, behält alle Flächen und überlappt nicht', (id) => {
    const k = vielflach(id, m)!, n = netz(k, 1), O = angaben(id, m)!.O;
    expect(n.reduce((s, f) => s + flaeche(f), 0)).toBeCloseTo(O, 8); const y = n.flat().map((q) => q[1]); expect(Math.max(...y) - Math.min(...y)).toBeLessThan(1e-9);
    // Überlappung: Die Mittelpunkte und leicht nach innen gerückte Ecken liegen in keiner anderen Fläche
    const innen = (p: P3[], x: number, z: number) => { let i = false; for (let a = 0, b = p.length - 1; a < p.length; b = a++) if (p[a][2] > z !== p[b][2] > z && x < ((p[b][0] - p[a][0]) * (z - p[a][2])) / (p[b][2] - p[a][2]) + p[a][0]) i = !i; return i; };
    n.forEach((f, i) => { const c = f.reduce((s, q) => [s[0] + q[0] / f.length, s[1] + q[2] / f.length], [0, 0]); for (const [x, z] of [c, ...f.map((q) => [q[0] * 0.98 + c[0] * 0.02, q[2] * 0.98 + c[1] * 0.02])]) n.forEach((g, j) => { if (i !== j) expect(innen(g, x, z), `${i} in ${j}`).toBe(false); }); });
  });
  it('halb aufgefaltet behalten die Flächen ihre Form', () => { const k = vielflach('dodekaeder', m)!; netz(k, 0.4).forEach((f, i) => expect(flaeche(f)).toBeCloseTo(flaeche(k.flaechen[i].map((e) => k.ecken[e])), 9)); });
  it('Schnitte haben den richtigen Namen und Inhalt', () => {
    const q = schnitt('wuerfel', m, [0, 1, 0], 0); expect(schnittName('wuerfel', q, true, false)).toBe('Quadrat'); expect(flaeche(q)).toBeCloseTo(4, 9);
    const s = 1 / Math.sqrt(3), sechs = schnitt('wuerfel', m, [s, s, s], 0); expect(schnittName('wuerfel', sechs, false, false)).toBe('regelmäßiges Sechseck'); expect(flaeche(sechs)).toBeCloseTo(3 * Math.sqrt(3), 9);
    // Zylinder mit r = 2, um 45 Grad geschnitten: Ellipse mit den Halbachsen 2 und 2√2
    const e = schnitt('zylinder', { ...m, h: 10 }, [Math.SQRT1_2, Math.SQRT1_2, 0], 0); expect(flaeche(e) / (Math.PI * 2 * 2 * Math.SQRT2)).toBeCloseTo(1, 3);
    expect(schnitt('kugel', m, [0, 1, 0], 3)).toEqual([]);
  });
  it('4D-Körper erfüllen die Zählung', () => { expect([polytop('tesserakt', 1), polytop('fuenfzeller', 1), polytop('sechzehnzeller', 1)].map((p) => [p.ecken.length, p.kanten.length])).toEqual([[16, 32], [5, 10], [8, 24]]); });
});

const P0 = (L: Lage, id: string): P => { const w = L.get(id); if (w?.t !== 'p') throw new Error(`${id} fehlt`); return [w.x, w.y]; };
const pt = (id: string, x: number, y: number): Objekt => ({ id, name: id, art: 'punkt', x, y }), d = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
describe('Konstruktionen', () => {
  it('Der Umkreis geht immer durch alle Ecken', () => { let l = VORLAGEN.umkreis; for (const q of [[1, 2.5], [-4, 3], [2.5, -4], [0.1, -1.4]] as P[]) { l = bewege(l, 'C', q); const L = berechne(l), U = P0(L, 'U'); expect(d(U, P0(L, 'A'))).toBeCloseTo(d(U, P0(L, 'C')), 9); expect(d(U, P0(L, 'A'))).toBeCloseTo(d(U, P0(L, 'B')), 9); } });
  it('Thales: Der Winkel bleibt ein rechter', () => { let l = VORLAGEN.thales; for (const q of [[1, 5], [-9, 2], [2, -3]] as P[]) { l = bewege(l, 'C', q); const w = berechne(l).get('γ'); expect(w?.t === 'w' && w.w).toBeCloseTo(Math.PI / 2, 9); } });
  it('Was es nicht gibt, fehlt, und kommt wieder', () => { let l = bewege(VORLAGEN.umkreis, 'C', [0, -1.5]); expect(berechne(l).has('U')).toBe(false); expect(berechne(l).has('k')).toBe(false); l = bewege(l, 'C', [0, 2]); expect(berechne(l).has('k')).toBe(true); });
  it('Löschen nimmt alles Abhängige mit', () => { expect(entferne(VORLAGEN.umkreis, 'g').map((o) => o.id)).toEqual(['A', 'B', 'C', 'd', 'h']); expect(entferne(VORLAGEN.thales, 'A').map((o) => o.id)).toEqual(['B']); });
  it('Abbildungen erhalten oder strecken Längen und Flächen', () => {
    const l: Objekt[] = [pt('A', 1, 1), pt('B', 4, 2), pt('C', 2, 5), pt('Z', -1, 0), { id: 'g', name: 'g', art: 'gerade', a: 'Z', b: 'A' }, ...['A', 'B', 'C'].flatMap((p): Objekt[] => [{ id: `${p}s`, name: '', art: 'spiegel', p, g: 'g' }, { id: `${p}d`, name: '', art: 'dreh', p, z: 'Z', w: 73 }, { id: `${p}k`, name: '', art: 'streck', p, z: 'Z', k: -1.5 }])], L = berechne(l), F = (s: string) => inhalt(['A', 'B', 'C'].map((p) => P0(L, p + s)));
    expect(F('')).toBeCloseTo(5.5, 12); expect(F('s')).toBeCloseTo(5.5, 9); expect(F('d')).toBeCloseTo(5.5, 9); expect(F('k')).toBeCloseTo(5.5 * 2.25, 9); expect(P0(L, 'As')).toEqual([expect.closeTo(1, 9), expect.closeTo(1, 9)]);
  });
  it('Senkrechte, Parallele und Winkelhalbierende', () => {
    const L = berechne([pt('A', 0, 0), pt('B', 4, 0), pt('C', 0, 3), { id: 'g', name: 'g', art: 'gerade', a: 'B', b: 'C' }, { id: 'l', name: 'l', art: 'lot', p: 'A', g: 'g' }, { id: 'F', name: 'F', art: 'schnitt', a: 'g', b: 'l', k: 0 }, { id: 'p', name: 'p', art: 'parallele', p: 'A', g: 'g' }, { id: 'w', name: 'w', art: 'winkelhalbierende', a: 'B', s: 'A', b: 'C' }]);
    expect(d(P0(L, 'A'), P0(L, 'F'))).toBeCloseTo(2.4, 12); expect(schneide(L.get('g')!, L.get('p')!)).toEqual([]); const w = L.get('w'); expect(w?.t === 'g' && w.d[1] / w.d[0]).toBeCloseTo(1, 12);
  });
  it('Schnitte von Kreisen und Strecken', () => {
    const k = (x: number, r: number) => ({ t: 'k', m: [x, 0] as P, r }) as const; expect(schneide(k(0, 5), k(6, 5))).toEqual([[3, 4], [3, -4]]); expect(schneide(k(0, 1), k(2, 1))).toHaveLength(1); expect(schneide(k(0, 1), k(5, 1))).toEqual([]); expect(schneide(k(0, 3), k(0.5, 1))).toEqual([]);
    const L = berechne([pt('A', 0, 0), pt('B', 1, 0), pt('C', 3, -1), pt('D', 3, 1), { id: 's', name: 's', art: 'strecke', a: 'A', b: 'B' }, { id: 't', name: 't', art: 'strecke', a: 'C', b: 'D' }, { id: 'X', name: 'X', art: 'schnitt', a: 's', b: 't', k: 0 }]); expect(L.has('X')).toBe(false);
  });
  it('erkennt überschlagene Vierecke', () => { expect(ueberschlagen([[0, 0], [2, 2], [2, 0], [0, 2]])).toBe(true); expect(ueberschlagen([[0, 0], [2, 0], [2, 2], [0, 2]])).toBe(false); });
  it('Alle Vorlagen bauen nur auf früheren Objekten auf', () => { for (const l of Object.values(VORLAGEN)) expect(berechne(l).size).toBe(l.length); });
});
