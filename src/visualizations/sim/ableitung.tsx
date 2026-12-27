import { useMemo } from 'react';
import { Tex } from '../../components/Text';
import { ableiten } from '../../mathe/analysis';
import { type A, kompiliere, lies, tex } from '../../mathe/ausdruck';
import { ableitung, type Fn } from '../../mathe/numerik';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import { fn, type Messwert, type SimDefinition, type SimProps } from '../types';

/** Gerundete Werte tragen ein ≈ */
const ca = (x: number, d = 5) => (Math.abs(x - Number(x.toPrecision(d))) < 1e-12 * Math.max(1, Math.abs(x)) ? '' : '≈ ') + fmt(x, d);
const FELD: Feld = { x: [-5.5, 5.5], y: [-3.2, 5] };

/** Differenzenquotient (Steigung der Sekante) */
export const sekante = (f: Fn, x: number, h: number) => (f(x + h) - f(x)) / h;
/** Steigungen dicht links und rechts der Stelle. Bei einem Knick sind sie verschieden. */
export function seiten(f: Fn, x: number, h = 1e-6): { links: number; rechts: number; glatt: boolean } {
  const links = sekante(f, x, -h), rechts = sekante(f, x, h);
  return { links, rechts, glatt: Number.isFinite(links) && Number.isFinite(rechts) && Math.abs(links - rechts) < 1e-3 * (1 + Math.abs(links) + Math.abs(rechts)) && Math.abs(links) < 1e4 };
}
/** Ableitung als Term und Funktion. Ohne Regel für den Ausdruck bleibt die numerische Ableitung. */
function strich(quelle: A | null, f: Fn): { a: A | null; f: Fn } {
  try { const a = ableiten(quelle!), g = kompiliere(a); return { a, f: (x) => g({ x }) }; } catch { return { a: null, f: (x) => ableitung(f, x) }; }
}
function rechne(q: string) {
  const f = fn(q); let a: A | null = null;
  try { a = lies(q); } catch { /* die Meldung zeigt das Pult */ }
  const d1 = strich(a, f), d2 = strich(d1.a, d1.f), t = d1.a ? tex(d1.a) : '';
  return { f, d1: d1.f, d2: d2.f, tex: t.length < 90 ? t : '' };
}

function messe(f: Fn, d1: Fn, d2: Fn, p: any): Messwert[] {
  const y = f(p.x0);
  if (!Number.isFinite(y)) return [{ label: 'f(x₀)', wert: 'nicht definiert' }];
  const s = seiten(f, p.x0), m = sekante(f, p.x0, p.h);
  return [
    { label: `f(${fmt(p.x0)})`, wert: ca(y) },
    { label: 'Steigung der Sekante', wert: Number.isFinite(m) ? ca(m) : 'nicht definiert' },
    ...(s.glatt
      ? [{ label: `f′(${fmt(p.x0)}), Tangente`, wert: ca(d1(p.x0)) }, { label: 'Unterschied', wert: ca(Math.abs(m - d1(p.x0)), 2) }, ...(p.zweite ? [{ label: `f″(${fmt(p.x0)})`, wert: ca(d2(p.x0)) }] : [])]
      : [{ label: `f′(${fmt(p.x0)})`, wert: 'existiert nicht' }, ...(Number.isFinite(s.links) && Number.isFinite(s.rechts) ? [{ label: 'Steigung links, rechts', wert: `≈ ${fmt(s.links)}; ${fmt(s.rechts)}` }] : [])]),
  ];
}

