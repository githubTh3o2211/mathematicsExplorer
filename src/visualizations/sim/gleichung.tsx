import { useEffect, useMemo, useState } from 'react';
import { Tex } from '../../components/Text';
import { type A, kompiliere, lies, liesGleichung, tex, variablen } from '../../mathe/ausdruck';
import { Bruch, NULL, br } from '../../mathe/bruch';
import { loeseGleichung, type Gleichungsloesung } from '../../mathe/gleichung';
import { pMinus, pSkal, polynom, type Poly } from '../../mathe/polynom';
import { latexZuText } from '../../formula-editor/latex';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene } from '../Ebene';
import type { SimDefinition, SimProps } from '../types';

/* ---------- Von der Eingabe zu den Zuständen ---------- */
interface Lauf { L: Gleichungsloesung; /** Gleichung nach jedem Schritt, soweit es noch eine Gleichung ist */ stand: [A, A][]; x: string }
const lauf = new Map<string, Lauf | string>();
/** Löst einmal und merkt sich das Ergebnis, denn Bühne, Pult und Ansicht fragen dasselbe */
export function loese(q: string): Lauf | string {
  const alt = lauf.get(q); if (alt) return alt;
  let r: Lauf | string;
  try {
    const g = liesGleichung(q), v = [...new Set([...variablen(g[0]), ...variablen(g[1])])];
    if (v.length !== 1) throw new Error(v.length ? 'Hier ist nur eine Variable erlaubt.' : 'Die Gleichung braucht eine Variable, zum Beispiel x.');
    const L = loeseGleichung(q); let jetzt = g; const stand: [A, A][] = [];
    for (const s of L.schritte) {
      const t = s.tex ?? '';
      if (t.includes('=') && !/\\pm|\\q?quad|mathbb|_|\\ne|\\lor|k\\pi|\\approx/.test(t)) try { const n = liesGleichung(latexZuText(t)), w = new Set([...variablen(n[0]), ...variablen(n[1])]); if (w.size === 1 && w.has(v[0])) jetzt = n; } catch { /* Zeile ist keine Gleichung, der letzte Stand gilt weiter */ }
      stand.push(jetzt);
    }
    r = { L, stand, x: v[0] };
  } catch (e) { r = (e as Error).message; }
  if (lauf.size > 40) lauf.clear();
  lauf.set(q, r); return r;
}
type Seite = [Bruch, Bruch];
/** Seite als m·x + b oder null, wenn sie nicht linear ist */
const linear = (a: A, x: string): Seite | null => { const p = polynom(a, x); return p && p.length <= 2 ? [p[1] ?? NULL, p[0] ?? NULL] : null; };
export const alsWaage = (g: [A, A], x: string): [Seite, Seite] | null => { const l = linear(g[0], x), r = linear(g[1], x); return l && r ? [l, r] : null; };
const istLinear = (p: { gleichung: string }) => { const l = loese(p.gleichung); return typeof l !== 'string' && !!alsWaage(l.stand[0], l.x); };

