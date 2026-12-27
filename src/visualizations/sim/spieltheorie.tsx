import { useMemo, useRef } from 'react';
import { EINS, NULL, br, type Bruch } from '../../mathe/bruch';
import { fmt } from '../../utils/format';
import { Canvas2D, F, kreis, schrift, type Ctx } from '../Canvas2D';
import type { Messwert, SimDefinition, SimProps } from '../types';
import { fuss, teil, useGriffe } from './binomial';
import { mitDezimal } from './lgs';

type M2 = [[number, number], [number, number]];
interface Spiel { name: string; wer: [string, string]; zeile: [string, string]; spalte: [string, string]; A: M2; B: M2; einheit: string }
export const SPIELE: Record<string, Spiel> = {
  gefangene: { name: 'Gefangenendilemma', wer: ['Anna', 'Ben'], zeile: ['schweigen', 'gestehen'], spalte: ['schweigen', 'gestehen'], A: [[-1, -10], [0, -5]], B: [[-1, 0], [-10, -5]], einheit: 'Jahre Haft als negative Zahl' },
  feigling: { name: 'Feiglingsspiel', wer: ['Anna', 'Ben'], zeile: ['ausweichen', 'geradeaus'], spalte: ['ausweichen', 'geradeaus'], A: [[0, -1], [1, -10]], B: [[0, 1], [-1, -10]], einheit: 'Nutzen in Punkten' },
  abstimmung: { name: 'Gemeinsamer Abend', wer: ['Anna', 'Ben'], zeile: ['Kino', 'Konzert'], spalte: ['Kino', 'Konzert'], A: [[3, 0], [0, 2]], B: [[2, 0], [0, 3]], einheit: 'Nutzen in Punkten' },
  elfmeter: { name: 'Elfmeter', wer: ['Schütze', 'Torwart'], zeile: ['links', 'rechts'], spalte: ['links', 'rechts'], A: [[58, 95], [93, 70]], B: [[42, 5], [7, 30]], einheit: 'Erfolg in Prozent' },
};
export interface Nash { /** Wahrscheinlichkeit für die erste Zeile und die erste Spalte */ x: Bruch; y: Bruch; art: 'rein' | 'gemischt' }
/** Alle reinen Gleichgewichte und das vollständig gemischte eines 2×2-Spiels. `entartet`: Ein Spieler ist bei einer reinen Wahl des anderen gleichgültig, dann kann es weitere Gleichgewichte geben. */
export function nash(A: M2, B: M2): { liste: Nash[]; entartet: boolean } {
  const liste: Nash[] = [], P = [EINS, NULL];
  for (const i of [0, 1]) for (const j of [0, 1]) if (A[i][j] >= A[1 - i][j] && B[i][j] >= B[i][1 - j]) liste.push({ x: P[i], y: P[j], art: 'rein' });
  // Gemischt: Jeder macht den anderen gleichgültig zwischen dessen beiden Möglichkeiten.
  const da = A[0][0] - A[0][1] - A[1][0] + A[1][1], db = B[0][0] - B[0][1] - B[1][0] + B[1][1];
  if (da && db) { const y = br(A[1][1] - A[0][1], da), x = br(B[1][1] - B[1][0], db), innen = (b: Bruch) => b.vergleiche(NULL) > 0 && b.vergleiche(EINS) < 0; if (innen(x) && innen(y)) liste.push({ x, y, art: 'gemischt' }); }
  return { liste, entartet: A[0][0] === A[1][0] || A[0][1] === A[1][1] || B[0][0] === B[0][1] || B[1][0] === B[1][1] };
}
export const erwartung = (M: M2, x: number, y: number) => x * (y * M[0][0] + (1 - y) * M[0][1]) + (1 - x) * (y * M[1][0] + (1 - y) * M[1][1]);
const spiel = (p: any) => SPIELE[p.spiel] ?? SPIELE.gefangene;
const minus = (v: number) => String(v).replace('-', '−');
/** Vorteil der ersten Wahl gegenüber der zweiten, je nach Mischung des anderen */
const vorteilZ = (A: M2, y: number) => y * (A[0][0] - A[1][0]) + (1 - y) * (A[0][1] - A[1][1]), vorteilS = (B: M2, x: number) => x * (B[0][0] - B[0][1]) + (1 - x) * (B[1][0] - B[1][1]);

