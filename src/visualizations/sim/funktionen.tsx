import { useMemo, useRef } from 'react';
import { ableiten } from '../../mathe/analysis';
import { alsText, lies } from '../../mathe/ausdruck';
import { ableitung, extremstellen, integral, nullstellen } from '../../mathe/numerik';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import { fn, type SimDefinition, type SimProps } from '../types';

const FELD: Feld = { x: [-7, 7], y: [-5, 5] };
const FARBEN = { f: F.gelb, g: F.blau, h: F.violett } as const;
type Name = keyof typeof FARBEN;

/** Parameterkurve „x(t); y(t)“ */
const kurve = (q: string, fest: Record<string, number>) => { const t = q.split(';'); return t.length === 2 ? { x: fn(t[0], fest, 't'), y: fn(t[1], fest, 't') } : null; };

function useAnalyse(p: any) {
  return useMemo(() => {
    const fest = { a: p.a, b: p.b, c: p.c }, d1 = (q: string) => { try { return fn(alsText(ableiten(lies(q))), fest); } catch { return null; } };
    const f = Object.fromEntries((['f', 'g', 'h'] as const).map((n) => [n, String(p[n]).trim() ? fn(p[n], fest) : null])) as Record<Name, ((x: number) => number) | null>;
    const strich = f.f ? d1(p.f) ?? ((x: number) => ableitung(f.f!, x)) : null;
    return { f, strich, fest };
  }, [p.f, p.g, p.h, p.a, p.b, p.c]);
}
/** Besondere Punkte im sichtbaren Bereich, nur neu berechnet, wenn sich etwas ändert */
function sonder(f: (x: number) => number, strich: (x: number) => number, g: ((x: number) => number) | null, [u, o]: [number, number]) {
  const glatt = (x: number) => Math.abs(ableitung(f, x)) < 1e5;
  return {
    n: nullstellen(f, u, o).slice(0, 40), e: extremstellen(f, u, o).slice(0, 40),
    w: extremstellen(strich, u, o).map((k) => k.x).filter((x) => glatt(x) && Number.isFinite(f(x))).slice(0, 40),
    s: g ? nullstellen((x) => f(x) - g(x), u, o).slice(0, 40) : [],
  };
}

function Ansicht({ p, setze, melde }: SimProps) {
  const { f, strich, fest } = useAnalyse(p), merk = useRef<{ k: string; s: ReturnType<typeof sonder> } | null>(null);
  const kv = useMemo(() => (p.modus === 'parameter' ? kurve(p.kurve, fest) : null), [p.modus, p.kurve, fest]);
  const zeichne = (s: Stift) => {
    s.achsen({ x: 'x', y: 'y', pi: p.pi });
    if (kv) {
      const n = 1400, T = p.tmax; s.zug(Array.from({ length: n + 1 }, (_, i) => { const t = (T * i) / n; return [kv.x(t), kv.y(t)] as [number, number]; }), F.gelb, 2.8);
      const t = Math.min(p.x0 < 0 ? 0 : p.x0, T), x = kv.x(t), y = kv.y(t); s.punkt(x, y, F.text, 6); s.vektor(x, y, ableitung(kv.x, t), ableitung(kv.y, t), F.gruen, 2.5);
      melde([{ label: 'Punkt bei t', wert: `(${fmt(x)} | ${fmt(y)})` }, { label: 'Geschwindigkeit', wert: fmt(Math.hypot(ableitung(kv.x, t), ableitung(kv.y, t))) }]);
      return;
    }
    const m: { label: string; wert: string }[] = [], u = Math.min(p.von, p.bis), o = Math.max(p.von, p.bis);
    if (p.integral && f.f) { const g = p.zwischen && f.g ? f.g : () => 0; s.flaeche(f.f, u, o, 'rgb(245 185 74 / 0.24)', g); s.strecke(u, s.feld.y[0], u, s.feld.y[1], F.linie, 1.5, [5, 5]); s.strecke(o, s.feld.y[0], o, s.feld.y[1], F.linie, 1.5, [5, 5]); const w = integral((x) => f.f!(x) - g(x), u, o, 1e-8); m.push({ label: p.zwischen && f.g ? '∫ (f − g) dx' : '∫ f dx', wert: Number.isFinite(w) && Math.abs(w) < 1e9 ? `≈ ${fmt(w, 5)}` : 'existiert nicht' }); }
    for (const n of ['h', 'g', 'f'] as const) if (f[n]) s.kurve(f[n]!, FARBEN[n], n === 'f' ? 3 : 2.4);
    if (p.ableitung && strich) s.kurve(strich, F.gruen, 2, undefined, undefined, [7, 6]);
    if (f.f && strich) {
      const k = JSON.stringify([p.f, p.g, p.a, p.b, p.c, s.feld.x.map((v) => v.toPrecision(7))]);
      if (p.punkte) {
        if (merk.current?.k !== k) merk.current = { k, s: sonder(f.f, strich, f.g, s.feld.x) };
        const b = merk.current.s;
        for (const x of b.n) s.punkt(x, 0, F.rot, 5);
        for (const e of b.e) { const y = f.f(e.x); s.punkt(e.x, y, F.gruen, 5.5); if (b.e.length < 9) s.text(e.art === 'max' ? 'Max' : 'Min', e.x, y, F.gruen, -14, e.art === 'max' ? -12 : 22, 13); }
        for (const x of b.w) s.punkt(x, f.f(x), F.violett, 5);
        for (const x of b.s) { s.punkt(x, f.f(x), F.text, 5.5); }
        const liste = (v: number[]) => (v.length ? v.slice(0, 5).map((x) => fmt(x, 4)).join('; ') + (v.length > 5 ? ' …' : '') : 'keine');
        m.push({ label: 'Nullstellen', wert: liste(b.n) }, { label: 'Extremstellen', wert: liste(b.e.map((e) => e.x)) }, { label: 'Wendestellen', wert: liste(b.w) });
        if (f.g) m.push({ label: 'Schnittstellen f, g', wert: liste(b.s) });
      }
      if (p.tangente) {
        const y = f.f(p.x0), a = strich(p.x0);
        if (Number.isFinite(y) && Number.isFinite(a)) { s.gerade(p.x0, y, p.x0 + 1, y + a, F.text, 2); m.unshift({ label: `f(${fmt(p.x0)})`, wert: fmt(y, 4) }, { label: `f′(${fmt(p.x0)})`, wert: fmt(a, 4) }); }
      }
    }
    melde(m);
  };
  const y0 = f.f?.(p.x0) ?? NaN;
  return <Ebene feld={FELD} zeichne={zeichne} beschreibung={`Koordinatensystem mit dem Graphen von f(x) = ${p.f}`} punkte={!kv && p.tangente && Number.isFinite(y0) ? [{ id: 'x0', x: p.x0, y: y0, farbe: F.text }] : []} onPunkt={(_, x) => setze({ x0: Math.max(-10, Math.min(10, Math.round(x * 100) / 100)) })} />;
}

