import { Suspense, lazy, useId, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Inline, Tex } from '../components/Text';
import { Vorschau, Weg } from '../components/Weg';
import { GRAD } from '../content';
import type { Aufgabe } from '../content/schema';
import { latexZuText } from '../formula-editor/latex';
import { erfuellt, ersterFehler, pruefeFormel, pruefePunkte, pruefeText, pruefeZahl, type Urteil } from '../learning/pruefen';
import { START } from '../learning/plan';
import { kurz, lies, tex } from '../mathe/ausdruck';
import { tutor } from '../services/tutor';
import { fmt } from '../utils/format';
import { F } from '../visualizations/Canvas2D';
import { Ebene } from '../visualizations/Ebene';
import { fn } from '../visualizations/types';

const FormelFeld = lazy(() => import('../formula-editor/FormelFeld'));
type Art<K extends Aufgabe['art']> = Extract<Aufgabe, { art: K }>;
/** `pruefe` meldet ein Urteil. `endgueltig` heißt: kein weiterer Versuch, etwa bei Auswahlfragen. */
interface EingabeProps<K extends Aufgabe['art']> { a: Art<K>; fertig: boolean; urteile: (u: Urteil, endgueltig?: boolean) => void }

/** Mischt fest für diese Anzeige und nie in die Ausgangsreihenfolge */
function mische(n: number): number[] {
  const f = Array.from({ length: n }, (_, i) => i);
  do for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [f[i], f[j]] = [f[j], f[i]]; } while (n > 1 && f.every((v, i) => v === i));
  return f;
}
const Pruefen = ({ aus, text = 'Prüfen' }: { aus: boolean; text?: string }) => <button type="submit" className="knopf haupt" disabled={aus}>{text}</button>;
const absenden = (tu: () => void) => (e: FormEvent) => { e.preventDefault(); tu(); };

