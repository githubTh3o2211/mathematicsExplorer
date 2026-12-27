import { useMemo, useRef } from 'react';
import { Canvas2D, F, schrift, type Ctx } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';
import { fuss } from './binomial';

type Op = '&' | '|' | '\\' | '^';
export type Menge = { t: 'm'; i: number } | { t: '!'; a: Menge } | { t: Op; a: Menge; b: Menge };
const ZEICHEN: Record<Op, string> = { '&': '∩', '|': '∪', '\\': '∖', '^': '△' }, NAMEN = 'ABC';
const zeige = (z: string) => ZEICHEN[z as Op] ?? (z === '!' ? 'Komplement' : z);

/** Liest einen Mengenausdruck. ! bindet am stärksten, dann &, danach | \ ^ von links nach rechts. */
export function liesMenge(q: string): Menge {
  if (q.length > 160) throw new Error('Der Ausdruck ist zu lang, höchstens 160 Zeichen.');
  const t = [...q.replace(/∩/g, '&').replace(/∪/g, '|').replace(/[∖−-]/g, '\\').replace(/△/g, '^').replace(/¬/g, '!').replace(/\s/g, '')].map((c) => c.toUpperCase());
  const falsch = t.find((c) => !/[ABC!&|\\^()]/.test(c)); if (falsch) throw new Error(/[A-Z]/.test(falsch) ? `Es gibt nur die Mengen A, B und C, nicht ${falsch}.` : `Das Zeichen „${falsch}“ verstehe ich nicht.`);
  let i = 0;
  const atom = (): Menge => {
    const z = t[i++];
    if (z === undefined) throw new Error(i > 1 ? `Nach „${zeige(t[i - 2])}“ fehlt noch eine Menge.` : 'Hier fehlt noch ein Ausdruck.');
    if (z === '!') return { t: '!', a: atom() };
    if (z === '(') { const a = summe(); if (t[i] !== ')') throw new Error(t[i] ? `Vor „${zeige(t[i])}“ fehlt ein Rechenzeichen.` : 'Eine Klammer ist nicht geschlossen.'); i++; return a; }
    if (NAMEN.includes(z)) return { t: 'm', i: NAMEN.indexOf(z) };
    throw new Error(z === ')' && t[i - 2] === '(' ? 'Die Klammer ist leer.' : `Vor „${zeige(z)}“ fehlt eine Menge.`);
  };
  const schnitt = (): Menge => { let a = atom(); while (t[i] === '&') { i++; a = { t: '&', a, b: atom() }; } return a; };
  const summe = (): Menge => { let a = schnitt(); while (t[i] === '|' || t[i] === '\\' || t[i] === '^') { const o = t[i++] as Op; a = { t: o, a, b: schnitt() }; } return a; };
  const m = summe(); if (i < t.length) throw new Error(t[i] === ')' ? 'Eine schließende Klammer ist zu viel.' : `Vor „${zeige(t[i])}“ fehlt ein Rechenzeichen.`);
  return m;
}
/** Gebiete als Bitmaske: Gebiet g (Bit i gesetzt heißt: liegt in Menge i) gehört dazu, wenn Bit g der Maske gesetzt ist */
export function maske(m: Menge, k: number): number {
  const alle = 2 ** 2 ** k - 1, f = (x: Menge): number => {
    if (x.t === 'm') { let r = 0; for (let g = 0; g < 2 ** k; g++) if ((g >> x.i) & 1) r |= 1 << g; return r; }
    if (x.t === '!') return alle & ~f(x.a);
    const a = f(x.a), b = f(x.b); return x.t === '&' ? a & b : x.t === '|' ? a | b : x.t === '^' ? a ^ b : a & ~b;
  };
  return f(m);
}
const brauchtC = (m: Menge): boolean => (m.t === 'm' ? m.i === 2 : m.t === '!' ? brauchtC(m.a) : brauchtC(m.a) || brauchtC(m.b));
const tabellen = new Map<number, Map<number, string>>();
/** Kürzester Ausdruck für eine Auswahl von Gebieten, gesucht nach wachsender Zahl von Rechenzeichen */
export function kuerzester(ziel: number, k: number): string {
  let tab = tabellen.get(k);
  if (!tab) {
    tab = new Map(); const stufen: [number, string][][] = [[]], alle = 2 ** 2 ** k - 1, neu = (r: number, s: string, st: [number, string][]) => { if (!tab!.has(r)) { tab!.set(r, s); st.push([r, s]); } }, kl = (s: string) => (s.length > 2 ? `(${s})` : s);
    for (let i = 0; i < k; i++) neu(maske({ t: 'm', i }, k), NAMEN[i], stufen[0]);
    for (let c = 1; tab.size <= alle && c < 14; c++) {
      const st: [number, string][] = []; stufen.push(st);
      for (let i = 0; i < c; i++) for (const [a, s] of stufen[i]) for (const [b, u] of stufen[c - 1 - i]) { neu(a & b, `${kl(s)} & ${kl(u)}`, st); neu(a | b, `${kl(s)} | ${kl(u)}`, st); neu(a & ~b, `${kl(s)} \\ ${kl(u)}`, st); }
      for (const [a, s] of stufen[c - 1]) neu(alle & ~a, `!${kl(s)}`, st);
    }
    tabellen.set(k, tab);
  }
  return tab.get(ziel) ?? 'A';
}
export const schoen = (m: Menge, oben = true): string => { if (m.t === 'm') return NAMEN[m.i]; if (m.t === '!') return m.a.t === 'm' ? `${NAMEN[m.a.i]}ᶜ` : `${schoen(m.a, false)}ᶜ`; const s = `${schoen(m.a, m.a.t === '&' && m.t === '&')} ${ZEICHEN[m.t]} ${schoen(m.b, false)}`; return oben ? s : `(${s})`; };

