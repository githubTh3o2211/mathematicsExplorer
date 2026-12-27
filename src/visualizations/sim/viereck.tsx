import { useRef } from 'react';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import type { SimDefinition, SimProps } from '../types';

export type P = [number, number];
const kreuz = (a: P, b: P, c: P) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), lang = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const inhalt = (p: P[]) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
const schneidet = (a: P, b: P, c: P, d: P) => kreuz(a, b, c) * kreuz(a, b, d) < -1e-9 && kreuz(c, d, a) * kreuz(c, d, b) < -1e-9;

/** Speziellster Name eines Vierecks ABCD. Kleine Abweichungen bis etwa 1 % gelten als gleich, weil von Hand gezogen wird. */
export function viereckArt(p: P[]): string {
  const [A, B, C, D] = p, s = p.map((a, i) => lang(a, p[(i + 1) % 4])), max = Math.max(...s);
  if (schneidet(A, B, C, D) || schneidet(B, C, D, A)) return 'überschlagen, kein einfaches Viereck';
  if (Math.min(...s) < 1e-6 || p.some((a, i) => Math.abs(kreuz(a, p[(i + 1) % 4], p[(i + 2) % 4])) < 1e-6 * max * max)) return 'entartet: drei Ecken auf einer Geraden';
  const gleich = (x: number, y: number) => Math.abs(x - y) < 0.01 * max, v = p.map((a, i): P => { const b = p[(i + 1) % 4]; return [b[0] - a[0], b[1] - a[1]]; }), winkel = (a: P, b: P) => { const n = Math.hypot(...a) * Math.hypot(...b); return { sin: Math.abs(a[0] * b[1] - a[1] * b[0]) / n, cos: Math.abs(a[0] * b[0] + a[1] * b[1]) / n }; };
  const par1 = winkel(v[0], v[2]).sin < 0.01, par2 = winkel(v[1], v[3]).sin < 0.01, recht = winkel(v[0], v[1]).cos < 0.01, alle = s.every((x) => gleich(x, s[0]));
  if (par1 && par2) return recht ? (alle ? 'Quadrat' : 'Rechteck') : alle ? 'Raute' : 'Parallelogramm';
  if (par1 || par2) return gleich(par1 ? s[1] : s[0], par1 ? s[3] : s[2]) ? 'gleichschenkliges Trapez' : 'Trapez';
  if ((gleich(s[0], s[1]) && gleich(s[2], s[3])) || (gleich(s[1], s[2]) && gleich(s[3], s[0]))) return 'Drachenviereck';
  const vz = p.map((a, i) => Math.sign(kreuz(a, p[(i + 1) % 4], p[(i + 2) % 4]))); return vz.every((x) => x === vz[0]) ? 'allgemeines Viereck' : 'Viereck mit einspringender Ecke';
}

/** Ecken aus Art, a und h. Die Form steht mittig um den Ursprung. */
function ecken(p: any): P[] {
  if (p.art === 'frei') return [[p.ax, p.ay], [p.bx, p.by], [p.cx, p.cy], [p.dx, p.dy]];
  const a: number = p.a, h: number = p.art === 'raute' ? Math.min(p.h, a) : p.h, s = p.art === 'raute' ? Math.sqrt(a * a - h * h) : p.art === 'parallelogramm' ? 0.35 * a : 0;
  const q: P[] = p.art === 'quadrat' ? [[0, 0], [a, 0], [a, a], [0, a]] : p.art === 'trapez' ? [[0, 0], [a, 0], [0.7 * a, h], [0.2 * a, h]] : p.art === 'drachen' ? [[0, 0], [0.35 * a, -h / 2], [a, 0], [0.35 * a, h / 2]] : [[0, 0], [a, 0], [a + s, h], [s, h]];
  const xs = q.map((k) => k[0]), ys = q.map((k) => k[1]), mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2; return q.map(([x, y]) => [x - mx, y - my]);
}
const misch = (a: P[], b: P[], t: number) => a.map((q, i): P => [q[0] + (b[i][0] - q[0]) * t, q[1] + (b[i][1] - q[1]) * t]);
const drehe = (q: P[], m: P, w: number) => q.map(([x, y]): P => [m[0] + (x - m[0]) * Math.cos(w) - (y - m[1]) * Math.sin(w), m[1] + (x - m[0]) * Math.sin(w) + (y - m[1]) * Math.cos(w)]);
const z = (x: number) => { const r = Number(x.toFixed(2)); return (Math.abs(r - x) > 1e-9 ? '≈ ' : '') + fmt(r, 4); }, gl = (x: number) => (z(x).startsWith('≈') ? z(x) : `= ${z(x)}`);
const GEFUELLT = 'rgb(127 208 230 / 0.32)', TEIL = 'rgb(245 185 74 / 0.75)';

