/** Rechenteil des 3D-Explorers: Ecken, Flächen, Netze, Schnitte, Maße. Ohne Darstellung, damit er sich prüfen lässt. */
export type P3 = [number, number, number];
export interface Vielflach { ecken: P3[]; flaechen: number[][] }
export const plus = (a: P3, b: P3): P3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], minus = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mal = (a: P3, k: number): P3 => [a[0] * k, a[1] * k, a[2] * k];
export const skalar = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], kreuz = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], laenge = (a: P3) => Math.hypot(...a), einheit = (a: P3): P3 => mal(a, 1 / (laenge(a) || 1));
const mitte = (p: P3[]): P3 => mal(p.reduce(plus, [0, 0, 0]), 1 / p.length);

export type KoerperId = 'wuerfel' | 'quader' | 'kugel' | 'zylinder' | 'kegel' | 'pyramide' | 'prisma' | 'tetraeder' | 'oktaeder' | 'dodekaeder' | 'ikosaeder' | 'tesserakt' | 'fuenfzeller' | 'sechzehnzeller';
export const RUND = new Set<KoerperId>(['kugel', 'zylinder', 'kegel']), VIER = new Set<KoerperId>(['tesserakt', 'fuenfzeller', 'sechzehnzeller']);
export interface Masse { a: number; b: number; h: number; n: number }

/** Ordnet jede Fläche so, dass ihre Ecken von außen gesehen gegen den Uhrzeigersinn laufen */
function richte(k: Vielflach): Vielflach {
  const m = mitte(k.ecken);
  return { ecken: k.ecken, flaechen: k.flaechen.map((f) => { const [a, b, c] = f.map((i) => k.ecken[i]); return skalar(kreuz(minus(b, a), minus(c, a)), minus(a, m)) < 0 ? [...f].reverse() : f; }) };
}
/** Konvexe Hülle weniger Punkte. Punkte in derselben Ebene bilden eine gemeinsame Fläche. */
export function huelle(ecken: P3[]): Vielflach {
  const fl: number[][] = [], da = new Set<string>(), n = ecken.length, eps = 1e-7;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    const N = kreuz(minus(ecken[j], ecken[i]), minus(ecken[k], ecken[i])); if (laenge(N) < eps) continue;
    const u = einheit(N), d = ecken.map((e) => skalar(u, minus(e, ecken[i]))); if (d.some((x) => x > eps) && d.some((x) => x < -eps)) continue;
    const auf = d.flatMap((x, q) => (Math.abs(x) < eps ? [q] : [])), key = auf.join(); if (da.has(key)) continue; da.add(key);
    const m = mitte(auf.map((q) => ecken[q])), e1 = einheit(minus(ecken[auf[0]], m)), e2 = kreuz(u, e1);
    fl.push(auf.map((q) => { const v = minus(ecken[q], m); return [q, Math.atan2(skalar(v, e2), skalar(v, e1))]; }).sort((x, y) => x[1] - y[1]).map((x) => x[0]));
  }
  return richte({ ecken, flaechen: fl });
}
const vieleck = (n: number, a: number, y: number, dreh = 0): P3[] => { const r = a / (2 * Math.sin(Math.PI / n)); return Array.from({ length: n }, (_, i) => { const w = (2 * Math.PI * i) / n + dreh; return [r * Math.sin(w), y, r * Math.cos(w)]; }); };
const PHI = (1 + Math.sqrt(5)) / 2, VZ = [1, -1];
const skaliert = (e: P3[], a: number): P3[] => { let k = Infinity; for (let i = 1; i < e.length; i++) k = Math.min(k, laenge(minus(e[i], e[0]))); return e.map((v) => mal(v, a / k)); };