/** Beispielelemente je Gebiet, damit das Ergebnis auch als Zahlenmenge lesbar ist */
const ELEMENTE: Record<number, number[][]> = { 2: [[9, 10], [1, 2, 3], [6, 7, 8], [4, 5]], 3: [[11, 12], [1, 2], [3, 4], [7], [5, 6], [8], [9], [10]] };
const KREISE: Record<number, [number, number][]> = { 2: [[-0.56, 0], [0.56, 0]], 3: [[-0.55, -0.32], [0.55, -0.32], [0, 0.63]] };
const ORTE: Record<number, [number, number][]> = { 2: [[0, 0], [-1.05, 0], [1.05, 0], [0, 0]], 3: [[0, 0], [-0.95, -0.55], [0.95, -0.55], [0, -0.68], [0, 1.12], [-0.58, 0.33], [0.58, 0.33], [0, 0]] };

const lies = (p: any) => { let m: Menge | null = null; try { m = liesMenge(String(p.ausdruck)); } catch { /* Meldung steht am Eingabefeld */ } return { m, k: m && brauchtC(m) ? 3 : Number(p.mengen) === 3 ? 3 : 2 }; };
const elemente = (g: number, k: number) => ELEMENTE[k].flatMap((e, i) => ((g >> i) & 1 ? e : [])).sort((a, b) => a - b);
const mengeText = (e: number[]) => (e.length ? `{${e.join('; ')}}` : '{ } (leer)');

