import { useRef } from 'react';
import { br, type Bruch } from '../../mathe/bruch';
import { fmt } from '../../utils/format';
import { Canvas2D, F, schrift, type Ctx } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';
import { fuss } from './binomial';

interface Zweig { name: string; farbe: string; p: number; text: string }
interface Blatt { i: number; j: number; p: number; rechnung: string; ergebnis: string; an: boolean }
interface Baum { stufe1: (Zweig & { zusatz: string })[]; stufe2: Zweig[][]; blaetter: Blatt[]; wurzel: string }
const prozent = (x: number, d = 3) => `${fmt(x * 100, d)} %`;
const genau = (x: number, d = 4) => (Math.abs(x * 100 - Number((x * 100).toPrecision(d))) < 1e-9 ? '' : '≈ ') + prozent(x, d);
const EREIGNIS: Record<string, (i: number, j: number) => boolean> = { keins: () => false, gleich: (i, j) => i === j, verschieden: (i, j) => i !== j, mindestens: (i, j) => i === 0 || j === 0 };

export function urne(rot: number, blau: number, zurueck: boolean, ereignis = 'keins'): Baum & { p: Bruch[][] } {
  const n = rot + blau, z = zurueck ? 0 : 1, farben = [F.rot, F.blau], namen = ['rot', 'blau'], an = EREIGNIS[ereignis] ?? EREIGNIS.keins, zahl = [rot, blau];
  const p = [0, 1].map((i) => [0, 1].map((j) => br(zahl[i], n).mal(br(zahl[j] - (i === j ? z : 0), n - z))));
  const zweiter = (i: number, j: number) => [zahl[j] - (i === j ? z : 0), n - z] as const;
  return {
    p, wurzel: `${rot} rot, ${blau} blau`,
    stufe1: [0, 1].map((i) => ({ name: namen[i], farbe: farben[i], p: zahl[i] / n, text: `${zahl[i]}/${n}`, zusatz: `dann ${zweiter(i, 0)[0]} rot, ${zweiter(i, 1)[0]} blau` })),
    stufe2: [0, 1].map((i) => [0, 1].map((j) => { const [a, b] = zweiter(i, j); return { name: namen[j], farbe: farben[j], p: a / b, text: `${a}/${b}` }; })),
    blaetter: [0, 1].flatMap((i) => [0, 1].map((j) => { const [a, b] = zweiter(i, j); return { i, j, p: p[i][j].wert(), rechnung: `${zahl[i]}/${n} · ${a}/${b}`, ergebnis: `= ${p[i][j].text()}`, an: an(i, j) }; })),
  };
}
/** Satz von Bayes für einen Test: Wahrscheinlichkeiten der vier Pfade und beide Vorhersagewerte */
export function test(basis: number, sens: number, spez: number) {
  const rp = basis * sens, fn = basis * (1 - sens), fp = (1 - basis) * (1 - spez), rn = (1 - basis) * spez;
  return { rp, fn, fp, rn, positiv: rp + fp, krankWennPositiv: rp / (rp + fp), gesundWennNegativ: rn / (rn + fn) };
}
function testBaum(p: any): Baum {
  const b = Number(p.basis), s = Number(p.sens), z = Number(p.spez), t = test(b, s, z), pf = [t.rp, t.fn, t.fp, t.rn], zw = (n: string, farbe: string, q: number): Zweig => ({ name: n, farbe, p: q, text: prozent(q, 4) });
  return {
    wurzel: 'alle Getesteten', stufe1: [{ ...zw('krank', F.rot, b), zusatz: '' }, { ...zw('gesund', F.gruen, 1 - b), zusatz: '' }],
    stufe2: [[zw('positiv', F.gelb, s), zw('negativ', F.blau, 1 - s)], [zw('positiv', F.gelb, 1 - z), zw('negativ', F.blau, z)]],
    blaetter: pf.map((q, k) => ({ i: k >> 1, j: k & 1, p: q, rechnung: ['krank erkannt', 'krank übersehen', 'falscher Alarm', 'gesund erkannt'][k], ergebnis: genau(q, 3), an: !(k & 1) })),
  };
}
const NAME: Record<string, string> = { gleich: 'gleiche Farbe', verschieden: 'verschiedene Farben', mindestens: 'mindestens eine rote' };
const summe = (p: any) => { const u = urne(p.rot, p.blau, p.zurueck, p.ereignis), w = u.blaetter.filter((b) => b.an && b.p > 0).map((b) => u.p[b.i][b.j]); return { teile: w, s: w.reduce((a, b) => a.plus(b), br(0)) }; };

function pille(ctx: Ctx, x: number, y: number, t: string, farbe: string) {
  ctx.font = schrift(14, 640); const b = ctx.measureText(t).width / 2 + 11; ctx.fillStyle = F.grund; ctx.strokeStyle = farbe; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(x - b, y - 14, 2 * b, 28, 14); ctx.fill(); ctx.stroke();
  ctx.fillStyle = farbe; ctx.textAlign = 'center'; ctx.fillText(t, x, y + 5);
}