const funktion = (p: any) => p.modus !== 'parameter';
const benutzt = (n: string) => (p: any) => [p.modus === 'parameter' ? p.kurve : `${p.f} ${p.g} ${p.h}`].some((q) => new RegExp(`(^|[^a-z])${n}([^a-z]|$)`).test(String(q).replace(/\b(sin|cos|tan|abs|exp|sqrt|ln|log|max|min|wenn|atan|asin|acos)\b/g, ' ')));
const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'modus', label: 'Darstellung', start: 'funktion', optionen: [{ wert: 'funktion', label: 'Funktionen y = f(x)' }, { wert: 'parameter', label: 'Parameterkurve x(t), y(t)' }] },
    { typ: 'eingabe', key: 'f', label: 'f(x) =', start: '0,5x^2 - 2', hinweis: 'Auch wenn(x<0; -x; x^2), |x|, sqrt(x), e^x, ln(x)', wenn: funktion },
    { typ: 'eingabe', key: 'g', label: 'g(x) =', start: '', leer: true, wenn: funktion },
    { typ: 'eingabe', key: 'h', label: 'h(x) =', start: '', leer: true, wenn: funktion },
    { typ: 'eingabe', key: 'kurve', label: 'x(t); y(t)', start: '3cos(t); 2sin(2t)', hinweis: 'Zwei Ausdrücke in t, getrennt durch Semikolon', wenn: (p) => !funktion(p), pruefe: (s) => (s.split(';').length === 2 ? null : 'Zwei Ausdrücke eingeben, getrennt durch ein Semikolon.') },
    { typ: 'regler', key: 'tmax', label: 't läuft von 0 bis', min: 1, max: 40, schritt: 0.1, start: 6.3, wenn: (p) => !funktion(p) },
    { typ: 'regler', key: 'a', label: 'Parameter a', min: -5, max: 5, schritt: 0.1, start: 1, wenn: benutzt('a') },
    { typ: 'regler', key: 'b', label: 'Parameter b', min: -5, max: 5, schritt: 0.1, start: 0, wenn: benutzt('b') },
    { typ: 'regler', key: 'c', label: 'Parameter c', min: -5, max: 5, schritt: 0.1, start: 0, wenn: benutzt('c') },
    { typ: 'schalter', key: 'punkte', label: 'Nullstellen, Extrem-, Wende- und Schnittpunkte', start: true, wenn: funktion },
    { typ: 'schalter', key: 'ableitung', label: 'Ableitung f′ zeichnen', start: false, wenn: funktion },
    { typ: 'schalter', key: 'tangente', label: 'Tangente an f', start: false, wenn: funktion },
    { typ: 'regler', key: 'x0', label: 'Stelle x₀', name: (p) => (funktion(p) ? 'Stelle x₀' : 'Stelle t'), min: -10, max: 10, schritt: 0.01, start: 1, wenn: (p) => !funktion(p) || p.tangente },
    { typ: 'schalter', key: 'integral', label: 'Fläche und Integral', start: false, wenn: funktion },
    { typ: 'regler', key: 'von', label: 'Von', min: -10, max: 10, schritt: 0.1, start: 0, wenn: (p) => funktion(p) && p.integral },
    { typ: 'regler', key: 'bis', label: 'Bis', min: -10, max: 10, schritt: 0.1, start: 2, wenn: (p) => funktion(p) && p.integral },
    { typ: 'schalter', key: 'zwischen', label: 'Fläche zwischen f und g', start: false, wenn: (p) => funktion(p) && p.integral && !!String(p.g).trim() },
    { typ: 'schalter', key: 'pi', label: 'x-Achse in Vielfachen von π', start: false },
  ],
  modell: 'Der Graph besteht aus vielen kurzen Strecken. Besondere Punkte und Flächen sind numerisch bestimmt und gerundet, sie gelten nur für den sichtbaren Ausschnitt. Exakte Werte liefert der Rechner.',
  hilfe: 'Ziehen verschiebt das Bild, Strg und Mausrad oder + und − zoomen. Rot: Nullstellen, grün: Extrempunkte, violett: Wendepunkte, weiß: Schnittpunkte.',
  Ansicht,
};
export default sim;