function Ansicht({ p, setze, melde }: SimProps) {
  const { f, d1, d2, tex: t } = useMemo(() => rechne(p.f), [p.f]);
  const y0 = f(p.x0), y1 = f(p.x0 + p.h), glatt = useMemo(() => seiten(f, p.x0).glatt, [f, p.x0]);
  const zeichne = (s: Stift) => {
    s.achsen({ x: 'x', y: 'y' });
    if (p.zweite) s.kurve(d2, F.violett, 2, undefined, p.x0, [7, 6]);
    if (p.strich) s.kurve(d1, F.gruen, 2.4, undefined, glatt ? p.x0 : p.x0 - 1 / s.ex);
    s.kurve(f, F.gelb, 3);
    if (Number.isFinite(y0)) {
      if (glatt) s.gerade(p.x0, y0, p.x0 + 1, y0 + d1(p.x0), F.text, 1.8, [6, 6]);
      if (Number.isFinite(y1)) {
        const x1 = p.x0 + p.h;
        s.gerade(p.x0, y0, x1, y1, F.blau, 2.4);
        s.vieleck([[p.x0, y0], [x1, y0], [x1, y1]], 'rgb(127 208 230 / 0.16)', F.blau, 1.6);
        if (p.h * s.ex > 46) {
          s.text(`Δx = ${fmt(p.h)}`, (p.x0 + x1) / 2, y0, F.blau, 0, y1 >= y0 ? 20 : -10, 13.5, 'center');
          s.text(`Δy = ${fmt(y1 - y0)}`, x1, (y0 + y1) / 2, F.blau, 10, 5, 13.5);
        }
      }
      if (p.strich && glatt) { s.strecke(p.x0, y0, p.x0, d1(p.x0), F.gruen, 1.2, [3, 5]); s.punkt(p.x0, d1(p.x0), F.gruen, 6); s.text('f′', p.x0, d1(p.x0), F.gruen, -22, -8, 15); }
      if (p.zweite && Number.isFinite(d2(p.x0))) { s.punkt(p.x0, d2(p.x0), F.violett, 6); s.text('f″', p.x0, d2(p.x0), F.violett, -24, 18); }
    } else s.text('Hier ist f nicht definiert.', p.x0, 0, F.rot, 0, -30, 14, 'center');
    melde(messe(f, d1, d2, p));
  };
  const rund = (x: number) => Math.round(x * 100) / 100;
  return (
    <>
      <Ebene feld={FELD} zeichne={zeichne} beschreibung={`Graph von f(x) = ${p.f} mit Sekante und Tangente an der Stelle ${fmt(p.x0)}`}
        punkte={Number.isFinite(y0) ? [...(Number.isFinite(y1) ? [{ id: 'h', x: p.x0 + p.h, y: y1, farbe: F.blau, label: 'Q', r: 6 }] : []), { id: 'x0', x: p.x0, y: y0, label: 'P' }] : []}
        onPunkt={(id, x) => setze(id === 'x0' ? { x0: Math.max(-5, Math.min(5, rund(x))) } : { h: Math.max(0.001, Math.min(3, rund(x - p.x0))) })} />
      {t && <div style={{ position: 'absolute', left: '0.9rem', top: '0.8rem', maxWidth: 'calc(100% - 1.8rem)', padding: '0.25rem 0.7rem', borderRadius: 6, background: 'rgb(7 22 28 / 0.82)', color: F.gruen, pointerEvents: 'none' }}><Tex>{`f'(x) = ${t}`}</Tex></div>}
    </>
  );
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'eingabe', key: 'f', label: 'f(x) =', start: 'x^2/2', vorschlaege: ['x^2/2', 'x^3/6-x', 'sin(x)', 'e^x/2', 'abs(x)', 'sqrt(x)'] },
    { typ: 'regler', key: 'x0', label: 'Stelle x₀', min: -5, max: 5, schritt: 0.01, start: 1 },
    { typ: 'regler', key: 'h', label: 'Abstand h von P zu Q', min: 0.001, max: 3, start: 2, log: true },
    { typ: 'schalter', key: 'strich', label: 'Ableitung f′ als Spur', start: true },
    { typ: 'schalter', key: 'zweite', label: 'Zweite Ableitung f″', start: false },
  ],
  modell: 'Auch für das kleinste h ist die blaue Gerade noch eine Sekante. Die Steigung der Tangente ist der Grenzwert für h → 0. Ob f an der Stelle differenzierbar ist, wird mit Steigungen dicht links und rechts geprüft. Das ist kein Beweis.',
  hilfe: 'Ziehe P am Graphen entlang, dann wächst die Spur von f′. Schiebe Q an P heran, dann wird die Sekante zur Tangente (weiß gestrichelt).',
  Ansicht,
};
export default sim;
