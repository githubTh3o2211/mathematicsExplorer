import { useRef } from 'react';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Stift } from '../Ebene';
import type { SimDefinition, SimProps } from '../types';

export type M2 = [number, number, number, number];
const GRAD = Math.PI / 180, I: M2 = [1, 0, 0, 1];
export const mal = (m: M2, n: M2): M2 => [m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3]];
const misch = (m: M2, n: M2, t: number): M2 => m.map((v, i) => v + (n[i] - v) * t) as M2;
export const det = (m: M2) => m[0] * m[3] - m[1] * m[2];
/** Matrix der gewählten Vorlage. `t` < 1 zeigt den Weg dorthin, eine Drehung dreht dabei wirklich. */
export function abbildung(p: any, t = 1): M2 {
  const w = p.winkel * GRAD, c = Math.cos(w), s = Math.sin(w), rein = (v: number) => (Math.abs(v) < 1e-15 ? 0 : v);
  switch (p.vorlage) {
    case 'drehung': { const u = w * t; return [Math.cos(u), -Math.sin(u), Math.sin(u), Math.cos(u)].map(rein) as M2; }
    case 'streckung': return misch(I, [p.a, 0, 0, p.d], t);
    case 'scherung': return misch(I, [1, p.b, 0, 1], t);
    case 'spiegelung': return misch(I, [Math.cos(2 * w), Math.sin(2 * w), Math.sin(2 * w), -Math.cos(2 * w)].map(rein) as M2, t);
    case 'projektion': return misch(I, [c * c, c * s, c * s, s * s].map(rein) as M2, t);
    default: return misch(I, [p.a, p.b, p.c, p.d], t);
  }
}
const zweite = (p: any): M2 => [p.a2, p.b2, p.c2, p.d2];
/** Sichtbare Abbildung. Mit zweiter Matrix gehört die erste Hälfte des Reglers zu A, die zweite zu B. */
export const sichtbar = (p: any): M2 => (!p.zweite ? abbildung(p, p.t) : p.t <= 0.5 ? abbildung(p, p.t * 2) : mal(misch(I, zweite(p), p.t * 2 - 1), abbildung(p)));
export const gesamt = (p: any): M2 => (p.zweite ? mal(zweite(p), abbildung(p)) : abbildung(p));
/** Reelle Eigenwerte mit normierten Eigenvektoren. `alle`: jede Richtung ist Eigenrichtung. */
export function eigen(m: M2): { l: number; v: [number, number] }[] & { alle?: boolean } {
  const sp = m[0] + m[3], D = (m[0] - m[3]) ** 2 + 4 * m[1] * m[2], eps = 1e-12;
  if (D < -eps) return [];
  if (Math.abs(m[1]) < eps && Math.abs(m[2]) < eps && Math.abs(m[0] - m[3]) < eps) return Object.assign([{ l: m[0], v: [1, 0] as [number, number] }], { alle: true });
  const w = Math.sqrt(Math.max(0, D)), L = w < 1e-7 ? [sp / 2] : [(sp + w) / 2, (sp - w) / 2];
  return L.map((l) => { const p: [number, number][] = [[m[1], l - m[0]], [l - m[3], m[2]]], v = p.sort((a, b) => Math.hypot(...b) - Math.hypot(...a))[0], n = Math.hypot(...v); return { l, v: [v[0] / n, v[1] / n] }; });
}
const FORM: [number, number][] = [[0, 0], [0.24, 0], [0.24, 0.4], [0.6, 0.4], [0.6, 0.6], [0.24, 0.6], [0.24, 0.8], [0.76, 0.8], [0.76, 1], [0, 1]], FELD = { x: [-6, 6] as [number, number], y: [-4, 4] as [number, number] };