/* ---------- Waage ---------- */
interface Stein { art: 'x' | 'eins'; negativ: boolean; text: string; b: number }
/** Zerlegt m·x + b in einzelne Steine. Brüche und große Zahlen werden ein beschrifteter Stein. */
function steine([m, b]: Seite, x: string): Stein[] {
  const teil = (w: Bruch, art: 'x' | 'eins'): Stein[] => {
    if (w.istNull) return [];
    const n = Math.abs(w.wert()), negativ = w.istNegativ, zeichen = negativ ? '−' : '', betrag = (negativ ? w.neg() : w).text().replace('.', ',');
    if (w.istGanz && n <= (art === 'x' ? 6 : 12)) return Array.from({ length: n }, () => ({ art, negativ, text: art === 'x' ? `${zeichen}${x}` : `${zeichen}1`, b: art === 'x' ? 46 : 30 }));
    const text = art === 'x' ? `${zeichen}${betrag}·${x}` : `${zeichen}${betrag}`; return [{ art, negativ, text, b: Math.max(52, 14 + text.length * 11) }];
  };
  return [...teil(m, 'x'), ...teil(b, 'eins')];
}
function reihen(s: Stein[], breite: number): Stein[][] { const r: Stein[][] = []; let b = Infinity; for (const k of s) { if (b + k.b + 6 > breite) { r.push([]); b = 0; } r[r.length - 1].push(k); b += k.b + 6; } return r; }
function Schale({ s, x, cx, dy }: { s: Seite; x: string; cx: number; dy: number }) {
  const alle = steine(s, x), H = 40, unten = reihen(alle.filter((k) => !k.negativ), 268), oben = reihen(alle.filter((k) => k.negativ), 268), boden = 306;
  const zeile = (r: Stein[], y: number, ballon: boolean) => { const w = r.reduce((n, k) => n + k.b + 6, -6); let u = cx - w / 2; return r.map((k, i) => { const m = u + k.b / 2; u += k.b + 6; return (
    <g key={`${y}-${i}`}>
      {ballon ? <><line x1={m} y1={y + 17} x2={m} y2={boden - 3} stroke={F.leise} strokeWidth="1" opacity="0.55" /><ellipse cx={m} cy={y} rx={k.b / 2} ry="18" fill={F.grund} stroke={k.art === 'x' ? F.gelb : F.rot} strokeWidth="2.5" /></>
        : k.art === 'x' ? <rect x={m - k.b / 2} y={y - 18} width={k.b} height="36" rx="5" fill={F.gelb} /> : k.b > 30 ? <rect x={m - k.b / 2} y={y - 15} width={k.b} height="33" rx="16" fill={F.blau} /> : <circle cx={m} cy={y + 3} r="15" fill={F.blau} />}
      <text x={m} y={y + (ballon ? 6 : k.art === 'x' ? 6 : 8)} textAnchor="middle" fontSize={k.b > 46 ? 17 : k.art === 'x' ? 19 : 15} fontWeight="650" fill={ballon ? F.text : '#0c2028'}>{k.text}</text>
    </g>); }); };
  return (
    <g style={{ transform: `translateY(${dy}px)`, transition: 'transform 0.45s ease' }}>
      <path d={`M${cx - 150} ${boden} L${cx} 78 L${cx + 150} ${boden}`} fill="none" stroke={F.linie} strokeWidth="2" />
      <path d={`M${cx - 160} ${boden} H${cx + 160} Q${cx + 130} ${boden + 26} ${cx} ${boden + 26} Q${cx - 130} ${boden + 26} ${cx - 160} ${boden}Z`} fill={F.flaeche} stroke={F.leise} strokeWidth="2" />
      {unten.map((r, i) => zeile(r, boden - 20 - i * H, false))}
      {oben.map((r, i) => zeile(r, boden - 40 - (unten.length + i) * H, true))}
      {!alle.length && <text x={cx} y={boden - 14} textAnchor="middle" fontSize="19" fill={F.leise}>leer, also 0</text>}
    </g>
  );
}
function Waage({ w, x, diff }: { w: [Seite, Seite]; x: string; diff: number }) {
  const k = Math.tanh(diff / 4), dy = 34 * k, winkel = (-Math.atan(34 / 210) * 180 / Math.PI) * k;
  const sag = (s: Seite) => { const a = steine(s, x); return a.length ? a.map((t) => t.text).join(', ') : 'nichts'; };
  return (
    <svg viewBox="0 0 800 400" className="waage" role="img" aria-label={`Waage. Links: ${sag(w[0])}. Rechts: ${sag(w[1])}. ${Math.abs(diff) < 1e-9 ? 'Im Gleichgewicht.' : diff > 0 ? 'Die linke Seite ist schwerer.' : 'Die rechte Seite ist schwerer.'}`}>
      <path d="M400 78 V366 M330 378 Q400 352 470 378 Z" stroke={F.leise} strokeWidth="6" fill={F.leise} />
      <g style={{ transform: `rotate(${winkel}deg)`, transformOrigin: '400px 78px', transition: 'transform 0.45s ease' }}><line x1="190" x2="610" y1="78" y2="78" stroke={F.leise} strokeWidth="7" strokeLinecap="round" /></g>
      <circle cx="400" cy="78" r="9" fill={Math.abs(diff) < 1e-9 ? F.gruen : F.rot} />
      <Schale s={w[0]} x={x} cx={190} dy={dy} /><Schale s={w[1]} x={x} cx={610} dy={-dy} />
    </svg>
  );
}

