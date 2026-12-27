import { useMemo } from 'react';
import { br, NULL } from '../../mathe/bruch';
import { fmt } from '../../utils/format';
import { Canvas2D, F, schrift, type Ctx } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';
import { fuss, teil, useGriffe, yAchse } from './binomial';
import { mitDezimal } from './lgs';

export interface HKnoten { g: number; /** Nummer des Zeichens, nur bei Blättern */ i?: number; l?: HKnoten; r?: HKnoten }
/** Huffman-Code: immer die zwei leichtesten Teilbäume zusammenfassen. Bei Gleichstand zuerst der ältere. */
export function huffman(gewichte: number[]): { wurzel: HKnoten; codes: string[] } {
  const liste: HKnoten[] = gewichte.map((g, i) => ({ g, i })), codes = gewichte.map(() => '');
  const leichtester = () => { let k = 0; liste.forEach((q, i) => { if (q.g < liste[k].g) k = i; }); return liste.splice(k, 1)[0]; };
  while (liste.length > 1) { const a = leichtester(), b = leichtester(); liste.push({ g: a.g + b.g, l: b, r: a }); }
  const lauf = (k: HKnoten, c: string) => { if (k.i !== undefined) codes[k.i] = c || '0'; else { lauf(k.l!, `${c}0`); lauf(k.r!, `${c}1`); } }; lauf(liste[0], ''); return { wurzel: liste[0], codes };
}
/** Entropie in Bit */
export const entropie = (p: number[]) => p.reduce((s, q) => s - (q > 0 ? q * Math.log2(q) : 0), 0) || 0;
const NAMEN = 'ABCD', FARBEN = [F.gelb, F.blau, F.gruen, F.violett];
const lies = (p: any) => { const w = [1, 2, 3, 4].map((i) => Number(p[`p${i}`])), s = w.reduce((a, b) => a + b, 0), q = w.map((v) => v / s), h = huffman(w); return { w, s, q, H: entropie(q), ...h, L: w.reduce((a, v, i) => a.plus(br(v * h.codes[i].length, s)), NULL), zweier: q.every((v) => Number.isInteger(Math.log2(v))) }; };

