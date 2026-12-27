import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { NichtGefunden } from '../app/App';
import { modusById, startfelder, type Ergebnis, type Feld } from '../calculators/kern';
import { MODI } from '../calculators/titel';
import { Inline, Tex } from '../components/Text';
import { ErgebnisAnsicht, Vorschau, Weg } from '../components/Weg';
import type { Schritt } from '../mathe/analysis';
import { tutor, type Wegpruefung } from '../services/tutor';

type Werte = Record<string, string>;
type Lauf = { e: Ergebnis } | { fehler: string };

export default function Rechner() {
  const { id = 'rechnen' } = useParams(), m = MODI.find((x) => x.id === id), navigate = useNavigate(), wahl = useId();
  useEffect(() => { document.title = `${m?.titel ?? 'Rechner'} | Mathematics Explorer`; }, [m]);
  if (!m) return <NichtGefunden />;
  return (
    <div className="seite">
      <h1>Mathematischer Rechner</h1>
      <p className="vorspann" style={{ marginTop: '1rem' }}>Rechnet exakt, solange es geht, und zeigt jeden Schritt. Gerundete Werte stehen immer extra.</p>
      <nav className="modi" aria-label="Rechenart">{MODI.map((x) => <Link key={x.id} className="knopf klein" to={`/rechner/${x.id}`} aria-current={x.id === id ? 'page' : undefined}>{x.titel}</Link>)}</nav>
      <div className="modi-schmal eingabe"><label htmlFor={wahl}>Rechenart</label><select id={wahl} value={id} onChange={(e) => navigate(`/rechner/${e.target.value}`)}>{MODI.map((x) => <option key={x.id} value={x.id}>{x.titel}</option>)}</select></div>
      {id === 'weg' ? <WegPruefen /> : <Modus key={id} id={id} />}
    </div>
  );
}

function Modus({ id }: { id: string }) {
  const m = modusById.get(id)!, [such, setSuche] = useSearchParams();
  const start = (): Werte => { const s = startfelder(m); try { const o = JSON.parse(such.get('w') ?? '{}'); for (const f of m.felder) if (typeof o[f.key] === 'string' || typeof o[f.key] === 'number') s[f.key] = String(o[f.key]); } catch { /* unlesbarer Link: Startwerte */ } return s; };
  const rechne = (w: Werte): Lauf => { try { return { e: m.rechne(w) }; } catch (e) { return { fehler: (e as Error).message }; } };
  const [w, setW] = useState(start), [lauf, setLauf] = useState<Lauf>(() => rechne(w)), [stand, setStand] = useState(w), [verlauf, setVerlauf] = useState<{ q: string; tex: string; exakt: boolean }[]>([]), aktiv = useRef<{ el: HTMLInputElement; key: string } | null>(null);
  const los = (n: Werte) => { const r = rechne(n); setLauf(r); setStand(n); setSuche({ w: JSON.stringify(n) }, { replace: true }); if (id === 'rechnen' && 'e' in r) setVerlauf((v) => [{ q: n.q, tex: r.e.tex, exakt: r.e.exakt }, ...v.filter((x) => x.q !== n.q)].slice(0, 6)); };
  const absenden = (e: FormEvent) => { e.preventDefault(); los(w); };
  const tippe = (s: string) => {
    const a = aktiv.current, key = a?.key ?? m.felder.find((f) => f.typ === 'ausdruck')!.key, alt = w[key] ?? '', el = a?.el.isConnected ? a.el : null, von = el?.selectionStart ?? alt.length, bis = el?.selectionEnd ?? von;
    if (s === 'C') return setW({ ...w, [key]: '' });
    const loesche = s === '⌫', neu = loesche ? alt.slice(0, von === bis ? Math.max(0, von - 1) : von) + alt.slice(bis) : alt.slice(0, von) + s + alt.slice(bis);
    setW({ ...w, [key]: neu });
    const ort = loesche ? (von === bis ? Math.max(0, von - 1) : von) : von + s.length;
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(ort, ort); });
  };
  const alt = JSON.stringify(stand) !== JSON.stringify(w), felder = m.felder.filter((f) => f.wenn?.(w) ?? true);
  return (
    <div className="rechner">
      <form className="rechner-eingabe" onSubmit={absenden}>
        <h2>{m.titel}</h2>
        <p className="leise">{m.kurz}</p>
        {felder.map((f) => <FeldEingabe key={f.key} f={f} wert={w[f.key]} setze={(v) => setW({ ...w, [f.key]: v })} fokus={(el) => { aktiv.current = { el, key: f.key }; }} />)}
        {felder.some((f) => f.typ === 'ausdruck') && <Tasten tippe={tippe} voll={id === 'rechnen'} />}
        <button type="submit" className="knopf haupt">Berechnen</button>
        <div className="reihe"><span className="leise">Beispiele</span>{m.beispiele.map(([n, b]) => <button key={n} type="button" className="knopf klein" onClick={() => { const neu = { ...startfelder(m), ...b }; setW(neu); los(neu); }}>{n}</button>)}</div>
      </form>
      <div aria-live="polite" className={alt ? 'veraltet' : undefined}>
        {alt && <p className="leise">Die Eingabe hat sich geändert. Drück auf „Berechnen“.</p>}
        {'fehler' in lauf ? <p className="hinweis"><strong>Das geht so nicht</strong><span>{lauf.fehler}</span></p> : <ErgebnisAnsicht e={lauf.e} />}
        {id === 'gleichung' && 'e' in lauf && <Andere q={stand.q} />}
        {verlauf.length > 1 && <section className="verlauf"><h3>Verlauf</h3><ul>{verlauf.slice(1).map((v) => <li key={v.q}><button type="button" className="knopf klein" onClick={() => { const n = { q: v.q }; setW(n); los(n); }}>{v.q}</button><Tex>{`${v.exakt ? '=' : '\\approx'} ${v.tex}`}</Tex></li>)}</ul></section>}
      </div>
    </div>
  );
}