/* ---------- Graphen beider Seiten ---------- */
function Graphen({ g, l }: { g: [A, A]; l: Lauf }) {
  const f = useMemo(() => g.map((a) => { const k = kompiliere(a); return (u: number) => k({ [l.x]: u }); }), [g, l]), L = l.L.loesungen;
  const feld = useMemo(() => {
    const w = L.map((s) => s.wert), a = Math.min(...(w.length ? w : [0])), b = Math.max(...(w.length ? w : [0])), rand = Math.max(3, (b - a) * 0.6), x: [number, number] = [Math.min(a - rand, -1), Math.max(b + rand, 1)];
    const ys = w.map((v) => f[0](v)).concat(0, 1, f[0](0), f[1](0)).filter((v) => Number.isFinite(v) && Math.abs(v) < 1e6), u = Math.min(...ys), o = Math.max(...ys), h = Math.max(2, (o - u) * 0.35);
    return { x, y: [u - h, o + h] as [number, number] };
  }, [f, L]);
  return <Ebene feld={feld} gleich={false} beschreibung={`Graphen beider Seiten der Gleichung. ${L.length ? `Schnittstellen bei ${L.map((s) => fmt(s.wert)).join(' und ')}.` : 'Kein Schnittpunkt.'}`} zeichne={(s) => {
    s.achsen({ x: l.x, y: 'y' }); s.kurve(f[0], F.gelb, 3); s.kurve(f[1], F.blau, 3);
    for (const w of L) { const y = f[0](w.wert); if (!Number.isFinite(y)) continue; s.strecke(w.wert, 0, w.wert, y, F.gruen, 1.5, [5, 5]); s.punkt(w.wert, y, F.gruen, 7); s.text(`${l.x} ${w.exakt && Math.abs(Number(w.wert.toFixed(3)) - w.wert) < 1e-12 ? '=' : '≈'} ${fmt(w.wert)}`, w.wert, 0, F.gruen, 8, -10); }
    s.text('linke Seite', s.feld.x[0], s.feld.y[1], F.gelb, 14, 24); s.text('rechte Seite', s.feld.x[0], s.feld.y[1], F.blau, 14, 46);
  }} />;
}

