import { useEffect, useMemo, useRef, useState } from 'react';
import { F } from '../Canvas2D';
import type { Schritt, SimDefinition, SimProps } from '../types';

export type Op = 'plus' | 'minus' | 'mal' | 'geteilt';
interface Zelle { r: number; c: number; t: string; ab: number; bis?: number; art: 'ziffer' | 'klein' | 'ergebnis' | 'zeichen'; /** ab diesem Schritt durchgestrichen */ weg?: number }
export interface Rechenweg { spalten: number; zeilen: number; zellen: Zelle[]; striche: { r: number; von: number; bis: number; ab: number }[]; marken: { r: number; c: number; s: number }[]; schritte: Schritt[]; ergebnis: string }

const ZEICHEN: Record<Op, string> = { plus: '+', minus: '−', mal: '·', geteilt: ':' };
const STELLE = ['Einer', 'Zehner', 'Hunderter', 'Tausender', 'Zehntausender', 'Hunderttausender', 'Millionen', 'Zehnmillionen', 'Hundertmillionen'];
const ziffern = (n: number) => String(n).split('').map(Number);
const grp = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, n >= 10000 ? '\u202f' : '');

/** Alle Kästchen und Schritte einer schriftlichen Rechnung für ganze Zahlen a ≥ 0, b ≥ 0 (beim Teilen b ≥ 1) */
export function rechenweg(op: Op, a: number, b: number): Rechenweg {
  const w: Rechenweg = { spalten: 0, zeilen: 0, zellen: [], striche: [], marken: [], schritte: [], ergebnis: '' };
  const S = () => w.schritte.length, neu = (titel: string, text: string) => { w.schritte.push({ titel, text }); };
  const setze = (r: number, c: number, t: string | number, art: Zelle['art'] = 'ziffer', ab = S()) => { const z: Zelle = { r, c, t: String(t), ab, art }; w.zellen.push(z); return z; };
  const zahl = (r: number, ende: number, n: number, art: Zelle['art'] = 'ziffer', ab = S()) => { const z = ziffern(n); z.forEach((d, i) => setze(r, ende - z.length + 1 + i, d, art, ab)); return ende - z.length + 1; };
  const marke = (r: number, c: number) => { w.marken.push({ r, c, s: S() }); };

  if (op === 'plus') {
    const L = Math.max(String(a + b).length, String(a).length, String(b).length), da = ziffern(a).reverse(), db = ziffern(b).reverse(); let u = 0;
    w.spalten = L + 1; w.zeilen = 4; zahl(0, L, a); zahl(1, L, b); setze(1, 0, '+', 'zeichen'); w.striche.push({ r: 3, von: 0, bis: L, ab: 0 });
    neu('Untereinander schreiben', 'Einer unter Einer, Zehner unter Zehner. Gerechnet wird von rechts nach links.');
    for (let i = 0; i < Math.max(da.length, db.length); i++) {
      const x = da[i], y = db[i], s = (x ?? 0) + (y ?? 0) + u, c = L - i, teile = [x, y].filter((v) => v !== undefined);
      [0, 1].forEach((r) => marke(r, c)); if (u) marke(2, c);
      setze(3, c, s % 10, 'ergebnis'); if (s > 9) setze(2, c - 1, 1, 'klein');
      neu(STELLE[i], `${teile.join(' + ')}${u ? ' + 1 (Übertrag)' : ''}${teile.length > 1 || u ? ` = ${s}` : ''}. ${s > 9 ? `Schreibe ${s % 10}, übertrage 1 zu den ${STELLE[i + 1]}${/r$/.test(STELLE[i + 1]) ? 'n' : ''}.` : `Schreibe ${s}.`}`);
      u = s > 9 ? 1 : 0;
    }
    if (u) { marke(2, 1); setze(3, 1, 1, 'ergebnis'); neu('Letzter Übertrag', 'Vorn steht nur noch der Übertrag 1. Schreibe ihn ins Ergebnis.'); }
    w.ergebnis = grp(a + b);
  } else if (op === 'minus') {
    const x = Math.max(a, b), y = Math.min(a, b), d = ziffern(x).reverse(), e = ziffern(y).reverse(), L = d.length, erg = String(x - y).length, klein: (Zelle | undefined)[] = [], oben: Zelle[] = [];
    w.spalten = L + 1; w.zeilen = 4;
    d.forEach((z, i) => { oben[i] = setze(1, L - i, z); }); zahl(2, L, y); setze(2, 0, '−', 'zeichen'); w.striche.push({ r: 3, von: 0, bis: L, ab: 0 });
    neu(a < b ? 'Erst tauschen' : 'Untereinander schreiben', a < b ? `${grp(a)} ist kleiner als ${grp(b)}, das Ergebnis ist also negativ. Rechne ${grp(b)} − ${grp(a)} und setze am Ende ein Minus davor.` : 'Einer unter Einer, Zehner unter Zehner. Ziehe von rechts nach links ab.');
    const aendere = (i: number, v: number) => { d[i] = v; const alt = klein[i]; if (alt) alt.bis = S(); else oben[i].weg = S(); klein[i] = setze(0, L - i, v, 'klein'); marke(0, L - i); };
    for (let i = 0; i < L; i++) {
      const s = e[i] ?? 0;
      if (d[i] < s) {
        let j = i + 1; while (d[j] === 0) j++;
        const von = d[i]; aendere(j, d[j] - 1); for (let k = j - 1; k > i; k--) aendere(k, 9); aendere(i, von + 10);
        neu(`${STELLE[i]}: entbündeln`, `${von} ist kleiner als ${s}. ${j === i + 1 ? `Wechsle 1 ${STELLE[j].replace('Millionen', 'Million')} in 10 ${STELLE[i]}` : `Links stehen Nullen. Wechsle ab der Stelle ${STELLE[j]}, dabei wird jede Null dazwischen zur 9`}. Jetzt sind es ${von + 10} ${STELLE[i]}.`);
      }
      const r = d[i] - s; marke(klein[i] ? 0 : 1, L - i); marke(2, L - i);
      if (i < erg) setze(3, L - i, r, 'ergebnis');
      neu(STELLE[i], `${i < e.length ? `${d[i]} − ${s} = ${r}` : `Es wird nichts abgezogen, ${d[i]} bleibt`}. ${i < erg ? `Schreibe ${r}.` : 'Eine Null ganz vorn schreibt man nicht.'}`);
    }
    if (a < b) { setze(3, L - erg, '−', 'ergebnis'); }
    w.ergebnis = (a < b ? '−' : '') + grp(x - y);
  } else if (op === 'mal') {
    const da = ziffern(a), db = ziffern(b), la = da.length, lb = db.length, letzte = la + lb;
    w.spalten = letzte + 1; w.zeilen = lb > 1 ? lb + 4 : 3; zahl(1, la - 1, a); setze(1, la, '·', 'zeichen'); zahl(1, letzte, b); w.striche.push({ r: 2, von: 0, bis: letzte, ab: 0 });
    neu('Aufschreiben', lb > 1 ? 'Nimm die erste Zahl mit jeder Ziffer der zweiten mal. Beginne mit der vordersten Ziffer.' : 'Nimm jede Ziffer der ersten Zahl mal, von rechts nach links.');
    db.forEach((f, j) => {
      const r = 2 + j, ende = la + 1 + j; let u = 0;
      if (f === 0 || a === 0) { marke(1, ende); setze(r, ende, 0, lb > 1 ? 'ziffer' : 'ergebnis'); neu(`Mal ${f}`, `${grp(a)} · ${f} = 0. Schreibe eine 0 unter die ${f}.`); return; }
      for (let i = la - 1; i >= 0; i--) {
        const s = f * da[i] + u, c = ende - (la - 1 - i); marke(1, i); marke(1, ende); if (u) marke(0, i);
        setze(r, c, s % 10, lb > 1 ? 'ziffer' : 'ergebnis'); if (!i && s > 9) setze(r, c - 1, Math.floor(s / 10), lb > 1 ? 'ziffer' : 'ergebnis');
        const m = Math.floor(s / 10); if (i && m) { setze(0, i - 1, m, 'klein').bis = S() + 2; }
        neu(`Mal ${f}`, `${f} · ${da[i]} = ${f * da[i]}${u ? `, plus ${u} gemerkt = ${s}` : ''}. ${i && m ? `Schreibe ${s % 10}, merke ${m}.` : `Schreibe ${s}${i === la - 1 && lb > 1 ? ` direkt unter die ${f}` : ''}.`}`);
        u = m;
      }
    });
    if (lb > 1) {
      const R = 2 + lb, erste = letzte - String(a * b).length + 1; let u = 0;
      setze(R - 1, 0, '+', 'zeichen'); w.striche.push({ r: R + 1, von: 0, bis: letzte, ab: S() });
      for (let c = letzte; c >= erste; c--) {
        const teile = w.zellen.filter((z) => z.c === c && z.r >= 2 && z.r < R && z.art === 'ziffer').map((z) => { marke(z.r, c); return Number(z.t); }), s = teile.reduce((p, v) => p + v, 0) + u;
        if (u) marke(R, c);
        const summe = [...teile, ...(u ? [u] : [])]; setze(R + 1, c, s % 10, 'ergebnis'); if (s > 9 && c > erste) setze(R, c - 1, Math.floor(s / 10), 'klein');
        neu(`Addieren: ${STELLE[letzte - c]}`, `${summe.join(' + ')}${summe.length > 1 ? ` = ${s}` : ''}. Schreibe ${s % 10}${s > 9 ? `, übertrage ${Math.floor(s / 10)}` : ''}.`);
        u = Math.floor(s / 10);
      }
    }
    w.ergebnis = grp(a * b);
  } else {
    const da = ziffern(a), la = da.length, lb = String(b).length, q = Math.floor(a / b), cq = la + lb + 3, lq = String(q).length;
    w.spalten = cq + lq; zahl(0, la, a); setze(0, la + 1, ':', 'zeichen'); zahl(0, la + 1 + lb, b); setze(0, la + lb + 2, '=', 'zeichen');
    neu('Aufschreiben', 'Geteilt wird von links nach rechts. Immer gleich: teilen, malnehmen, abziehen, nächste Ziffer herunterholen.');
    let pos = 0, cur = da[0], r = 0, k = 0;
    while (cur < b && pos < la - 1) cur = cur * 10 + da[++pos];
    const markiere = () => { for (let i = 0; i < String(cur).length; i++) marke(r, pos + 1 - i); };
    for (;;) {
      const z = Math.floor(cur / b); markiere(); setze(0, cq + k++, z, 'ergebnis');
      neu('Teilen', z ? `Wie oft passt ${b} in ${cur}? ${z}-mal. Schreibe ${z} ins Ergebnis.` : `${b} passt nicht in ${cur}. Schreibe 0 ins Ergebnis.`);
      let rest = cur;
      if (z) {
        const prod = z * b; rest = cur - prod; const c0 = zahl(r + 1, pos + 1, prod); setze(r + 1, c0 - 1, '−', 'zeichen'); w.striche.push({ r: r + 2, von: Math.min(c0 - 1, pos + 2 - String(cur).length), bis: pos + 1, ab: S() }); r += 2; zahl(r, pos + 1, rest);
        neu('Malnehmen und abziehen', `${z} · ${b} = ${prod}. Dann ${cur} − ${prod} = ${rest}.`);
      }
      if (pos === la - 1) { cur = rest; break; }
      pos++; cur = rest * 10 + da[pos]; marke(0, pos + 1); setze(r, pos + 1, da[pos]);
      neu('Herunterholen', `Hole die nächste Ziffer ${da[pos]} herunter. Jetzt geht es mit ${cur} weiter.`);
    }
    w.zeilen = r + 1; w.ergebnis = grp(q) + (cur ? ` Rest ${grp(cur)}` : ''); markiere();
  }
  neu('Fertig', `${grp(a)} ${ZEICHEN[op]} ${grp(b)} = ${w.ergebnis}. ${op === 'geteilt' ? `Probe: ${grp(Math.floor(a / b))} · ${grp(b)}${a % b ? ` + ${grp(a % b)}` : ''} = ${grp(a)}.` : `Überschlag: ${ueberschlag(op, a, b)}.`}`);
  return w;
}
const eineStelle = (n: number) => { if (!n) return 0; const e = 10 ** Math.floor(Math.log10(n)); return Math.round(n / e) * e; };
/** Überschlag mit Zahlen, die nur vorn eine Ziffer ungleich 0 haben. Beim Teilen so, dass es aufgeht. */
export function ueberschlag(op: Op, a: number, b: number): string {
  const x = eineStelle(a), y = eineStelle(b);
  if (op === 'geteilt') { const q = eineStelle(Math.round(a / y)); return a < b ? 'kleiner als 1' : `${grp(q * y)} : ${grp(y)} = ${grp(q)}`; }
  return `${grp(x)} ${ZEICHEN[op]} ${grp(y)} = ${op === 'plus' ? grp(x + y) : op === 'mal' ? grp(x * y) : x < y ? `−${grp(y - x)}` : grp(x - y)}`;
}

