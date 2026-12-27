/**
 * Rechenteil des Geometrie-Editors. Eine Konstruktion ist eine Liste von Objekten, jedes hängt nur von früheren ab.
 * Verschiebt man einen freien Punkt, wird alles Abhängige neu berechnet. So bleiben die Beziehungen erhalten.
 */
export type P = [number, number];
export type Objekt = { id: string; name: string; verborgen?: boolean } & (
  | { art: 'punkt'; x: number; y: number }
  /** Punkt auf einer Linie oder einem Kreis. t ist die Lage darauf. */
  | { art: 'auf'; o: string; t: number }
  | { art: 'schnitt'; a: string; b: string; k: number }
  | { art: 'mitte'; a: string; b: string }
  | { art: 'strecke' | 'gerade' | 'strahl' | 'mittelsenkrechte'; a: string; b: string }
  | { art: 'lot' | 'parallele'; p: string; g: string }
  | { art: 'winkelhalbierende' | 'winkel'; a: string; s: string; b: string }
  | { art: 'kreis'; m: string; p: string }
  | { art: 'vieleck'; p: string[] }
  | { art: 'spiegel'; p: string; g: string }
  | { art: 'dreh'; p: string; z: string; w: number }
  | { art: 'streck'; p: string; z: string; k: number }
);
export type Art = Objekt['art'];
export type Wert =
  | { t: 'p'; x: number; y: number }
  /** Linie p + s·d, s zwischen von und bis. d ist normiert. */
  | { t: 'g'; p: P; d: P; von: number; bis: number }
  | { t: 'k'; m: P; r: number }
  | { t: 'v'; p: P[] }
  | { t: 'w'; s: P; a: number; w: number };
export type Lage = Map<string, Wert>;

const punktArten = new Set<Art>(['punkt', 'auf', 'schnitt', 'mitte', 'spiegel', 'dreh', 'streck']), linienArten = new Set<Art>(['strecke', 'gerade', 'strahl', 'mittelsenkrechte', 'lot', 'parallele', 'winkelhalbierende']);
export const istPunkt = (o: Objekt) => punktArten.has(o.art), istLinie = (o: Objekt) => linienArten.has(o.art);
/** IDs, auf denen ein Objekt aufbaut */
export function eltern(o: Objekt): string[] {
  switch (o.art) {
    case 'punkt': return []; case 'auf': return [o.o]; case 'schnitt': case 'mitte': case 'strecke': case 'gerade': case 'strahl': case 'mittelsenkrechte': return [o.a, o.b];
    case 'lot': case 'parallele': case 'spiegel': return [o.p, o.g]; case 'winkelhalbierende': case 'winkel': return [o.a, o.s, o.b]; case 'kreis': return [o.m, o.p]; case 'vieleck': return o.p; case 'dreh': case 'streck': return [o.p, o.z];
  }
}
const EPS = 1e-10, linie = (a: P, b: P, von = -Infinity, bis = Infinity): Wert | null => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); return L < EPS ? null : { t: 'g', p: a, d: [dx / L, dy / L], von, bis: bis === 1 ? L : bis }; };
const spiegle = (q: P, g: Extract<Wert, { t: 'g' }>): P => { const s = (q[0] - g.p[0]) * g.d[0] + (q[1] - g.p[1]) * g.d[1]; return [2 * (g.p[0] + s * g.d[0]) - q[0], 2 * (g.p[1] + s * g.d[1]) - q[1]]; };