function Ansicht({ p, setze }: SimProps) {
  const istTest = p.modus === 'test', baum = istTest ? testBaum(p) : urne(p.rot, p.blau, p.zurueck, p.ereignis), orte = useRef<{ x: number; y: number; k: number }[]>([]);
  const zeichne = (ctx: Ctx, w: number, h: number) => {
    const eng = w < 590, x0 = eng ? 20 : 54, x1 = w * (eng ? 0.36 : 0.34), x2 = w * (eng ? 0.655 : 0.64), xt = x2 + (eng ? 40 : 52), o = eng ? 92 : 84, u = h - fuss(w) - (eng ? 32 : 26), Y2 = [0, 1, 2, 3].map((k) => o + ((u - o) * k) / 3), Y1 = [(Y2[0] + Y2[1]) / 2, (Y2[2] + Y2[3]) / 2], y0 = (Y1[0] + Y1[1]) / 2;
    const ast = (xa: number, ya: number, xb: number, yb: number, z: Zweig, an: boolean, rand: number) => {
      ctx.strokeStyle = an ? F.gelb : '#5f8f9c'; ctx.globalAlpha = z.p === 0 ? 0.35 : 1; ctx.lineWidth = 1.5 + 9 * z.p; ctx.setLineDash(z.p === 0 ? [4, 6] : []); ctx.beginPath(); ctx.moveTo(xa, ya); ctx.lineTo(xb, yb); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      const mx = xa + (xb - rand - xa) * 0.5, my = ya + (yb - ya) * ((mx - xa) / (xb - xa)), auf = yb < ya; ctx.font = schrift(eng ? 14 : 15, 640); ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgb(7 22 28 / 0.92)'; const ty = my + (auf ? -11 : 21); ctx.strokeText(z.text, mx, ty); ctx.fillStyle = F.text; ctx.fillText(z.text, mx, ty);
    };
    orte.current = [];
    const anI = (i: number) => baum.blaetter.some((b) => b.i === i && b.an && b.p > 0);
    baum.stufe1.forEach((z, i) => ast(x0, y0, x1, Y1[i], z, anI(i), 26));
    baum.blaetter.forEach((b, k) => ast(x1, Y1[b.i], x2, Y2[k], baum.stufe2[b.i][b.j], b.an && b.p > 0, 26));
    ctx.beginPath(); ctx.arc(x0, y0, 8, 0, 7); ctx.fillStyle = F.text; ctx.fill();
    ctx.font = schrift(13); ctx.fillStyle = F.leise; ctx.textAlign = 'left';
    ctx.fillText(baum.wurzel, x0 + (eng ? 18 : 30), y0 + 5);
    baum.stufe1.forEach((z, i) => { pille(ctx, x1, Y1[i], z.name, z.farbe); if (z.zusatz) { ctx.font = schrift(13); ctx.fillStyle = F.leise; ctx.textAlign = 'center'; if (eng) z.zusatz.split(', ').forEach((t, q) => ctx.fillText(t, x1 - 22, Y1[i] + (i ? 32 : -38) + 16 * q)); else ctx.fillText(z.zusatz, x1 - 34, Y1[i] + (i ? 33 : -24)); } });
    baum.blaetter.forEach((b, k) => {
      const z = baum.stufe2[b.i][b.j]; pille(ctx, x2, Y2[k], z.name, z.farbe); orte.current.push({ x: x2, y: Y2[k], k });
      ctx.textAlign = 'left'; ctx.fillStyle = F.leise; ctx.font = schrift(eng ? 13 : 14); const worte = eng && istTest ? b.rechnung.split(' ') : [b.rechnung]; worte.forEach((t, q) => ctx.fillText(t, xt, Y2[k] - 4 - 16 * (worte.length - 1 - q)));
      ctx.fillStyle = b.an ? F.gelb : F.text; ctx.font = schrift(16, 660); ctx.fillText(b.ergebnis, xt, Y2[k] + 16);
    });
    ctx.textAlign = 'left'; const zeile = (t: string, y: number, farbe: string, px: number) => { ctx.font = schrift(px, 640); ctx.fillStyle = farbe; ctx.fillText(t, 14, y); };
    if (istTest) { const t = test(p.basis, p.sens, p.spez); zeile(`Von allen positiven Tests stammen ${genau(t.krankWennPositiv, 3)}`, 26, F.gelb, eng ? 14 : 17); zeile('von Kranken.', eng ? 44 : 48, F.gelb, eng ? 14 : 17); }
    else if (NAME[p.ereignis]) { const { teile, s } = summe(p); const t = `= ${teile.map((b) => b.text()).join(' + ')}${teile.length > 1 ? ` = ${s.text()}` : ''}`; zeile(`P(${NAME[p.ereignis]})`, 26, F.gelb, 16); zeile(teile.length ? t : '= 0', 47, F.gelb, 16); }
    else zeile(eng ? 'Längs des Pfades multiplizieren.' : 'Längs eines Pfades wird multipliziert, verschiedene Pfade werden addiert.', 26, F.leise, 15);
  };
  return <Canvas2D laeuft={false} zeichne={zeichne} beschreibung={istTest ? 'Baumdiagramm: krank oder gesund, danach Test positiv oder negativ' : 'Baumdiagramm für zwei Züge aus einer Urne mit roten und blauen Kugeln'}
    onZeiger={(art, x, y) => { if (art !== 'down' || istTest) return; const b = orte.current.find((q) => Math.abs(q.y - y) < 30 && x > q.x - 40); if (b) setze({ ereignis: b.k === 0 || b.k === 3 ? 'gleich' : 'verschieden' }); }} />;
}