function Ansicht({ p, setze }: SimProps) {
  const e = useMemo(() => lies(p), [p.p1, p.p2, p.p3, p.p4]), { w, s, q, H, wurzel, codes, L } = e;
  const g = useGriffe((id, _x, y) => { const v = Math.max(1, Math.min(20, Math.round(y))); if (v !== w[+id]) setze({ [`p${+id + 1}`]: v }); });
  const zeichne = (ctx: Ctx, b: number, h: number) => {
    g.neu(); const u = h - fuss(b), eng = b < 590;
    if (p.ansicht === 'huffman') {
      const blaetter: HKnoten[] = [], sammle = (k: HKnoten) => { if (k.i !== undefined) blaetter.push(k); else { sammle(k.l!); sammle(k.r!); } }; sammle(wurzel);
      const tiefe = Math.max(...codes.map((c) => c.length)), oy = 42, uy = u - 92, X = (k: HKnoten): number => (k.i !== undefined ? ((blaetter.indexOf(k) + 0.5) * (b - 20)) / 4 + 10 : (X(k.l!) + X(k.r!)) / 2), Y = (d: number) => oy + ((uy - oy) * d) / tiefe;
      const male = (k: HKnoten, d: number) => {
        const x = X(k), y = Y(d);
        for (const [c, z] of [[k.l, '0'], [k.r, '1']] as [HKnoten | undefined, string][]) if (c) { const cx = X(c), cy = Y(d + 1); ctx.strokeStyle = F.leise; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(cx, cy); ctx.stroke(); male(c, d + 1); const mx = (x + cx) / 2, my = (y + cy) / 2; ctx.fillStyle = F.grund; ctx.beginPath(); ctx.arc(mx, my, 12, 0, 7); ctx.fill(); ctx.font = schrift(17, 720); ctx.textAlign = 'center'; ctx.fillStyle = z === '0' ? F.text : F.rot; ctx.fillText(z, mx, my + 6); }
        const f = k.i === undefined ? F.leise : FARBEN[k.i]; ctx.fillStyle = k.i === undefined ? F.flaeche : f; ctx.strokeStyle = f; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x - 23, y - 16, 46, 32, k.i === undefined ? 16 : 6); ctx.fill(); ctx.stroke(); ctx.font = schrift(16, 700); ctx.textAlign = 'center'; ctx.fillStyle = k.i === undefined ? F.text : F.grund; ctx.fillText(k.i === undefined ? String(k.g) : NAMEN[k.i], x, y + 6);
        if (k.i !== undefined) { ctx.fillStyle = f; ctx.font = schrift(19, 720); ctx.fillText(codes[k.i], x, y + 39); ctx.font = schrift(13); ctx.fillStyle = F.leise; ctx.fillText(`Gewicht ${k.g}`, x, y + 57); }
      };
      male(wurzel, 0); ctx.textAlign = 'left'; ctx.font = schrift(eng ? 15 : 17, 640); ctx.fillStyle = F.text; ctx.fillText(`Im Mittel ${L.istGanz ? L.text() : `${L.wert() === Number(L.wert().toPrecision(3)) ? '' : '≈ '}${fmt(L.wert())}`} Bit je Zeichen`, 14, u - 6); return;
    }
    teil(ctx, { x: 44, y: 42, w: b - 60, h: u - 42 - 156 }, { x: [-0.5, 3.5], y: [0, 21] }, (t) => {
      yAchse(t, 'Gewicht (Häufigkeit)'); const br2 = Math.min(110, t.ex * 0.62);
      w.forEach((v, i) => {
        const x = t.X(i); ctx.fillStyle = FARBEN[i]; ctx.globalAlpha = 0.75; ctx.fillRect(x - br2 / 2, t.Y(v), br2, t.h - t.Y(v)); ctx.globalAlpha = 1; g.griff(t, String(i), i, v, FARBEN[i], 6);
        ctx.textAlign = 'center'; ctx.font = schrift(18, 720); ctx.fillStyle = FARBEN[i]; ctx.fillText(NAMEN[i], x, t.h + 22); ctx.font = schrift(14, 600); ctx.fillStyle = F.text; ctx.fillText(`p = ${br(v, s).text()}`, x, t.h + 42);
        const I = -Math.log2(q[i]); ctx.font = schrift(13); ctx.fillStyle = F.leise; ctx.fillText(`${eng ? '' : 'Information '}${Number.isInteger(I) ? '' : '≈ '}${fmt(I)} Bit`, x, t.h + 60);
      });
      ctx.strokeStyle = F.leise; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, t.h); ctx.lineTo(t.w, t.h); ctx.stroke();
    });
    // Beiträge p·log₂(1/p) aneinandergelegt ergeben H, höchstens log₂ 4 = 2
    const y = u - 52, x0 = 16, breit = b - 32; ctx.textAlign = 'left'; ctx.font = schrift(eng ? 14 : 15, 640); ctx.fillStyle = F.text; ctx.fillText(`Entropie H ${e.zweier ? '=' : '≈'} ${fmt(H, 4)} Bit`, x0, y - 9);
    let x = x0; q.forEach((v, i) => { const l = ((-v * Math.log2(v)) / 2) * breit; ctx.fillStyle = FARBEN[i]; ctx.fillRect(x, y, l, 22); x += l; }); ctx.strokeStyle = F.leise; ctx.lineWidth = 1.5; ctx.strokeRect(x0, y, breit, 22);
    ctx.font = schrift(13); ctx.fillStyle = F.leise; ctx.fillText('0', x0, y + 39); ctx.textAlign = 'right'; ctx.fillText('höchstens 2 Bit', x0 + breit, y + 39);
  };
  return <Canvas2D laeuft={false} zeichne={zeichne} onZeiger={g.onZeiger} beschreibung={p.ansicht === 'huffman' ? `Huffman-Baum mit den Codewörtern ${codes.map((c, i) => `${NAMEN[i]} = ${c}`).join(', ')}` : `Säulen für vier Zeichen mit den Gewichten ${w.join(', ')} und der Entropie ${fmt(H)} Bit`} />;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'ansicht', label: 'Ansicht', start: 'verteilung', optionen: [{ wert: 'verteilung', label: 'Verteilung und Entropie' }, { wert: 'huffman', label: 'Huffman-Baum' }] },
    ...[8, 4, 2, 2].map((start, i) => ({ typ: 'regler' as const, key: `p${i + 1}`, label: `Gewicht von ${NAMEN[i]}`, min: 1, max: 20, schritt: 1, start })),
  ],
  werte: (p) => { const { H, L, codes, zweier } = lies(p), l = L.wert(); return [{ label: 'Entropie H', wert: `${zweier ? '=' : '≈'} ${fmt(H, 5)} Bit` }, { label: 'Mittlere Codelänge (Huffman)', wert: `${mitDezimal(L, 5)} Bit` }, { label: 'Abstand zur Entropie', wert: zweier ? '0 Bit' : `≈ ${fmt(l - H, 2)} Bit` }, { label: 'Fester Code zum Vergleich', wert: '2 Bit' }, { label: 'Codewörter', wert: codes.map((c, i) => `${NAMEN[i]} ${c}`).join(', ') }]; },
  modell: 'Annahme: Die Zeichen kommen unabhängig voneinander mit festen Wahrscheinlichkeiten. Die Entropie ist die untere Grenze für die mittlere Codelänge. Huffman erreicht sie genau, wenn alle Wahrscheinlichkeiten Potenzen von 1/2 sind. Bei gleichen Gewichten gibt es mehrere gleich gute Bäume.',
  hilfe: 'Ziehe in der Verteilung an den oberen Enden der Säulen. Gleiche Säulen ergeben die größte Entropie.',
  Ansicht,
};
export default sim;