/** Schnittpunkte zweier Linien oder Kreise, in fester Reihenfolge */
export function schneide(a: Wert, b: Wert): P[] {
  if (a.t === 'g' && b.t === 'g') {
    const D = a.d[0] * b.d[1] - a.d[1] * b.d[0]; if (Math.abs(D) < 1e-9) return [];
    const ux = b.p[0] - a.p[0], uy = b.p[1] - a.p[1], s = (ux * b.d[1] - uy * b.d[0]) / D, t = (ux * a.d[1] - uy * a.d[0]) / D, e = 1e-9;
    return s < a.von - e || s > a.bis + e || t < b.von - e || t > b.bis + e ? [] : [[a.p[0] + s * a.d[0], a.p[1] + s * a.d[1]]];
  }
  if (a.t === 'k' && b.t === 'g') return schneide(b, a);
  if (a.t === 'g' && b.t === 'k') {
    const s = (b.m[0] - a.p[0]) * a.d[0] + (b.m[1] - a.p[1]) * a.d[1], fx = a.p[0] + s * a.d[0], fy = a.p[1] + s * a.d[1], h2 = b.r * b.r - (fx - b.m[0]) ** 2 - (fy - b.m[1]) ** 2; if (h2 < -1e-9) return [];
    const h = Math.sqrt(Math.max(0, h2)); return (h < 1e-7 ? [s] : [s - h, s + h]).filter((q) => q >= a.von - 1e-9 && q <= a.bis + 1e-9).map((q): P => [a.p[0] + q * a.d[0], a.p[1] + q * a.d[1]]);
  }
  if (a.t === 'k' && b.t === 'k') {
    const dx = b.m[0] - a.m[0], dy = b.m[1] - a.m[1], d = Math.hypot(dx, dy); if (d < 1e-9 || d > a.r + b.r + 1e-9 || d < Math.abs(a.r - b.r) - 1e-9) return [];
    const x = (d * d + a.r * a.r - b.r * b.r) / (2 * d), h = Math.sqrt(Math.max(0, a.r * a.r - x * x)), mx = a.m[0] + (x * dx) / d, my = a.m[1] + (x * dy) / d;
    return h < 1e-7 ? [[mx, my]] : [[mx - (h * dy) / d, my + (h * dx) / d], [mx + (h * dy) / d, my - (h * dx) / d]];
  }
  return [];
}
/** Welcher Schnittpunkt gemeint ist, soll beim Ziehen gleich bleiben. Bei Strecken kann der erste wegfallen, darum wird auf der ganzen Geraden gezählt. */
function waehleSchnitt(a: Wert, b: Wert, k: number): P | null {
  const ganz = (w: Wert): Wert => (w.t === 'g' ? { ...w, von: -Infinity, bis: Infinity } : w), alle = schneide(ganz(a), ganz(b)), p = alle.length === 1 ? alle[0] : alle[k]; if (!p) return null;
  return schneide(a, b).some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-6) ? p : null;
}

/** Berechnet alle Objekte. Was gerade nicht existiert, etwa der Schnitt paralleler Geraden, fehlt im Ergebnis. */
export function berechne(liste: Objekt[]): Lage {
  const L: Lage = new Map(), p = (id: string): P | null => { const w = L.get(id); return w?.t === 'p' ? [w.x, w.y] : null; }, setze = (id: string, w: Wert | null) => { if (w) L.set(id, w); }, setzeP = (id: string, q: P | null) => { if (q && q.every(Number.isFinite)) L.set(id, { t: 'p', x: q[0], y: q[1] }); };
  for (const o of liste) switch (o.art) {
    case 'punkt': setzeP(o.id, [o.x, o.y]); break;
    case 'auf': { const w = L.get(o.o); if (w?.t === 'g') { const s = Math.min(w.bis, Math.max(w.von, o.t)); setzeP(o.id, [w.p[0] + s * w.d[0], w.p[1] + s * w.d[1]]); } else if (w?.t === 'k') setzeP(o.id, [w.m[0] + w.r * Math.cos(o.t), w.m[1] + w.r * Math.sin(o.t)]); break; }
    case 'schnitt': { const a = L.get(o.a), b = L.get(o.b); if (a && b) setzeP(o.id, waehleSchnitt(a, b, o.k)); break; }
    case 'mitte': { const a = p(o.a), b = p(o.b); if (a && b) setzeP(o.id, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); break; }
    case 'strecke': case 'gerade': case 'strahl': { const a = p(o.a), b = p(o.b); if (a && b) setze(o.id, o.art === 'strecke' ? linie(a, b, 0, 1) : o.art === 'strahl' ? linie(a, b, 0) : linie(a, b)); break; }
    case 'mittelsenkrechte': { const a = p(o.a), b = p(o.b); if (a && b) { const m: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; setze(o.id, linie(m, [m[0] - (b[1] - a[1]), m[1] + (b[0] - a[0])])); } break; }
    case 'lot': case 'parallele': { const q = p(o.p), g = L.get(o.g); if (q && g?.t === 'g') setze(o.id, { t: 'g', p: q, d: o.art === 'lot' ? [-g.d[1], g.d[0]] : g.d, von: -Infinity, bis: Infinity }); break; }
    case 'winkelhalbierende': { const a = p(o.a), s = p(o.s), b = p(o.b); if (a && s && b) { const w = winkel(a, s, b); if (w) { const h = w.a + w.w / 2; setze(o.id, { t: 'g', p: s, d: [Math.cos(h), Math.sin(h)], von: -Infinity, bis: Infinity }); } } break; }
    case 'winkel': { const a = p(o.a), s = p(o.s), b = p(o.b), w = a && s && b ? winkel(a, s, b) : null; if (w) setze(o.id, { t: 'w', s: s!, ...w }); break; }
    case 'kreis': { const m = p(o.m), q = p(o.p); if (m && q) { const r = Math.hypot(q[0] - m[0], q[1] - m[1]); if (r > EPS) setze(o.id, { t: 'k', m, r }); } break; }
    case 'vieleck': { const q = o.p.map(p); if (q.every(Boolean)) setze(o.id, { t: 'v', p: q as P[] }); break; }
    case 'spiegel': { const q = p(o.p), g = L.get(o.g); if (q && g?.t === 'g') setzeP(o.id, spiegle(q, g)); break; }
    case 'dreh': { const q = p(o.p), z = p(o.z); if (q && z) { const w = (o.w * Math.PI) / 180, x = q[0] - z[0], y = q[1] - z[1]; setzeP(o.id, [z[0] + x * Math.cos(w) - y * Math.sin(w), z[1] + x * Math.sin(w) + y * Math.cos(w)]); } break; }
    case 'streck': { const q = p(o.p), z = p(o.z); if (q && z) setzeP(o.id, [z[0] + o.k * (q[0] - z[0]), z[1] + o.k * (q[1] - z[1])]); break; }
  }
  return L;
}
/** Winkel zwischen den Schenkeln, immer der kleinere: Startwinkel a und Größe w zwischen 0 und π */
export function winkel(a: P, s: P, b: P): { a: number; w: number } | null {
  if (Math.hypot(a[0] - s[0], a[1] - s[1]) < EPS || Math.hypot(b[0] - s[0], b[1] - s[1]) < EPS) return null;
  const u = Math.atan2(a[1] - s[1], a[0] - s[0]), v = Math.atan2(b[1] - s[1], b[0] - s[0]), d = (((v - u) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); return d <= Math.PI ? { a: u, w: d } : { a: v, w: 2 * Math.PI - d };
}
export const umfang = (p: P[]) => p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + Math.hypot(r[0] - q[0], r[1] - q[1]); }, 0);
/** Flächeninhalt nach der Gaußschen Trapezformel. Nur sinnvoll, wenn sich der Rand nicht kreuzt. */
export const inhalt = (p: P[]) => Math.abs(p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;
export function ueberschlagen(p: P[]): boolean { const n = p.length, seite = (i: number) => linie(p[i], p[(i + 1) % n], 0, 1); for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; const a = seite(i), b = seite(j); if (a && b && schneide(a, b).length) return true; } return false; }