const speicher = new Map<string, Vielflach>();
/** Vielflach mit Kantenlänge a (und b, h). Runde und vierdimensionale Körper liefern null. */
export function vielflach(id: KoerperId, m: Masse): Vielflach | null {
  if (RUND.has(id) || VIER.has(id)) return null;
  const key = `${id}|${m.a}|${m.b}|${m.h}|${m.n}`, alt = speicher.get(key); if (alt) return alt;
  const quader = (x: number, y: number, z: number): Vielflach => huelle(VZ.flatMap((i) => VZ.flatMap((j) => VZ.map((k): P3 => [(i * x) / 2, (j * y) / 2, (k * z) / 2]))));
  const zyk = (x: number, y: number, z: number): P3[] => [[x, y, z], [y, z, x], [z, x, y]];
  const r = ((): Vielflach => {
    switch (id) {
      case 'wuerfel': return quader(m.a, m.a, m.a);
      case 'quader': return quader(m.a, m.h, m.b);
      case 'pyramide': return huelle([...vieleck(m.n, m.a, -m.h / 2, Math.PI / m.n), [0, m.h / 2, 0]]);
      case 'prisma': return huelle([...vieleck(m.n, m.a, -m.h / 2, Math.PI / m.n), ...vieleck(m.n, m.a, m.h / 2, Math.PI / m.n)]);
      case 'tetraeder': { const H = m.a * Math.sqrt(2 / 3); return huelle([...vieleck(3, m.a, -H / 4), [0, (3 * H) / 4, 0]]); }
      case 'oktaeder': { const s = m.a / Math.SQRT2; return huelle([[s, 0, 0], [-s, 0, 0], [0, s, 0], [0, -s, 0], [0, 0, s], [0, 0, -s]]); }
      case 'ikosaeder': return huelle(skaliert(VZ.flatMap((i) => VZ.flatMap((j) => zyk(0, i, j * PHI))), m.a));
      default: return huelle(skaliert([...VZ.flatMap((i) => VZ.flatMap((j) => VZ.map((k): P3 => [i, j, k]))), ...VZ.flatMap((i) => VZ.flatMap((j) => zyk(0, i / PHI, j * PHI)))], m.a));
    }
  })();
  if (speicher.size > 60) speicher.clear(); speicher.set(key, r); return r;
}
export const kanten = (k: Vielflach): [number, number][] => { const s = new Map<string, [number, number]>(); for (const f of k.flaechen) f.forEach((a, i) => { const b = f[(i + 1) % f.length], q: [number, number] = a < b ? [a, b] : [b, a]; s.set(q.join(), q); }); return [...s.values()]; };
export const flaeche = (p: P3[]) => laenge(p.slice(1, -1).reduce<P3>((s, _, i) => plus(s, kreuz(minus(p[i + 1], p[0]), minus(p[i + 2], p[0]))), [0, 0, 0])) / 2;