function Wahl({ a, fertig, urteile }: EingabeProps<'wahl'>) {
  const folge = useMemo(() => mische(a.antworten.length), [a]), [wahl, setWahl] = useState<number | null>(null), offen = wahl === null && !fertig;
  return (
    <div className="antworten" role="group" aria-label="Antworten">
      {folge.map((i) => { const x = a.antworten[i]; return (
        <button key={i} type="button" className={`antwort${offen ? '' : x.richtig ? ' richtig' : wahl === i ? ' falsch' : ''}`} disabled={!offen} onClick={() => { setWahl(i); urteile({ ok: x.richtig, text: x.richtig ? 'Richtig.' : 'Das stimmt nicht. Lies die Begründungen.' }, true); }}>
          <span><Inline>{x.t}</Inline></span>
          {!offen && <small>{x.richtig ? <b>Richtig: </b> : wahl === i ? <b>Deine Wahl: </b> : null}<Inline>{x.weil}</Inline></small>}
        </button>); })}
    </div>
  );
}
function Zahlfeld({ wert, setze, einheit, label, aus }: { wert: string; setze: (s: string) => void; einheit?: string; label: string; aus?: boolean }) {
  const id = useId();
  return <div className="eingabe"><label htmlFor={id}><Inline>{label}</Inline></label><div className="feld"><input id={id} type="text" inputMode="text" value={wert} disabled={aus} autoComplete="off" spellCheck={false} onChange={(e) => setze(e.target.value)} />{einheit && <span>{einheit}</span>}</div></div>;
}
function Zahl({ a, fertig, urteile }: EingabeProps<'zahl'>) {
  const [w, setW] = useState('');
  return <form className="antwortform" onSubmit={absenden(() => urteile(pruefeZahl(w, a.ergebnis, a)))}><Zahlfeld label={a.toleranz ? 'Deine Antwort, gerundet' : 'Deine Antwort'} wert={w} setze={setW} einheit={a.einheit} aus={fertig} /><Pruefen aus={fertig || !w.trim()} /></form>;
}
function Formel({ a, fertig, urteile }: EingabeProps<'formel'>) {
  const [w, setW] = useState(''), [tafel, setTafel] = useState(false), [latex, setLatex] = useState(''), id = useId();
  const pruefe = () => { let t = w; if (tafel) try { t = latexZuText(latex); } catch (e) { return urteile({ ok: false, text: (e as Error).message }); } urteile(pruefeFormel(t, a.ergebnis, a.aufgabe)); };
  return (
    <form className="antwortform breit" onSubmit={absenden(pruefe)}>
      <div className="eingabe">
        <label htmlFor={id}>Deine Formel</label>
        {tafel ? <Suspense fallback={<p role="status">Editor wird geladen …</p>}><FormelFeld wert={latex} onChange={setLatex} onEnter={pruefe} beschriftung="Deine Formel" start /></Suspense>
          : <><input id={id} type="text" value={w} disabled={fertig} autoComplete="off" spellCheck={false} autoCapitalize="off" onChange={(e) => setW(e.target.value)} placeholder="zum Beispiel x^2 + 3x" /><Vorschau text={w} /></>}
      </div>
      <div className="reihe"><Pruefen aus={fertig || !(tafel ? latex : w).trim()} />{!fertig && <button type="button" className="knopf klein" onClick={() => setTafel(!tafel)}>{tafel ? 'Als Text eingeben' : 'Formeleditor benutzen'}</button>}</div>
    </form>
  );
}
function Text({ a, fertig, urteile }: EingabeProps<'text'>) {
  const [w, setW] = useState('');
  return <form className="antwortform" onSubmit={absenden(() => urteile(pruefeText(w, a.akzeptiert)))}><Zahlfeld label="Deine Antwort" wert={w} setze={setW} aus={fertig} /><Pruefen aus={fertig || !w.trim()} /></form>;
}
function Schritte({ a, fertig, urteile }: EingabeProps<'schritte'>) {
  const [n, setN] = useState(0), [werte, setWerte] = useState<string[]>(a.teile.map(() => '')), [meldung, setMeldung] = useState<string | null>(null);
  const pruefe = () => { const t = a.teile[n], u = pruefeZahl(werte[n], t.ergebnis, t); if (!u.ok) { setMeldung(null); return urteile(u); } if (n + 1 === a.teile.length) urteile(u); else { setMeldung('Richtig. Weiter mit dem nächsten Schritt.'); urteile({ ok: true, text: '' }, undefined); } setN(n + 1); };
  return (
    <form className="antwortform breit" onSubmit={absenden(pruefe)}>
      <ol className="teilschritte">
        {a.teile.slice(0, fertig ? a.teile.length : n + 1).map((t, i) => <li key={i} className={i < n ? 'fertig' : undefined}><Zahlfeld label={t.frage} wert={werte[i]} einheit={t.einheit} aus={fertig || i < n} setze={(s) => setWerte(werte.map((x, k) => (k === i ? s : x)))} /></li>)}
      </ol>
      {meldung && !fertig && <p role="status" className="gut">{meldung}</p>}
      {n < a.teile.length && !fertig && <Pruefen aus={!werte[n]?.trim()} text={`Schritt ${n + 1} von ${a.teile.length} prüfen`} />}
    </form>
  );
}
function Ordnen({ a, fertig, urteile }: EingabeProps<'ordnen'>) {
  const [folge, setFolge] = useState(() => mische(a.teile.length)), [falsch, setFalsch] = useState<number | null>(null);
  const tausche = (i: number, j: number) => { const f = [...folge]; [f[i], f[j]] = [f[j], f[i]]; setFolge(f); setFalsch(null); };
  const zeige = fertig ? a.teile.map((_, i) => i) : folge;
  return (
    <form className="antwortform breit" onSubmit={absenden(() => { const f = ersterFehler(folge); setFalsch(f); urteile(f === null ? { ok: true, text: 'Richtig. Jeder Schritt steht an seinem Platz.' } : { ok: false, text: f === 0 ? 'Der erste Schritt passt noch nicht an den Anfang.' : `Bis Schritt ${f} stimmt die Reihenfolge. Schau dir Schritt ${f + 1} noch einmal an.` }); })}>
      <ol className="ordnen">
        {zeige.map((t, i) => (
          <li key={t} className={falsch === i ? 'falsch' : undefined}><span><Inline>{a.teile[t]}</Inline></span>
            {!fertig && <span className="reihe"><button type="button" className="knopf klein" aria-label={`Schritt ${i + 1} nach oben`} disabled={i === 0} onClick={() => tausche(i, i - 1)}>↑</button><button type="button" className="knopf klein" aria-label={`Schritt ${i + 1} nach unten`} disabled={i === folge.length - 1} onClick={() => tausche(i, i + 1)}>↓</button></span>}
          </li>))}
      </ol>
      {!fertig && <Pruefen aus={false} text="Reihenfolge prüfen" />}
    </form>
  );
}
function Punkt({ a, fertig, urteile }: EingabeProps<'punkt'>) {
  const [p, setP] = useState<[number, number][]>([]), [x, setX] = useState(''), [y, setY] = useState(''), g = useMemo(() => (a.graph ? fn(a.graph) : null), [a.graph]);
  const setze = (u: number, v: number) => { const q: [number, number] = [Math.round(u), Math.round(v)]; if (fertig) return; setP((alt) => { const da = alt.findIndex((k) => k[0] === q[0] && k[1] === q[1]); return da >= 0 ? alt.filter((_, i) => i !== da) : [...alt, q].slice(-a.ziele.length); }); };
  const gelesen = [Number(x.replace(',', '.')), Number(y.replace(',', '.'))];
  return (
    <form className="antwortform breit" onSubmit={absenden(() => urteile(pruefePunkte(p, a.ziele)))}>
      <div className="zeichenfeld"><Ebene fest feld={{ x: a.x, y: a.y }} beschreibung="Koordinatensystem. Ein Klick setzt oder entfernt einen Punkt." onKlick={setze} zeichne={(s) => { s.achsen({ x: 'x', y: 'y' }); if (g) s.kurve(g, F.gelb, 2.8); if (fertig) for (const z of a.ziele) s.kreis(z[0], z[1], 9 / s.ex, undefined, F.gruen, 3); for (const q of p) { s.punkt(q[0], q[1], F.blau, 7); s.text(`(${q[0]} | ${q[1]})`, q[0], q[1]); } }} /></div>
      <p className="leise">{p.length ? `Gewählt: ${p.map((q) => `(${fmt(q[0])} | ${fmt(q[1])})`).join(', ')}` : `Klicke ins Bild und wähle ${a.ziele.length === 1 ? 'einen Punkt' : `${a.ziele.length} Punkte`}.`}</p>
      {!fertig && <div className="reihe punktwahl"><Zahlfeld label="x" wert={x} setze={setX} /><Zahlfeld label="y" wert={y} setze={setY} /><button type="button" className="knopf" disabled={!x.trim() || !y.trim() || !gelesen.every(Number.isFinite)} onClick={() => setze(gelesen[0], gelesen[1])}>Punkt setzen</button><Pruefen aus={!p.length} /></div>}
    </form>
  );
}
function Konstruktion({ a, fertig, urteile }: EingabeProps<'konstruktion'>) {
  const [lage, setLage] = useState(a.punkte as Record<string, [number, number]>), [stand, setStand] = useState<boolean[] | null>(null), rast = (v: number, [u, o]: readonly number[]) => Math.min(o, Math.max(u, Math.round(v * 2) / 2));
  const setze = (n: string, x: number, y: number) => { if (fertig || !a.beweglich.includes(n)) return; setLage((l) => ({ ...l, [n]: [rast(x, a.x), rast(y, a.y)] })); setStand(null); };
  return (
    <form className="antwortform breit" onSubmit={absenden(() => { const e = erfuellt(a, lage), n = e.filter(Boolean).length; setStand(e); urteile(n === e.length ? { ok: true, text: 'Richtig. Alle Bedingungen sind erfüllt.' } : { ok: false, text: `${n} von ${e.length} Bedingungen ${n === 1 ? 'ist' : 'sind'} erfüllt.` }); })}>
      <div className="zeichenfeld"><Ebene fest feld={{ x: a.x, y: a.y }} beschreibung="Konstruktionsfläche mit beweglichen Punkten" zeichne={(s) => { s.achsen(); for (const [p, q] of a.strecken) if (lage[p] && lage[q]) s.strecke(...lage[p], ...lage[q], F.gelb, 3); }} punkte={Object.entries(lage).map(([n, [x, y]]) => ({ id: n, x, y, label: n, farbe: a.beweglich.includes(n) ? F.blau : F.leise }))} onPunkt={setze} /></div>
      <ul className="bedingungen">{a.bedingungen.map((b, i) => <li key={i} className={stand ? (stand[i] ? 'ja' : 'nein') : undefined}><Inline>{b.text}</Inline>{stand && <span className="nur-vorlesen">{stand[i] ? ' erfüllt' : ' nicht erfüllt'}</span>}</li>)}</ul>
      {!fertig && a.beweglich.map((n) => <div className="reihe" key={n} role="group" aria-label={`Punkt ${n} verschieben`}><span>{n} = ({fmt(lage[n][0])} | {fmt(lage[n][1])})</span>{([['←', 'links', -0.5, 0], ['→', 'rechts', 0.5, 0], ['↑', 'oben', 0, 0.5], ['↓', 'unten', 0, -0.5]] as const).map(([z, w, dx, dy]) => <button key={w} type="button" className="knopf klein" aria-label={`${n} nach ${w}`} onClick={() => setze(n, lage[n][0] + dx, lage[n][1] + dy)}>{z}</button>)}</div>)}
      {!fertig && <div><Pruefen aus={false} text="Konstruktion prüfen" /></div>}
    </form>
  );
}

