import { useMemo, useRef } from 'react';
import { mod } from '../../mathe/zahlen';
import { Canvas2D, F, pfeil, schrift, type Ctx } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';
import { fuss } from './binomial';

export interface Gruppe { namen: string[]; /** tafel[x][y] = x∘y, zuerst y, dann x */ tafel: number[][]; ecken: number; /** Ecke k wandert unter x nach wirkung[x][k] */ wirkung: number[][]; rechteck: boolean }
const tief = (n: number) => String(n).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[+d]);
export function gruppe(art: string, n: number): Gruppe {
  const reihe = (k: number) => Array.from({ length: k }, (_, i) => i);
  if (art === 'klein') return { namen: ['e', 'a', 'b', 'c'], tafel: reihe(4).map((x) => reihe(4).map((y) => x ^ y)), ecken: 4, rechteck: true, wirkung: [[0, 1, 2, 3], [1, 0, 3, 2], [3, 2, 1, 0], [2, 3, 0, 1]] };
  const eck = n === 2; // Ein Zweieck gibt es nicht, darum bei n = 2 die Symmetrien eines Rechtecks
  if (art === 'dieder') {
    // 0 … n−1: Drehungen rᵢ, n … 2n−1: Spiegelungen sᵢ = rᵢ∘s₀
    const N = 2 * n, mal = (x: number, y: number) => { const i = x % n, j = y % n; return x < n ? (y < n ? mod(i + j, n) : n + mod(i + j, n)) : y < n ? n + mod(i - j, n) : mod(i - j, n); };
    return { namen: reihe(N).map((x) => (x === 0 ? 'e' : x < n ? `r${tief(x)}` : `s${tief(x - n)}`)), tafel: reihe(N).map((x) => reihe(N).map((y) => mal(x, y))), ecken: eck ? 4 : n, rechteck: eck, wirkung: eck ? [[0, 1, 2, 3], [2, 3, 0, 1], [1, 0, 3, 2], [3, 2, 1, 0]] : reihe(N).map((x) => reihe(n).map((k) => (x < n ? mod(k + x, n) : mod(x - n - k, n)))) };
  }
  return { namen: reihe(n).map(String), tafel: reihe(n).map((x) => reihe(n).map((y) => mod(x + y, n))), ecken: eck ? 4 : n, rechteck: eck, wirkung: eck ? [[0, 1, 2, 3], [2, 3, 0, 1]] : reihe(n).map((x) => reihe(n).map((k) => mod(k + x, n))) };
}
/** Alle Untergruppen als sortierte Elementlisten. Für diese Gruppen genügen je zwei Erzeuger. */
export function untergruppen(t: number[][]): number[][] {
  const n = t.length, m = new Map<string, number[]>();
  for (let a = 0; a < n; a++) for (let b = a; b < n; b++) { const h = new Set([0, a, b]); for (let vor = 0; vor !== h.size;) { vor = h.size; for (const x of [...h]) for (const y of [...h]) h.add(t[x][y]); } const l = [...h].sort((x, y) => x - y); m.set(l.join(), l); }
  return [...m.values()].sort((a, b) => a.length - b.length || a.findIndex((v, i) => v !== b[i]) && a[a.findIndex((v, i) => v !== b[i])] - b[a.findIndex((v, i) => v !== b[i])]);
}
/** Linksnebenklassen xH, die erste ist H selbst */
export function nebenklassen(t: number[][], h: number[]): number[][] { const weg = new Set<number>(), aus: number[][] = []; t.forEach((_, x) => { if (weg.has(x)) return; const k = h.map((y) => t[x][y]).sort((a, b) => a - b); k.forEach((v) => weg.add(v)); aus.push(k); }); return aus; }
export const istNormal = (t: number[][], h: number[]) => t.every((_, x) => { const l = new Set(h.map((y) => t[x][y])); return h.every((y) => l.has(t[y][x])); });
const ordnung = (t: number[][], x: number) => { let k = 1, y = x; while (y !== 0) { y = t[y][x]; k++; } return k; };

const lies = (p: any) => {
  const g = gruppe(p.gruppe, Number(p.n)), N = g.namen.length, us = untergruppen(g.tafel), h = us[Math.min(us.length - 1, Math.max(0, Number(p.untergruppe) - 1))], nk = nebenklassen(g.tafel, h);
  return { g, N, us, h, nk, x: Math.min(N - 1, Number(p.links)), y: Math.min(N - 1, Number(p.rechts)) };
};
const mengeT = (g: Gruppe, m: number[]) => `{${m.map((i) => g.namen[i]).join('; ')}}`;

