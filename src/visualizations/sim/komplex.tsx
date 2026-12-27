import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift, type Zugpunkt } from '../Ebene';
import type { Messwert, SimDefinition, SimProps } from '../types';

export type K = [number, number];
export const kMal = ([a, b]: K, [c, d]: K): K => [a * c - b * d, a * d + b * c];
export const kDurch = ([a, b]: K, [c, d]: K): K => { const n = c * c + d * d; return [(a * c + b * d) / n, (b * c - a * d) / n]; };
export const kHoch = (z: K, n: number): K => { let r: K = [1, 0]; for (let i = 0; i < n; i++) r = kMal(r, z); return r; };
/** Alle n Lösungen von wⁿ = z, beginnend mit dem Hauptwert */
export const kWurzeln = ([a, b]: K, n: number): K[] => { const r = Math.hypot(a, b) ** (1 / n), w = Math.atan2(b, a); return Array.from({ length: n }, (_, k) => { const v = (w + 2 * Math.PI * k) / n; return [r * Math.cos(v), r * Math.sin(v)]; }); };

const rund = (x: number, d = 4) => { const r = Number(x.toPrecision(d)); return Math.abs(r) < 1e-10 ? 0 : r; };
/** „2 − 1,5i“ */
export function kText([a, b]: K, d = 4): string {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 'nicht definiert';
  const x = rund(a, d), y = rund(b, d), genau = Math.abs(x - a) < 1e-12 && Math.abs(y - b) < 1e-12 ? '' : '≈ ', i = Math.abs(y) === 1 ? 'i' : `${fmt(Math.abs(y), d)}i`;
  return genau + (y === 0 ? fmt(x, d) : x === 0 ? (y < 0 ? '−' : '') + i : `${fmt(x, d)} ${y < 0 ? '−' : '+'} ${i}`);
}
const zahl = (x: number, d = 4) => (Math.abs(rund(x, d) - x) < 1e-12 ? '' : '≈ ') + fmt(rund(x, d), d);
const arg = ([a, b]: K) => Math.atan2(b, a), grad = (z: K) => (Math.hypot(...z) < 1e-12 ? 'nicht definiert' : `${zahl((arg(z) * 180) / Math.PI)}°`);
const NAME: Record<string, string> = { plus: 'z + w', mal: 'z · w', geteilt: 'z : w', potenz: 'zⁿ' };

