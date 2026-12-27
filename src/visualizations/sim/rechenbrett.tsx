import { useEffect, useRef, useState } from 'react';
import { inWorten } from '../../mathe/zahlen';
import { F } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';

const STELLEN = [
  { kurz: 'E', eins: 'Einer', viele: 'Einer', farbe: F.gelb }, { kurz: 'Z', eins: 'Zehner', viele: 'Zehner', farbe: F.blau }, { kurz: 'H', eins: 'Hunderter', viele: 'Hunderter', farbe: F.rot },
  { kurz: 'T', eins: 'Tausender', viele: 'Tausender', farbe: F.gruen }, { kurz: 'ZT', eins: 'Zehntausender', viele: 'Zehntausender', farbe: F.gelb }, { kurz: 'HT', eins: 'Hunderttausender', viele: 'Hunderttausender', farbe: F.blau }, { kurz: 'M', eins: 'Million', viele: 'Millionen', farbe: F.rot },
];
const MAX = 9999999;
const grp = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '\u202f');
/** Zahlwort bis 9 999 999 */
export function zahlwort(n: number): string {
  if (n < 1e6) return inWorten(n);
  const m = Math.floor(n / 1e6), r = n % 1e6;
  return (m === 1 ? 'eine Million' : `${inWorten(m)} Millionen`) + (r ? ` ${inWorten(r)}` : '');
}

/** Zehnersystemblock der Stelle i: Würfel, Stange, Platte, dann wieder von vorn mit Tausenderwürfeln */
function Block({ i, farbe }: { i: number; farbe: string }) {
  const art = i % 3, gitter = i < 4, st = { fill: farbe, stroke: F.grund, strokeWidth: 0.8 };
  if (i === 0) return <svg viewBox="0 0 12 12" width="14" aria-hidden><rect x="1" y="1" width="10" height="10" rx="1" {...st} /></svg>;
  if (art === 1) return <svg viewBox="0 0 11 82" width="11" style={{ height: 'auto' }} aria-hidden><rect x="1" y="1" width="9" height="80" rx="1" {...st} />{gitter && Array.from({ length: 9 }, (_, k) => <path key={k} d={`M1 ${9 + 8 * k}H10`} stroke={F.grund} strokeWidth="0.8" />)}{!gitter && <path d="M1 27.7H10M1 54.3H10" stroke={F.grund} />}</svg>;
  if (art === 2) return <svg viewBox="0 0 62 62" width="42" aria-hidden><rect x="1" y="1" width="60" height="60" rx="1" {...st} />{gitter && Array.from({ length: 9 }, (_, k) => <path key={k} d={`M1 ${7 + 6 * k}H61M${7 + 6 * k} 1V61`} stroke={F.grund} strokeWidth="0.7" />)}{!gitter && <path d="M21 1V61M41 1V61M1 21H61M1 41H61" stroke={F.grund} />}</svg>;
  return <svg viewBox="0 0 62 62" width="42" aria-hidden><path d="M1 16L16 1H61L46 16Z" {...st} /><path d="M46 16L61 1V46L46 61Z" {...st} fillOpacity={0.6} /><rect x="1" y="16" width="45" height="45" {...st} fillOpacity={0.85} />{gitter && <path d="M10 16V61M19 16V61M28 16V61M37 16V61M1 25H46M1 34H46M1 43H46M1 52H46" stroke={F.grund} strokeWidth="0.7" />}</svg>;
}

