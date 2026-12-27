import { useMemo } from 'react';
import { fmt } from '../../utils/format';
import { F, linie } from '../Canvas2D';
import { Ebene, type Feld, type Stift } from '../Ebene';
import type { Messwert, SimDefinition, SimProps } from '../types';

type Rund = (x: number) => number;
/** Rundet auf s geltende Dezimalziffern, wie ein Rechner mit so vielen Stellen */
export const runde = (s: number): Rund => (x) => (Number.isFinite(x) ? Number(x.toPrecision(s)) : x);

/** (1 − cos x)/x² naiv und umgeformt zu 2 sin²(x/2)/x², jeder Zwischenschritt gerundet */
export function ausloeschung(x: number, r: Rund) {
  const genau = 0.5 * (Math.abs(x) < 0.02 ? 1 - x ** 2 / 12 + x ** 4 / 360 : (4 * Math.sin(x / 2) ** 2) / x ** 2), q = r(x * x), h = r(Math.sin(r(x / 2)));
  return { genau, naiv: r(r(1 - r(Math.cos(x))) / q), stabil: r(r(2 * r(h * h)) / q) };
}
/** Vorwärts- und zentraler Differenzenquotient von sin an der Stelle 1 mit gerundeten Funktionswerten */
export function differenz(h: number, r: Rund) {
  const f = (x: number) => r(Math.sin(x));
  return { genau: Math.cos(1), vor: r(r(f(1 + h) - f(1)) / h), mitte: r(r(f(1 + h) - f(1 - h)) / (2 * h)) };
}
/** Gauß mit Zeilentausch, nach jeder Rechnung gerundet */
export function gaussGerundet(A: number[][], b: number[], r: Rund): number[] {
  const n = b.length, M = A.map((z, i) => [...z.map(r), r(b[i])]);
  for (let i = 0; i < n; i++) {
    let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
    [M[i], M[p]] = [M[p], M[i]]; if (M[i][i] === 0) return Array(n).fill(NaN);
    for (let k = i + 1; k < n; k++) { const q = r(M[k][i] / M[i][i]); for (let j = i; j <= n; j++) M[k][j] = r(M[k][j] - r(q * M[i][j])); }
  }
  const x = Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let j = i + 1; j < n; j++) s = r(s - r(M[i][j] * x[j])); x[i] = r(s / M[i][i]); }
  return x;
}
const hilbert = (n: number) => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => 1 / (i + j + 1)));
const binom = (n: number, k: number) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return Math.round(r); };
/** Konditionszahl der Hilbert-Matrix (Zeilensummennorm), Inverse aus der geschlossenen Formel */
export function hilbertKondition(n: number): number {
  const norm = (m: (i: number, j: number) => number) => Math.max(...Array.from({ length: n }, (_, i) => { let s = 0; for (let j = 0; j < n; j++) s += Math.abs(m(i, j)); return s; }));
  return norm((i, j) => 1 / (i + j + 1)) * norm((i, j) => (i + j + 1) * binom(n + i, n - j - 1) * binom(n + j, n - i - 1) * binom(i + j, i) ** 2);
}

interface Reihe { name: string; farbe: string; werte: [number, number][] }
const U = 1e-16, rel = (a: number, g: number) => (Number.isFinite(a) ? Math.max(U, Math.abs((a - g) / g)) : 1e3);
const zehn = (k: number) => `10${String(k).replace(/[-\d]/g, (d) => (d === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]))}`;

