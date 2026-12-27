import { useMemo } from 'react';
import { integriere, istUnbeschraenkt } from '../../mathe/analysis';
import { ersetze, kurz, lies, minus, z } from '../../mathe/ausdruck';
import { alsBruch } from '../../mathe/bruch';
import { type Fn, integral, type Regel, summenregel } from '../../mathe/numerik';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import { fn, type Messwert, type SimDefinition, type SimProps } from '../types';

/** Gerundete Werte tragen ein ≈ */
const ca = (x: number, d = 5) => (Math.abs(x - Number(x.toPrecision(d))) < 1e-12 * Math.max(1, Math.abs(x)) ? '' : '≈ ') + fmt(x, d);
const FELD: Feld = { x: [-5.5, 5.5], y: [-2.4, 5.4] };
const PLUS = 'rgb(245 185 74 / 0.32)', MINUS = 'rgb(242 132 108 / 0.36)';

/** Integral als Text: exakt als Bruch, wenn die Stammfunktion das hergibt, sonst gerundet. null, wenn es im gewöhnlichen Sinn nicht existiert */
export function integralwert(q: string, von: number, bis: number): { zahl: number; text: string } | null {
  const f = fn(q), u = Math.min(von, bis), o = Math.max(von, bis);
  if (u === o) return { zahl: 0, text: '0' };
  for (let i = 0; i <= 2000; i++) if (!Number.isFinite(f(u + ((o - u) * i) / 2000))) return null;
  try { if (istUnbeschraenkt(lies(q), 'x', u, o)) return null; } catch { /* dann entscheidet die Numerik */ }
  const zahl = integral(f, von, bis, 1e-9);
  if (!Number.isFinite(zahl) || Math.abs(zahl) > 1e9) return null;
  try {
    const S = integriere(lies(q)), a = alsBruch(von), b = alsBruch(bis);
    if (S && a && b) { const w = kurz(minus(ersetze(S.F, 'x', z(b)), ersetze(S.F, 'x', z(a)))); if (w.t === 'z' && Math.abs(w.w.wert() - zahl) < 1e-6 && w.w.n < 100000n) return { zahl: w.w.wert(), text: w.w.istGanz ? w.w.text().replace('-', '−') : `${w.w.text().replace('-', '−')} ≈ ${fmt(zahl, 5)}` }; }
  } catch { /* keine Stammfunktion in geschlossener Form */ }
  return { zahl, text: `≈ ${fmt(zahl, 5)}` };
}
/** Integralfunktion x ↦ ∫ f von `von` bis x auf [-12, 12] als Tabelle. An Lücken von f endet sie. */
function integralfunktion(f: Fn, von: number): Fn {
  const h = 0.02, n = 600 + Math.ceil(Math.abs(von) / h), seite = (v: number) => {
    const t = [0]; let s = 0;
    for (let i = 0; i < n; i++) { const a = von + v * i * h, y = f(a) + 4 * f(a + (v * h) / 2) + f(a + v * h); s += Math.abs(y) < 1e5 ? ((v * h) / 6) * y : NaN; t.push(s); }
    return t;
  }, r = seite(1), l = seite(-1);
  return (x) => { const k = Math.abs(x - von) / h, i = Math.floor(k), t = x >= von ? r : l; return i >= n ? NaN : t[i] + (k - i) * (t[i + 1] - t[i]); };
}

