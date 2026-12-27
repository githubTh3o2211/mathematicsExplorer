import { useRef } from 'react';
import { F } from '../Canvas2D';
import type { SimDefinition, SimProps } from '../types';

/** Alle Münzen und die Scheine bis 200 €, Werte in Cent */
const GELD = [20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50, 20, 10, 5, 2, 1];
const MAX = 20000;
/** Betrag in Cent mit möglichst wenigen Scheinen und Münzen. Beim Euro findet „immer das größte zuerst“ stets die kleinste Anzahl. */
export function stueckelung(cent: number): number[] { const out: number[] = []; for (const g of GELD) while (cent >= g) { out.push(g); cent -= g; } return out; }
const euro = (c: number) => `${(c / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const name = (c: number) => (c >= 100 ? `${c / 100} Euro` : `${c} Cent`);
const SCHEIN: Record<number, string> = { 500: F.leise, 1000: F.rot, 2000: F.blau, 5000: '#f0a35e', 10000: F.gruen, 20000: F.gelb };

function Stueck({ c }: { c: number }) {
  const t = { textAnchor: 'middle' as const, fontWeight: 720, fontFamily: '"Archivo Variable", system-ui, sans-serif', fill: F.grund };
  if (c >= 500) return <svg viewBox="0 0 96 52" width="86" aria-hidden><rect x="1.5" y="1.5" width="93" height="49" rx="4" fill={SCHEIN[c]} stroke={F.grund} strokeOpacity="0.4" strokeWidth="2" /><path d="M62 44V22a12 12 0 0 1 24 0V44" fill="none" stroke={F.grund} strokeOpacity="0.35" strokeWidth="4" /><text x="33" y="35" fontSize="25" {...t}>{c / 100}</text></svg>;
  const kupfer = '#d98a63', gold = F.gelb, silber = '#cfd9d8', r = { 200: 27, 100: 25, 50: 26, 20: 24, 10: 21.5, 5: 22.5, 2: 20.5, 1: 18.5 }[c]!;
  const aussen = c === 200 ? silber : c === 100 ? gold : c >= 10 ? gold : kupfer, innen = c === 200 ? gold : c === 100 ? silber : aussen;
  return <svg viewBox="0 0 56 56" width="62" aria-hidden><circle cx="28" cy="28" r={r} fill={aussen} stroke={F.grund} strokeOpacity="0.45" strokeWidth="1.5" /><circle cx="28" cy="28" r={r * 0.72} fill={innen} stroke={F.grund} strokeOpacity="0.25" strokeWidth="1.5" /><text x="28" y={30} fontSize={c >= 100 ? 21 : 18} {...t}>{c >= 100 ? c / 100 : c}</text><text x="28" y={42} fontSize={c >= 100 ? 14 : 12} {...t}>{c >= 100 ? '€' : 'ct'}</text></svg>;
}

function Ansicht({ p, setze }: SimProps) {
  const preis = Math.max(1, Math.min(MAX, Math.round(p.betrag * 100))), gezahlt = Math.max(0, Math.min(MAX, Math.round(p.gezahlt * 100))), gelegt = useRef<number[]>([]);
  // Selbst gelegte Stücke bleiben liegen. Kommt der Betrag vom Regler, wird er mit wenigen Stücken gelegt.
  if (gelegt.current.reduce((s, c) => s + c, 0) !== gezahlt) gelegt.current = stueckelung(gezahlt);
  const lege = (n: number[]) => { const s = n.reduce((a, c) => a + c, 0); if (s > MAX) return; gelegt.current = n.length > 40 ? stueckelung(s) : n; setze({ gezahlt: s / 100 }); };
  const diff = gezahlt - preis, zurueck = diff > 0 ? stueckelung(diff) : [];
  const kasten = { background: F.flaeche, border: `1px solid ${F.linie}`, borderRadius: 12, padding: '0.7rem 0.9rem' } as const, stueck = { background: 'none', border: 0, padding: 2, cursor: 'pointer', display: 'grid', placeItems: 'center', minWidth: 44, minHeight: 44 } as const, reihe = { display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center', minHeight: 62 } as const;
  const kopf = (t: string, b: string, farbe: string) => <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, fontSize: '1.15rem', fontWeight: 600 }}><span>{t}</span><span style={{ color: farbe, fontSize: '1.7rem', fontWeight: 680, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{b}</span></div>;
  return (
    <div style={{ display: 'grid', gap: '0.8rem' }}>
      <div style={{ ...kasten, borderColor: F.gelb }}>{kopf('Das kostet es', euro(preis), F.gelb)}</div>
      <div style={kasten}>
        {kopf('Das gibst du', euro(gezahlt), F.blau)}
        <div style={reihe}>{gelegt.current.length ? gelegt.current.map((c, i) => <button key={i} type="button" style={stueck} title="Wegnehmen" aria-label={`${name(c)} wegnehmen`} onClick={() => lege(gelegt.current.filter((_, k) => k !== i))}><Stueck c={c} /></button>) : <span style={{ color: F.leise }}>Lege unten Geld dazu.</span>}</div>
      </div>
      <div style={{ ...kasten, borderColor: diff < 0 ? F.rot : F.gruen }} role="status">
        {diff > 0 ? kopf('Rückgeld', euro(diff), F.gruen) : diff < 0 ? kopf('Es fehlen noch', euro(-diff), F.rot) : kopf('Passend bezahlt', euro(0), F.gruen)}
        {diff > 0 && <div style={reihe}>{zurueck.map((c, i) => <span key={i} role="img" aria-label={name(c)} style={{ display: 'grid', placeItems: 'center', minWidth: 44 }}><Stueck c={c} /></span>)}</div>}
      </div>
      <div style={{ ...kasten, background: 'none' }}>
        <div style={{ color: F.leise, marginBottom: 4 }}>Dein Geldbeutel: antippen und hinlegen</div>
        <div style={{ ...reihe, justifyContent: 'center' }}>{GELD.map((c) => <button key={c} type="button" style={{ ...stueck, opacity: gezahlt + c > MAX ? 0.35 : 1 }} disabled={gezahlt + c > MAX} aria-label={`${name(c)} hinlegen`} onClick={() => lege([...gelegt.current, c].sort((a, b) => b - a))}><Stueck c={c} /></button>)}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginTop: 8 }}>
          <button type="button" className="knopf klein" onClick={() => lege([])}>Alles zurück</button>
          <button type="button" className="knopf klein" onClick={() => lege(stueckelung(preis))}>Passend legen</button>
        </div>
      </div>
    </div>
  );
}

const zeige = (v: number) => (Math.round(v * 100) / 100).toLocaleString('de-DE', { minimumFractionDigits: 2 });
const sim: SimDefinition = {
  statisch: true, frei: true,
  params: [
    { typ: 'regler', key: 'betrag', label: 'Preis', min: 0.01, max: 200, schritt: 0.01, start: 7.35, einheit: '€', zeige },
    { typ: 'regler', key: 'gezahlt', label: 'Bezahlt mit', min: 0, max: 200, schritt: 0.01, start: 10, einheit: '€', zeige },
  ],
  werte: (p) => {
    const b = Math.round(p.betrag * 100), d = Math.round(p.gezahlt * 100) - b;
    return [{ label: 'Preis in Cent', wert: `${b} ct` }, { label: 'Passend braucht man', wert: `${stueckelung(b).length} Stück` }, d >= 0 ? { label: 'Rückgeld', wert: `${euro(d)}` } : { label: 'Es fehlen', wert: euro(-d) }, ...(d > 0 ? [{ label: 'Ergänzen', wert: `${euro(b)} + ${euro(d)}` }, { label: 'Stücke zurück', wert: String(stueckelung(d).length) }] : [])];
  },
  modell: 'Münzen und Scheine sind vereinfacht gezeichnet. Das Rückgeld besteht immer aus möglichst wenigen Stücken. An echten Kassen liegt nicht immer jedes Stück bereit.',
  hilfe: 'Tippe Geld im Geldbeutel an, dann liegt es auf dem Tisch. Noch einmal antippen nimmt es weg.',
  Ansicht,
};
export default sim;