/* ---------- Selbst umformen ---------- */
function Selbst({ start, x, probe, wert, melde }: { start: [Seite, Seite]; x: string; probe: boolean; wert: number; melde: SimProps['melde'] }) {
  const [verlauf, setVerlauf] = useState<{ g: [Seite, Seite]; op: string }[]>([{ g: start, op: '' }]), jetzt = verlauf[verlauf.length - 1].g, [[a, b], [c, d]] = jetzt;
  const p = ([m, n]: Seite): Poly => [n, m], zurueck = (q: Poly): Seite => [q[1] ?? NULL, q[0] ?? NULL];
  const minus = (s: Seite, op: string) => setVerlauf([...verlauf, { g: [zurueck(pMinus(p(jetzt[0]), p(s))), zurueck(pMinus(p(jetzt[1]), p(s)))], op }]);
  const teile = (k: Bruch) => setVerlauf([...verlauf, { g: jetzt.map((s) => zurueck(pSkal(p(s), br(1).durch(k)))) as [Seite, Seite], op: `: ${k.istNegativ ? `(${k.text()})` : k.text()}` }]);
  const eins = br(1), fertig = (a.gleich(eins) && b.istNull && c.istNull) || (c.gleich(eins) && d.istNull && a.istNull), entartet = a.istNull && c.istNull;
  const teiler = [a, c, b, d].filter((k) => !k.istNull && !k.gleich(eins)).filter((k, i, l) => l.findIndex((y) => y.gleich(k)) === i).slice(0, 3);
  const text = (s: Seite) => tex(lies(`${s[0].text()}*${x} + (${s[1].text()})`)), diff = probe ? a.wert() * wert + b.wert() - c.wert() * wert - d.wert() : 0, n = verlauf.length - 1;
  useEffect(() => { melde([{ label: 'Umformungen', wert: String(n) }]); }, [n, melde]);
  return (
    <>
      <div className="gleichungszeile"><Tex block>{`${text(jetzt[0])} ${probe && Math.abs(diff) > 1e-9 ? '\\ne' : '='} ${text(jetzt[1])}`}</Tex></div>
      <Waage w={jetzt} x={x} diff={diff} />
      <div className="umformen" role="group" aria-label="Auf beiden Seiten">
        {fertig || entartet ? <p className="gut" role="status">{fertig ? `Gelöst in ${n} ${n === 1 ? 'Schritt' : 'Schritten'}.` : b.gleich(d) ? 'Beide Seiten sind immer gleich. Jede Zahl ist eine Lösung.' : 'Die Seiten sind nie gleich. Es gibt keine Lösung.'}</p> : <>
          <span className="leise">Auf beiden Seiten:</span>
          <button type="button" className="knopf klein" onClick={() => minus([NULL, eins], '− 1')}>− 1</button><button type="button" className="knopf klein" onClick={() => minus([NULL, br(-1)], '+ 1')}>+ 1</button>
          <button type="button" className="knopf klein" onClick={() => minus([eins, NULL], `− ${x}`)}>− {x}</button><button type="button" className="knopf klein" onClick={() => minus([br(-1), NULL], `+ ${x}`)}>+ {x}</button>
          {teiler.map((k) => <button key={k.text()} type="button" className="knopf klein" onClick={() => teile(k)}>: {k.istNegativ ? `(${k.text().replace('-', '−')})` : k.text()}</button>)}
        </>}
        {n > 0 && <button type="button" className="knopf klein" onClick={() => setVerlauf(verlauf.slice(0, -1))}>Letzte zurücknehmen</button>}
      </div>
    </>
  );
}

function Ansicht({ p, neustart, melde }: SimProps) {
  const l = loese(p.gleichung), selbst = p.modus === 'selbst';
  useEffect(() => { if (!selbst) melde([]); }, [selbst, melde]);
  if (typeof l === 'string') return <div className="meldung"><p>{l}</p></div>;
  const i = Math.min(p.schritt, l.stand.length - 1), g = l.stand[i], s = l.L.schritte[i], w = alsWaage(g, l.x);
  if (selbst) { const start = alsWaage(l.stand[0], l.x); return start ? <div className="gleichungsbild selbst"><Selbst key={`${p.gleichung}-${neustart}`} start={start} x={l.x} probe={p.probe} wert={p.x} melde={melde} /></div> : <div className="meldung"><p>Selbst umformen geht mit linearen Gleichungen. Wähle für diese „Schritt für Schritt“.</p></div>; }
  const diff = w && p.probe ? (w[0][0].wert() - w[1][0].wert()) * p.x + w[0][1].wert() - w[1][1].wert() : 0;
  return (
    <div className="gleichungsbild">
      <div className="gleichungszeile">{s.tex && <Tex block>{s.tex}</Tex>}{s.op && <span className="umformung-gross">beide Seiten <Tex>{s.op}</Tex></span>}</div>
      {w && p.bild === 'waage' ? <Waage w={w} x={l.x} diff={diff} /> : <div className="gleichungsgraph"><Graphen g={g} l={l} /></div>}
    </div>
  );
}