const u = (p: any) => p.modus !== 'test', t = (p: any) => p.modus === 'test', pz = (v: number) => prozent(v, 4);
const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'modus', label: 'Situation', start: 'urne', optionen: [{ wert: 'urne', label: 'Zweimal ziehen aus der Urne' }, { wert: 'test', label: 'Medizinischer Test' }] },
    { typ: 'regler', key: 'rot', label: 'Rote Kugeln', min: 1, max: 10, schritt: 1, start: 3, wenn: u },
    { typ: 'regler', key: 'blau', label: 'Blaue Kugeln', min: 1, max: 10, schritt: 1, start: 2, wenn: u },
    { typ: 'schalter', key: 'zurueck', label: 'Mit Zurücklegen', start: true, wenn: u },
    { typ: 'auswahl', key: 'ereignis', label: 'Ereignis markieren', start: 'keins', wenn: u, optionen: [{ wert: 'keins', label: 'Keines' }, { wert: 'gleich', label: 'Gleiche Farbe' }, { wert: 'verschieden', label: 'Verschiedene Farben' }, { wert: 'mindestens', label: 'Mindestens eine rote' }] },
    { typ: 'regler', key: 'basis', label: 'Anteil der Kranken', min: 0.001, max: 0.5, log: true, start: 0.01, zeige: (v) => prozent(v), wenn: t },
    { typ: 'regler', key: 'sens', label: 'Kranke werden erkannt (Sensitivität)', min: 0.5, max: 1, schritt: 0.005, start: 0.95, zeige: pz, wenn: t },
    { typ: 'regler', key: 'spez', label: 'Gesunde werden erkannt (Spezifität)', min: 0.5, max: 1, schritt: 0.005, start: 0.9, zeige: pz, wenn: t },
  ],
  werte: (p) => {
    if (t(p)) { const e = test(p.basis, p.sens, p.spez); return [{ label: 'P(positiv)', wert: genau(e.positiv) }, { label: 'P(krank | positiv)', wert: genau(e.krankWennPositiv) }, { label: 'P(gesund | negativ)', wert: genau(e.gesundWennNegativ, 6) }, { label: 'Von 10 000 Personen: krank und positiv', wert: fmt(e.rp * 1e4, 5) }, { label: 'gesund und positiv', wert: fmt(e.fp * 1e4, 5) }]; }
    const { p: q } = urne(p.rot, p.blau, p.zurueck), s = (b: Bruch) => { const v = b.wert(); return `${b.text()}${b.istGanz ? '' : ` ${Math.abs(v - Number(v.toPrecision(3))) < 1e-12 ? '=' : '≈'} ${fmt(v)}`}`; }, r2 = q[0][0].durch(q[0][0].plus(q[0][1]));
    return [{ label: 'P(gleiche Farbe)', wert: s(q[0][0].plus(q[1][1])) }, { label: 'P(verschiedene Farben)', wert: s(q[0][1].plus(q[1][0])) }, { label: 'P(mindestens eine rote)', wert: s(br(1).minus(q[1][1])) }, { label: 'P(2. rot)', wert: s(q[0][0].plus(q[1][0])) }, { label: 'P(2. rot | 1. rot)', wert: s(r2) }, { label: 'Züge', wert: r2.gleich(q[0][0].plus(q[1][0])) ? 'unabhängig' : 'abhängig' }];
  },
  modell: 'Jede Kugel wird mit der gleichen Wahrscheinlichkeit gezogen. Die Breite der Äste zeigt die Wahrscheinlichkeit. Beim Test sind die Werte Beispiele und keine Angaben zu einem bestimmten Verfahren.',
  hilfe: 'Im Urnenbild markiert ein Klick auf einen Pfad rechts alle Pfade mit gleichen oder verschiedenen Farben.',
  Ansicht,
};
export default sim;