function Ansicht({ p, setze, melde }: SimProps) {
  const f = useMemo(() => fn(p.f), [p.f]), wert = useMemo(() => integralwert(p.f, p.von, p.bis), [p.f, p.von, p.bis]);
  const stamm = useMemo(() => (p.stamm ? integralfunktion(f, p.von) : null), [p.stamm, f, p.von]);
  const n = Math.max(1, Math.round(p.n)), summe = useMemo(() => summenregel(f, p.von, p.bis, n, p.regel as Regel), [f, p.von, p.bis, n, p.regel]);
  const zeichne = (s: Stift) => {
    s.achsen({ x: 'x', y: 'y' });
    const h = (p.bis - p.von) / n, rand = n > 90 ? 0.6 : 1.4;
    if (h) for (let i = 0; i < n; i++) {
      const l = p.von + i * h, o = l + h, m = l + h / 2, fl = f(l), fo = f(o), fm = f(m);
      if (p.regel === 'simpson') {
        const g = (x: number) => { const t = (x - m) / (h / 2); return fm + ((fo - fl) / 2) * t + ((fl + fo) / 2 - fm) * t * t; };
        if (![fl, fm, fo].every(Number.isFinite)) continue;
        const k = 10, pts = Array.from({ length: k + 1 }, (_, j) => { const x = l + (h * j) / k; return [x, g(x)] as [number, number]; });
        s.vieleck([[l, 0], ...pts, [o, 0]], fm >= 0 ? PLUS : MINUS, fm >= 0 ? F.gelb : F.rot, rand);
      } else {
        const [a, b] = p.regel === 'links' ? [fl, fl] : p.regel === 'rechts' ? [fo, fo] : p.regel === 'mitte' ? [fm, fm] : [fl, fo];
        if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
        s.vieleck([[l, 0], [l, a], [o, b], [o, 0]], a + b >= 0 ? PLUS : MINUS, a + b >= 0 ? F.gelb : F.rot, rand);
        if (n <= 30 && p.regel !== 'trapez') s.punkt(p.regel === 'links' ? l : p.regel === 'rechts' ? o : m, a, F.text, 3);
      }
    }
    if (stamm) { s.kurve(stamm, F.violett, 2.4); const y = stamm(p.bis); s.punkt(p.bis, y, F.violett, 6); if (Number.isFinite(y)) s.text(`I(${fmt(p.bis)}) ${ca(y, 3).startsWith('≈') ? '' : '= '}${ca(y, 3)}`, p.bis, y, F.violett, s.X(p.bis) > s.w * 0.62 ? -10 : 10, s.Y(y) < 48 ? 26 : -22, 13.5, s.X(p.bis) > s.w * 0.62 ? 'right' : 'left'); }
    s.kurve(f, F.blau, 3);
    const m: Messwert[] = [{ label: `Summe mit n = ${n}`, wert: Number.isFinite(summe) ? ca(summe, 6) : 'nicht definiert' }, { label: 'Integral', wert: wert ? wert.text : 'nicht bestimmbar' }];
    if (wert && Number.isFinite(summe)) m.push({ label: 'Abweichung', wert: Math.abs(summe - wert.zahl) < 1e-10 ? '0' : ca(summe - wert.zahl, 2) });
    m.push({ label: 'Streifenbreite', wert: fmt(Math.abs(h), 3) });
    melde(m);
  };
  return <Ebene feld={FELD} zeichne={zeichne} beschreibung={`Graph von f(x) = ${p.f} mit ${n} Streifen zwischen ${fmt(p.von)} und ${fmt(p.bis)}`}
    punkte={[{ id: 'von', x: p.von, y: 0, farbe: F.text, label: 'a' }, { id: 'bis', x: p.bis, y: 0, farbe: F.text, label: 'b' }]}
    onPunkt={(id, x) => setze({ [id]: Math.max(-5, Math.min(5, Math.round(x * 10) / 10)) })} />;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'eingabe', key: 'f', label: 'f(x) =', start: 'x^2/4+1', vorschlaege: ['x^2/4+1', 'x', 'sin(x)', 'x^3/8-x', '4-x^2', 'e^(-x^2)'] },
    { typ: 'regler', key: 'von', label: 'Untere Grenze a', min: -5, max: 5, schritt: 0.1, start: 0 },
    { typ: 'regler', key: 'bis', label: 'Obere Grenze b', min: -5, max: 5, schritt: 0.1, start: 3 },
    { typ: 'regler', key: 'n', label: 'Anzahl der Streifen n', min: 1, max: 200, schritt: 1, start: 6 },
    { typ: 'auswahl', key: 'regel', label: 'Höhe der Streifen', start: 'links', optionen: [{ wert: 'links', label: 'Wert am linken Rand' }, { wert: 'rechts', label: 'Wert am rechten Rand' }, { wert: 'mitte', label: 'Wert in der Mitte' }, { wert: 'trapez', label: 'Trapeze' }, { wert: 'simpson', label: 'Parabelbögen (Simpson)' }] },
    { typ: 'schalter', key: 'stamm', label: 'Integralfunktion I(x) von a bis x', start: false },
  ],
  modell: 'Flächen unter der x-Achse zählen negativ (rot). Liegt b links von a, dreht sich das Vorzeichen um. Ohne ≈ ist der Integralwert exakt über eine Stammfunktion berechnet, sonst numerisch. Die Integralfunktion ist aus feinen Streifen addiert.',
  hilfe: 'Ziehe a und b auf der x-Achse. Erhöhe n und beobachte die Abweichung.',
  Ansicht,
};
export default sim;
