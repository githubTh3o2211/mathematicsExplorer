import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { aendere, aktuellerStand, useFortschritt } from '../app/store';
import { GRAD, faecher, stufeByNr, stufen, themaById, themen } from '../content';
import type { Aufgabe, AufgabeArt, AufgabeMitThema, Grad } from '../content/schema';
import { AufgabeKarte } from '../exercises/AufgabeKarte';
import { GENERATOREN, generatorById } from '../exercises/generator';
import { START, faellige, nachAntwort, passenderGrad, ziehe } from '../learning/plan';

const LAENGE = 10;
const BEREICHE = [['aufgaben', 'Aufgaben'], ['zufall', 'Zufallsaufgaben'], ['wiederholen', 'Wiederholen'], ['test', 'Wissenstest'], ['einmaleins', 'Einmaleins-Trainer']] as const;
const ARTEN: [AufgabeArt, string][] = [['wahl', 'Auswahl'], ['zahl', 'Zahl eingeben'], ['formel', 'Formel eingeben'], ['text', 'Begriff eingeben'], ['schritte', 'In Schritten rechnen'], ['ordnen', 'Beweis oder Weg ordnen'], ['punkt', 'Im Koordinatensystem'], ['konstruktion', 'Konstruieren']];
type Bereich = (typeof BEREICHE)[number][0];

export default function Ueben() {
  const [q, setQ] = useSearchParams(), roh = q.get('bereich'), bereich: Bereich = BEREICHE.some(([b]) => b === roh) ? (roh as Bereich) : 'aufgaben', [pool, setPool] = useState<AufgabeMitThema[] | null>(null);
  useEffect(() => { document.title = 'Aufgaben und Übungen | Mathematics Explorer'; let da = true; void import('virtual:aufgaben').then((m) => da && setPool(m.aufgaben)); return () => { da = false; }; }, []);
  const s = useFortschritt(), offen = pool ? faellige(pool, s).length : 0;
  const waehle = (b: Bereich) => { const n = new URLSearchParams(q); n.set('bereich', b); setQ(n, { replace: true }); };
  return (
    <div className="seite">
      <h1>Aufgaben und Übungen</h1>
      <p className="vorspann" style={{ marginTop: '1rem' }}>Erst selbst versuchen, dann ein Hinweis, dann der ganze Weg. Die Schwierigkeit passt sich dir an.</p>
      <div className="reiter" role="group" aria-label="Übungsart" style={{ margin: '1.6rem 0 1.2rem' }}>{BEREICHE.map(([b, n]) => <button key={b} type="button" className="knopf" aria-pressed={bereich === b} onClick={() => waehle(b)}>{n}{b === 'wiederholen' && offen > 0 ? ` (${offen})` : ''}</button>)}</div>
      {!pool ? <p role="status">Aufgaben werden geladen …</p> : bereich === 'zufall' ? <Zufall /> : bereich === 'einmaleins' ? <Einmaleins /> : bereich === 'wiederholen' ? <Wiederholen pool={pool} /> : <Auswahl key={bereich} pool={pool} test={bereich === 'test'} />}
    </div>
  );
}

const merke = (a: { id: string; thema: string; grad: Grad }, ok: boolean, hilfe: boolean) => aendere(nachAntwort(aktuellerStand(), a, ok, hilfe));