function Ansicht({ p, setze, neustart }: SimProps) {
  const e = ecken(p), t = useRef(0), alt = useRef(neustart), hoch = innerWidth <= 620, feld: Feld = p.art === 'frei' ? { x: [-6.2, 6.2], y: [-4.2, 4.2] } : (() => { const xs = e.map((q) => q[0]), ys = e.map((q) => q[1]), b = Math.max(...xs) * 1.5 + 0.8, k = Math.max(...ys); return { x: [-b, b], y: [-k * 1.25 - 0.9, k * 1.25 + (hoch ? 1.1 : 0.9)] }; })();
  if (alt.current !== neustart) { alt.current = neustart; t.current = 0; }
  const zeichne = (s: Stift, dt: number) => {
    const ziel = p.zerlegen ? 1 : 0; t.current += Math.sign(ziel - t.current) * Math.min(Math.abs(ziel - t.current), dt * 0.8); const k = t.current * t.current * (3 - 2 * t.current), [A, B, C, D] = e, h = D[1] - A[1];
    if (p.art === 'frei') s.achsen({ zahlen: false });
    let satz = '';
    if (p.art === 'parallelogramm' || p.art === 'raute') {
      const a = B[0] - A[0], cut: P[] = [A, [D[0], A[1]], D]; s.vieleck([[D[0], A[1]], B, C, D], GEFUELLT); s.vieleck(cut.map(([x, y]) => [x + a * k, y]), TEIL, F.gelb); if (k > 0.02) s.vieleck(cut, undefined, `${F.gelb}88`, 1.5);
      satz = `Ein Dreieck wandert nach rechts: A = a · h ${gl(inhalt(e))}`; s.strecke(D[0], A[1], D[0], D[1], F.gruen, 2.5, [6, 5]); s.text(`h ${gl(h)}`, D[0], (A[1] + D[1]) / 2, F.gruen, 8, 5, 15);
    } else if (p.art === 'trapez') {
      const M1: P = [(A[0] + D[0]) / 2, (A[1] + D[1]) / 2], M2: P = [(B[0] + C[0]) / 2, M1[1]], l: P[] = [A, [M1[0], A[1]], M1], r: P[] = [B, [M2[0], A[1]], M2];
      s.vieleck([[M1[0], A[1]], [M2[0], A[1]], M2, C, D, M1], GEFUELLT); s.vieleck(drehe(l, M1, -Math.PI * k), TEIL, F.gelb); s.vieleck(drehe(r, M2, Math.PI * k), TEIL, F.gelb); s.strecke(...M1, ...M2, F.gruen, 2.5, [6, 5]); s.text(`m ${gl(M2[0] - M1[0])}`, (M1[0] + M2[0]) / 2, M1[1], F.gruen, 0, -9, 15, 'center');
      satz = `Zwei Ecken klappen hoch: A = m · h ${gl(inhalt(e))}`; s.strecke(D[0], A[1], D[0], D[1], F.leise, 1.6, [4, 5]); s.text(`h ${gl(h)}`, D[0], (3 * D[1] + A[1]) / 4, F.leise, 7, 5, 15);
    } else if (p.art === 'drachen') {
      const [L, U, R, O] = [A, B, C, D], M: P = [O[0], L[1]]; s.vieleck([L, R, O], GEFUELLT); s.vieleck(misch([L, M, U], [O, [L[0], O[1]], L], k), TEIL, F.gelb); s.vieleck(misch([R, M, U], [O, [R[0], O[1]], R], k), 'rgb(242 132 108 / 0.75)', F.rot);
      s.strecke(...L, ...R, F.gruen, 2.5, [6, 5]); s.strecke(...U, ...O, F.gruen, 2.5, [6, 5]); s.text(`e ${gl(R[0] - L[0])}`, (M[0] + R[0]) / 2, M[1], F.gruen, 0, 20, 15, 'center'); s.text(`f ${gl(O[1] - U[1])}`, O[0], O[1], F.gruen, 0, -26, 15, 'center'); satz = `Unten klappt nach oben: A = e · f : 2 ${gl(inhalt(e))}`;
    } else if (p.art === 'frei') {
      s.vieleck(e, GEFUELLT); const innenAC = kreuz(A, C, B) * kreuz(A, C, D) < 0, [q, r] = innenAC ? [[A, B, C], [A, C, D]] : [[B, C, D], [B, D, A]];
      if (p.zerlegen && !viereckArt(e).startsWith('über')) { s.vieleck(q, TEIL); s.vieleck(r, 'rgb(242 132 108 / 0.6)'); s.strecke(...(innenAC ? A : B), ...(innenAC ? C : D), F.text, 2.5, [7, 5]); for (const d of [q, r]) s.text(z(inhalt(d)), (d[0][0] + d[1][0] + d[2][0]) / 3, (d[0][1] + d[1][1] + d[2][1]) / 3, F.text, 0, 6, 17, 'center'); satz = `Zwei Dreiecke: A = A₁ + A₂ ${gl(inhalt(e))}`; }
    } else {
      s.vieleck(e, GEFUELLT); if (p.zerlegen) { for (let x = 0; x < B[0] - A[0] - 1e-9; x++) for (let y = 0; y < h - 1e-9; y++) { const x2 = Math.min(x + 1, B[0] - A[0]), y2 = Math.min(y + 1, h); s.vieleck([[A[0] + x, A[1] + y], [A[0] + x2, A[1] + y], [A[0] + x2, A[1] + y2], [A[0] + x, A[1] + y2]], (x + y) % 2 ? 'rgb(245 185 74 / 0.6)' : 'rgb(245 185 74 / 0.35)', F.grund, 1.5); } satz = `Reihen mal Kästchen: A = ${fmt(B[0] - A[0])} · ${fmt(h)} ${gl(inhalt(e))}`; }
    }
    if (k < 0.02 || p.art === 'frei' || p.art === 'quadrat' || p.art === 'rechteck') s.vieleck(e, undefined, F.text, 3); else s.vieleck(e, undefined, `${F.text}77`, 1.6);
    if (['quadrat', 'rechteck', 'parallelogramm', 'raute', 'trapez'].includes(p.art)) s.text(`a ${gl(B[0] - A[0])}`, (A[0] + B[0]) / 2, A[1], F.gelb, 0, 24, 16, 'center'); if (p.art === 'rechteck') s.text(`h ${gl(h)}`, B[0], 0, F.gelb, 12, 5, 16);
    const mx = e.reduce((v, q) => v + q[0], 0) / 4, my = e.reduce((v, q) => v + q[1], 0) / 4; e.forEach((q, i) => { const u = q[0] - mx, v = q[1] - my, l = Math.hypot(u, v) || 1; s.text('ABCD'[i], ...q, F.text, (u / l) * 24, (-v / l) * 24 + 6, 18, 'center'); });
    s.text(viereckArt(e), (s.feld.x[0] + s.feld.x[1]) / 2, s.feld.y[1], F.text, 0, 36, s.w < 560 ? 20 : 27, 'center'); if (p.zerlegen && satz) s.text(satz, (s.feld.x[0] + s.feld.x[1]) / 2, s.feld.y[1], F.gelb, 0, 62, s.w < 560 ? 14 : 17, 'center');
  };
  return <Ebene fest laeuft feld={feld} zeichne={zeichne} beschreibung={`Viereck: ${viereckArt(e)}`}
    punkte={e.map((q, i) => ({ id: 'abcd'[i], x: q[0], y: q[1], farbe: F.rot, r: 8 }))}
    onPunkt={(id, x, y) => { const patch: Record<string, number | string> = { art: 'frei' }; e.forEach((q, i) => { const n = 'abcd'[i]; patch[`${n}x`] = Math.round(q[0] * 100) / 100; patch[`${n}y`] = Math.round(q[1] * 100) / 100; }); patch[`${id}x`] = Math.max(-6, Math.min(6, Math.round(x * 4) / 4)); patch[`${id}y`] = Math.max(-4, Math.min(4, Math.round(y * 4) / 4)); setze(patch); }} />;
}