const lies = (p: any) => ({ op: p.op as Op, a: Math.max(0, Math.min(99999, Math.round(p.a))), b: Math.max(1, Math.min(9999, Math.round(p.b))) });

function Zahlfeld({ name, wert, max, min, setze }: { name: string; wert: number; min: number; max: number; setze: (n: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  return <input aria-label={name} inputMode="numeric" value={text ?? String(wert)} onBlur={() => setText(null)} onChange={(e) => { const t = e.target.value.replace(/\D/g, '').slice(0, String(max).length); setText(t); if (t && Number(t) >= min) setze(Math.min(max, Number(t))); }}
    style={{ width: `${String(max).length + 1.6}ch`, textAlign: 'center', fontSize: '1.45rem', fontWeight: 640, minHeight: 48, borderRadius: 8, border: `1px solid ${F.leise}`, background: F.grund, color: F.text }} />;
}

function Ansicht({ p, setze, neustart }: SimProps) {
  const { op, a, b } = lies(p), w = useMemo(() => rechenweg(op, a, b), [op, a, b]), s = Math.min(p.schritt, w.schritte.length - 1), alt = useRef({ neustart, k: `${op}${a} ${b}` });
  // Eine neue Aufgabe beginnt wieder beim ersten Schritt, außer ein Versuch hat den Schritt gerade vorgegeben
  useEffect(() => { const k = `${op}${a} ${b}`; if (alt.current.k !== k && alt.current.neustart === neustart) setze({ schritt: 0 }); alt.current = { neustart, k }; }, [op, a, b, neustart]);
  const Z = 40, rand = w.spalten > 11 ? 0 : 1, sp = w.spalten + 2 * rand, ze = w.zeilen + 1 + rand, x = (c: number) => (c + rand) * Z, y = (r: number) => (r + 0.5 + rand / 2) * Z, da = w.zellen.filter((z) => z.ab <= s && (z.bis === undefined || s < z.bis));
  return (
    <div style={{ display: 'grid', gap: '1rem', justifyItems: 'center', paddingBottom: innerWidth <= 620 ? '2.8rem' : 0 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', justifyContent: 'center' }}>
        <Zahlfeld name="Erste Zahl" wert={a} min={0} max={99999} setze={(n) => setze({ a: n })} />
        <div role="group" aria-label="Rechenart" style={{ display: 'flex', gap: 4 }}>{(Object.keys(ZEICHEN) as Op[]).map((o) => <button key={o} type="button" className="knopf" aria-pressed={o === op} aria-label={{ plus: 'plus', minus: 'minus', mal: 'mal', geteilt: 'geteilt durch' }[o]} style={{ minWidth: 38, minHeight: 48, justifyContent: 'center', fontSize: '1.4rem', fontWeight: 660, padding: 0 }} onClick={() => setze({ op: o })}>{ZEICHEN[o]}</button>)}</div>
        <Zahlfeld name="Zweite Zahl" wert={b} min={1} max={9999} setze={(n) => setze({ b: n })} />
      </div>
      <svg viewBox={`-1 -1 ${sp * Z + 2} ${ze * Z + 2}`} style={{ width: '100%', maxWidth: sp * 46, height: 'auto' }} role="img" aria-label={`Rechnung in Kästchen: ${w.schritte[s].text}`}>
        <rect width={sp * Z} height={ze * Z} fill={F.flaeche} rx="4" />
        <path d={Array.from({ length: sp + 1 }, (_, i) => `M${i * Z} 0V${ze * Z}`).join('') + Array.from({ length: ze + 1 }, (_, i) => `M0 ${i * Z}H${sp * Z}`).join('')} stroke={F.linie} strokeWidth="1" />
        {w.marken.filter((m) => m.s === s).map((m, i) => <rect key={i} x={x(m.c) + 2} y={y(m.r) + 2} width={Z - 4} height={Z - 4} rx="7" fill={F.gelb} fillOpacity="0.2" stroke={F.gelb} strokeWidth="1.5" />)}
        {w.striche.filter((l) => l.ab <= s).map((l, i) => <path key={i} d={`M${x(l.von) + 2} ${y(l.r)}H${x(l.bis + 1) - 2}`} stroke={F.text} strokeWidth="3" strokeLinecap="round" />)}
        {da.map((z, i) => {
          const neu = z.ab === s && s > 0, klein = z.art === 'klein', farbe = klein ? F.rot : z.art === 'ergebnis' ? F.gruen : z.art === 'zeichen' ? F.leise : z.weg !== undefined && z.weg <= s ? F.leise : F.text;
          return <g key={i}><text x={x(z.c) + Z / 2} y={y(z.r) + (klein ? 29 : 30)} textAnchor="middle" fontSize={klein ? 21 : 29} fontWeight={neu ? 760 : 580} fill={farbe} fontFamily='"Archivo Variable", system-ui, sans-serif'>{z.t}</text>{z.weg !== undefined && z.weg <= s && <path d={`M${x(z.c) + 9} ${y(z.r) + 32}L${x(z.c) + Z - 9} ${y(z.r) + 8}`} stroke={F.rot} strokeWidth="2.5" strokeLinecap="round" />}</g>;
        })}
      </svg>
    </div>
  );
}

const sim: SimDefinition = {
  statisch: true, frei: true,
  params: [
    { typ: 'auswahl', key: 'op', label: 'Rechenart', start: 'plus', optionen: [{ wert: 'plus', label: 'Plus (addieren)' }, { wert: 'minus', label: 'Minus (subtrahieren)' }, { wert: 'mal', label: 'Mal (multiplizieren)' }, { wert: 'geteilt', label: 'Geteilt (dividieren)' }] },
    { typ: 'regler', key: 'a', label: 'Erste Zahl', min: 0, max: 99999, schritt: 1, start: 3847, zeige: grp },
    { typ: 'regler', key: 'b', label: 'Zweite Zahl', min: 1, max: 9999, schritt: 1, start: 586, zeige: grp },
    { typ: 'regler', key: 'schritt', label: 'Schritt', min: 0, max: 60, schritt: 1, start: 0 },
  ],
  schritte: (p) => { const { op, a, b } = lies(p); return rechenweg(op, a, b).schritte; },
  werte: (p) => { const { op, a, b } = lies(p); return [{ label: 'Überschlag', wert: ueberschlag(op, a, b) }]; },
  modell: 'Beim Abziehen wird hier entbündelt, also gewechselt. Manche Schulen lernen stattdessen das Ergänzen. Beide Wege liefern dasselbe Ergebnis.',
  hilfe: 'Tippe eigene Zahlen in die Felder über dem Kästchenpapier. Mit „Schritt weiter“ rechnest du Stelle für Stelle.',
  Ansicht,
};
export default sim;
