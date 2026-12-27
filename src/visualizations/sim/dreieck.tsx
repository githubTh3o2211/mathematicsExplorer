import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import type { SimDefinition, SimProps } from '../types';

type P = [number, number];
const FELD: Feld = { x: [-6.6, 6.6], y: [-4.4, 4.4] };
const FARBE = [F.gelb, F.blau, F.rot], NAME = ['A', 'B', 'C'], WINKEL = ['α', 'β', 'γ'];
const minus = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]], laenge = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const schnitt = (p: P, u: P, q: P, v: P): P | null => { const d = u[0] * v[1] - u[1] * v[0]; if (Math.abs(d) < 1e-12) return null; const t = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / d; return [p[0] + t * u[0], p[1] + t * u[1]]; };
const lotfuss = (p: P, a: P, b: P): P => { const u = minus(b, a), t = ((p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]) / (u[0] ** 2 + u[1] ** 2); return [a[0] + t * u[0], a[1] + t * u[1]]; };

/** Seiten, Winkel in Grad und besondere Punkte. null, wenn die Ecken auf einer Geraden liegen. */
export function dreieckWerte(A: P, B: P, C: P) {
  const kreuz = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (Math.abs(kreuz) < 1e-6) return null;
  const e = [A, B, C], s = [laenge(B, C), laenge(C, A), laenge(A, B)] as const, [a, b, c] = s, U = a + b + c, F0 = Math.abs(kreuz) / 2;
  const w = e.map((p, i) => { const u = minus(e[(i + 1) % 3], p), v = minus(e[(i + 2) % 3], p); return (Math.atan2(Math.abs(u[0] * v[1] - u[1] * v[0]), u[0] * v[0] + u[1] * v[1]) * 180) / Math.PI; });
  const mitte = (p: P, q: P): P => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], um = schnitt(mitte(A, B), [A[1] - B[1], B[0] - A[0]], mitte(B, C), [B[1] - C[1], C[0] - B[0]])!;
  const hoehe = schnitt(A, [B[1] - C[1], C[0] - B[0]], B, [C[1] - A[1], A[0] - C[0]])!;
  return { seiten: s, winkel: w, umfang: U, flaeche: F0, umkreis: { m: um, r: (a * b * c) / (4 * F0) }, inkreis: { m: [(a * A[0] + b * B[0] + c * C[0]) / U, (a * A[1] + b * B[1] + c * C[1]) / U] as P, r: (2 * F0) / U }, schwer: [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3] as P, hoehen: hoehe, fuss: e.map((p, i) => lotfuss(p, e[(i + 1) % 3], e[(i + 2) % 3])) };
}
export function dreieckArt(w: number[], s: readonly number[]): string {
  const g = Math.max(...w), gleich = (x: number, y: number) => Math.abs(x - y) < 1e-6, seite = gleich(s[0], s[1]) && gleich(s[1], s[2]) ? 'gleichseitig' : gleich(s[0], s[1]) || gleich(s[1], s[2]) || gleich(s[0], s[2]) ? 'gleichschenklig' : '';
  return [Math.abs(g - 90) < 1e-6 ? 'rechtwinklig' : g > 90 ? 'stumpfwinklig' : 'spitzwinklig', seite].filter(Boolean).join(', ');
}
const lies = (p: any): [P, P, P] => [[p.ax, p.ay], [p.bx, p.by], [p.cx, p.cy]];
const z = (x: number) => { const r = Number(x.toFixed(2)); return (Math.abs(r - x) > 1e-9 ? '≈ ' : '') + fmt(r, 4); };
/** Winkel auf Zehntelgrad gerundet */
const grad = (x: number) => Math.round(x * 10) / 10;