/** Lage t eines Punktes auf einer Linie oder einem Kreis, der q am nächsten liegt */
export function lageAuf(w: Wert, q: P): { t: number; abstand: number } | null {
  if (w.t === 'g') { const s = Math.min(w.bis, Math.max(w.von, (q[0] - w.p[0]) * w.d[0] + (q[1] - w.p[1]) * w.d[1])); return { t: s, abstand: Math.hypot(w.p[0] + s * w.d[0] - q[0], w.p[1] + s * w.d[1] - q[1]) }; }
  if (w.t === 'k') return { t: Math.atan2(q[1] - w.m[1], q[0] - w.m[0]), abstand: Math.abs(Math.hypot(q[0] - w.m[0], q[1] - w.m[1]) - w.r) };
  return null;
}
/** Entfernt ein Objekt mit allem, was darauf aufbaut */
export function entferne(liste: Objekt[], id: string): Objekt[] { const weg = new Set([id]); for (const o of liste) if (eltern(o).some((e) => weg.has(e))) weg.add(o.id); return liste.filter((o) => !weg.has(o.id)); }
/** Verschiebt einen freien oder gleitenden Punkt */
export function bewege(liste: Objekt[], id: string, q: P): Objekt[] {
  const o = liste.find((x) => x.id === id); if (!o) return liste;
  if (o.art === 'punkt') return liste.map((x) => (x.id === id ? { ...o, x: q[0], y: q[1] } : x));
  if (o.art === 'auf') { const w = berechne(liste).get(o.o), l = w && lageAuf(w, q); return l ? liste.map((x) => (x.id === id ? { ...o, t: l.t } : x)) : liste; }
  return liste;
}
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export function naechsterName(liste: Objekt[], punkt: boolean): string { const da = new Set(liste.map((o) => o.name)), z = punkt ? ALPHABET : 'ghjklmnopqrstuvwxyzabcdef'; for (let r = 0; ; r++) for (const c of z) { const n = c + (r ? String(r).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[+d]) : ''); if (!da.has(n)) return n; } }