function FeldEingabe({ f, wert, setze, fokus }: { f: Feld; wert: string; setze: (v: string) => void; fokus: (el: HTMLInputElement) => void }) {
  const id = useId(), hinweis = f.hinweis && <small id={`${id}-h`}>{f.hinweis}</small>, beschreibung = f.hinweis ? `${id}-h` : undefined;
  if (f.typ === 'matrix') return <MatrixFeld label={f.label} wert={wert} setze={setze} />;
  return (
    <div className="eingabe">
      <label htmlFor={id}>{f.label}</label>
      {f.typ === 'auswahl' ? <select id={id} value={wert} onChange={(e) => setze(e.target.value)}>{f.optionen!.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
        : f.typ === 'liste' ? <textarea id={id} rows={Math.min(7, Math.max(2, wert.split('\n').length + 1))} value={wert} spellCheck={false} aria-describedby={beschreibung} onChange={(e) => setze(e.target.value)} />
          : <input id={id} type="text" value={wert} autoComplete="off" autoCapitalize="off" spellCheck={false} aria-describedby={beschreibung} onFocus={(e) => fokus(e.target)} onChange={(e) => setze(e.target.value)} />}
      {f.typ === 'ausdruck' && <Vorschau text={wert} />}
      {hinweis}
    </div>
  );
}

/** Matrix als Zellen. Gespeichert wird die Textform „1 2; 3 4“, die auch der Rechenkern liest. */
function MatrixFeld({ label, wert, setze }: { label: string; wert: string; setze: (v: string) => void }) {
  const M = wert.split(';').map((z) => z.trim().split(/\s+/)), z = M.length, s = Math.max(...M.map((r) => r.length));
  const schreibe = (N: string[][]) => setze(N.map((r) => r.map((c) => c || '0').join(' ')).join('; '));
  const groesse = (nz: number, ns: number) => schreibe(Array.from({ length: nz }, (_, i) => Array.from({ length: ns }, (_, j) => M[i]?.[j] ?? '0')));
  return (
    <fieldset className="matrixfeld">
      <legend>{label}</legend>
      <div className="zellen" style={{ gridTemplateColumns: `repeat(${s}, minmax(0, 1fr))` }}>
        {M.flatMap((r, i) => Array.from({ length: s }, (_, j) => <Zelle key={`${i}-${j}`} name={`${label}, Zeile ${i + 1}, Spalte ${j + 1}`} wert={r[j] ?? '0'} setze={(v) => schreibe(M.map((q, a) => Array.from({ length: s }, (_, b) => (a === i && b === j ? v : (q[b] ?? '0')))))} />))}
      </div>
      <div className="reihe">
        {([['Zeilen', z, (n: number) => groesse(n, s)], ['Spalten', s, (n: number) => groesse(z, n)]] as const).map(([n, k, tu]) => <span key={n} className="reihe zaehler"><button type="button" className="knopf klein" aria-label={`${label}: weniger ${n}`} disabled={k <= 1} onClick={() => tu(k - 1)}>−</button>{k} {k === 1 ? n.slice(0, -1) : n}<button type="button" className="knopf klein" aria-label={`${label}: mehr ${n}`} disabled={k >= 6} onClick={() => tu(k + 1)}>+</button></span>)}
      </div>
    </fieldset>
  );
}
/** Hält beim Tippen den eigenen Text, damit eine geleerte Zelle nicht sofort wieder 0 zeigt */
function Zelle({ name, wert, setze }: { name: string; wert: string; setze: (v: string) => void }) {
  const [t, setT] = useState<string | null>(null);
  return <input type="text" aria-label={name} value={t ?? wert} autoComplete="off" onFocus={(e) => { setT(wert); e.target.select(); }} onBlur={() => setT(null)} onChange={(e) => { const v = e.target.value.replace(/[\s;]/g, ''); setT(v); setze(v); }} />;
}

const FUNKTIONEN: [string, string, string][] = [['√', 'sqrt(', 'Wurzel'], ['x²', '^2', 'hoch zwei'], ['xⁿ', '^', 'hoch'], ['π', 'pi', 'Pi'], ['e', 'e', 'Eulersche Zahl'], ['ln', 'ln(', 'natürlicher Logarithmus'], ['log', 'log(10; ', 'Logarithmus zur Basis 10'], ['n!', '!', 'Fakultät'], ['sin', 'sin(', 'Sinus'], ['cos', 'cos(', 'Kosinus'], ['tan', 'tan(', 'Tangens'], ['|x|', 'abs(', 'Betrag'], ['x', 'x', 'Variable x']];
const ZIFFERN = ['7', '8', '9', '(', ')', '4', '5', '6', '*', '/', '1', '2', '3', '+', '-', '0', ',', '⌫', 'C'];
const NAME: Record<string, string> = { '*': 'mal', '/': 'geteilt durch', '+': 'plus', '-': 'minus', ',': 'Komma', '⌫': 'Zeichen löschen', C: 'Eingabe löschen', '(': 'Klammer auf', ')': 'Klammer zu' }, ZEICHEN: Record<string, string> = { '*': '·', '/': ':', '-': '−' };
function Tasten({ tippe, voll }: { tippe: (s: string) => void; voll: boolean }) {
  // Der Fokus bleibt beim Tippen im Eingabefeld
  const halte = (e: { preventDefault: () => void }) => e.preventDefault();
  return (
    <div className="tasten" role="group" aria-label="Tastenfeld">
      <div className="funktionen">{FUNKTIONEN.map(([z, s, n]) => <button key={n} type="button" className="knopf klein" aria-label={n} onPointerDown={halte} onClick={() => tippe(s)}>{z}</button>)}</div>
      {voll && <div className="ziffern">{ZIFFERN.map((z) => <button key={z} type="button" className="knopf klein" aria-label={NAME[z]} onPointerDown={halte} onClick={() => tippe(z)}>{ZEICHEN[z] ?? z}</button>)}</div>}
    </div>
  );
}

function Andere({ q }: { q: string }) {
  const [wege, setWege] = useState<{ titel: string; schritte: Schritt[] }[]>([]);
  useEffect(() => { let da = true; tutor().alternativen(q).then((w) => da && setWege(w), () => da && setWege([])); return () => { da = false; }; }, [q]);
  return wege.length ? <section style={{ marginTop: '2.2rem' }}><h3>Andere Wege und Probe</h3>{wege.map((w) => <details key={w.titel} className="loesung" style={{ marginTop: '0.9rem' }}><summary>{w.titel}</summary><Weg schritte={w.schritte} /></details>)}</section> : null;
}

const BEISPIELE: [string, string][] = [
  ['Klammer vergessen', '3(x + 2) = 18\n3x + 2 = 18\n3x = 16\nx = 16/3'], ['Alles richtig', '2x + 5 = 11\n2x = 6\nx = 3'], ['Binom', '(x + 3)^2\nx^2 + 9'], ['Lösung verloren', 'x^2 = 4x\nx = 4'], ['Brüche', '1/2 + 1/3\n2/5'],
];
/** Prüft einen selbst geschriebenen Lösungsweg Zeile für Zeile */
function WegPruefen() {
  const [text, setText] = useState(BEISPIELE[0][1]), [p, setP] = useState<Wegpruefung | null>(null), id = useId(), zeilen = useMemo(() => text.split('\n'), [text]);
  const pruefe = (t: string) => void tutor().pruefeWeg(t.split('\n')).then(setP);
  return (
    <div className="rechner">
      <form className="rechner-eingabe" onSubmit={(e) => { e.preventDefault(); pruefe(text); }}>
        <h2>Rechenweg prüfen</h2>
        <p className="leise">Schreib jede Umformung in eine neue Zeile. Es gehen Terme und Gleichungen mit einer Variablen.</p>
        <div className="eingabe"><label htmlFor={id}>Dein Rechenweg</label><textarea id={id} rows={Math.max(6, zeilen.length + 1)} value={text} spellCheck={false} onChange={(e) => { setText(e.target.value); setP(null); }} /></div>
        <button type="submit" className="knopf haupt" disabled={!text.trim()}>Weg prüfen</button>
        <div className="reihe"><span className="leise">Beispiele</span>{BEISPIELE.map(([n, t]) => <button key={n} type="button" className="knopf klein" onClick={() => { setText(t); pruefe(t); }}>{n}</button>)}</div>
        <small className="leise">Geprüft wird auf diesem Rechner, mit dem eigenen Rechenkern. Es wird nichts verschickt.</small>
      </form>
      <div aria-live="polite">
        {!p ? <p className="vorspann">Drück auf „Weg prüfen“. Du siehst dann zu jeder Zeile, ob sie aus der vorigen folgt.</p> : <>
          <h3 className={p.ok ? 'gut' : 'schlecht'}>{p.zusammenfassung}</h3>
          <ol className="zeilenurteile">{p.zeilen.map((z, i) => <li key={i} className={z.ok ? 'ja' : 'nein'}><div>{z.tex ? <Tex>{z.tex}</Tex> : <code>{z.zeile}</code>}</div><p><span className="nur-vorlesen">{z.ok ? 'Stimmt. ' : 'Fehler. '}</span><Inline>{z.text}</Inline></p></li>)}</ol>
        </>}
      </div>
    </div>
  );
}