/** Filter und Start. Im Test zählt der erste Versuch, beim Üben gibt es Hinweise und beliebig viele Versuche. */
function Auswahl({ pool, test }: { pool: AufgabeMitThema[]; test: boolean }) {
  const s = useFortschritt(), [q, setQ] = useSearchParams(), wert = (k: string) => q.get(k) ?? '', [runde, setRunde] = useState<AufgabeMitThema[] | null>(null), [nr, setNr] = useState(0);
  const thema = wert('thema'), fach = wert('fach'), stufe = Number(q.get('stufe') ?? (thema || fach ? 0 : s.stufe)), art = wert('art'), grad = Number(wert('grad'));
  const setze = (k: string, v: string) => { const n = new URLSearchParams(q); n.set(k, v); if (k === 'fach' || k === 'stufe') n.delete('thema'); setQ(n, { replace: true }); };
  const passend = useMemo(() => pool.filter((a) => (!thema || a.thema === thema) && (!fach || a.fach === fach) && (!stufe || a.stufe === stufe) && (!art || a.art === art) && (!grad || a.grad === grad)), [pool, thema, fach, stufe, art, grad]);
  const start = () => { setRunde(ziehe(passend, s, LAENGE)); setNr(nr + 1); };
  if (runde) return <Runde key={nr} runde={runde} test={test} titel={test ? 'Wissenstest' : 'Übung'} testId={thema || 'gemischt'} nochmal={start} zurueck={() => setRunde(null)} />;
  const T = themen.filter((t) => (!fach || t.fach === fach) && (!stufe || t.stufe === stufe));
  return (
    <div className="stand">
      <div className="filter">
        <label>Lernstufe<select value={stufe} onChange={(e) => setze('stufe', e.target.value)}><option value={0}>alle Stufen</option>{stufen.map((x) => <option key={x.nr} value={x.nr}>{x.titel}</option>)}</select></label>
        <label>Fachgebiet<select value={fach} onChange={(e) => setze('fach', e.target.value)}><option value="">alle Fachgebiete</option>{faecher.map((f) => <option key={f.id} value={f.id}>{f.titel}</option>)}</select></label>
        <label>Thema<select value={thema} onChange={(e) => setze('thema', e.target.value)}><option value="">alle Themen</option>{(thema && !T.some((t) => t.id === thema) ? [themaById.get(thema)!, ...T] : T).filter(Boolean).map((t) => <option key={t.id} value={t.id}>{t.titel}</option>)}</select></label>
        <label>Schwierigkeit<select value={grad} onChange={(e) => setze('grad', e.target.value)}><option value={0}>passend zu mir</option>{([1, 2, 3] as const).map((g) => <option key={g} value={g}>{GRAD[g]}</option>)}</select></label>
        <label>Aufgabenart<select value={art} onChange={(e) => setze('art', e.target.value)}><option value="">alle Arten</option>{ARTEN.map(([a, n]) => <option key={a} value={a}>{n}</option>)}</select></label>
      </div>
      <p role="status">{passend.length === 0 ? 'Dazu gibt es keine Aufgaben. Ändere einen der Filter.' : `${passend.length === 1 ? 'Eine passende Aufgabe' : `${passend.length} passende Aufgaben`}. ${test ? 'Im Test zählt der erste Versuch, Hinweise gibt es nicht.' : 'Hinweise gibt es, so oft du sie brauchst.'}`}</p>
      <div><button type="button" className="knopf haupt" disabled={!passend.length} onClick={start}>{test ? 'Test starten' : 'Übung starten'}</button></div>
    </div>
  );
}