function Ansicht({ p, setze }: SimProps) {
  const n = Math.max(0, Math.min(MAX, Math.round(p.zahl))), ziffern = String(n).split('').reverse().map(Number), breite = Math.max(3, ziffern.length), alt = useRef(n), [text, setText] = useState('');
  const setzeZahl = (v: number, t = '') => { v = Math.max(0, Math.min(MAX, v)); alt.current = v; setText(t); setze({ zahl: v }); };
  useEffect(() => { if (alt.current !== n) { alt.current = n; setText(''); } }, [n]);
  const aendere = (i: number, d: number) => {
    const z = ziffern[i] ?? 0, w = 10 ** i, v = n + d * w; if (v < 0 || v > MAX) return;
    const naechste = STELLEN[i + 1];
    setzeZahl(v, d > 0 && z === 9 && naechste ? `10 ${STELLEN[i].viele} sind 1 ${naechste.eins}.` : d < 0 && z === 0 && naechste ? `Aus 1 ${naechste.eins} werden 10 ${STELLEN[i].viele}. Einer davon kommt weg.` : '');
  };
  const teile = ziffern.map((z, i) => ({ z, i })).filter((t) => t.z).reverse();
  const knopf = { minHeight: 44, width: '100%', maxWidth: 76, justifyContent: 'center', fontSize: '1.4rem', fontWeight: 640, padding: 0 } as const;
  const spalten = Array.from({ length: breite }, (_, k) => breite - 1 - k);
  return (
    <div style={{ display: 'grid', gap: '1rem', justifyItems: 'center' }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 'clamp(2.2rem, 9vw, 3.6rem)', fontWeight: 660, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>{grp(n)}</div>
        <div style={{ color: F.leise, fontSize: '1.1rem', overflowWrap: 'break-word' }}>{zahlwort(n).replace(/(tausend|hundert|und)(?=.)/g, '$1\u00ad')}</div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${breite}, minmax(0, 1fr))`, width: '100%', maxWidth: breite * 128, border: `1px solid ${F.linie}`, borderRadius: 12, overflow: 'hidden' }}>
        {spalten.map((i) => {
          const s = STELLEN[i], z = ziffern[i] ?? 0;
          return (
            <div key={i} role="group" aria-label={s.viele} style={{ display: 'grid', gridTemplateRows: 'auto auto 15.5rem auto auto', justifyItems: 'center', gap: 8, padding: '0 4px 10px', borderLeft: i === breite - 1 ? 0 : `1px solid ${F.linie}`, background: F.flaeche }}>
              <div title={s.viele} style={{ alignSelf: 'stretch', width: 'calc(100% + 8px)', textAlign: 'center', padding: '6px 0', background: s.farbe, color: F.grund, fontWeight: 680, fontSize: '1.15rem' }}>{s.kurz}</div>
              <button type="button" className="knopf" style={knopf} aria-label={`1 ${s.eins} dazu`} disabled={n + 10 ** i > MAX} onClick={() => aendere(i, 1)}>+</button>
              {p.darstellung === 'bloecke'
                ? <div style={{ alignSelf: 'end', display: 'flex', flexWrap: 'wrap-reverse', justifyContent: 'center', alignItems: 'end', gap: i % 3 === 2 || (i && i % 3 === 0) ? 3 : 4, maxWidth: i === 0 ? 66 : i % 3 === 1 ? 70 : 92, maxHeight: '100%', overflow: 'hidden' }}>{Array.from({ length: z }, (_, k) => <Block key={k} i={i} farbe={s.farbe} />)}</div>
                : <svg viewBox="0 0 60 248" preserveAspectRatio="xMidYMax meet" style={{ height: '15.5rem', maxWidth: '100%' }} aria-hidden><path d="M30 0V244" stroke={F.leise} strokeWidth="4" /><path d="M6 246H54" stroke={F.leise} strokeWidth="4" strokeLinecap="round" />{Array.from({ length: z }, (_, k) => <ellipse key={k} cx="30" cy={232 - k * 25.4 - (k > 4 ? 6 : 0)} rx="25" ry="12" fill={s.farbe} fillOpacity={k > 4 ? 0.72 : 1} stroke={F.grund} strokeWidth="1.5" />)}</svg>}
              <div style={{ fontSize: '2rem', fontWeight: 660, lineHeight: 1.1, color: z ? F.text : F.leise }}>{z}</div>
              <button type="button" className="knopf" style={knopf} aria-label={`1 ${s.eins} weg`} disabled={n < 10 ** i} onClick={() => aendere(i, -1)}>−</button>
            </div>
          );
        })}
      </div>
      {breite < 7 && <button type="button" className="knopf klein" onClick={() => setzeZahl(n + 10 ** breite, `Neue Stelle: ${STELLEN[breite].viele}.`)}>+ 1 {STELLEN[breite].eins}</button>}
      <p role="status" style={{ minHeight: '1.6em', fontSize: '1.15rem', color: F.gruen, textAlign: 'center', fontWeight: 560 }}>{text}</p>
      <p style={{ fontSize: '1.15rem', textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>{teile.length ? teile.map((t, k) => <span key={t.i}>{k > 0 && ' + '}<span style={{ color: STELLEN[t.i].farbe, fontWeight: 600, whiteSpace: 'nowrap' }}>{t.z} · {grp(10 ** t.i)}</span></span>) : '0'} = {grp(n)}</p>
    </div>
  );
}

const sim: SimDefinition = {
  statisch: true, frei: true,
  params: [
    { typ: 'regler', key: 'zahl', label: 'Zahl', min: 0, max: MAX, schritt: 1, start: 342, zeige: grp },
    { typ: 'auswahl', key: 'darstellung', label: 'Material', start: 'perlen', optionen: [{ wert: 'perlen', label: 'Perlen' }, { wert: 'bloecke', label: 'Blöcke' }] },
  ],
  werte: (p) => { const n = Math.round(p.zahl), t = String(n).split('').reverse(); return [{ label: 'Stellen', wert: t.map((z, i) => ({ z, i })).filter((q) => q.z !== '0').reverse().map((q) => `${q.z} ${STELLEN[q.i].kurz}`).join(' ') || '0 E' }, { label: 'Quersumme', wert: String(t.reduce((s, z) => s + Number(z), 0)) }]; },
  modell: 'Jede Stelle ist zehnmal so viel wert wie die rechts daneben. Die Blöcke zeigen, dass immer zehn zusammengehören. Ihre Größen sind nicht maßstäblich gezeichnet.',
  hilfe: 'Lege mit + Perlen dazu und nimm sie mit − weg. Bei 10 gleichen wird gewechselt.',
  Ansicht,
};
export default sim;
