import { useRef } from 'react';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import type { SimDefinition, SimProps } from '../types';

const PI = Math.PI;
/** Umfang des ein- und des umbeschriebenen regelmäßigen n-Ecks, geteilt durch den Durchmesser */
export const schranken = (n: number): [number, number] => [n * Math.sin(PI / n), n * Math.tan(PI / n)];
const vonPi = (x: number) => (x === 1 ? 'π' : `${fmt(x, 5)}π`);
type P = [number, number];
const sektor = (x: number, y: number, r: number, richtung: number, halb: number): P[] => [[x, y], ...Array.from({ length: 13 }, (_, i): P => { const w = richtung - halb + (2 * halb * i) / 12; return [x + r * Math.cos(w), y + r * Math.sin(w)]; })];

function Ansicht({ p, setze, neustart }: SimProps) {
  const r: number = p.r, n: number = p.n, hoch = innerWidth < 700, t = useRef(0), alt = useRef(neustart), ansicht = useRef(p.ansicht);
  if (alt.current !== neustart || ansicht.current !== p.ansicht) { alt.current = neustart; ansicht.current = p.ansicht; t.current = 0; }
  // Alle Bilder passen sich an r an. Wie groß r ist, zeigt die Skala.
  const feld: Feld = p.ansicht === 'abrollen' ? { x: [-1.35 * r, 7.55 * r], y: [-1.5 * r, 2.9 * r] } : p.ansicht === 'sektoren' ? (hoch ? { x: [-1.85 * r, 1.85 * r], y: [-2.35 * r, 3 * r] } : { x: [-1.25 * r, 4.75 * r], y: [-1.6 * r, 1.65 * r] }) : { x: [-1.5 * r, 1.5 * r], y: [-1.45 * r, 1.65 * r] };
  const zeichne = (s: Stift, dt: number) => {
    const ziel = p.t; t.current += Math.sign(ziel - t.current) * Math.min(Math.abs(ziel - t.current), dt * 0.45); const k = t.current, mitte = (s.feld.x[0] + s.feld.x[1]) / 2, klein = s.w < 560;
    if (p.ansicht === 'abrollen') {
      const w = 2 * PI * k, x = r * w, a = -PI / 2 - w, d = 2 * r;
      s.strecke(-1.2 * r, 0, 7.4 * r, 0, F.leise, 2);
      // Durchmesser zum Abzählen unter der Bahn
      for (let i = 0; i < 3; i++) { s.strecke(i * d, -0.32 * r, (i + 1) * d, -0.32 * r, i % 2 ? F.blau : F.violett, 6); s.text(klein ? 'd' : `Durchmesser ${i + 1}`, (i + 0.5) * d, -0.32 * r, i % 2 ? F.blau : F.violett, 0, 22, 14, 'center'); }
      s.strecke(3 * d, -0.32 * r, PI * d, -0.32 * r, F.gruen, 6); s.text(klein ? 'Rest' : 'und ein Rest', 3 * d, -0.32 * r, F.gruen, 4, 22, 14);
      for (const q of [0, PI * d]) s.strecke(q, -0.42 * r, q, 0.1 * r, F.leise, 1.5, [4, 4]);
      s.kreis(0, r, r, undefined, F.linie, 1.5); s.kreis(x, r, r, 'rgb(127 208 230 / 0.12)', F.leise, 2.5);
      // Noch nicht abgerollter Teil des Rands
      s.zug(Array.from({ length: 81 }, (_, i): P => { const u = -PI / 2 + ((2 * PI - w) * i) / 80; return [x + r * Math.cos(u), r + r * Math.sin(u)]; }), F.gelb, 5); s.strecke(0, 0, x, 0, F.gelb, 7);
      s.strecke(x, r, x + r * Math.cos(a), r + r * Math.sin(a), F.rot, 3); s.punkt(x + r * Math.cos(a), r + r * Math.sin(a), F.rot, 7); s.text(`r = ${fmt(r)}`, x, r, F.text, 0, 30, 15, 'center');
      s.text(k > 0.999 ? `Eine Umdrehung: U = π · d ≈ ${fmt(2 * PI * r, 4)}` : `Abgerollt: ≈ ${fmt(x, 3)}`, mitte, s.feld.y[1], F.gelb, 0, 40, klein ? 19 : 28, 'center'); if (k > 0.999) s.text('Der Durchmesser passt gut dreimal in den Umfang.', mitte, s.feld.y[1], F.leise, 0, 66, klein ? 14 : 17, 'center');
    } else if (p.ansicht === 'sektoren') {
      const h = PI / n, sx = r * Math.sin(h), hy = r * Math.cos(h), kx = 0, ky = hoch ? 1.05 * r : 0, x0 = hoch ? -(n * sx) / 2 : 1.35 * r + (PI * r - n * sx) / 2, y0 = hoch ? -1.6 * r : -0.5 * r;
      s.kreis(kx, ky, r, undefined, F.linie, 2);
      for (let i = 0; i < n; i++) {
        const e = Math.max(0, Math.min(1, k * 1.6 - (0.6 * i) / n)), g = e * e * (3 - 2 * e), auf = i % 2 === 0, w0 = PI / 2 + h - (2 * i + 1) * h - h, zielX = x0 + (i + 1) * sx, zielY = auf ? y0 : y0 + hy; let zielW = auf ? PI / 2 : -PI / 2; while (zielW - w0 > PI) zielW -= 2 * PI; while (zielW - w0 < -PI) zielW += 2 * PI;
        s.vieleck(sektor(kx + (zielX - kx) * g, ky + (zielY - ky) * g, r, w0 + (zielW - w0) * g, h), auf ? `${F.gelb}d9` : `${F.blau}d9`, F.grund, n > 48 ? 0.6 : 1.3);
      }
      if (k > 0.98) { const xm = x0 + ((n + 1) * sx) / 2; s.strecke(x0 + sx / 2, y0 - 0.14 * r, x0 + (n + 0.5) * sx, y0 - 0.14 * r, F.gelb, 3); s.text('fast π · r', xm, y0 - 0.14 * r, F.gelb, 0, 22, 17, 'center'); s.text('r', x0, y0 + hy / 2, F.rot, -9, 5, 18, 'right'); s.strecke(x0, y0, x0, y0 + hy, F.rot, 3); }
      s.text(`A = π · r · r = ${vonPi(Number((r * r).toFixed(4)))} ≈ ${fmt(PI * r * r, 4)}`, mitte, s.feld.y[1], F.text, 0, 34, klein ? 18 : 26, 'center'); s.text(n < 20 ? 'Nimm mehr Stücke, dann wird es fast ein Rechteck.' : 'Je mehr Stücke, desto genauer ein Rechteck.', mitte, s.feld.y[1], F.leise, 0, 58, klein ? 14 : 16, 'center');
    } else {
      const [u, o] = schranken(n), ecke = (R: number, d = 0) => Array.from({ length: n }, (_, i): P => { const w = PI / 2 + ((i + d) * 2 * PI) / n; return [R * Math.cos(w), R * Math.sin(w)]; });
      s.vieleck(ecke(r / Math.cos(PI / n)), 'rgb(127 208 230 / 0.14)', F.blau, 2.6); s.kreis(0, 0, r, 'rgb(7 22 28 / 0.6)', F.text, 2.2); s.vieleck(ecke(r), 'rgb(245 185 74 / 0.3)', F.gelb, 2.6); s.strecke(0, 0, r, 0, F.rot, 2.5); s.text(`r = ${fmt(r)}`, r / 2, 0, F.rot, 0, -8, 15, 'center');
      s.text(`${fmt(Math.floor(u * 1e5) / 1e5, 6)} < π < ${fmt(Math.ceil(o * 1e5) / 1e5, 6)}`, 0, s.feld.y[1], F.text, 0, 36, klein ? 21 : 30, 'center');
    }
  };
  return <Ebene fest laeuft feld={feld} zeichne={zeichne} beschreibung={{ abrollen: 'Ein Rad rollt einmal ab und legt seinen Umfang auf die Gerade', sektoren: 'Kreisstücke werden zu einem fast rechteckigen Streifen gelegt', vielecke: `Kreis mit einem ${n}-Eck innen und einem ${n}-Eck außen` }[p.ansicht as string] ?? 'Kreis'}
    punkte={p.ansicht === 'abrollen' ? [{ id: 't', x: 2 * PI * r * p.t, y: r, farbe: F.gruen, r: 8 }] : []} onPunkt={(_, x) => setze({ t: Math.max(0, Math.min(1, Math.round((x / (2 * PI * r)) * 100) / 100)) })} />;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'ansicht', label: 'Ansicht', start: 'abrollen', optionen: [{ wert: 'abrollen', label: 'Umfang abrollen' }, { wert: 'sektoren', label: 'Fläche umlegen' }, { wert: 'vielecke', label: 'π einschließen' }] },
    { typ: 'regler', key: 'r', label: 'Radius r', min: 0.5, max: 3, schritt: 0.1, start: 1 },
    { typ: 'regler', key: 'n', label: 'Stücke', name: (p) => (p.ansicht === 'vielecke' ? 'Ecken' : 'Stücke'), min: 3, max: 96, schritt: 1, start: 12, wenn: (p) => p.ansicht !== 'abrollen' },
    { typ: 'regler', key: 't', label: 'Bewegung', name: (p) => (p.ansicht === 'abrollen' ? 'Abrollen' : 'Umlegen'), min: 0, max: 1, schritt: 0.01, start: 1, zeige: (v) => `${Math.round(v * 100)} %`, wenn: (p) => p.ansicht !== 'vielecke' },
  ],
  werte: (p) => {
    const { r, n } = p, u = { label: 'Umfang U = 2πr', wert: `${vonPi(2 * r)} ≈ ${fmt(2 * PI * r, 5)}` }, a = { label: 'Fläche A = πr²', wert: `${vonPi(Number((r * r).toFixed(4)))} ≈ ${fmt(PI * r * r, 5)}` };
    if (p.ansicht === 'abrollen') return [{ label: 'Durchmesser d', wert: fmt(2 * r) }, u, { label: 'U : d', wert: 'π ≈ 3,14159' }];
    if (p.ansicht === 'sektoren') return [a, { label: 'Breite des Streifens', wert: `≈ ${fmt(n * r * Math.sin(PI / n), 5)}` }, { label: 'Ziel: π · r', wert: `≈ ${fmt(PI * r, 5)}` }];
    const [i, o] = schranken(n); return [{ label: `Umfang ${n}-Eck innen`, wert: `≈ ${fmt(2 * r * i, 5)}` }, u, { label: `Umfang ${n}-Eck außen`, wert: `≈ ${fmt(2 * r * o, 5)}` }, { label: 'Lücke bei π', wert: `≈ ${fmt(o - i, 3)}` }];
  },
  modell: 'Das Bild wächst mit r mit, deshalb sieht der Kreis immer gleich groß aus. Der Streifen aus Kreisstücken wird erst im Grenzfall unendlich vieler Stücke ein Rechteck. Die Näherung mit Vielecken stammt von Archimedes, er kam bis zum 96-Eck.',
  hilfe: 'Ziehe das Rad oder den Regler. „Zurücksetzen“ spielt die Bewegung noch einmal ab.',
  Ansicht,
};
export default sim;