function Runde({ runde, test = false, titel, testId, nochmal, zurueck }: { runde: AufgabeMitThema[]; test?: boolean; titel: string; testId?: string; nochmal?: () => void; zurueck: () => void }) {
  const s = useFortschritt(), [i, setI] = useState(0), [antworten, setAntworten] = useState<boolean[]>([]), a = runde[i], da = antworten.length > i, richtig = antworten.filter(Boolean).length, weiter = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (da) weiter.current?.focus({ preventScroll: true }); }, [da]);
  useEffect(() => { if (a || !test || !testId) return; const alt = aktuellerStand().tests[testId]; if (!alt || richtig / runde.length >= alt.richtig / alt.gesamt) aendere((x) => ({ tests: { ...x.tests, [testId]: { richtig, gesamt: runde.length, zeit: Date.now() } } })); }, [a, test, testId, richtig, runde.length]);
  if (!a) {
    const offen = [...new Set(runde.filter((_, k) => !antworten[k]).map((x) => x.thema))];
    return (
      <div className="stand">
        <h2 role="status">{richtig} von {runde.length} {test ? 'richtig' : 'selbst gelöst'}</h2>
        {offen.length > 0 ? <><p>Diese Themen lohnen einen zweiten Blick. Die offenen Aufgaben kommen in der Wiederholung wieder.</p><div className="reihe">{offen.map((t) => <Link key={t} className="knopf klein" to={`/thema/${t}`}>{themaById.get(t)!.titel}</Link>)}</div></> : <p>Alles richtig. Probier als Nächstes eine höhere Schwierigkeit oder ein neues Thema.</p>}
        <div className="reihe">{nochmal && <button type="button" className="knopf haupt" onClick={nochmal}>Neue Runde</button>}<button type="button" className="knopf" onClick={zurueck}>Auswahl ändern</button></div>
      </div>
    );
  }
  return (
    <div className="stand">
      <div><label htmlFor="rundenstand">{titel}, Aufgabe {i + 1} von {runde.length}</label><progress id="rundenstand" value={i + (da ? 1 : 0)} max={runde.length} /></div>
      <AufgabeKarte key={i} a={a} test={test} koennen={s.koennen[a.thema] ?? START} kopf={<span>{themaById.get(a.thema)!.titel}</span>} onFertig={(ok, hilfe) => { setAntworten([...antworten, ok]); merke(a, ok, hilfe); }} />
      <div className="reihe">
        {da && <button type="button" className="knopf haupt" ref={weiter} onClick={() => setI(i + 1)}>{i + 1 < runde.length ? 'Nächste Aufgabe' : 'Ergebnis ansehen'}</button>}
        {da && <Link className="knopf" to={`/thema/${a.thema}`}>Zum Thema {themaById.get(a.thema)!.titel}</Link>}
        <button type="button" className="knopf klein" onClick={zurueck}>{test ? 'Test' : 'Übung'} beenden</button>
      </div>
    </div>
  );
}

function Wiederholen({ pool }: { pool: AufgabeMitThema[] }) {
  const s = useFortschritt(), [runde, setRunde] = useState<AufgabeMitThema[] | null>(null), F = faellige(pool, s), naechste = Object.values(s.aufgaben).map((a) => a.faellig).filter((t) => t > Date.now()).sort((a, b) => a - b)[0];
  if (runde) return <Runde runde={runde} titel="Wiederholung" zurueck={() => setRunde(null)} />;
  return (
    <div className="stand">
      <h2>{F.length ? `${F.length === 1 ? 'Eine Aufgabe ist' : `${F.length} Aufgaben sind`} heute dran` : 'Heute ist nichts fällig'}</h2>
      <p>{F.length ? 'Die am längsten fälligen kommen zuerst. Richtig gelöste Aufgaben kommen in immer größeren Abständen wieder: nach 1, 3, 7, 21 und 60 Tagen.' : naechste ? `Die nächste Wiederholung steht am ${new Date(naechste).toLocaleString('de-DE', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} Uhr an.` : 'Löse zuerst ein paar Aufgaben. Sie kommen dann in wachsenden Abständen hier wieder.'}</p>
      {F.length > 0 && <div><button type="button" className="knopf haupt" onClick={() => setRunde(F.slice(0, LAENGE))}>Wiederholung starten</button></div>}
    </div>
  );
}