const sim: SimDefinition = {
  statisch: true,
  params: [
    { typ: 'eingabe', key: 'gleichung', label: 'Gleichung', start: '2x + 3 = 11', pruefe: (q) => { const l = loese(q); return typeof l === 'string' ? l : null; }, vorschlaege: ['2x + 3 = 11', '5x - 2 = 2x + 7', 'x^2 - 5x + 6 = 0', '2/x + 1 = 3', 'sqrt(x + 6) = x', '2^x = 10', 'ln(x) = 1'], hinweis: 'Zum Beispiel 3(x - 2) = x + 4 oder x^2 = 3x' },
    { typ: 'auswahl', key: 'modus', label: 'Arbeitsweise', start: 'schritte', optionen: [{ wert: 'schritte', label: 'Schritt für Schritt' }, { wert: 'selbst', label: 'Selbst umformen' }], wenn: istLinear },
    { typ: 'auswahl', key: 'bild', label: 'Darstellung', start: 'waage', optionen: [{ wert: 'waage', label: 'Waage' }, { wert: 'graph', label: 'Graphen beider Seiten' }], wenn: (p) => p.modus === 'schritte' && istLinear(p) },
    { typ: 'schalter', key: 'probe', label: 'Eine Zahl einsetzen', start: false, hinweis: 'Die Waage kippt, wenn die Zahl nicht passt.', wenn: (p) => istLinear(p) && (p.modus === 'selbst' || p.bild === 'waage') },
    { typ: 'regler', key: 'x', label: 'Eingesetzte Zahl', min: -10, max: 10, schritt: 0.5, start: 0, wenn: (p) => p.probe && istLinear(p) && (p.modus === 'selbst' || p.bild === 'waage') },
    { typ: 'regler', key: 'schritt', label: 'Schritt', min: 0, max: 30, schritt: 1, start: 0 },
  ],
  schritte: (p) => { const l = loese(p.gleichung); return typeof l === 'string' || (p.modus === 'selbst' && istLinear(p)) ? undefined : l.L.schritte.map((s, i) => ({ titel: i === 0 ? l.L.typ : i === l.L.schritte.length - 1 ? 'Ergebnis' : s.op ? 'Auf beiden Seiten' : 'Umformen', text: i === 0 ? l.L.methode : s.text })); },
  werte: (p) => {
    const l = loese(p.gleichung); if (typeof l === 'string') return [];
    const { L } = l, r = [{ label: 'Art', wert: L.typ }];
    if (p.modus !== 'selbst') r.push({ label: 'Lösungen', wert: L.alle ? 'alle Zahlen' : L.loesungen.length ? L.loesungen.map((w) => { const g = Math.abs(Number(w.wert.toFixed(4)) - w.wert) < 1e-12; return g ? fmt(w.wert, 5) : `${w.exakt ? `$${w.tex}$ ` : ''}≈ ${fmt(w.wert, 5)}`; }).join('; ') : 'keine reelle' });
    const w = alsWaage(l.stand[0], l.x);
    if (p.probe && w) { const [a, b] = w.map(([m, n]) => m.wert() * p.x + n.wert()); r.push({ label: 'linke Seite', wert: fmt(a, 5) }, { label: 'rechte Seite', wert: fmt(b, 5) }); }
    return r;
  },
  modell: 'Die Waage zeigt eine Gleichung als Gleichgewicht. Negative Glieder hängen als Ballons über der Schale und ziehen nach oben. Graphen sind gezeichnete Näherungen, die Lösungen selbst werden wo möglich exakt berechnet und durch Einsetzen geprüft.',
  hilfe: 'Gelb steht für die linke Seite und für x, blau für die rechte Seite und für Zahlen.',
  Ansicht,
};
export default sim;