export interface Angaben { V: number; O: number; E?: number; K?: number; F?: number; formelV: string; formelO: string }
export function angaben(id: KoerperId, m: Masse): Angaben | null {
  const { a, h } = m, pi = Math.PI, k = vielflach(id, m);
  if (id === 'kugel') return { V: (4 / 3) * pi * a ** 3, O: 4 * pi * a * a, formelV: '4/3 · π · r³', formelO: '4 · π · r²' };
  if (id === 'zylinder') return { V: pi * a * a * h, O: 2 * pi * a * (a + h), formelV: 'π · r² · h', formelO: '2 · π · r · (r + h)' };
  if (id === 'kegel') return { V: (pi * a * a * h) / 3, O: pi * a * (a + Math.hypot(a, h)), formelV: '1/3 · π · r² · h', formelO: 'π · r · (r + s)' };
  if (!k) return null;
  const O = k.flaechen.reduce((s, f) => s + flaeche(f.map((i) => k.ecken[i])), 0), c = mitte(k.ecken);
  // Zerlegung in Pyramiden über den Seitenflächen mit gemeinsamer Spitze im Inneren
  const V = k.flaechen.reduce((s, f) => { const p = f.map((i) => k.ecken[i]), n = einheit(kreuz(minus(p[1], p[0]), minus(p[2], p[0]))); return s + (flaeche(p) * Math.abs(skalar(n, minus(p[0], c)))) / 3; }, 0);
  const F: Partial<Record<KoerperId, [string, string]>> = { wuerfel: ['a³', '6 · a²'], quader: ['a · b · h', '2 · (ab + ah + bh)'], pyramide: ['1/3 · G · h', 'G + Mantel'], prisma: ['G · h', '2 · G + U · h'], tetraeder: ['√2/12 · a³', '√3 · a²'], oktaeder: ['√2/3 · a³', '2 · √3 · a²'], dodekaeder: ['(15 + 7√5)/4 · a³', '3 · √(25 + 10√5) · a²'], ikosaeder: ['5 · (3 + √5)/12 · a³', '5 · √3 · a²'] };
  return { V, O, E: k.ecken.length, K: kanten(k).length, F: k.flaechen.length, formelV: F[id]![0], formelO: F[id]![1] };
}
/** Halbe Höhe, von der Mitte bis ganz oben */
export const halbeHoehe = (id: KoerperId, m: Masse): number => { const k = vielflach(id, m); return id === 'kugel' ? m.a : k ? Math.max(...k.ecken.map((e) => e[1])) : m.h / 2; };
export const tiefste = (id: KoerperId, m: Masse): number => { const k = vielflach(id, m); return id === 'kugel' ? -m.a : k ? Math.min(...k.ecken.map((e) => e[1])) : -m.h / 2; };

/** Dreht p um die Achse durch o mit Richtung u (normiert) um den Winkel w */
export function drehe(p: P3, o: P3, u: P3, w: number): P3 { const v = minus(p, o), c = Math.cos(w), s = Math.sin(w); return plus(o, plus(plus(mal(v, c), mal(kreuz(u, v), s)), mal(u, skalar(u, v) * (1 - c)))); }
/**
 * Netz: Jede Fläche klappt um die Kante zur Nachbarfläche auf. t = 0 ist der Körper, t = 1 das flache Netz.
 * Der Baum der Nachbarschaften entsteht durch Breitensuche ab der Grundfläche.
 */