function Ansicht({ p, setze }: SimProps) {
  const s = spiel(p), x = Number(p.x), y = Number(p.y), n = useMemo(() => nash(s.A, s.B), [s]), felder = useRef<{ x: number; y: number; w: number; h: number; i: number; j: number }[]>([]);
  const g = useGriffe((_, a, b) => { const r = (v: number) => Math.max(0, Math.min(1, Math.round(v * 100) / 100)); setze({ x: r(a), y: r(b) }); }, (a, b) => { const f = felder.current.find((q) => a > q.x && a < q.x + q.w && b > q.y && b < q.y + q.h); if (f) setze({ x: 1 - f.i, y: 1 - f.j }); });
  const zeichne = (ctx: Ctx, w: number, h: number) => {
    g.neu(); felder.current = []; const eng = w < 640, u = h - fuss(w), mw = eng ? w - 20 : w * 0.52 - 16, x0 = 10, lb = eng ? 88 : 106, cw = (mw - lb) / 2, oy = eng ? 62 : 104, ch = eng ? Math.min(60, u * 0.14) : Math.min(112, (u - oy - 50) / 2), px = eng ? 16 : 21;
    ctx.textAlign = 'left'; ctx.font = schrift(eng ? 15 : 17, 660); ctx.fillStyle = F.gelb; ctx.fillText(s.wer[0], x0 + 4, oy - 26 + (eng ? 0 : -6)); ctx.fillStyle = F.blau; ctx.textAlign = 'center'; ctx.fillText(s.wer[1], x0 + lb + cw, oy - (eng ? 32 : 40));
    ctx.font = schrift(eng ? 13.5 : 15, 600); s.spalte.forEach((t, j) => { ctx.fillStyle = F.blau; ctx.fillText(t, x0 + lb + (j + 0.5) * cw, oy - 10); }); ctx.textAlign = 'left'; s.zeile.forEach((t, i) => { ctx.fillStyle = F.gelb; ctx.fillText(t, x0 + 4, oy + (i + 0.5) * ch + 5); });
    for (const i of [0, 1]) for (const j of [0, 1]) {
      const X = x0 + lb + j * cw, Y = oy + i * ch, istN = n.liste.some((q) => q.art === 'rein' && q.x.wert() === 1 - i && q.y.wert() === 1 - j), wkt = (i ? 1 - x : x) * (j ? 1 - y : y); felder.current.push({ x: X, y: Y, w: cw, h: ch, i, j });
      ctx.fillStyle = `rgb(147 208 140 / ${0.05 + 0.35 * wkt})`; ctx.fillRect(X + 2, Y + 2, cw - 4, ch - 4); ctx.strokeStyle = istN ? F.gruen : F.linie; ctx.lineWidth = istN ? 4 : 1.5; ctx.strokeRect(X + 3, Y + 3, cw - 6, ch - 6);
      ctx.font = schrift(px, 700); ctx.textAlign = 'center'; const my = Y + ch / 2 + 7 - (istN && ch > 70 ? 6 : 0); ctx.fillStyle = F.leise; ctx.fillText('|', X + cw / 2, my);
      for (const [t, dx, f, best] of [[minus(s.A[i][j]), -cw * 0.24, F.gelb, s.A[i][j] >= s.A[1 - i][j]], [minus(s.B[i][j]), cw * 0.24, F.blau, s.B[i][j] >= s.B[i][1 - j]]] as [string, number, string, boolean][]) { ctx.fillStyle = f; ctx.fillText(t, X + cw / 2 + dx, my); if (best) { const b = ctx.measureText(t).width / 2 + 3; ctx.fillRect(X + cw / 2 + dx - b, my + 6, 2 * b, 3); } }
      if (istN && ch > 70) { ctx.font = schrift(13, 640); ctx.fillStyle = F.gruen; ctx.fillText('Nash-Gleichgewicht', X + cw / 2, Y + ch - 13); }
    }
    ctx.textAlign = 'left'; ctx.font = schrift(13.5); ctx.fillStyle = F.leise; const uy = oy + 2 * ch + (eng ? 19 : 24); ctx.fillText(eng ? 'Unterstrichen: beste Antwort. Grün: Nash.' : 'Unterstrichen: beste Antwort auf die Wahl des anderen', x0 + 4, uy);
    const d = eng ? { x: 60, y: uy + 28, w: w - 84, h: u - uy - 28 - 38 } : { x: w * 0.52 + 66, y: 44, w: w * 0.48 - 92, h: u - 44 - 46 }, q = Math.min(d.w, d.h), r = { x: d.x + (d.w - q) / 2, y: d.y, w: q, h: q };
    teil(ctx, r, { x: [0, 1], y: [0, 1] }, (t) => {
      ctx.strokeStyle = F.linie; ctx.lineWidth = 1.5; ctx.strokeRect(0, 0, t.w, t.h);
      ctx.font = schrift(13); ctx.fillStyle = F.leise; ctx.textAlign = 'center'; for (const v of [0, 0.5, 1]) { ctx.fillText(fmt(v), t.X(v), t.h + 21); ctx.textAlign = 'right'; ctx.fillText(fmt(v), -13, t.Y(v) + 5); ctx.textAlign = 'center'; }
      ctx.fillStyle = F.gelb; ctx.font = schrift(13.5, 600); ctx.fillText(`x: ${s.wer[0]} wählt „${s.zeile[0]}“`, t.w / 2, t.h + 37); ctx.save(); ctx.translate(-41, t.h / 2); ctx.rotate(-Math.PI / 2); ctx.fillStyle = F.blau; ctx.fillText(q < 190 ? `y: „${s.spalte[0]}“` : `y: ${s.wer[1]} wählt „${s.spalte[0]}“`, 0, 0); ctx.restore();
      // Beste Antworten: stückweise 0 oder 1, dazwischen ein Sprung bei Gleichgültigkeit
      const da = vorteilZ(s.A, 1) - vorteilZ(s.A, 0), db = vorteilS(s.B, 1) - vorteilS(s.B, 0), y0 = da ? -vorteilZ(s.A, 0) / da : -1, xs = db ? -vorteilS(s.B, 0) / db : -1;
      const bz = (v: number) => (vorteilZ(s.A, v) > 0 ? 1 : 0), bs = (v: number) => (vorteilS(s.B, v) > 0 ? 1 : 0);
      ctx.lineCap = 'butt'; t.zug(y0 > 0 && y0 < 1 ? [[bz(0), 0], [bz(0), y0], [bz(1), y0], [bz(1), 1]] : [[bz(0.5), 0], [bz(0.5), 1]], F.gelb, 5); t.zug(xs > 0 && xs < 1 ? [[0, bs(0)], [xs, bs(0)], [xs, bs(1)], [1, bs(1)]] : [[0, bs(0.5)], [1, bs(0.5)]], F.blau, 3);
      for (const e of n.liste) { const X = t.X(e.x.wert()), Y = t.Y(e.y.wert()); kreis(ctx, X, Y, 9, F.gruen); kreis(ctx, X, Y, 4.5, F.grund); }
      g.griff(t, 'm', x, y, F.text, 6);
    });
  };
  return <Canvas2D laeuft={false} zeichne={zeichne} onZeiger={g.onZeiger} beschreibung={`Auszahlungsmatrix für ${s.name} und Diagramm der besten Antworten. Gleichgewichte sind grün markiert.`} />;
}


