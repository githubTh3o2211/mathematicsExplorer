import { alsBruch, br, type Bruch } from '../../mathe/bruch';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift, type Zugpunkt } from '../Ebene';
import type { Messwert, SimDefinition, SimProps } from '../types';

const FELD: Feld = { x: [-8, 8], y: [-6, 6] };

/** √q für einen Bruch q ≥ 0, teilweise gezogen: √(12) → 2√3, √(1/2) → √2/2 */
export function wurzelText(q: Bruch): string {
  let r = q.z * q.n, s = 1n;
  if (r === 0n) return '0';
  for (let k = 2n; k * k <= r && k < 5000n; k++) while (r % (k * k) === 0n) { r /= k * k; s *= k; }
  const v = br(s, q.n);
  return r === 1n ? v.text() : `${v.z === 1n ? '' : v.z}√${r}${v.n === 1n ? '' : `/${v.n}`}`;
}
/** Betrag eines Vektors exakt, dahinter gerundet, falls nicht ganzzahlig */
export function laenge(v: number[]): string {
  const b = v.map((c) => alsBruch(c, 100)), w = Math.hypot(...v);
  if (b.some((c) => !c)) return `≈ ${fmt(w, 4)}`;
  const t = wurzelText(b.reduce<Bruch>((s, c) => s.plus(c!.mal(c!)), br(0)));
  return /^\d+$/.test(t) ? t : `${t} ≈ ${fmt(w, 4)}`;
}
const paar = (x: number, y: number) => `(${fmt(x, 4)} | ${fmt(y, 4)})`;
const lies = (p: any) => ({ a: [Number(p.ax), Number(p.ay)], b: [Number(p.bx), Number(p.by)], k: Number(p.k) });
const rund = (v: number) => Math.max(-6, Math.min(6, Math.round(v * 2) / 2)) || 0;

