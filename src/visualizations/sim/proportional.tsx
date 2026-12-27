import { ggt } from '../../mathe/zahlen';
import { fmt } from '../../utils/format';
import { F } from '../Canvas2D';
import { Ebene, type Stift } from '../Ebene';
import type { SimDefinition, SimProps } from '../types';

/** z/n als Dezimalzahl. Bricht sie nicht spätestens nach drei Stellen ab, dann gerundet mit ≈ */
export function quotient(z: number, n: number): string {
  const x = z / n, r = Math.round(x * 1000) / 1000;
  return (Number.isInteger((z * 1000) / n) ? '' : '≈ ') + fmt(r, 7);
}
const bruch = (z: number, n: number) => { const g = ggt(z, n); return n / g === 1 ? '' : `${z / g}/${n / g}`; };

function Ansicht({ p, setze }: SimProps) {
  const pro = p.art === 'proportional', { x1, y1, x2 } = p, eins: [number, number] = pro ? [y1, x1] : [x1 * y1, 1], y2: [number, number] = pro ? [y1 * x2, x1] : [x1 * y1, x2], w2 = y2[0] / y2[1], f = (x: number) => (pro ? (y1 / x1) * x : (x1 * y1) / x);
  const xm = Math.max(x1, x2) * (pro ? 1.25 : 1.6) + 0.5, ym = Math.max(y1, w2) * 1.28;
  const zeichne = (s: Stift) => {
    s.achsen({ x: pro ? 'Hefte' : 'Personen' }); s.text(pro ? 'Preis in €' : 'Zeit in h', 0, ym, F.text, 44, 18);
    s.kurve(f, F.gelb, 3, pro ? 0 : 0.05);
    for (const [x, y, farbe] of [[x1, y1, F.blau], [x2, w2, F.gruen]] as const) { if (!pro) s.vieleck([[0, 0], [x, 0], [x, y], [0, y]], farbe + '26'); s.strecke(x, 0, x, y, farbe, 2, [5, 5]); s.strecke(0, y, x, y, farbe, 2, [5, 5]); }
    s.text(`(${x1} | ${fmt(y1)})`, x1, y1, F.blau, pro ? -12 : 12, -10, 15, pro ? 'right' : 'left'); if (x1 !== x2) s.text(`(${x2} | ${quotient(...y2)})`, x2, w2, F.gruen, pro ? -12 : 12, -10, 15, pro ? 'right' : 'left');
  };
  const [ding, einheit] = pro ? [(n: number) => (n === 1 ? 'Heft' : 'Hefte'), '€'] : [(n: number) => (n === 1 ? 'Person' : 'Personen'), 'h'];
  const zeile = (n: number, wert: string, farbe: string) => <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 8, alignItems: 'center', background: F.flaeche, border: `1.5px solid ${farbe}`, borderRadius: 10, padding: '0.55rem 0.8rem', fontSize: '1.2rem', fontWeight: 620 }}><span style={{ textAlign: 'right' }}>{n} {ding(n)}</span><span style={{ color: F.leise }}>→</span><span style={{ color: farbe }}>{wert} {einheit}</span></div>;
  const pfeile = (l: string, r: string) => <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 8, color: F.leise, fontWeight: 620, padding: '0.1rem 0.8rem' }}><span style={{ textAlign: 'right' }}>↓ {l}</span><span style={{ visibility: 'hidden' }}>→</span><span>↓ {r}</span></div>;
  const xs = [...new Set([1, 2, 3, x1, x2, 2 * x1])].sort((a, b) => a - b), zelle = (x: number) => ({ padding: '0.35rem 0.55rem', textAlign: 'center' as const, border: `1px solid ${F.linie}`, color: x === x1 ? F.blau : x === x2 ? F.gruen : F.text, fontWeight: x === x1 || x === x2 ? 680 : 480, whiteSpace: 'nowrap' as const });
  const kopf = { padding: '0.35rem 0.55rem', textAlign: 'left' as const, border: `1px solid ${F.linie}`, color: F.leise, fontWeight: 500 };
  const zn = (x: number): [number, number] => (pro ? [y1 * x, x1] : [x1 * y1, x]);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 19rem), 1fr))', gap: '1rem 1.4rem', alignItems: 'start' }}>
      <div style={{ position: 'relative', height: 'clamp(18rem, 46vh, 25rem)' }}>
        <Ebene fest gleich={false} feld={{ x: [-xm * 0.09, xm], y: [-ym * 0.1, ym] }} zeichne={zeichne} beschreibung={`${pro ? 'Ursprungsgerade' : 'Hyperbel'} durch (${x1} | ${y1})`}
          punkte={[{ id: 'p', x: x1, y: y1, farbe: F.blau }, ...(x1 === x2 ? [] : [{ id: 'q', x: x2, y: w2, farbe: F.gruen }])]}
          onPunkt={(id, x, y) => { const n = Math.max(1, Math.min(20, Math.round(x))); setze(id === 'p' ? { x1: n, y1: Math.max(1, Math.min(200, Math.round(y))) } : { x2: n }); }} />
      </div>
      <div style={{ display: 'grid', gap: '0.25rem' }}>
        <h3 style={{ marginBottom: 6 }}>Dreisatz</h3>
        {zeile(x1, fmt(y1), F.blau)}
        {pfeile(`: ${x1}`, pro ? `: ${x1}` : `· ${x1}`)}
        {zeile(1, quotient(...eins), F.leise)}
        {pfeile(`· ${x2}`, pro ? `· ${x2}` : `: ${x2}`)}
        {zeile(x2, quotient(...y2), F.gruen)}
        <p style={{ marginTop: 8, color: F.leise }}>{pro ? 'Auf beiden Seiten dasselbe rechnen: doppelt so viele Hefte, doppelter Preis.' : 'Auf der anderen Seite umgekehrt rechnen: doppelt so viele Personen, halbe Zeit.'}</p>
      </div>
      <div style={{ gridColumn: '1 / -1', overflowX: 'auto' }} tabIndex={0} role="region" aria-label="Wertetabelle">
        <table style={{ borderCollapse: 'collapse', fontVariantNumeric: 'tabular-nums', margin: '0 auto', fontSize: '1.05rem' }}><tbody>
          <tr><th scope="row" style={kopf}>{pro ? 'Hefte x' : 'Personen x'}</th>{xs.map((x) => <td key={x} style={zelle(x)}>{x}</td>)}</tr>
          <tr><th scope="row" style={kopf}>{pro ? 'Preis y in €' : 'Zeit y in h'}</th>{xs.map((x) => <td key={x} style={zelle(x)}>{quotient(...zn(x))}</td>)}</tr>
          <tr><th scope="row" style={kopf}>{pro ? 'y : x' : 'x · y'}</th>{xs.map((x) => <td key={x} style={{ ...zelle(x), color: F.gelb }}>{pro ? quotient(y1, x1) : fmt(x1 * y1, 6)}</td>)}</tr>
        </tbody></table>
      </div>
    </div>
  );
}