function Ansicht({ p, setze }: SimProps) {
  const e = lies(p), d = dreieckWerte(...e);
  const zeichne = (s: Stift) => {
    s.achsen({ zahlen: false }); const { ctx } = s;
    if (!d) { s.gerade(...e[0], ...(laenge(e[0], e[1]) > 1e-9 ? e[1] : e[2]), F.leise, 2); s.text('Die drei Punkte liegen auf einer Geraden. Das ist kein Dreieck.', (s.feld.x[0] + s.feld.x[1]) / 2, s.feld.y[1], F.rot, 0, 30, s.w < 560 ? 13 : 17, 'center'); return; }
    s.vieleck(e, 'rgb(127 208 230 / 0.13)');
    const m = e.map((_, i): P => [(e[(i + 1) % 3][0] + e[(i + 2) % 3][0]) / 2, (e[(i + 1) % 3][1] + e[(i + 2) % 3][1]) / 2]), g: P = [(e[0][0] + e[1][0] + e[2][0]) / 3, (e[0][1] + e[1][1] + e[2][1]) / 3];
    const recht = (q: P, u: P, v: P) => { const k = 11 / s.ex, n = (a: P): P => { const l = Math.hypot(...a) || 1; return [(a[0] / l) * k, (a[1] / l) * k]; }, a = n(u), b = n(v); s.zug([[q[0] + a[0], q[1] + a[1]], [q[0] + a[0] + b[0], q[1] + a[1] + b[1]], [q[0] + b[0], q[1] + b[1]]], F.gruen, 1.8); };
    let punkt: [P, string] | null = null;
    if (p.linien === 'hoehen') { e.forEach((q, i) => { const f = d.fuss[i], a = e[(i + 1) % 3], b = e[(i + 2) % 3]; s.gerade(...a, ...b, F.linie, 1.4, [5, 5]); s.gerade(...q, ...(laenge(q, f) > 1e-6 ? f : [q[0] + a[1] - b[1], q[1] + b[0] - a[0]] as P), `${F.gruen}66`, 1.2); s.strecke(...q, ...f, F.gruen, 2.8); if (laenge(q, f) > 0.3) recht(f, minus(q, f), minus(laenge(a, f) > laenge(b, f) ? a : b, f)); }); punkt = [d.hoehen, 'H']; }
    if (p.linien === 'seitenhalbierende') { e.forEach((q, i) => { s.strecke(...q, ...m[i], F.gruen, 2.8); s.punkt(...m[i], F.gruen, 4.5); }); punkt = [d.schwer, 'S']; }
    if (p.linien === 'mittelsenkrechte') { e.forEach((_, i) => { const a = e[(i + 1) % 3], b = e[(i + 2) % 3]; s.gerade(...m[i], m[i][0] + a[1] - b[1], m[i][1] + b[0] - a[0], F.gruen, 2.4); s.punkt(...m[i], F.gruen, 4.5); recht(m[i], [a[1] - b[1], b[0] - a[0]], minus(b, a)); }); s.kreis(...d.umkreis.m, d.umkreis.r, undefined, F.violett, 2.4); punkt = [d.umkreis.m, 'U']; }
    if (p.linien === 'winkelhalbierende') { e.forEach((q, i) => { const a = e[(i + 1) % 3], b = e[(i + 2) % 3], f = schnitt(q, minus(d.inkreis.m, q), a, minus(b, a)); if (f) s.strecke(...q, ...f, F.gruen, 2.4); }); s.kreis(...d.inkreis.m, d.inkreis.r, 'rgb(187 166 242 / 0.14)', F.violett, 2.4); punkt = [d.inkreis.m, 'W']; }
    e.forEach((_, i) => s.strecke(...e[(i + 1) % 3], ...e[(i + 2) % 3], F.text, 3));
    e.forEach((q, i) => {
      const a = e[(i + 1) % 3], b = e[(i + 2) % 3], u = Math.atan2(a[1] - q[1], a[0] - q[0]), v = Math.atan2(b[1] - q[1], b[0] - q[0]), kreuz = Math.sin(v - u) > 0, von = kreuz ? u : v, w = (d.winkel[i] * Math.PI) / 180, r = Math.min(44, 0.42 * s.ex * Math.min(laenge(q, a), laenge(q, b)));
      if (Math.abs(d.winkel[i] - 90) < 1e-6) { recht(q, minus(a, q), minus(b, q)); } else s.winkel(...q, von, von + w, FARBE[i], r, `${FARBE[i]}40`);
      const mw = von + w / 2, rr = r + (d.winkel[i] < 35 ? 30 : 6); s.text(`${WINKEL[i]} ${d.winkel[i].toFixed(9) === grad(d.winkel[i]).toFixed(9) ? '=' : '≈'} ${fmt(grad(d.winkel[i]), 4)}°`, q[0], q[1], FARBE[i], Math.cos(mw) * rr + (Math.cos(mw) < -0.4 ? -6 : Math.cos(mw) > 0.4 ? 6 : 0), -Math.sin(mw) * rr + (Math.sin(mw) < 0 ? 12 : -2) + 4, 14.5, Math.cos(mw) < -0.4 ? 'right' : Math.cos(mw) > 0.4 ? 'left' : 'center');
      const nach: P = minus(m[i], g), l = Math.hypot(...nach) || 1; s.text(`${'abc'[i]} ${z(d.seiten[i]).startsWith('≈') ? '' : '= '}${z(d.seiten[i])}`, ...m[i], F.leise, (nach[0] / l) * 20, (-nach[1] / l) * 18 + 5, 14.5, nach[0] / l > 0.4 ? 'left' : nach[0] / l < -0.4 ? 'right' : 'center');
    });
    if (p.winkelsumme) {
      // Parallele zu AB durch C: α und β tauchen dort als Wechselwinkel wieder auf und füllen mit γ einen gestreckten Winkel
      const [A, B, C] = e, r = minus(B, A); s.gerade(...C, C[0] + r[0], C[1] + r[1], F.gruen, 2.4); const wR = Math.atan2(r[1], r[0]), wA = Math.atan2(A[1] - C[1], A[0] - C[0]), wB = Math.atan2(B[1] - C[1], B[0] - C[0]), al = (d.winkel[0] * Math.PI) / 180, be = (d.winkel[1] * Math.PI) / 180, links = Math.sin(wA - wR) < 0;
      if (links) { s.winkel(...C, wA - al, wA, FARBE[0], 62, `${FARBE[0]}66`); s.winkel(...C, wB, wB + be, FARBE[1], 62, `${FARBE[1]}66`); } else { s.winkel(...C, wA, wA + al, FARBE[0], 62, `${FARBE[0]}66`); s.winkel(...C, wB - be, wB, FARBE[1], 62, `${FARBE[1]}66`); }
      const la = links ? wA - al / 2 : wA + al / 2, lb = links ? wB + be / 2 : wB - be / 2; s.text('α', ...C, FARBE[0], Math.cos(la) * 76, -Math.sin(la) * 76 + 5, 16, 'center'); s.text('β', ...C, FARBE[1], Math.cos(lb) * 76, -Math.sin(lb) * 76 + 5, 16, 'center');
      s.text('α + β + γ = 180°', (s.feld.x[0] + s.feld.x[1]) / 2, s.feld.y[1], F.gruen, 0, 32, 20, 'center');
    }
    e.forEach((q, i) => { const u = minus(q, g), l = Math.hypot(...u) || 1; s.text(NAME[i], ...q, F.text, (u[0] / l) * 24, (-u[1] / l) * 24 + 6, 18, 'center'); });
    if (punkt) { s.punkt(...punkt[0], F.violett, 7); s.text(punkt[1], ...punkt[0], F.violett, 11, 20, 17); }
    ctx.setLineDash([]);
  };
  return <Ebene feld={FELD} zeichne={zeichne} beschreibung={`Dreieck mit den Ecken A, B und C${d ? `, ${dreieckArt(d.winkel, d.seiten)}` : ''}`}
    punkte={e.map((q, i) => ({ id: 'abc'[i], x: q[0], y: q[1], farbe: FARBE[i], r: 8 }))}
    onPunkt={(id, x, y) => { const f = (v: number, m: number) => Math.max(-m, Math.min(m, Math.round(v * 10) / 10)); setze({ [`${id}x`]: f(x, 8), [`${id}y`]: f(y, 6) }); }} />;
}

