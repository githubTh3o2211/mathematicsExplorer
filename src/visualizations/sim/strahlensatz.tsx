import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import type { SimDefinition, SimProps } from '../types';

type P = [number, number];
/** Urbild relativ zum Zentrum Z */
const DREIECK: P[] = [[2.4, -0.9], [3.9, -0.5], [2.7, 1.3]], STRAHL: P[] = [[3.2, -0.8], [2.4, 1.6]];
const lang = (a: P, b: P = [0, 0]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const z = (x: number) => { const r = Number(x.toFixed(2)); return (Math.abs(r - x) > 1e-9 ? '≈ ' : '') + fmt(r, 4); };

function Ansicht({ p, setze }: SimProps) {
  const k: number = p.k, Z: P = [p.zx, p.zy], drei = p.zeige !== 'strahlen', ur = (drei ? DREIECK : STRAHL).map(([x, y]): P => [Z[0] + x, Z[1] + y]), bild = ur.map(([x, y]): P => [Z[0] + k * (x - Z[0]), Z[1] + k * (y - Z[1])]);
  // Der Ausschnitt fasst Urbild und jedes erlaubte Bild von k = −2 bis 3, solange Z in der Nähe der Mitte bleibt
  const feld: Feld = innerWidth <= 620 ? { x: [-8.9, 10], y: [-5.6, 7.4] } : { x: [-8.5, 10.5], y: [-3.9, 5.3] };
  const zeichne = (s: Stift) => {
    const klein = s.w < 560, px = klein ? 14 : 17, abst = (q: P, d: number): P => { const L = lang(q, Z) || 1; return [((q[0] - Z[0]) / L) * d, (-(q[1] - Z[1]) / L) * d]; };
    for (const q of ur) s.gerade(...Z, ...q, F.linie, 1.6, drei ? [6, 5] : []);
    if (drei) { s.vieleck(ur, `${F.blau}40`, F.blau, 3); if (k !== 0) s.vieleck(bild, `${F.gelb}40`, F.gelb, 3); }
    else {
      for (const q of ur) s.gerade(...Z, ...q, F.leise, 2.2); s.gerade(...ur[0], ...ur[1], F.blau, 2, [7, 6]); s.strecke(...ur[0], ...ur[1], F.blau, 5); if (k !== 0) { s.gerade(...bild[0], bild[0][0] + ur[1][0] - ur[0][0], bild[0][1] + ur[1][1] - ur[0][1], F.gelb, 2, [7, 6]); s.strecke(...bild[0], ...bild[1], F.gelb, 5); }
    }
    ur.forEach((q, i) => { const d = abst(q, 0), n = 'ABC'[i], oben = q[1] > Z[1]; s.punkt(...q, F.blau, 6); s.text(n, ...q, F.blau, d[0] + 2, oben ? -13 : 24, px + 1, 'center'); if (k !== 0 && Math.abs(k - 1) > 0.02) { s.punkt(...bild[i], F.gelb, 6); s.text(`${n}′`, ...bild[i], F.gelb, 4, bild[i][1] > Z[1] ? -13 : 26, px + 1, 'center'); } });
    s.punkt(...Z, F.rot, 7); s.text('Z', ...Z, F.rot, -12, 24, px + 1, 'center');
    const m = (s.feld.x[0] + s.feld.x[1]) / 2; s.text(k === 0 ? 'k = 0: Alles fällt in den Punkt Z.' : drei ? `Jede Länge wird mit ${fmt(Math.abs(k))} multipliziert, jeder Winkel bleibt.` : `ZA′ : ZA = ZB′ : ZB = A′B′ : AB = ${fmt(Math.abs(k))}`, m, s.feld.y[1], k === 0 ? F.rot : F.text, 0, klein ? 28 : 36, klein ? 14 : 23, 'center');
    if (k < 0) s.text('k ist negativ: Das Bild liegt auf der anderen Seite von Z.', m, s.feld.y[1], F.leise, 0, klein ? 50 : 62, klein ? 13 : 16, 'center'); if (k === 1) s.text('k = 1: Bild und Urbild sind gleich.', m, s.feld.y[1], F.leise, 0, klein ? 50 : 62, klein ? 13 : 16, 'center');
  };
  return <Ebene fest feld={feld} zeichne={zeichne} beschreibung={`Zentrische Streckung mit k = ${fmt(k)}`} punkte={[{ id: 'z', x: Z[0], y: Z[1], farbe: F.rot, r: 7 }, { id: 'k', x: bild[1][0], y: bild[1][1], farbe: F.gelb, r: 9 }]}
    onPunkt={(id, x, y) => { if (id === 'z') { const f = (v: number, m: number) => Math.max(-m, Math.min(m, Math.round(v * 10) / 10)); setze({ zx: f(x, 4), zy: f(y, 2) }); return; } const u: P = [ur[1][0] - Z[0], ur[1][1] - Z[1]], v = ((x - Z[0]) * u[0] + (y - Z[1]) * u[1]) / (u[0] ** 2 + u[1] ** 2); setze({ k: Math.max(-2, Math.min(3, Math.round(v * 20) / 20)) }); }} />;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'regler', key: 'k', label: 'Streckfaktor k', min: -2, max: 3, schritt: 0.05, start: 1.5 },
    { typ: 'auswahl', key: 'zeige', label: 'Zeigen', start: 'dreiecke', optionen: [{ wert: 'dreiecke', label: 'Ähnliche Dreiecke' }, { wert: 'strahlen', label: 'Strahlensätze' }] },
    { typ: 'regler', key: 'zx', label: 'Zentrum Z: x', min: -4, max: 4, schritt: 0.1, start: -2 },
    { typ: 'regler', key: 'zy', label: 'Zentrum Z: y', min: -2, max: 2, schritt: 0.1, start: 0 },
  ],
  werte: (p) => {
    const k = Math.abs(p.k); if (p.zeige === 'strahlen') { const [A, B] = STRAHL, l = [['ZA', lang(A)], ['ZB', lang(B)], ['AB', lang(A, B)]] as const; return l.flatMap(([n, x]) => [{ label: n, wert: z(x) }, { label: n === 'ZA' ? 'ZA′' : n === 'ZB' ? 'ZB′' : 'A′B′', wert: z(x * k) }]).concat(k ? [{ label: 'Alle Verhältnisse', wert: fmt(k) }] : []); }
    const [A, B, C] = DREIECK, u = lang(A, B) + lang(B, C) + lang(C, A), f = Math.abs((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])) / 2;
    return [{ label: 'Umfang vorher', wert: z(u) }, { label: 'Umfang nachher', wert: z(u * k) }, { label: 'Fläche vorher', wert: z(f) }, { label: 'Fläche nachher', wert: z(f * k * k) }, { label: 'Längen mal', wert: fmt(k) }, { label: 'Flächen mal k²', wert: fmt(Number((k * k).toFixed(4)), 6) }];
  },
  modell: 'Die Strahlensätze setzen voraus, dass AB und A′B′ parallel sind. Bei der zentrischen Streckung ist das immer erfüllt. Längen sind auf zwei Stellen gerundet, die Verhältnisse sind exakt.',
  hilfe: 'Ziehe B′ (gelber Punkt), um k zu ändern, oder verschiebe das Zentrum Z.',
  Ansicht,
};
export default sim;