const ARTNAME: Record<Aufgabe['art'], string> = { wahl: 'Auswahl', zahl: 'Zahl', formel: 'Formel', text: 'Begriff', schritte: 'In Schritten', ordnen: 'Reihenfolge', punkt: 'Im Koordinatensystem', konstruktion: 'Konstruktion' };

/**
 * Eine Aufgabe jeder Art. Hinweise kommen vor der Lösung, falsche Antworten dürfen wiederholt werden.
 * `onFertig` kommt genau einmal: gelöst oder Lösung angesehen.
 */
export function AufgabeKarte({ a, onFertig, koennen = START, kopf, test = false }: { a: Aufgabe; onFertig?: (ok: boolean, mitHilfe: boolean) => void; koennen?: number; kopf?: ReactNode; /** Im Test zählt der erste Versuch, Hinweise gibt es nicht */ test?: boolean }) {
  const [hinweise, setHinweise] = useState<string[]>([]), [keineMehr, setKeineMehr] = useState(false), [urteil, setUrteil] = useState<Urteil | null>(null), [versuche, setVersuche] = useState(0), [fertig, setFertig] = useState<null | 'geloest' | 'gezeigt'>(null);
  const ende = (ok: boolean) => { setFertig(ok ? 'geloest' : 'gezeigt'); onFertig?.(ok, hinweise.length > 0 || versuche > 0); };
  const urteile = (u: Urteil, endgueltig = false) => {
    if (fertig) return;
    // Ein richtiger Teilschritt hat keinen Text. Er löscht nur die alte Fehlermeldung.
    if (u.ok && !u.text) return setUrteil(null);
    setUrteil(u); if (u.ok || endgueltig || test) ende(u.ok); else setVersuche(versuche + 1);
  };
  const hinweis = async () => { const h = await tutor().hinweis({ aufgabe: a, gezeigt: hinweise.length, koennen }); if (h) setHinweise([...hinweise, h]); if (!h || hinweise.length + 1 >= a.hinweise.length + (koennen < 0.5 && a.loesung.length > 1 ? 1 : 0)) setKeineMehr(true); };
  const p = { fertig: fertig !== null, urteile };
  return (
    <div className="aufgabe">
      <div className="aufgabe-kopf leise">{kopf}<span>{ARTNAME[a.art]}</span><span>{GRAD[a.grad]}</span></div>
      <p className="fragetext"><Inline>{a.aufgabe}</Inline></p>
      {a.art === 'wahl' ? <Wahl a={a} {...p} /> : a.art === 'zahl' ? <Zahl a={a} {...p} /> : a.art === 'formel' ? <Formel a={a} {...p} /> : a.art === 'text' ? <Text a={a} {...p} /> : a.art === 'schritte' ? <Schritte a={a} {...p} /> : a.art === 'ordnen' ? <Ordnen a={a} {...p} /> : a.art === 'punkt' ? <Punkt a={a} {...p} /> : <Konstruktion a={a} {...p} />}
      <div aria-live="polite">{urteil && <p className={urteil.ok ? 'gut' : 'schlecht'}>{urteil.ok ? '✓ ' : ''}{urteil.text}</p>}</div>
      {hinweise.length > 0 && <ol className="tipps" aria-label="Hinweise">{hinweise.map((h, i) => <li key={i}><Inline>{h}</Inline></li>)}</ol>}
      {!fertig && !test && (
        <div className="reihe">
          {!keineMehr && <button type="button" className="knopf klein" onClick={() => void hinweis()}>{hinweise.length ? 'Noch einen Hinweis' : 'Hinweis'}</button>}
          {(hinweise.length > 0 || versuche > 0) && <button type="button" className="knopf klein" onClick={() => ende(false)}>Lösung zeigen</button>}
        </div>
      )}
      {fertig && (
        <details className="loesung" open={fertig === 'gezeigt' || urteil?.ok === false}>
          <summary>Lösungsweg</summary>
          <Weg schritte={a.loesung} />
          {(a.art === 'zahl' || a.art === 'formel') && fertig === 'gezeigt' && <p>Gesucht war <Vorschauwert q={a.ergebnis} />{a.art === 'zahl' && a.einheit ? ` ${a.einheit}` : ''}.</p>}
          {a.art === 'text' && fertig === 'gezeigt' && <p>Gesucht war: {a.akzeptiert[0]}</p>}
          {a.irrtum && <p><strong>Häufiger Fehler: </strong><Inline>{a.irrtum}</Inline></p>}
        </details>
      )}
    </div>
  );
}
/** Der gesuchte Wert, vom Rechenkern ausgewertet */
function Vorschauwert({ q }: { q: string }) { const t = useMemo(() => ergebnisTex(q), [q]); return <Tex>{t}</Tex>; }
export const ergebnisTex = (q: string) => { try { return tex(kurz(lies(q))); } catch { return q; } };