function Ansicht({ p, setze }: SimProps) {
  const ziel = sichtbar(p), jetzt = useRef<M2>(ziel), ruhig = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const G = gesamt(p), E = p.eigen ? eigen(G) : [], d = det(ziel), frei = p.vorlage === 'frei' && !p.zweite && p.t === 1;
  const zeichne = (s: Stift) => {
    // Die gezeichnete Matrix läuft der eingestellten weich hinterher, so sieht man jede Änderung als Bewegung.
    const m = (jetzt.current = jetzt.current.map((v, i) => { const u = ziel[i] - v; return ruhig || Math.abs(u) < 0.002 ? ziel[i] : v + u * 0.16; }) as M2), B = (x: number, y: number): [number, number] => [m[0] * x + m[1] * y, m[2] * x + m[3] * y];
    s.achsen({});
    for (let i = -14; i <= 14; i++) { const f = i ? 'rgb(127 208 230 / 0.28)' : 'rgb(127 208 230 / 0.75)', b = i ? 1.2 : 2; s.strecke(...B(i, -14), ...B(i, 14), f, b); s.strecke(...B(-14, i), ...B(14, i), f, b); }
    const dm = det(m); s.vieleck([[0, 0], [1, 0], [1, 1], [0, 1]], undefined, F.leise, 1.4);
    s.vieleck([B(0, 0), B(1, 0), B(1, 1), B(0, 1)], dm >= 0 ? 'rgb(147 208 140 / 0.3)' : 'rgb(242 132 108 / 0.32)', dm >= 0 ? F.gruen : F.rot, 2);
    s.vieleck(FORM.map(([x, y]) => B(x, y)), 'rgb(236 241 236 / 0.75)');
    if (p.eigen) for (const { l, v } of E) { s.gerade(0, 0, v[0], v[1], F.violett, 2.5, [9, 7]); const w = B(...v); s.vektor(0, 0, w[0], w[1], F.violett, 4); let r = Math.min(3.1, 1.25 + Math.abs(l) * 0.35); if ([B(1, 0), B(0, 1)].some((e) => Math.hypot(v[0] * r - e[0], v[1] * r - e[1]) < 1.3)) r = -r; /* Platz für „Bild von e₁“ */ s.text(`λ ${Math.abs(Number(l.toFixed(3)) - l) < 1e-9 ? '=' : '≈'} ${fmt(l)}`, v[0] * r, v[1] * r, F.violett, 10, r < 0 ? -12 : 20); }
    const [e1, e2] = [B(1, 0), B(0, 1)]; s.vektor(0, 0, ...e1, F.gelb, 4); s.vektor(0, 0, ...e2, F.blau, 4);
    s.text(p.t === 0 ? 'e₁' : 'Bild von e₁', ...e1, F.gelb, 10, 18); s.text(p.t === 0 ? 'e₂' : 'Bild von e₂', ...e2, F.blau, 10, -10);
  };
  const rund = (v: number) => Math.max(-3, Math.min(3, Math.round(v * 10) / 10));
  return <Ebene laeuft={false} feld={FELD} zeichne={zeichne} beschreibung={`Die Matrix ${ziel.map((v) => fmt(v)).join(', ')} verformt das Gitter. Das Einheitsquadrat hat danach die Fläche ${fmt(Math.abs(d))}${d < 0 ? ' und ist gespiegelt' : ''}.`}
    punkte={frei ? [{ id: '1', x: ziel[0], y: ziel[2], farbe: F.gelb, r: 7 }, { id: '2', x: ziel[1], y: ziel[3], farbe: F.blau, r: 7 }] : []} onPunkt={frei ? (id, x, y) => setze(id === '1' ? { a: rund(x), c: rund(y) } : { b: rund(x), d: rund(y) }) : undefined} />;
}