function rechne(beispiel: string, s: number): { reihen: Reihe[]; x: string; titel: string } {
  const r = runde(s);
  if (beispiel === 'gleichungssystem') {
    const ns = Array.from({ length: 11 }, (_, i) => i + 2);
    const fehler = (n: number) => { const A = hilbert(n), x = gaussGerundet(A, A.map((z) => z.reduce((a, b) => a + b, 0)), r); return Math.max(...x.map((v) => rel(v, 1))); };
    return { x: 'Unbekannte n', titel: 'Größter Fehler der Lösung', reihen: [{ name: 'Fehler der Lösung', farbe: F.rot, werte: ns.map((n) => [n, fehler(n)]) }, { name: 'Konditionszahl × Rundung', farbe: F.leise, werte: ns.map((n) => [n, hilbertKondition(n) * 0.5 * 10 ** (1 - s)]) }] };
  }
  const ks = Array.from({ length: beispiel === 'ableitung' ? 57 : 41 }, (_, i) => i / 4), paar = (g: (x: number) => { genau: number }, k: string) => ks.map((e): [number, number] => { const v = g(10 ** -e) as Record<string, number>; return [e, rel(v[k], v.genau)]; });
  return beispiel === 'ableitung'
    ? { x: 'h = 10 hoch minus', titel: 'Relativer Fehler der Ableitung', reihen: [{ name: 'Vorwärts (f(x+h) − f(x))/h', farbe: F.rot, werte: paar((h) => differenz(h, r), 'vor') }, { name: 'Zentral (f(x+h) − f(x−h))/2h', farbe: F.gruen, werte: paar((h) => differenz(h, r), 'mitte') }] }
    : { x: 'x = 10 hoch minus', titel: 'Relativer Fehler', reihen: [{ name: '(1 − cos x)/x²', farbe: F.rot, werte: paar((x) => ausloeschung(x, r), 'naiv') }, { name: '2 sin²(x/2)/x²', farbe: F.gruen, werte: paar((x) => ausloeschung(x, r), 'stabil') }] };
}
const stelle = (p: any) => (p.beispiel === 'gleichungssystem' ? Math.max(2, Math.min(12, Math.round(p.stelle) + 1)) : p.stelle);