function Ansicht({ p, setze, melde }: SimProps) {
  const z: K = [p.re, p.im], w: K = [p.re2, p.im2], n = Math.round(p.n), op = p.op as string, zwei = ['plus', 'mal', 'geteilt'].includes(op);
  const erg: K | null = op === 'plus' ? [z[0] + w[0], z[1] + w[1]] : op === 'mal' ? kMal(z, w) : op === 'geteilt' ? kDurch(z, w) : op === 'potenz' ? kHoch(z, n) : null, wurzeln = op === 'wurzel' ? kWurzeln(z, n) : [];
  const weit = Math.max(...[z, ...(zwei ? [w] : []), ...(erg ? [erg] : [])].flat().map((x) => Math.abs(x)).filter(Number.isFinite)), g = [3.6, 6, 10, 18, 32].find((k) => weit <= k * 0.93) ?? 32, feld: Feld = { x: [-g, g], y: [-g, g] };
  const zeichne = (s: Stift) => {
    s.achsen({ x: 'Re', y: 'Im' });
    const strahl = (k: K, farbe: string, b = 3) => { if (Number.isFinite(k[0] + k[1])) s.vektor(0, 0, k[0], k[1], farbe, b); };
    const m: Messwert[] = [{ label: 'z', wert: kText(z) }, { label: 'Betrag |z|', wert: zahl(Math.hypot(...z)) }, { label: 'Winkel von z', wert: grad(z) }];
    const bogen = (k: K, farbe: string, r: number, ab = 0) => { if (Math.hypot(...k) > 1e-9) s.winkel(0, 0, ab, ab + (arg(k) < 0 ? arg(k) + 2 * Math.PI : arg(k)), farbe, r); };
    if (op === 'zeigen') {
      s.strecke(z[0], 0, z[0], z[1], F.blau, 1.6, [5, 5]); s.strecke(0, z[1], z[0], z[1], F.blau, 1.6, [5, 5]);
      strahl([z[0], -z[1]], 'rgb(187 166 242 / 0.75)', 2); s.punkt(z[0], -z[1], F.violett, 5); s.text('konjugiert', z[0], -z[1], F.violett, 10, 18, 13.5);
      if (z[0]) s.text(fmt(z[0]), z[0] / 2, 0, F.blau, 0, z[1] >= 0 ? 34 : -12, 14, 'center'); if (z[1]) s.text(kText([0, z[1]]), z[0], z[1] / 2, F.blau, z[0] >= 0 ? 10 : -10, 5, 14, z[0] >= 0 ? 'left' : 'right');
      bogen(z, F.gruen, 34); m.push({ label: 'Konjugiert', wert: kText([z[0], -z[1]]) }, { label: 'z mal konjugiert', wert: zahl(z[0] ** 2 + z[1] ** 2) });
    } else if (op === 'plus') {
      s.vieleck([[0, 0], z, erg!, w], 'rgb(245 185 74 / 0.1)'); s.strecke(...z, ...erg!, F.blau, 2, [6, 5]); s.strecke(...w, ...erg!, F.gelb, 2, [6, 5]);
    } else if (op === 'mal' || op === 'geteilt') {
      const e = erg!;
      if (Number.isFinite(e[0] + e[1])) {
        // Ähnliche Dreiecke 0, 1, z und 0, w, zw (beim Teilen 0, w, z und 0, 1, z : w)
        s.vieleck(op === 'mal' ? [[0, 0], [1, 0], z] : [[0, 0], w, z], 'rgb(245 185 74 / 0.14)', F.gelb, 1.2); s.vieleck(op === 'mal' ? [[0, 0], w, e] : [[0, 0], [1, 0], e], 'rgb(147 208 140 / 0.16)', F.gruen, 1.2);
        bogen(z, F.gelb, 30); bogen(w, F.blau, 42); bogen(e, F.gruen, 56);
      }
    } else if (op === 'potenz') {
      const kette = Array.from({ length: n }, (_, i) => kHoch(z, i + 1)); s.kreis(0, 0, 1, undefined, F.linie, 1.5);
      s.zug([[1, 0], ...kette], 'rgb(147 208 140 / 0.5)', 1.5);
      kette.slice(1).forEach((k, i) => { strahl(k, i === n - 2 ? F.gruen : 'rgb(147 208 140 / 0.45)', i === n - 2 ? 3 : 1.6); if (i < n - 2 && n < 8) s.text(`z${hoch(i + 2)}`, ...k, F.gruen, 8, -8, 13.5); });
    } else {
      const r = Math.hypot(...wurzeln[0]); s.kreis(0, 0, r, undefined, F.linie, 1.5); if (r > 1e-9) s.vieleck(wurzeln, 'rgb(147 208 140 / 0.12)', F.gruen, 1.4);
      wurzeln.forEach((k, i) => { strahl(k, i ? 'rgb(147 208 140 / 0.7)' : F.gruen, i ? 1.8 : 3); s.punkt(...k, F.gruen, 5); if (n < 9) { const v = arg(k); s.text(`w${'₀₁₂₃₄₅₆₇₈'[i]}`, ...k, F.gruen, Math.cos(v) * 17, 5 - Math.sin(v) * 17, 14, 'center'); } });
      m.push({ label: 'Hauptwert w₀', wert: kText(wurzeln[0]) }, ...(n > 1 ? [{ label: 'Nächste Wurzel w₁', wert: kText(wurzeln[1]) }] : []), { label: 'Betrag jeder Wurzel', wert: zahl(r) }, { label: 'Winkel dazwischen', wert: `${zahl(360 / n)}°` });
    }
    strahl(z, F.gelb); if (zwei) { strahl(w, F.blau); m.push({ label: 'w', wert: kText(w) }, { label: 'Betrag, Winkel von w', wert: `${zahl(Math.hypot(...w))}; ${grad(w)}` }); }
    if (erg) { if (op !== 'potenz') strahl(erg, F.gruen); s.punkt(...erg, F.gruen, 6); if (Number.isFinite(erg[0])) s.text(op === 'potenz' ? `z${hoch(n)}` : NAME[op], ...erg, F.gruen, 11, erg[1] < 0 ? 22 : -11, 15); m.push({ label: op === 'potenz' ? `z${hoch(n)}` : NAME[op], wert: kText(erg) }, { label: 'Betrag des Ergebnisses', wert: Number.isFinite(erg[0]) ? zahl(Math.hypot(...erg)) : 'nicht definiert' }, { label: 'Winkel des Ergebnisses', wert: Number.isFinite(erg[0]) ? grad(erg) : 'nicht definiert' }); }
    melde(m);
  };
  const punkte: Zugpunkt[] = [{ id: 'z', x: z[0], y: z[1], label: 'z' }, ...(zwei ? [{ id: 'w', x: w[0], y: w[1], farbe: F.blau, label: 'w' }] : [])], r = (x: number) => Math.max(-4, Math.min(4, Math.round(x * 10) / 10));
  return <Ebene feld={feld} zeichne={zeichne} beschreibung={`Gaußsche Zahlenebene mit z = ${kText(z)}${zwei ? ` und w = ${kText(w)}` : ''}`} punkte={punkte} onPunkt={(id, x, y) => setze(id === 'z' ? { re: r(x), im: r(y) } : { re2: r(x), im2: r(y) })} />;
}
const hoch = (n: number) => String(n).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]);
const mitW = (p: any) => ['plus', 'mal', 'geteilt'].includes(p.op);

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'op', label: 'Rechnung', start: 'zeigen', optionen: [{ wert: 'zeigen', label: 'Eine Zahl zeigen' }, { wert: 'plus', label: 'Summe z + w' }, { wert: 'mal', label: 'Produkt z · w' }, { wert: 'geteilt', label: 'Quotient z : w' }, { wert: 'potenz', label: 'Potenz zⁿ' }, { wert: 'wurzel', label: 'n-te Wurzeln aus z' }] },
    { typ: 'regler', key: 're', label: 'Realteil von z', min: -4, max: 4, schritt: 0.1, start: 2 },
    { typ: 'regler', key: 'im', label: 'Imaginärteil von z', min: -4, max: 4, schritt: 0.1, start: 1 },
    { typ: 'regler', key: 're2', label: 'Realteil von w', min: -4, max: 4, schritt: 0.1, start: 0.5, wenn: mitW },
    { typ: 'regler', key: 'im2', label: 'Imaginärteil von w', min: -4, max: 4, schritt: 0.1, start: 1, wenn: mitW },
    { typ: 'regler', key: 'n', label: 'n', min: 2, max: 12, schritt: 1, start: 3, wenn: (p) => p.op === 'potenz' || p.op === 'wurzel' },
  ],
  modell: 'Winkel stehen in Grad zwischen −180° und 180°, gemessen von der positiven reellen Achse. Werte mit ≈ sind gerundet. Bei der Division durch w = 0 gibt es kein Ergebnis.',
  hilfe: 'Ziehe z (gelb) und w (blau). Beim Malen und Teilen sind die beiden Dreiecke ähnlich: Beträge werden multipliziert, Winkel addiert.',
  Ansicht,
};
export default sim;