function Ansicht({ p, setze }: SimProps) {
  const { a, b, k } = lies(p), op = p.op as string, na = a[0] ** 2 + a[1] ** 2, det = a[0] * b[1] - a[1] * b[0], skalar = a[0] * b[0] + a[1] * b[1];
  /** Beschriftung neben dem Pfeil, `seite` 1 links und −1 rechts von der Pfeilrichtung */
  const name = (s: Stift, t: string, x: number, y: number, dx: number, dy: number, farbe: string, seite: number, stelle = 0.5) => { const L = Math.hypot(dx, dy); if (L) s.text(t, x + dx * stelle, y + dy * stelle, farbe, (-dy / L) * seite * (14 + t.length * 2.6), (-dx / L) * seite * 17 + 5, 16, 'center'); };
  const links = det >= 0 ? 1 : -1;
  const zeichne = (s: Stift) => {
    if (op === 'abhaengigkeit' && det) {
      // Gitter aus ganzzahligen Vielfachen von a und b
      s.achsen({ x: 'x', y: 'y', gitter: false });
      for (let i = -12; i <= 12; i++) { s.gerade(i * a[0], i * a[1], i * a[0] + b[0], i * a[1] + b[1], 'rgb(127 208 230 / 0.3)', 1.3); s.gerade(i * b[0], i * b[1], i * b[0] + a[0], i * b[1] + a[1], 'rgb(245 185 74 / 0.3)', 1.3); }
      s.vieleck([[0, 0], [a[0], a[1]], [a[0] + b[0], a[1] + b[1]], [b[0], b[1]]], 'rgb(147 208 140 / 0.2)');
    } else s.achsen({ x: 'x', y: 'y' });
    if (op === 'abhaengigkeit' && !det && (na || b[0] || b[1])) { const r = na ? a : b; s.gerade(0, 0, r[0], r[1], 'rgb(242 132 108 / 0.55)', 7); }
    if (op === 'plus') {
      s.strecke(b[0], b[1], a[0] + b[0], a[1] + b[1], F.gelb, 1.6, [6, 6]);
      s.ctx.globalAlpha = 0.6; s.vektor(a[0], a[1], b[0], b[1], F.blau, 2.5); s.ctx.globalAlpha = 1;
      s.vektor(0, 0, a[0] + b[0], a[1] + b[1], F.gruen, 4); name(s, 'a + b', 0, 0, a[0] + b[0], a[1] + b[1], F.gruen, links, 0.72);
    }
    if (op === 'minus') {
      s.ctx.globalAlpha = 0.6; s.vektor(a[0], a[1], -b[0], -b[1], F.blau, 2); s.vektor(0, 0, a[0] - b[0], a[1] - b[1], F.gruen, 2.5); s.ctx.globalAlpha = 1;
      s.vektor(b[0], b[1], a[0] - b[0], a[1] - b[1], F.gruen, 4); name(s, 'a − b', b[0], b[1], a[0] - b[0], a[1] - b[1], F.gruen, links);
    }
    if (op === 'vielfaches') { s.gerade(0, 0, a[0], a[1], F.linie, 1.5, [5, 6]); s.vektor(0, 0, k * a[0], k * a[1], F.gruen, 6); name(s, `${fmt(k)} · a`, 0, 0, k * a[0], k * a[1], F.gruen, k < 0 ? -1 : 1, 0.8); }
    if (op === 'skalarprodukt' && na) {
      const q = skalar / na, fx = q * a[0], fy = q * a[1], wa = Math.atan2(a[1], a[0]), wb = Math.atan2(b[1], b[0]);
      s.gerade(0, 0, a[0], a[1], F.linie, 1.5, [5, 6]); s.strecke(b[0], b[1], fx, fy, F.leise, 1.8, [5, 5]);
      s.strecke(0, 0, fx, fy, F.gruen, 9); if (skalar) name(s, 'Schatten von b', 0, 0, fx, fy, F.gruen, (det >= 0 ? -1 : 1) * Math.sign(q), 0.5);
      const L = Math.sqrt(na), e = 11 / s.ex, u = [(a[0] / L) * e * (q > 0 ? -1 : 1), (a[1] / L) * e * (q > 0 ? -1 : 1)], h = Math.hypot(b[0] - fx, b[1] - fy);
      if (h > 1e-9) { const v = [((b[0] - fx) / h) * e, ((b[1] - fy) / h) * e]; s.zug([[fx + u[0], fy + u[1]], [fx + u[0] + v[0], fy + u[1] + v[1]], [fx + v[0], fy + v[1]]], F.leise, 1.5); }
      if (b[0] || b[1]) { let d = wb - wa; while (d <= -Math.PI) d += 2 * Math.PI; while (d > Math.PI) d -= 2 * Math.PI; s.winkel(0, 0, d >= 0 ? wa : wb, d >= 0 ? wb : wa, F.violett, 34); }
    }
    s.vektor(0, 0, a[0], a[1], F.gelb, 3.4); name(s, 'a', 0, 0, a[0], a[1], F.gelb, op === 'skalarprodukt' ? 0.9 : -links, op === 'skalarprodukt' ? 0.85 : 0.5);
    if (op !== 'vielfaches') { s.vektor(0, 0, b[0], b[1], F.blau, 3.4); name(s, 'b', 0, 0, b[0], b[1], F.blau, links, 0.6); }
  };
  const punkte: Zugpunkt[] = [{ id: 'a', x: a[0], y: a[1], farbe: F.gelb, r: 6 }];
  if (op !== 'vielfaches') punkte.push({ id: 'b', x: b[0], y: b[1], farbe: F.blau, r: 6 }); else if (na) punkte.push({ id: 'k', x: k * a[0], y: k * a[1], farbe: F.gruen, r: 6 });
  return <Ebene feld={FELD} zeichne={zeichne} punkte={punkte} beschreibung={`Vektoren a = ${paar(a[0], a[1])} und b = ${paar(b[0], b[1])} als Pfeile vom Ursprung`}
    onPunkt={(id, x, y) => setze(id === 'k' ? { k: Math.max(-3, Math.min(3, Math.round(((x * a[0] + y * a[1]) / na) * 10) / 10)) || 0 } : { [`${id}x`]: rund(x), [`${id}y`]: rund(y) })} />;
}