function Ansicht({ p, setze }: SimProps) {
  const { m, k } = useMemo(() => lies(p), [p.ausdruck, p.mengen]), g = m ? maske(m, k) : 0, lage = useRef<{ x: number; y: number; r: number; box: [number, number, number, number] } | null>(null);
  const zeichne = (ctx: Ctx, w: number, h: number) => {
    const o = 50, u = h - fuss(w), bh = u - o - 6, bw = w - 24, [hx, hy] = k === 2 ? [1.72, 1.2] : [1.78, 1.82], r = Math.min(bw / 2 / hx, bh / 2 / hy), cx = w / 2, cy = o + bh / 2 + (k === 3 ? -0.14 * r : 0), box: [number, number, number, number] = [Math.max(12, cx - 2.35 * r), o, Math.min(bw, 4.7 * r), bh], K = KREISE[k].map(([x, y]) => [cx + x * r, cy + y * r]);
    lage.current = { x: cx, y: cy, r, box };
    for (let i = 0; i < 2 ** k; i++) if ((g >> i) & 1) {
      ctx.save();
      K.forEach(([x, y], j) => { ctx.beginPath(); if (!((i >> j) & 1)) ctx.rect(...box); ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.clip('evenodd'); });
      ctx.beginPath(); ctx.rect(...box); ctx.fillStyle = 'rgb(245 185 74 / 0.62)'; ctx.fill(); ctx.restore();
    }
    ctx.strokeStyle = F.leise; ctx.lineWidth = 2; ctx.strokeRect(...box);
    const farben = [F.blau, F.rot, F.gruen];
    K.forEach(([x, y], j) => { ctx.strokeStyle = farben[j]; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); });
    ctx.textAlign = 'center'; const saum = (t: string, x: number, y: number, farbe: string, px: number, dick = 700) => { ctx.font = schrift(px, dick); ctx.lineWidth = 5; ctx.strokeStyle = 'rgb(7 22 28 / 0.9)'; ctx.strokeText(t, x, y); ctx.fillStyle = farbe; ctx.fillText(t, x, y); };
    const nam: [number, number][] = k === 2 ? [[-1.12, -0.62], [1.12, -0.62]] : [[-1.02, -1.02], [1.02, -1.02], [0.6, 1.28]];
    nam.forEach(([x, y], j) => saum(NAMEN[j], cx + x * r, cy + y * r + 8, farben[j], 24));
    ELEMENTE[k].forEach((e, i) => { const [x, y] = ORTE[k][i]; if (!i) e.forEach((v, j) => saum(String(v), box[0] + box[2] - 22 - 30 * j, box[1] + box[3] - 14, F.text, 16, 560)); else e.forEach((v, j) => saum(String(v), cx + x * r + (j - (e.length - 1) / 2) * 26, cy + y * r + 6, F.text, 16, 560)); });
    ctx.textAlign = 'left'; ctx.font = schrift(14); ctx.fillStyle = F.leise; ctx.fillText('G', box[0] + 9, box[1] + 20);
    ctx.font = schrift(21, 660); ctx.fillStyle = m ? F.gelb : F.leise; const t = m ? schoen(m) : 'Ausdruck noch nicht vollständig', tb = ctx.measureText(t).width; if (tb > w - 28) ctx.font = schrift(Math.max(13, (21 * (w - 28)) / tb), 660); ctx.fillText(t, 14, 34);
  };
  return <Canvas2D laeuft={false} zeichne={zeichne} beschreibung={`Venn-Diagramm mit ${k} Mengen. Gefärbt ist ${m ? schoen(m) : 'nichts'}: ${mengeText(elemente(g, k))}`}
    onZeiger={(art, x, y) => {
      const l = lage.current; if (art !== 'down' || !l || x < l.box[0] || x > l.box[0] + l.box[2] || y < l.box[1] || y > l.box[1] + l.box[3]) return;
      const i = KREISE[k].reduce((s, [a, b], j) => s | (Math.hypot(x - l.x - a * l.r, y - l.y - b * l.r) < l.r ? 1 << j : 0), 0); setze({ ausdruck: kuerzester(g ^ (1 << i), k), mengen: String(k) });
    }} />;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'eingabe', key: 'ausdruck', label: 'Mengenausdruck', start: 'A & B', hinweis: '& Schnitt, | Vereinigung, \\ Differenz, ! Komplement', pruefe: (s) => { try { liesMenge(s); return null; } catch (e) { return (e as Error).message; } }, vorschlaege: ['A & B', 'A | B', 'A \\ B', '!A', '!(A | B)', '(A \\ B) | (B \\ A)', 'A & (B | C)'] },
    { typ: 'auswahl', key: 'mengen', label: 'Anzahl der Mengen', start: '2', optionen: [{ wert: '2', label: 'Zwei Mengen A, B' }, { wert: '3', label: 'Drei Mengen A, B, C' }] },
  ],
  werte: (p) => { const { m, k } = lies(p); if (!m) return []; const g = maske(m, k), alle = 2 ** 2 ** k - 1, e = elemente(g, k), kz = kuerzester(g, k); return [{ label: 'Ergebnis', wert: mengeText(e) }, { label: 'Anzahl der Elemente', wert: String(e.length) }, { label: 'Komplement', wert: mengeText(elemente(alle & ~g, k)) }, { label: 'Kurze Schreibweise', wert: schoen(liesMenge(kz)) }, ...[...Array(k)].map((_, i) => ({ label: NAMEN[i], wert: mengeText(elemente(maske({ t: 'm', i }, k), k)) }))]; },
  modell: 'Das Bild zeigt alle möglichen Gebiete, die Flächen sagen nichts über die Größe der Mengen. Die Zahlen sind Beispielelemente der Grundmenge G. Ohne Klammern bindet das Komplement am stärksten, dann ∩, danach wird von links gerechnet.',
  hilfe: 'Klicke auf ein Gebiet: Es wird ein- oder ausgeschaltet, und du siehst einen passenden Ausdruck dazu.',
  Ansicht,
};
export default sim;