/** Endlos neue Aufgaben mit frischen Zahlen */
function Zufall() {
  const s = useFortschritt(), eigene = GENERATOREN.filter((g) => g.stufe === (s.stufe || 2)), [id, setId] = useState(eigene[0]?.id ?? GENERATOREN[0].id), [grad, setGrad] = useState<Grad | 0>(0), g = generatorById.get(id)!, [n, setN] = useState(0), [stand, setStand] = useState({ richtig: 0, alle: 0 }), [da, setDa] = useState(false);
  const stufe: Grad = grad || passenderGrad(s.koennen[g.thema] ?? START);
  // Der Grad der laufenden Aufgabe bleibt fest, auch wenn sich das Können gerade ändert
  const a = useMemo<Aufgabe>(() => g.erzeuge(stufe, Math.random), [id, grad, n]);
  const neu = () => { setN(n + 1); setDa(false); };
  return (
    <div className="stand">
      <div className="filter">
        <label>Aufgabentyp<select value={id} onChange={(e) => { setId(e.target.value); setDa(false); setStand({ richtig: 0, alle: 0 }); }}>{stufen.filter((x) => GENERATOREN.some((y) => y.stufe === x.nr)).map((x) => <optgroup key={x.nr} label={x.titel}>{GENERATOREN.filter((y) => y.stufe === x.nr).map((y) => <option key={y.id} value={y.id}>{y.titel}</option>)}</optgroup>)}</select></label>
        <label>Schwierigkeit<select value={grad} onChange={(e) => { setGrad(Number(e.target.value) as Grad | 0); setDa(false); }}><option value={0}>passend zu mir</option>{([1, 2, 3] as const).map((x) => <option key={x} value={x}>{GRAD[x]}</option>)}</select></label>
      </div>
      {stand.alle > 0 && <p role="status" className="leise">{stand.richtig} von {stand.alle} selbst gelöst</p>}
      <AufgabeKarte key={`${id}-${grad}-${n}`} a={a} koennen={s.koennen[g.thema] ?? START} kopf={<span>{g.titel}, {stufeByNr.get(g.stufe)!.titel}</span>} onFertig={(ok, hilfe) => { setDa(true); setStand((x) => ({ richtig: x.richtig + (ok ? 1 : 0), alle: x.alle + 1 })); aendere((st) => { const r = nachAntwort(st, { id: 'zufall', thema: g.thema, grad: a.grad }, ok, hilfe); return { koennen: r.koennen, tage: r.tage }; }); }} />
      <div className="reihe"><button type="button" className={da ? 'knopf haupt' : 'knopf klein'} onClick={neu}>{da ? 'Nächste Aufgabe' : 'Andere Aufgabe'}</button><Link className="knopf klein" to={`/thema/${g.thema}`}>Zum Thema</Link></div>
    </div>
  );
}