function Ansicht({ p, setze, melde }: SimProps) {
  const s = Math.round(p.stellen), d = useMemo(() => rechne(p.beispiel, s), [p.beispiel, s]), lgs = p.beispiel === 'gleichungssystem', x = stelle(p), feld: Feld = { x: lgs ? [0.7, 12.6] : p.beispiel === 'ableitung' ? [-1.7, 14.4] : [-1.3, 10.3], y: [-20.8, 4.4] };
  const zeichne = (st: Stift) => {
    const { ctx } = st, links = st.feld.x[0] + 48 / st.ex;
    for (let k = 0; k >= -16; k -= 4) { linie(ctx, [[48, st.Y(k)], [st.w, st.Y(k)]], k ? F.linie : F.leise, k ? 1 : 1.5); st.text(k ? zehn(k) : '1', links, k, F.leise, -6, 5, 13.5, 'right'); }
    const [u, o] = lgs ? [2, 12] : [0, p.beispiel === 'ableitung' ? 14 : 10]; for (let k = u; k <= o; k += st.w < 520 || !lgs ? 2 : 1) st.text(String(k), k, -16, F.leise, 0, 26, 13.5, 'center');
    st.text(d.x, st.feld.x[1], -16, F.text, -10, 46, 13.5, 'right');
    st.strecke(x, -16, x, 1, F.text, 1.4, [4, 5]); st.strecke(links, 1 - s, st.feld.x[1], 1 - s, F.blau, 1.3, [7, 6]); st.text(`Rundung auf ${s} Stellen`, links, 1 - s, F.blau, 6, 17, 13);
    for (const q of d.reihen) { st.zug(q.werte.map(([a, b]) => [a, Math.min(3, Math.log10(b))]), q.farbe, 2.2); for (const [a, b] of q.werte) st.punkt(a, Math.min(3, Math.log10(b)), q.farbe, 2.8); }
    d.reihen.forEach((q, i) => { st.ctx.fillStyle = q.farbe; ctx.fillRect(56, 13 + i * 21, 20, 4); st.text(q.name, st.feld.x[0], st.feld.y[1], q.farbe, 84, 20 + i * 21, 13.5); });
    const r = runde(s), m: Messwert[] = [];
    if (lgs) {
      const A = hilbert(x), l = gaussGerundet(A, A.map((z) => z.reduce((a, b) => a + b, 0)), r);
      m.push({ label: 'Unbekannte', wert: String(x) }, { label: 'Konditionszahl', wert: `≈ ${fmt(hilbertKondition(x), 2)}` }, { label: 'Richtige Lösung', wert: 'überall 1' }, { label: `Berechnet: x${x > 9 ? '₁' + '₀₁₂'[x - 10] : '₀₁₂₃₄₅₆₇₈₉'[x]}`, wert: Number.isFinite(l[x - 1]) ? fmt(l[x - 1], Math.min(s, 8)) : 'nicht lösbar' });
    } else {
      const t = 10 ** -x, v = (p.beispiel === 'ableitung' ? differenz(t, r) : ausloeschung(t, r)) as Record<string, number>, namen = p.beispiel === 'ableitung' ? [['vor', 'Vorwärts'], ['mitte', 'Zentral']] : [['naiv', 'Direkt gerechnet'], ['stabil', 'Umgeformt']];
      m.push({ label: p.beispiel === 'ableitung' ? 'h' : 'x', wert: `${Number.isInteger(x) ? '' : '≈ '}${fmt(t, 3)}` }, { label: p.beispiel === 'ableitung' ? 'Genau: cos 1' : 'Genau', wert: `≈ ${fmt(v.genau, 8)}` }, ...namen.map(([k, n]) => ({ label: n, wert: Number.isFinite(v[k]) ? fmt(v[k], Math.min(s, 8)) : 'nicht lösbar' })));
      const b = d.reihen[0].werte.reduce((a, c) => (c[1] < a[1] ? c : a)); if (p.beispiel === 'ableitung') m.push({ label: 'Bestes h vorwärts', wert: `≈ ${fmt(10 ** -b[0], 1)}` });
    }
    melde(m);
  };
  return <Ebene feld={feld} gleich={false} fest zeichne={zeichne} beschreibung={`${d.titel} in logarithmischer Darstellung`} punkte={[{ id: 'x', x, y: -16, farbe: F.text, r: 6 }]} onPunkt={(_, v) => setze({ stelle: Math.max(lgs ? 1 : 0, Math.min(lgs ? 11 : p.beispiel === 'ableitung' ? 14 : 10, lgs ? Math.round(v) - 1 : Math.round(v * 4) / 4)) })} />;
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'auswahl', key: 'beispiel', label: 'Beispiel', start: 'ausloeschung', optionen: [{ wert: 'ausloeschung', label: 'Auslöschung bei (1 − cos x)/x²' }, { wert: 'ableitung', label: 'Ableitung von sin x bei x = 1' }, { wert: 'gleichungssystem', label: 'Schlecht gestelltes Gleichungssystem' }] },
    { typ: 'regler', key: 'stellen', label: 'Geltende Ziffern des Rechners', min: 3, max: 15, schritt: 1, start: 6 },
    { typ: 'regler', key: 'stelle', label: 'Ablesestelle', name: (p) => (p.beispiel === 'gleichungssystem' ? 'Unbekannte n' : p.beispiel === 'ableitung' ? 'k in h = 10⁻ᵏ' : 'k in x = 10⁻ᵏ'), min: 0, max: 14, schritt: 0.25, start: 3 },
  ],
  modell: 'Simuliert wird ein Rechner, der nach jedem Rechenschritt auf die eingestellten Ziffern rundet. Fehler unter 10⁻¹⁶ sind nicht messbar. Das Gleichungssystem hat die Hilbert-Matrix mit den Einträgen 1/(i + j − 1), seine Lösung ist überall 1. Die graue Linie ist eine grobe Abschätzung.',
  hilfe: 'Ziehe die weiße Linie zu einer anderen Stelle. Die Achse nach oben ist logarithmisch: Eine Stufe von 10⁻⁸ zu 10⁻⁴ heißt 10 000-mal größerer Fehler.',
  Ansicht,
};
export default sim;