export function netz(k: Vielflach, t: number): P3[][] {
  const start = k.flaechen.reduce((b, f, i) => { const y = Math.max(...f.map((e) => k.ecken[e][1])), z = Math.max(...k.flaechen[b].map((e) => k.ecken[e][1])); return y < z - 1e-9 ? i : b; }, 0);
  const lage: (P3[] | null)[] = k.flaechen.map(() => null), eltern = new Map<number, { von: number; kante: [number, number] }>(), folge = [start], gesehen = new Set([start]);
  for (let q = 0; q < folge.length; q++) { const f = k.flaechen[folge[q]]; f.forEach((a, i) => { const b = f[(i + 1) % f.length]; k.flaechen.forEach((g, j) => { if (!gesehen.has(j) && g.includes(a) && g.includes(b)) { gesehen.add(j); eltern.set(j, { von: folge[q], kante: [a, b] }); folge.push(j); } }); }); }
  const normale = (f: number[]): P3 => { const [a, b, c] = f.map((i) => k.ecken[i]); return einheit(kreuz(minus(b, a), minus(c, a))); };
  // Alle Drehungen entlang des Weges zur Grundfläche, von innen nach außen
  const wege = new Map<number, { o: P3; u: P3; w: number }[]>([[start, []]]);
  for (const j of folge) {
    const e = eltern.get(j);
    if (e) {
      const o = k.ecken[e.kante[0]], u = einheit(minus(k.ecken[e.kante[1]], o)), n1 = normale(k.flaechen[j]), n0 = normale(k.flaechen[e.von]), w = Math.atan2(skalar(u, kreuz(n1, n0)), skalar(n1, n0));
      wege.set(j, [{ o, u, w: w * t }, ...wege.get(e.von)!]);
    }
    lage[j] = k.flaechen[j].map((i) => wege.get(j)!.reduce((p, d) => drehe(p, d.o, d.u, d.w), k.ecken[i]));
  }
  // Beim Auffalten legt sich das Ganze waagerecht und mittig hin
  const fl = lage as P3[][], n = normale(k.flaechen[start]), achse = kreuz(n, [0, -1, 0]), w = Math.atan2(laenge(achse), -n[1]) * t, u = laenge(achse) > 1e-9 ? einheit(achse) : ([1, 0, 0] as P3);
  const gedreht = fl.map((f) => f.map((q) => drehe(q, [0, 0, 0], u, w))), alle = gedreht.flat(), min = [0, 1, 2].map((i) => Math.min(...alle.map((q) => q[i]))), max = [0, 1, 2].map((i) => Math.max(...alle.map((q) => q[i])));
  const weg = mal([(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2], t); return gedreht.map((f) => f.map((q) => minus(q, weg)));
}

/** Netze fast koplanar gelegener Punkte ordnen: Winkel um den Mittelpunkt in der Ebene mit Normale n */
function ordne(p: P3[], n: P3): P3[] {
  if (p.length < 3) return p;
  const m = mitte(p), fern = p.reduce((a, b) => (laenge(minus(b, m)) > laenge(minus(a, m)) ? b : a)), e1 = einheit(minus(fern, m)), e2 = kreuz(n, e1);
  const w = p.map((q): [P3, number] => [q, Math.atan2(skalar(minus(q, m), e2), skalar(minus(q, m), e1))]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
  return w.filter((q, i) => laenge(minus(q, w[(i + 1) % w.length])) > 1e-6);
}
/** Strecken, die die Oberfläche beschreiben. Runde Körper werden fein genug angenähert. */
function gerippe(id: KoerperId, m: Masse, n = 240): [P3, P3][] {
  const k = vielflach(id, m); if (k) return kanten(k).map(([a, b]) => [k.ecken[a], k.ecken[b]]);
  const r: [P3, P3][] = [], kreis = (rad: number, y: number, i: number): P3 => [rad * Math.cos((2 * Math.PI * i) / n), y, rad * Math.sin((2 * Math.PI * i) / n)];
  if (id === 'kugel') return r;
  for (let i = 0; i < n; i++) { const u = kreis(m.a, -m.h / 2, i), o: P3 = id === 'kegel' ? [0, m.h / 2, 0] : kreis(m.a, m.h / 2, i); r.push([u, o], [u, kreis(m.a, -m.h / 2, i + 1)]); if (id === 'zylinder') r.push([o, kreis(m.a, m.h / 2, i + 1)]); }
  return r;
}
/** Schnitt mit der Ebene n · x = d als geordnetes Vieleck */
export function schnitt(id: KoerperId, m: Masse, n: P3, d: number): P3[] {
  if (id === 'kugel') { if (Math.abs(d) >= m.a) return []; const r = Math.sqrt(m.a * m.a - d * d), u = einheit(Math.abs(n[1]) > 0.9 ? kreuz(n, [1, 0, 0]) : kreuz(n, [0, 1, 0])), v = kreuz(n, u); return Array.from({ length: 180 }, (_, i) => { const w = (2 * Math.PI * i) / 180; return plus(mal(n, d), plus(mal(u, r * Math.cos(w)), mal(v, r * Math.sin(w)))); }); }
  const p: P3[] = [];
  for (const [a, b] of gerippe(id, m)) { const x = skalar(n, a) - d, y = skalar(n, b) - d; if (Math.abs(x) < 1e-9) p.push(a); if (Math.abs(y) < 1e-9) p.push(b); if (x * y < 0 && Math.abs(x) >= 1e-9 && Math.abs(y) >= 1e-9) p.push(plus(a, mal(minus(b, a), x / (x - y)))); }
  return ordne(p.filter((q, i) => p.findIndex((r) => laenge(minus(q, r)) < 1e-6) === i), n);
}
/** Name der Schnittfigur */
export function schnittName(id: KoerperId, p: P3[], ohneNeigung: boolean, amRand: boolean): string {
  if (p.length < 3) return p.length ? (p.length === 1 ? 'nur ein Punkt' : 'nur eine Strecke') : 'kein Schnitt';
  if (id === 'kugel') return 'Kreis';
  if (RUND.has(id)) return ohneNeigung ? 'Kreis' : amRand ? 'angeschnittener Kegelschnitt' : 'Ellipse';
  const s = p.map((q, i) => laenge(minus(q, p[(i + 1) % p.length]))), gleich = s.every((x) => Math.abs(x - s[0]) < 1e-6), ecke = p.map((q, i) => skalar(einheit(minus(p[(i + 1) % p.length], q)), einheit(minus(p[(i + p.length - 1) % p.length], q)))), gw = ecke.every((x) => Math.abs(x - ecke[0]) < 1e-6);
  if (p.length === 3) return gleich ? 'gleichseitiges Dreieck' : 'Dreieck';
  if (p.length === 4) { const recht = ecke.every((x) => Math.abs(x) < 1e-6), par = Math.abs(s[0] - s[2]) < 1e-6 && Math.abs(s[1] - s[3]) < 1e-6; return recht ? (gleich ? 'Quadrat' : 'Rechteck') : par ? (gleich ? 'Raute' : 'Parallelogramm') : 'Viereck'; }
  return `${gleich && gw ? 'regelmäßiges ' : ''}${['Fünfeck', 'Sechseck', 'Siebeneck', 'Achteck', 'Neuneck', 'Zehneck'][p.length - 5] ?? `${p.length}-Eck`}`;
}

/* ---------- Vier Dimensionen ---------- */
export type P4 = [number, number, number, number];
/** Ecken und Kanten der drei einfachsten regelmäßigen 4D-Körper mit Kantenlänge a */
export function polytop(id: KoerperId, a: number): { ecken: P4[]; kanten: [number, number][] } {
  let e: P4[];
  if (id === 'tesserakt') e = VZ.flatMap((i) => VZ.flatMap((j) => VZ.flatMap((k) => VZ.map((l): P4 => [i, j, k, l]))));
  else if (id === 'sechzehnzeller') e = [0, 1, 2, 3].flatMap((i) => VZ.map((s) => [0, 1, 2, 3].map((j) => (i === j ? s : 0)) as P4));
  else { const q = 1 / Math.sqrt(5); e = [[1, 1, 1, -q], [1, -1, -1, -q], [-1, 1, -1, -q], [-1, -1, 1, -q], [0, 0, 0, 4 * q]]; }
  const d = (x: P4, y: P4) => Math.hypot(...x.map((v, i) => v - y[i])), min = Math.min(...e.slice(1).map((v) => d(v, e[0]))), K: [number, number][] = [];
  for (let i = 0; i < e.length; i++) for (let j = i + 1; j < e.length; j++) if (d(e[i], e[j]) < min * 1.0001) K.push([i, j]);
  return { ecken: e.map((v) => v.map((x) => (x * a) / min) as P4), kanten: K };
}
/** Dreht in den Ebenen xw und yz und projiziert zentral in den Raum */
export function projiziere(p: P4, w: number, a: number): P3 { const c = Math.cos(w), s = Math.sin(w), c2 = Math.cos(w * 0.6), s2 = Math.sin(w * 0.6), x = c * p[0] - s * p[3], W = s * p[0] + c * p[3], y = c2 * p[1] - s2 * p[2], z = s2 * p[1] + c2 * p[2], k = (2.6 * a) / (2.6 * a - W); return [x * k, y * k, z * k]; }