const pro = (p: any) => p.art === 'proportional';
const sim: SimDefinition = {
  statisch: true, frei: true,
  params: [
    { typ: 'auswahl', key: 'art', label: 'Zuordnung', start: 'proportional', optionen: [{ wert: 'proportional', label: 'Proportional: je mehr, desto mehr' }, { wert: 'antiproportional', label: 'Antiproportional: je mehr, desto weniger' }] },
    { typ: 'regler', key: 'x1', label: 'Bekannt: Anzahl', name: (p) => (pro(p) ? 'Bekannt: Hefte' : 'Bekannt: Personen'), min: 1, max: 20, schritt: 1, start: 4 },
    { typ: 'regler', key: 'y1', label: 'Bekannt: Wert', name: (p) => (pro(p) ? 'Bekannt: Preis in €' : 'Bekannt: Zeit in h'), min: 1, max: 200, schritt: 1, start: 12 },
    { typ: 'regler', key: 'x2', label: 'Gesucht für', name: (p) => (pro(p) ? 'Gesucht für Hefte' : 'Gesucht für Personen'), min: 1, max: 20, schritt: 1, start: 7 },
  ],
  werte: (p) => {
    const { x1, y1, x2 } = p, [z, n] = pro(p) ? [y1 * x2, x1] : [x1 * y1, x2], b = bruch(z, n), q = quotient(z, n);
    return [{ label: pro(p) ? 'Quotient y : x' : 'Produkt x · y', wert: pro(p) ? quotient(y1, x1) : fmt(x1 * y1, 6) }, { label: 'Gesucht', wert: `${q} ${pro(p) ? '€' : 'h'}` }, ...(q.startsWith('≈') ? [{ label: 'Genau', wert: `${b} ${pro(p) ? '€' : 'h'}` }] : []), { label: 'Gleichung', wert: pro(p) ? `y = ${bruch(y1, x1) || fmt(y1 / x1)} · x` : `y = ${fmt(x1 * y1, 6)} : x` }];
  },
  modell: 'Der Dreisatz gilt nur, wenn die Zuordnung wirklich proportional oder antiproportional ist. Mengenrabatt oder Personen, die sich im Weg stehen, passen nicht dazu.',
  hilfe: 'Ziehe den blauen Punkt (bekannt) oder den grünen Punkt (gesucht).',
  Ansicht,
};
export default sim;