function Ansicht({ p, setze }: SimProps) {
  const { g, N, nk, x, y } = useMemo(() => lies(p), [p.gruppe, p.n, p.untergruppe, p.links, p.rechts]), neben = p.faerbe === 'nebenklassen', lage = useRef({ x: 0, y: 0, c: 1, ord: [] as number[] });
  const klasse = (i: number) => nk.findIndex((k) => k.includes(i)), farbe = (i: number) => (neben ? `hsl(${mod(42 + (klasse(i) * 360) / nk.length, 360)} 52% 34%)` : `hsl(${mod(42 + (i * 360) / N, 360)} 48% 33%)`);
  const zeichne = (ctx: Ctx, w: number, h: number) => {
    const eng = w < 640, u = h - fuss(w), S = eng ? Math.min(w - 24, u - 158) : Math.min(u - 20, w * 0.56), c = S / (N + 1), ox = eng ? (w - S) / 2 : 18, oy = 12, ord = neben ? nk.flat() : g.namen.map((_, i) => i), px = Math.max(13, Math.min(21, c * 0.46)); lage.current = { x: ox, y: oy, c, ord };
    const zelle = (i: number, j: number, t: string, f: string | null, dick = false, tf: string = F.text) => { const X = ox + j * c, Y = oy + i * c; if (f) { ctx.fillStyle = f; ctx.fillRect(X + 0.6, Y + 0.6, c - 1.2, c - 1.2); } ctx.font = schrift(px, dick ? 720 : 540); ctx.fillStyle = tf; ctx.textAlign = 'center'; ctx.fillText(t, X + c / 2, Y + c / 2 + px * 0.36); };
    zelle(0, 0, '∘', null, true, F.leise);
    ord.forEach((a, i) => { zelle(i + 1, 0, g.namen[a], farbe(a), true, a === x ? F.gelb : F.text); zelle(0, i + 1, g.namen[a], farbe(a), true, a === y ? F.blau : F.text); ord.forEach((b, j) => zelle(i + 1, j + 1, g.namen[g.tafel[a][b]], farbe(g.tafel[a][b]))); });
    const zi = ord.indexOf(x) + 1, sj = ord.indexOf(y) + 1; ctx.lineWidth = 2; ctx.strokeStyle = F.gelb; ctx.strokeRect(ox + 1, oy + zi * c + 1, S - 2, c - 2); ctx.strokeStyle = F.blau; ctx.strokeRect(ox + sj * c + 1, oy + 1, c - 2, S - 2); ctx.strokeStyle = F.text; ctx.lineWidth = 3.5; ctx.strokeRect(ox + sj * c, oy + zi * c, c, c);
    ctx.strokeStyle = F.leise; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ox + c, oy); ctx.lineTo(ox + c, oy + S); ctx.moveTo(ox, oy + c); ctx.lineTo(ox + S, oy + c); ctx.stroke();
    // Drei Bilder: Ausgangslage, nach y, nach x∘y
    const xy = g.tafel[x][y], bilder: [string, number, string][] = [['Start', 0, F.leise], [`nach ${g.namen[y]}`, y, F.blau], [`nach ${g.namen[x]}∘${g.namen[y]} = ${g.namen[xy]}`, xy, F.text]], rx = eng ? 0 : ox + S + 16, rw = w - rx - (eng ? 0 : 12), ry = eng ? oy + S + 12 : 12, rh = (eng ? u + 6 : h - 12) - ry;
    bilder.forEach(([t, e, f], i) => {
      const bw = eng ? rw / 3 : rw, bh = eng ? rh : rh / 3, cx = eng ? rx + bw * (i + 0.5) : rx + bw * 0.5, cy = ry + (eng ? 0 : i * bh) + bh / 2 + 9, r = Math.min(bw / 2 - 20, bh / 2 - 30, 78);
      const ort = (k: number, q = r): [number, number] => { if (g.rechteck) { const s = q / r; return [cx + (k === 0 || k === 3 ? -1 : 1) * r * 0.95 * s, cy + (k < 2 ? -1 : 1) * r * 0.62 * s]; } const a = Math.PI / 2 + (2 * Math.PI * k) / g.ecken; return [cx + q * Math.cos(a), cy - q * Math.sin(a)]; };
      ctx.beginPath(); for (let k = 0; k < g.ecken; k++) ctx.lineTo(...ort(k)); ctx.closePath(); ctx.fillStyle = 'rgb(127 208 230 / 0.12)'; ctx.fill(); ctx.strokeStyle = f; ctx.lineWidth = 2; ctx.stroke();
      const ziel = g.wirkung[e]; ziel.forEach((z, k) => { const [X, Y] = ort(z); ctx.beginPath(); ctx.arc(X, Y, 11, 0, 7); ctx.fillStyle = k === 0 ? F.gelb : F.flaeche; ctx.fill(); ctx.strokeStyle = k === 0 ? F.gelb : F.leise; ctx.lineWidth = 1.5; ctx.stroke(); ctx.font = schrift(13, 700); ctx.textAlign = 'center'; ctx.fillStyle = k === 0 ? F.grund : F.text; ctx.fillText(String(k + 1), X, Y + 4.5); });
      ctx.font = schrift(eng ? 13 : 15, 640); ctx.fillStyle = i ? f : F.leise; ctx.textAlign = 'center'; ctx.fillText(t, cx, cy - r - (eng ? 17 : 16));
      if (eng && i < 2) pfeil(ctx, cx + bw / 2 - 9, cy, cx + bw / 2 + 9, cy, F.leise, 2);
    });
  };
  return <Canvas2D laeuft={false} zeichne={zeichne} beschreibung={`Verknüpfungstafel mit ${N} Elementen. Markiert ist ${g.namen[x]} verknüpft mit ${g.namen[y]} gleich ${g.namen[g.tafel[x][y]]}.`}
    onZeiger={(art, mx, my) => { if (art !== 'down') return; const l = lage.current, j = Math.floor((mx - l.x) / l.c) - 1, i = Math.floor((my - l.y) / l.c) - 1; if (i < -1 || j < -1 || i >= N || j >= N) return; setze({ ...(i >= 0 ? { links: l.ord[i] } : {}), ...(j >= 0 ? { rechts: l.ord[j] } : {}) }); }} />;
}