/** Beschreibung eines Objekts in Worten, für das Protokoll */
export function beschreibe(o: Objekt, name: (id: string) => string): string {
  switch (o.art) {
    case 'punkt': return 'freier Punkt'; case 'auf': return `Punkt auf ${name(o.o)}`; case 'schnitt': return `Schnittpunkt von ${name(o.a)} und ${name(o.b)}`; case 'mitte': return `Mittelpunkt von ${name(o.a)} und ${name(o.b)}`;
    case 'strecke': return `Strecke von ${name(o.a)} nach ${name(o.b)}`; case 'gerade': return `Gerade durch ${name(o.a)} und ${name(o.b)}`; case 'strahl': return `Strahl von ${name(o.a)} durch ${name(o.b)}`; case 'mittelsenkrechte': return `Mittelsenkrechte zu ${name(o.a)} und ${name(o.b)}`;
    case 'lot': return `Senkrechte zu ${name(o.g)} durch ${name(o.p)}`; case 'parallele': return `Parallele zu ${name(o.g)} durch ${name(o.p)}`; case 'winkelhalbierende': return `Winkelhalbierende bei ${name(o.s)}`; case 'winkel': return `Winkel ${name(o.a)}${name(o.s)}${name(o.b)}`;
    case 'kreis': return `Kreis um ${name(o.m)} durch ${name(o.p)}`; case 'vieleck': return `${o.p.length === 3 ? 'Dreieck' : o.p.length === 4 ? 'Viereck' : `${o.p.length}-Eck`} ${o.p.map(name).join('')}`;
    case 'spiegel': return `Bild von ${name(o.p)} bei Spiegelung an ${name(o.g)}`; case 'dreh': return `Bild von ${name(o.p)} bei Drehung um ${name(o.z)} um ${String(o.w).replace('.', ',')}°`; case 'streck': return `Bild von ${name(o.p)} bei Streckung von ${name(o.z)} aus mit Faktor ${String(o.k).replace('.', ',')}`;
  }
}

const pt = (id: string, x: number, y: number): Objekt => ({ id, name: id, art: 'punkt', x, y });
/** Fertige Konstruktionen zum Start */
export const VORLAGEN: Record<string, Objekt[]> = {
  leer: [],
  dreieck: [pt('A', -3, -2), pt('B', 3, -2), pt('C', 1, 2.5), { id: 'd', name: 'd', art: 'vieleck', p: ['A', 'B', 'C'] }, { id: 'α', name: 'α', art: 'winkel', a: 'B', s: 'A', b: 'C' }, { id: 'β', name: 'β', art: 'winkel', a: 'A', s: 'B', b: 'C' }, { id: 'γ', name: 'γ', art: 'winkel', a: 'A', s: 'C', b: 'B' }],
  umkreis: [pt('A', -3, -1.5), pt('B', 3, -1.5), pt('C', 1, 2.5), { id: 'd', name: 'd', art: 'vieleck', p: ['A', 'B', 'C'] }, { id: 'g', name: 'g', art: 'mittelsenkrechte', a: 'A', b: 'B' }, { id: 'h', name: 'h', art: 'mittelsenkrechte', a: 'B', b: 'C' }, { id: 'U', name: 'U', art: 'schnitt', a: 'g', b: 'h', k: 0 }, { id: 'k', name: 'k', art: 'kreis', m: 'U', p: 'A' }],
  thales: [pt('A', -3, 0), pt('B', 3, 0), { id: 'M', name: 'M', art: 'mitte', a: 'A', b: 'B' }, { id: 'k', name: 'k', art: 'kreis', m: 'M', p: 'A' }, { id: 'C', name: 'C', art: 'auf', o: 'k', t: 1.1 }, { id: 'd', name: 'd', art: 'vieleck', p: ['A', 'B', 'C'] }, { id: 'γ', name: 'γ', art: 'winkel', a: 'A', s: 'C', b: 'B' }],
  viereck: [pt('A', -3, -2), pt('B', 3, -2), pt('C', 4, 2), pt('D', -2, 2), { id: 'v', name: 'v', art: 'vieleck', p: ['A', 'B', 'C', 'D'] }, { id: 'e', name: 'e', art: 'strecke', a: 'A', b: 'C' }, { id: 'f', name: 'f', art: 'strecke', a: 'B', b: 'D' }, { id: 'S', name: 'S', art: 'schnitt', a: 'e', b: 'f', k: 0 }],
  spiegelung: [pt('P', 0, -3.5), pt('Q', 0.5, 3), { id: 'g', name: 'g', art: 'gerade', a: 'P', b: 'Q' }, pt('A', -4, -1.5), pt('B', -1.5, -1), pt('C', -3, 2), { id: 'd', name: 'd', art: 'vieleck', p: ['A', 'B', 'C'] }, ...['A', 'B', 'C'].map((n): Objekt => ({ id: `${n}′`, name: `${n}′`, art: 'spiegel', p: n, g: 'g' })), { id: 'd′', name: 'd′', art: 'vieleck', p: ['A′', 'B′', 'C′'] }],
};