const LINIEN = { keine: 'Keine', hoehen: 'Höhen', seitenhalbierende: 'Seitenhalbierende', mittelsenkrechte: 'Mittelsenkrechte und Umkreis', winkelhalbierende: 'Winkelhalbierende und Inkreis' };
const ort = (key: string, label: string, max: number, start: number) => ({ typ: 'regler' as const, key, label, min: -max, max, schritt: 0.1, start });
const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'linien', label: 'Besondere Linien', start: 'keine', optionen: Object.entries(LINIEN).map(([wert, label]) => ({ wert, label })) },
    { typ: 'schalter', key: 'winkelsumme', label: 'Warum 180°?', hinweis: 'Parallele durch C mit Wechselwinkeln', start: false },
    ort('ax', 'Ecke A: x', 8, -4), ort('ay', 'Ecke A: y', 6, -2.5), ort('bx', 'Ecke B: x', 8, 4), ort('by', 'Ecke B: y', 6, -2.5), ort('cx', 'Ecke C: x', 8, -1), ort('cy', 'Ecke C: y', 6, 2),
  ],
  werte: (p) => {
    const d = dreieckWerte(...lies(p)); if (!d) return [{ label: 'Art', wert: 'kein Dreieck' }];
    return [{ label: 'Art', wert: dreieckArt(d.winkel, d.seiten) }, { label: 'Flächeninhalt', wert: z(d.flaeche) }, { label: 'Umfang', wert: z(d.umfang) }, { label: 'Winkelsumme', wert: '180°' },
      ...(p.linien === 'mittelsenkrechte' ? [{ label: 'Umkreisradius', wert: z(d.umkreis.r) }] : []), ...(p.linien === 'winkelhalbierende' ? [{ label: 'Inkreisradius', wert: z(d.inkreis.r) }] : []), ...(p.linien === 'hoehen' ? d.fuss.map((f, i) => ({ label: `Höhe auf ${'abc'[i]}`, wert: z(laenge(lies(p)[i], f)) })) : []), ...(p.linien === 'seitenhalbierende' ? [{ label: 'S teilt jede Linie', wert: '2 : 1' }] : [])];
  },
  modell: 'Die Ecken rasten auf Zehntel ein. Längen und Winkel sind gerundet, deshalb kann die Summe der angezeigten Winkel um 0,1° von 180° abweichen. Die wahre Summe ist in der Ebene immer 180°.',
  hilfe: 'Ziehe an A, B oder C. Jede Eigenschaft wird sofort neu berechnet.',
  Ansicht,
};
export default sim;
