import { useMemo } from 'react';
import { Bruch } from '../../mathe/bruch';
import { loeseSystem, matrix, type LgsLoesung } from '../../mathe/matrix';
import { fmt } from '../../utils/format';
import { F, schrift } from '../Canvas2D';
import { Ebene, type Feld, type Stift, type Zugpunkt } from '../Ebene';
import type { SimDefinition, SimProps } from '../types';

const FELD: Feld = { x: [-7, 7], y: [-5, 5] };
const FARBE = [F.gelb, F.blau];
type Zeile = [number, number, number];
const zeilen = (p: any): Zeile[] => [[p.a1, p.b1, p.c1], [p.a2, p.b2, p.c2]].map((z) => z.map(Number) as Zeile);
const minus = (s: string) => s.replace(/-/g, '−').replace(/\./g, ',');
export const bruchText = (b: Bruch) => minus(b.text());
/** Bruch mit Dezimalzahl dahinter: „1/4 = 0,25“, aber „1/3 ≈ 0,3333“ */
export function mitDezimal(b: Bruch, stellen = 4): string { const w = b.wert(); return b.istGanz ? bruchText(b) : `${bruchText(b)} ${Bruch.lies(String(Number(w.toPrecision(stellen)))).gleich(b) ? '=' : '≈'} ${fmt(w, stellen)}`; }

/** a·x + b·y = c in üblicher Schreibweise */
export function gleichungText([a, b, c]: Zeile): string {
  const g = (k: number, v: string, erster: boolean) => (k === 0 ? '' : `${erster ? (k < 0 ? '−' : '') : k < 0 ? ' − ' : ' + '}${Math.abs(k) === 1 ? '' : fmt(Math.abs(k), 6)}${v}`);
  return `${g(a, 'x', true) + g(b, 'y', a === 0) || '0'} = ${fmt(c, 6)}`;
}
/** Zwei Gleichungen mit zwei Unbekannten, exakt gelöst */
export function loese(z: Zeile[]): LgsLoesung & { det: Bruch } {
  const m = matrix(z), l = loeseSystem(m.map((r) => r.slice(0, 2)), m.map((r) => r[2]));
  return { ...l, det: m[0][0].mal(m[1][1]).minus(m[1][0].mal(m[0][1])) };
}
/** Griff auf der Geraden: Lotfußpunkt vom Ursprung, ein Stück längs der Geraden verschoben. So liegen zwei gleiche Geraden nicht mit dem Griff aufeinander. */
const griff = ([a, b, c]: Zeile, i: number): Zugpunkt | null => { const n = a * a + b * b, s = (i ? -2.4 : 2.4) / Math.sqrt(n); return n ? { id: String(i), x: (a * c) / n - b * s, y: (b * c) / n + a * s, farbe: FARBE[i], r: 6 } : null; };

function fall(z: Zeile[], l: LgsLoesung) {
  if (l.art === 'eindeutig') return { kurz: 'genau eine Lösung', lang: `Lösung (${l.loesung.map(bruchText).join(' | ')})` };
  const ohne = z.some(([a, b, c]) => !a && !b && c !== 0), ganz = l.richtungen.length === 2;
  if (l.art === 'keine') return { kurz: 'keine Lösung', lang: ohne ? 'Eine Gleichung ist nie erfüllt.' : 'Die Geraden sind parallel und verschieden.' };
  return { kurz: 'unendlich viele Lösungen', lang: ganz ? 'Jeder Punkt der Ebene ist Lösung.' : 'Jeder Punkt der gemeinsamen Geraden ist Lösung.' };
}