interface Karte { a: number; b: number; geteilt: boolean }
const schluessel = (k: Karte) => `${k.geteilt ? 'g' : 'm'}${k.a}x${k.b}`;
/** Einmaleins gegen die Uhr oder in Ruhe. Falsche Aufgaben kommen in derselben Runde wieder. */
function Einmaleins() {
  const [reihen, setReihen] = useState<number[]>([2, 5, 10]), [geteilt, setGeteilt] = useState(false), [mitZeit, setMitZeit] = useState(false), [stapel, setStapel] = useState<Karte[] | null>(null), [gesamt, setGesamt] = useState(0), [w, setW] = useState(''), [meldung, setMeldung] = useState<{ ok: boolean; text: string } | null>(null), [fehler, setFehler] = useState<string[]>([]), [rest, setRest] = useState(60), [punkte, setPunkte] = useState(0), feld = useRef<HTMLInputElement>(null);
  const k = stapel?.[0], laeuft = stapel !== null && k !== undefined && (!mitZeit || rest > 0);
  useEffect(() => { if (!laeuft || !mitZeit) return; const t = setInterval(() => setRest((r) => Math.max(0, r - 1)), 1000); return () => clearInterval(t); }, [laeuft, mitZeit]);
  useEffect(() => { if (laeuft) feld.current?.focus(); }, [laeuft, k]);
  const mischen = (alt?: Karte): Karte[] => { const K = reihen.flatMap((a) => Array.from({ length: 10 }, (_, i): Karte => ({ a, b: i + 1, geteilt: geteilt && Math.random() < 0.5 }))).map((x) => ({ x, r: Math.random() })).sort((p, q) => p.r - q.r).map((y) => y.x); return alt && schluessel(K[0]) === schluessel(alt) ? [...K.slice(1), K[0]] : K; };
  const start = () => { const K = mischen().slice(0, mitZeit ? 100 : 15); setStapel(K); setGesamt(K.length); setFehler([]); setPunkte(0); setRest(60); setMeldung(null); setW(''); };
  const pruefe = (e: FormEvent) => {
    e.preventDefault(); if (!k || !stapel || !w.trim()) return;
    const soll = k.geteilt ? k.b : k.a * k.b, ok = Number(w) === soll, text = k.geteilt ? `${k.a * k.b} : ${k.a} = ${k.b}` : `${k.a} · ${k.b} = ${k.a * k.b}`, r = stapel.slice(1);
    setMeldung({ ok, text: ok ? `Richtig. ${text}` : `Noch nicht. ${text}. Die Aufgabe kommt gleich noch einmal.` }); setW('');
    if (ok) setPunkte(punkte + 1); else { if (!fehler.includes(text)) setFehler([...fehler, text]); r.splice(Math.min(3, r.length), 0, k); }
    setStapel(mitZeit && !r.length ? mischen(k) : r);
    aendere((st) => { const n = nachAntwort(st, { id: 'zufall', thema: 'einmaleins', grad: k.a > 5 && k.b > 5 ? 2 : 1 }, ok); return { koennen: n.koennen, tage: n.tage }; });
  };
  if (stapel && !laeuft) return (
    <div className="stand"><h2 role="status">{mitZeit ? `${punkte} richtige in einer Minute` : `Geschafft. ${gesamt} Aufgaben gelöst`}</h2>
      {fehler.length ? <><p>Diese Aufgaben brauchen noch etwas Übung:</p><ul className="merkaufgaben">{fehler.map((f) => <li key={f}>{f}</li>)}</ul></> : <p>Kein einziger Fehler. Nimm als Nächstes eine schwerere Reihe dazu.</p>}
      <div className="reihe"><button type="button" className="knopf haupt" onClick={start}>Noch einmal</button><button type="button" className="knopf" onClick={() => setStapel(null)}>Andere Reihen</button><Link className="knopf klein" to="/werkzeug/einmaleins">Als Punktefeld ansehen</Link></div>
    </div>
  );
  if (stapel && k) return (
    <div className="stand trainer">
      <div><label htmlFor="trainer">{mitZeit ? `Noch ${rest} Sekunden, ${punkte} richtig` : `Noch ${stapel.length} Aufgaben`}</label><progress id="trainer" value={mitZeit ? 60 - rest : gesamt - stapel.length} max={mitZeit ? 60 : gesamt} /></div>
      <form onSubmit={pruefe} className="grosse-aufgabe"><label htmlFor="produkt">{k.geteilt ? `${k.a * k.b} : ${k.a} =` : `${k.a} · ${k.b} =`}</label><input id="produkt" ref={feld} type="text" inputMode="numeric" autoComplete="off" value={w} onChange={(e) => setW(e.target.value.replace(/\D/g, '').slice(0, 3))} /><button type="submit" className="knopf haupt" disabled={!w}>Prüfen</button></form>
      <p role="status" className={meldung ? (meldung.ok ? 'gut' : 'schlecht') : 'leise'}>{meldung?.text ?? 'Schreib das Ergebnis und drück die Eingabetaste.'}</p>
      <div><button type="button" className="knopf klein" onClick={() => setStapel(null)}>Beenden</button></div>
    </div>
  );
  return (
    <div className="stand">
      <h2>Welche Reihen möchtest du üben?</h2>
      <div className="reihe" role="group" aria-label="Reihen">{Array.from({ length: 10 }, (_, i) => i + 1).map((r) => <button key={r} type="button" className="knopf zahlknopf" aria-pressed={reihen.includes(r)} aria-label={`${r}er-Reihe`} onClick={() => setReihen(reihen.includes(r) ? reihen.filter((x) => x !== r) : [...reihen, r].sort((a, b) => a - b))}>{r}</button>)}<button type="button" className="knopf klein" onClick={() => setReihen(reihen.length === 10 ? [2, 5, 10] : Array.from({ length: 10 }, (_, i) => i + 1))}>{reihen.length === 10 ? 'Nur leichte' : 'Alle'}</button></div>
      <label className="schalter"><input type="checkbox" checked={geteilt} onChange={(e) => setGeteilt(e.target.checked)} />Auch Geteilt-Aufgaben</label>
      <label className="schalter"><input type="checkbox" checked={mitZeit} onChange={(e) => setMitZeit(e.target.checked)} />Eine Minute auf Zeit</label>
      <div><button type="button" className="knopf haupt" disabled={!reihen.length} onClick={start}>Los geht’s</button></div>
    </div>
  );
}