const neben = (p: any) => p.faerbe === 'nebenklassen';
const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'gruppe', label: 'Gruppe', start: 'zyklisch', optionen: [{ wert: 'zyklisch', label: 'Zyklische Gruppe ℤ/n' }, { wert: 'dieder', label: 'Symmetrien des n-Ecks' }, { wert: 'klein', label: 'Kleinsche Vierergruppe' }] },
    { typ: 'regler', key: 'n', label: 'n', min: 2, max: 8, schritt: 1, start: 4, wenn: (p) => p.gruppe !== 'klein' },
    { typ: 'auswahl', key: 'faerbe', label: 'Färben nach', start: 'elemente', optionen: [{ wert: 'elemente', label: 'Elementen' }, { wert: 'nebenklassen', label: 'Nebenklassen einer Untergruppe' }] },
    { typ: 'regler', key: 'untergruppe', label: 'Untergruppe H', min: 1, max: 19, schritt: 1, start: 2, wenn: neben, name: (p) => { const { g, h } = lies(p); return `H = ${mengeT(g, h)}`; }, zeige: () => '' },
    { typ: 'regler', key: 'links', label: 'Zeile x', min: 0, max: 15, schritt: 1, start: 1, name: (p) => { const { g, x } = lies(p); return `Zeile x = ${g.namen[x]}`; }, zeige: () => '' },
    { typ: 'regler', key: 'rechts', label: 'Spalte y', min: 0, max: 15, schritt: 1, start: 2, name: (p) => { const { g, y } = lies(p); return `Spalte y = ${g.namen[y]}`; }, zeige: () => '' },
  ],
  werte: (p) => {
    const { g, N, us, h, nk, x, y } = lies(p), t = g.tafel, m = [{ label: 'Ordnung der Gruppe', wert: String(N) }, { label: 'x∘y', wert: g.namen[t[x][y]] }, { label: 'y∘x', wert: g.namen[t[y][x]] }, { label: 'Kommutativ', wert: t.every((z, a) => z.every((v, b) => v === t[b][a])) ? 'ja' : 'nein' }];
    if (!neben(p)) return [...m, { label: `Ordnung von ${g.namen[x]}`, wert: String(ordnung(t, x)) }, { label: `Inverses von ${g.namen[x]}`, wert: g.namen[t[x].indexOf(0)] }, { label: 'Untergruppen', wert: String(us.length) }];
    return [...m, { label: '|H|', wert: String(h.length) }, { label: 'Nebenklassen', wert: nk.map((k) => mengeT(g, k)).join(' ') }, { label: 'Satz von Lagrange', wert: `${N} = ${nk.length} · ${h.length}` }, { label: 'H ist Normalteiler', wert: istNormal(t, h) ? 'ja' : 'nein' }];
  },
  modell: 'Die Symmetrien des n-Ecks heißen Diedergruppe. x∘y heißt: zuerst y, dann x. rₖ dreht k-mal um 360°/n gegen den Uhrzeigersinn, sₖ ist die Spiegelung s₀ an der senkrechten Achse, gefolgt von rₖ. Für n = 2 dient ein Rechteck als Bild. In ℤ/n steht ∘ für die Addition modulo n. Gefärbt sind Linksnebenklassen xH.',
  hilfe: 'Klicke auf ein Feld der Tafel. Die Vielecke zeigen, wohin die Ecken wandern. Bei Nebenklassen ist die Tafel so sortiert, dass Klassen nebeneinander stehen.',
  Ansicht,
};
export default sim;