function Ansicht({ p, setze }: SimProps) {
  const z = zeilen(p), k = JSON.stringify(z), l = useMemo(() => loese(z), [k]), f = fall(z, l);
  const zeichne = (s: Stift) => {
    s.achsen({ x: 'x', y: 'y' });
    if (l.art === 'unendlich' && l.richtungen.length === 2) { s.ctx.fillStyle = 'rgb(147 208 140 / 0.16)'; s.ctx.fillRect(0, 0, s.w, s.h); }
    z.forEach(([a, b, c], i) => {
      const n = a * a + b * b; if (!n) return;
      const x = (a * c) / n, y = (b * c) / n;
      // Die zweite Gerade ist gestrichelt, damit beide sichtbar bleiben, wenn sie aufeinander liegen.
      s.gerade(x, y, x - b, y + a, FARBE[i], 3, i && l.art === 'unendlich' ? [12, 12] : []);
    });
    let hinweis = f.lang;
    if (l.art === 'eindeutig') {
      const [x, y] = l.loesung.map((b) => b.wert()), innen = s.X(x) > 0 && s.X(x) < s.w && s.Y(y) > 0 && s.Y(y) < s.h;
      if (innen) {
        s.strecke(x, 0, x, y, F.leise, 1.5, [5, 5]); s.strecke(0, y, x, y, F.leise, 1.5, [5, 5]);
        s.punkt(x, y, F.gruen, 7);
        const t = `(${l.loesung.map(bruchText).join(' | ')})`, rechts = s.X(x) > s.w - 120;
        s.text(t, x, y, F.gruen, rechts ? -12 : 13, s.Y(y) < 130 ? 26 : -12, 16, rechts ? 'right' : 'left');
      } else hinweis += ', außerhalb des Bildes';
    }
    const { ctx } = s, texte: [string, string][] = [[`I:  ${gleichungText(z[0])}`, FARBE[0]], [`II:  ${gleichungText(z[1])}`, FARBE[1]], [hinweis, F.gruen]];
    ctx.font = schrift(15, 600); ctx.textAlign = 'left';
    const b = Math.max(...texte.map(([t]) => ctx.measureText(t).width));
    ctx.fillStyle = 'rgb(7 22 28 / 0.86)'; ctx.fillRect(8, 8, b + 22, 78);
    texte.forEach(([t, c], i) => { ctx.fillStyle = l.art === 'keine' && i === 2 ? F.rot : c; ctx.fillText(t, 19, 30 + 23 * i); });
  };
  const punkte = z.map(griff).filter((g) => g !== null);
  return <Ebene feld={FELD} zeichne={zeichne} punkte={punkte} beschreibung={`Zwei Geraden: ${gleichungText(z[0])} und ${gleichungText(z[1])}. ${f.kurz}.`}
    onPunkt={(id, x, y) => { const [a, b] = z[+id]; setze({ [`c${+id + 1}`]: Math.max(-9, Math.min(9, Math.round(a * x + b * y))) }); }} />;
}

const koeff = (key: string, label: string, start: number) => ({ typ: 'regler' as const, key, label, min: -9, max: 9, schritt: 1, start });
const sim: SimDefinition = {
  statisch: true,
  params: [koeff('a1', 'a₁ (vor x in I)', 1), koeff('b1', 'b₁ (vor y in I)', 1), koeff('c1', 'c₁ (rechts in I)', 5), koeff('a2', 'a₂ (vor x in II)', 2), koeff('b2', 'b₂ (vor y in II)', -1), koeff('c2', 'c₂ (rechts in II)', 1)],
  werte: (p) => {
    const z = zeilen(p), l = loese(z), m = [{ label: 'Fall', wert: fall(z, l).kurz }, { label: 'a₁b₂ − a₂b₁', wert: bruchText(l.det) }];
    if (l.art === 'eindeutig') l.loesung.forEach((b, i) => m.push({ label: 'xy'[i], wert: mitDezimal(b) }));
    if (l.art === 'unendlich' && l.richtungen.length === 1) l.loesung.forEach((b, i) => { const r = l.richtungen[0][i], g = b.istNull && !r.istNull ? '' : bruchText(b), t = r.istNull ? '' : `${r.betrag().istEins ? '' : r.betrag().istGanz ? bruchText(r.betrag()) : `(${bruchText(r.betrag())})`}t`; m.push({ label: 'xy'[i], wert: g + (t && (r.istNegativ ? (g ? ` − ${t}` : `−${t}`) : (g ? ` + ${t}` : t))) }); });
    return m;
  },
  modell: 'Die Lösung wird exakt mit Brüchen berechnet, das Bild ist nur so genau wie die Bildpunkte. Sind beide Koeffizienten einer Gleichung 0, beschreibt sie keine Gerade.',
  hilfe: 'Ziehe an den Punkten auf den Geraden: Das verschiebt sie parallel und ändert nur die rechte Seite. Bei unendlich vielen Lösungen ist t frei wählbar.',
  Ansicht,
};
export default sim;