const frei = (p: any) => p.art === 'frei';
const ort = (key: string, start: number, max: number) => ({ typ: 'regler' as const, key, label: `Ecke ${key[0].toUpperCase()}: ${key[1]}`, min: -max, max, schritt: 0.25, start, wenn: frei });
const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'art', label: 'Form', start: 'frei', optionen: [{ wert: 'frei', label: 'Frei ziehen' }, { wert: 'quadrat', label: 'Quadrat' }, { wert: 'rechteck', label: 'Rechteck' }, { wert: 'parallelogramm', label: 'Parallelogramm' }, { wert: 'raute', label: 'Raute' }, { wert: 'trapez', label: 'Trapez' }, { wert: 'drachen', label: 'Drachenviereck' }] },
    { typ: 'regler', key: 'a', label: 'Seite a', name: (p) => (p.art === 'drachen' ? 'Diagonale e' : 'Seite a'), min: 1, max: 8, schritt: 0.1, start: 5, wenn: (p) => !frei(p) },
    { typ: 'regler', key: 'h', label: 'Höhe h', name: (p) => (p.art === 'drachen' ? 'Diagonale f' : 'Höhe h'), min: 1, max: 6, schritt: 0.1, start: 3, wenn: (p) => !frei(p) && p.art !== 'quadrat' },
    { typ: 'schalter', key: 'zerlegen', label: 'Fläche durch Zerlegen', start: false },
    ort('ax', -3.5, 6), ort('ay', -2, 4), ort('bx', 2.5, 6), ort('by', -2, 4), ort('cx', 4, 6), ort('cy', 1.5, 4), ort('dx', -1.5, 6), ort('dy', 2, 4),
  ],
  werte: (p) => {
    const e = ecken(p), art = viereckArt(e), w = e.map((q, i) => { const u = e[(i + 1) % 4], v = e[(i + 3) % 4], c = kreuz(q, u, v), o = Math.sign(e.reduce((s, a, k) => s + a[0] * e[(k + 1) % 4][1] - e[(k + 1) % 4][0] * a[1], 0)) || 1, g = (Math.atan2(c * o, (u[0] - q[0]) * (v[0] - q[0]) + (u[1] - q[1]) * (v[1] - q[1])) * 180) / Math.PI; return g < 0 ? g + 360 : g; }), schlecht = art.startsWith('über') || art.startsWith('ent');
    return [{ label: 'Name', wert: art }, ...(schlecht ? [] : [{ label: 'Flächeninhalt', wert: z(inhalt(e)) }, { label: 'Umfang', wert: z(e.reduce((s, q, i) => s + lang(q, e[(i + 1) % 4]), 0)) }, { label: 'Winkel bei A, B, C, D', wert: w.map((x) => `${Math.round(x)}°`).join(' ') }, { label: 'Winkelsumme', wert: '360°' }]), ...(p.art === 'raute' && p.h > p.a ? [{ label: 'Hinweis', wert: 'h höchstens a' }] : [])];
  },
  modell: 'Beim Benennen gelten Abweichungen unter 1 % als gleich. Angezeigt wird der genaueste Name: Jedes Quadrat ist auch ein Rechteck, eine Raute und ein Parallelogramm. Winkel sind auf ganze Grad gerundet.',
  hilfe: 'Ziehe an einer Ecke, dann ändert sich der Name. Oder wähle eine Form und zerlege sie.',
  Ansicht,
};
export default sim;