const el = (key: string, label: string, start: number, wenn: (p: any) => boolean) => ({ typ: 'regler' as const, key, label, min: -3, max: 3, schritt: 0.1, start, wenn });
const nur = (...v: string[]) => (p: any) => v.includes(p.vorlage), zeile = (a: number, b: number) => `(${fmt(a)}  ${fmt(b)})`;
const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'vorlage', label: 'Abbildung', start: 'frei', optionen: [['frei', 'Eigene Matrix'], ['drehung', 'Drehung'], ['streckung', 'Streckung'], ['spiegelung', 'Spiegelung an einer Geraden'], ['scherung', 'Scherung'], ['projektion', 'Projektion auf eine Gerade']].map(([wert, label]) => ({ wert, label })) },
    { ...el('a', 'a (erste Zeile links)', 1, nur('frei', 'streckung')), name: (p: any) => (p.vorlage === 'streckung' ? 'Faktor waagerecht' : 'a (erste Zeile links)') },
    { ...el('b', 'b (erste Zeile rechts)', 1, nur('frei', 'scherung')), name: (p: any) => (p.vorlage === 'scherung' ? 'Stärke der Scherung' : 'b (erste Zeile rechts)') },
    el('c', 'c (zweite Zeile links)', 0, nur('frei')),
    { ...el('d', 'd (zweite Zeile rechts)', 1, nur('frei', 'streckung')), name: (p: any) => (p.vorlage === 'streckung' ? 'Faktor senkrecht' : 'd (zweite Zeile rechts)') },
    { typ: 'regler', key: 'winkel', label: 'Winkel', min: -180, max: 180, schritt: 5, start: 45, einheit: '°', wenn: nur('drehung', 'spiegelung', 'projektion'), name: (p) => (p.vorlage === 'drehung' ? 'Drehwinkel' : 'Winkel der Geraden') },
    { typ: 'regler', key: 't', label: 'Ablauf der Bewegung', min: 0, max: 1, schritt: 0.01, start: 1, zeige: (v) => `${Math.round(v * 100)} %`, hinweis: 'Von der Ruhelage bis zum fertigen Bild' },
    { typ: 'schalter', key: 'eigen', label: 'Eigenrichtungen zeigen', start: true },
    { typ: 'schalter', key: 'zweite', label: 'Zweite Matrix B danach anwenden', start: false },
    ...([['a2', 'B: erste Zeile links', 0], ['b2', 'B: erste Zeile rechts', -1], ['c2', 'B: zweite Zeile links', 1], ['d2', 'B: zweite Zeile rechts', 0]] as const).map(([k, l, s]) => el(k, l, s, (p) => p.zweite)),
  ],
  werte: (p) => {
    const m = gesamt(p), E = eigen(m), D = det(m), n = p.zweite ? 'B · A' : 'A', gleich = (v: number) => `${Math.abs(Number(v.toFixed(3)) - v) < 1e-9 ? '' : '≈ '}${fmt(v)}`;
    return [{ label: `${n}, Zeile 1`, wert: zeile(m[0], m[1]) }, { label: `${n}, Zeile 2`, wert: zeile(m[2], m[3]) }, { label: 'Determinante', wert: gleich(Math.abs(D) < 1e-12 ? 0 : D) }, { label: 'Fläche wird', wert: Math.abs(D) < 1e-12 ? 'zu null, nicht umkehrbar' : `mal ${fmt(Math.abs(D))}${D < 0 ? ', gespiegelt' : ''}` }, { label: 'Eigenwerte', wert: E.length ? E.map((e) => gleich(e.l)).join('; ') : 'keine reellen' }];
  },
  modell: 'Gezeigt wird die lineare Abbildung der Ebene. Alle Geraden bleiben Geraden und der Nullpunkt bleibt liegen. Werte sind auf drei Stellen gerundet, exakt rechnet der Matrizenrechner. Zwischenbilder der Bewegung sind selbst lineare Abbildungen, aber nur eine von vielen möglichen Bewegungen.',
  hilfe: 'Zieh in der eigenen Matrix an den Pfeilspitzen. Die Spalten der Matrix sind genau diese beiden Pfeile. Grau umrandet ist das ursprüngliche Einheitsquadrat.',
  Ansicht,
};
export default sim;