const nichtK = (p: any) => p.op !== 'vielfaches';
const komp = (key: string, label: string, start: number, wenn?: (p: any) => boolean) => ({ typ: 'regler' as const, key, label, min: -6, max: 6, schritt: 0.5, start, wenn });
const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'op', label: 'Rechenart', start: 'plus', optionen: [{ wert: 'plus', label: 'Summe a + b' }, { wert: 'minus', label: 'Differenz a − b' }, { wert: 'vielfaches', label: 'Vielfaches k · a' }, { wert: 'skalarprodukt', label: 'Skalarprodukt a · b' }, { wert: 'abhaengigkeit', label: 'Lineare Abhängigkeit' }] },
    komp('ax', 'a: x', 3), komp('ay', 'a: y', 1), komp('bx', 'b: x', 1, nichtK), komp('by', 'b: y', 3, nichtK),
    { typ: 'regler', key: 'k', label: 'Faktor k', min: -3, max: 3, schritt: 0.1, start: 2, wenn: (p) => p.op === 'vielfaches' },
  ],
  werte: (p) => {
    const { a, b, k } = lies(p), op = p.op, la = Math.hypot(a[0], a[1]), lb = Math.hypot(b[0], b[1]), det = a[0] * b[1] - a[1] * b[0], sk = a[0] * b[0] + a[1] * b[1], m: Messwert[] = [{ label: '|a|', wert: laenge(a) }];
    if (op === 'vielfaches') { const v = [k * a[0], k * a[1]].map((c) => Number(c.toFixed(6))); return [...m, { label: 'k · a', wert: paar(v[0], v[1]) }, { label: '|k · a|', wert: laenge(v) }]; }
    m.push({ label: '|b|', wert: laenge(b) });
    if (op === 'plus' || op === 'minus') { const v = op === 'plus' ? [a[0] + b[0], a[1] + b[1]] : [a[0] - b[0], a[1] - b[1]], n = op === 'plus' ? 'a + b' : 'a − b'; m.push({ label: n, wert: paar(v[0], v[1]) }, { label: `|${n}|`, wert: laenge(v) }); }
    if (op === 'skalarprodukt') m.push({ label: 'a · b', wert: fmt(sk, 6) }, { label: 'Winkel', wert: la && lb ? (sk === 0 ? '90°' : `≈ ${fmt((Math.atan2(Math.abs(det), sk) * 180) / Math.PI, 4)}°`) : 'nicht erklärt' }, { label: 'Schattenlänge mit Vorzeichen', wert: la ? `${Number.isInteger(sk / la) ? '' : '≈ '}${fmt(sk / la, 4)}` : 'nicht erklärt' });
    if (op === 'abhaengigkeit') m.push({ label: 'aₓb_y − a_ybₓ', wert: fmt(det, 6) }, { label: 'a und b sind', wert: det ? 'linear unabhängig' : 'linear abhängig' }, ...(!det && la ? [{ label: 'denn', wert: `b = ${alsBruch(sk / la ** 2, 100)?.text().replace('-', '−') ?? fmt(sk / la ** 2)} · a` }] : []));
    return m;
  },
  modell: 'Ein Vektor ist durch Länge und Richtung bestimmt, nicht durch seinen Ort. Hier beginnen die Pfeile zur Übersicht im Ursprung. Beim Ziehen rasten die Spitzen auf halbe Einheiten ein.',
  hilfe: 'Ziehe an den Pfeilspitzen. Beim Vielfachen lässt sich auch die grüne Spitze ziehen.',
  Ansicht,
};
export default sim;