const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'spiel', label: 'Spiel', start: 'gefangene', optionen: Object.entries(SPIELE).map(([wert, s]) => ({ wert, label: s.name })) },
    { typ: 'regler', key: 'x', label: 'x', min: 0, max: 1, schritt: 0.01, start: 0.5, name: (p) => `x: ${spiel(p).wer[0]} wählt „${spiel(p).zeile[0]}“` },
    { typ: 'regler', key: 'y', label: 'y', min: 0, max: 1, schritt: 0.01, start: 0.5, name: (p) => `y: ${spiel(p).wer[1]} wählt „${spiel(p).spalte[0]}“` },
  ],
  werte: (p) => {
    const s = spiel(p), x = Number(p.x), y = Number(p.y), n = nash(s.A, s.B), vz = vorteilZ(s.A, y), vs = vorteilS(s.B, x), m: Messwert[] = [], wahl = (v: number, a: [string, string]) => (Math.abs(v) < 1e-9 ? 'beides gleich gut' : a[v > 0 ? 0 : 1]);
    n.liste.forEach((e, i) => m.push({ label: `Gleichgewicht ${i + 1} (${e.art})`, wert: e.art === 'rein' ? `${s.zeile[e.x.istEins ? 0 : 1]} | ${s.spalte[e.y.istEins ? 0 : 1]}` : `x = ${mitDezimal(e.x, 3)}; y = ${mitDezimal(e.y, 3)}` }));
    if (n.entartet) m.push({ label: 'Hinweis', wert: 'weitere Gleichgewichte möglich' });
    return [...m, { label: `Erwartet für ${s.wer[0]}`, wert: fmt(erwartung(s.A, x, y), 4) }, { label: `Erwartet für ${s.wer[1]}`, wert: fmt(erwartung(s.B, x, y), 4) }, { label: `Beste Antwort ${s.wer[0]}`, wert: wahl(vz, s.zeile) }, { label: `Beste Antwort ${s.wer[1]}`, wert: wahl(vs, s.spalte) }];
  },
  modell: 'Beide entscheiden gleichzeitig, kennen die Auszahlungen und wollen nur ihren eigenen Erwartungswert vergrößern. Die Auszahlungen sind Beispielzahlen: Haftjahre als negative Zahlen, beim Elfmeter Prozent. Die Gleichgewichte werden daraus exakt berechnet.',
  hilfe: 'Ziehe den weißen Punkt im Diagramm oder klicke auf ein Feld der Tabelle. Gelbe und blaue Linie zeigen die besten Antworten, wo sie sich treffen, liegt ein Gleichgewicht.',
  Ansicht,
};
export default sim;
