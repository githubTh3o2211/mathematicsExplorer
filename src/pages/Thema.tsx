import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { NichtGefunden } from '../app/App';
import { EBENEN, aendere, aktuellerStand, useFortschritt } from '../app/store';
import { Inline, Prosa, Tex, trennbar } from '../components/Text';
import { Weg } from '../components/Weg';
import { EBENE, fachById, ladeThema, stufeByNr, themaById, ton } from '../content';
import type { Thema as ThemaTyp } from '../content/schema';
import { AufgabeKarte } from '../exercises/AufgabeKarte';
import { START, nachAntwort, themenStatus } from '../learning/plan';
import { BeweisAnsicht } from '../proofs/BeweisAnsicht';
import { ladeSim } from '../visualizations';
import { SimStage } from '../visualizations/SimStage';
import { Aufbau } from '../visualizations/Versuch';
import { werkzeugById } from '../visualizations/katalog';
import { startwerte, type SimDefinition, type Werte } from '../visualizations/types';

function Teil({ id, titel, offen = false, children }: { id: string; titel: string; offen?: boolean; children: ReactNode }) {
  return <details className="teil" id={id} open={offen}><summary><h2>{titel}</h2></summary>{children}</details>;
}

export default function ThemaSeite() {
  const { id = '' } = useParams();
  const [t, setT] = useState<ThemaTyp | null | undefined>(null), [fehler, setFehler] = useState<Error | null>(null);
  useEffect(() => {
    let aktiv = true;
    setT(null);
    ladeThema(id).then((x) => aktiv && setT(x)).catch((e) => aktiv && setFehler(e));
    return () => { aktiv = false; };
  }, [id]);
  useEffect(() => {
    if (!t) return;
    document.title = `${t.titel} | Mathematics Explorer`;
    aendere((s) => ({ besucht: { ...s.besucht, [t.id]: Date.now() } }));
  }, [t]);
  if (fehler) throw fehler;
  if (t === undefined) return <NichtGefunden />;
  if (t === null || t.id !== id) return <div className="seite" role="status">Wird geladen …</div>;
  return <Inhalt t={t} key={t.id} />;
}

function Inhalt({ t }: { t: ThemaTyp }) {
  const s = useFortschritt(), [such] = useSearchParams();
  const [simId, setSimId] = useState(() => t.werkzeuge.find((w) => w === such.get('werkzeug')) ?? t.werkzeuge[0]);
  const [sim, setSim] = useState<{ id: string; def: SimDefinition } | null>(null), [werte, setWerte] = useState<Werte>({}), [neustart, setNeustart] = useState(0);
  const [versuch, setVersuch] = useState<number | null>(null), [aufgeloest, setAufgeloest] = useState(false);
  const wartend = useRef<Werte | null>(null), buehne = useRef<HTMLDivElement>(null);
  // Beim ersten Öffnen steht das erste Experiment schon auf der Bühne, damit das Bild zum Thema passt.
  const erste = useRef(t.experimente.find((e) => (e.werkzeug ?? t.werkzeuge[0]) === simId)?.werte ?? null);

  useEffect(() => {
    let aktiv = true;
    void ladeSim(simId).then((def) => {
      if (!aktiv || !def) return;
      setWerte({ ...startwerte(def), ...(wartend.current ?? erste.current) }); wartend.current = null; erste.current = null;
      setSim({ id: simId, def });
    });
    return () => { aktiv = false; };
  }, [simId]);
  const setze = useCallback((w: Werte) => setWerte((alt) => ({ ...alt, ...w })), []);
  const baueAuf = (i: number) => {
    const v = t.experimente[i], ziel = v.werkzeug ?? t.werkzeuge[0];
    setVersuch(i); setAufgeloest(false);
    if (ziel === simId && sim) { setWerte({ ...startwerte(sim.def), ...v.werte }); setNeustart((n) => n + 1); }
    else { wartend.current = v.werte; setSimId(ziel); }
    buehne.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    aendere((x) => ({ experimente: { ...x.experimente, [t.id]: [...new Set([...(x.experimente[t.id] ?? []), i])] } }));
  };
  const v = versuch === null ? null : t.experimente[versuch], ziel = s.ziele.includes(t.id), status = themenStatus(s, t.id);
  return (
    <article className="seite" style={ton(t.fach)}>
      <header className="thema-kopf">
        <div>
          <div className="pfad"><Link to={`/fach/${t.fach}`}>{fachById.get(t.fach)!.titel}</Link><Link className="leise" to={`/stufe/${t.stufe}`}>{stufeByNr.get(t.stufe)!.titel}</Link></div>
          <h1>{trennbar(t.titel)}</h1>
          <p className="vorspann"><Inline>{t.teaser}</Inline></p>
          <div className="reihe"><button type="button" className="knopf klein" aria-pressed={ziel} onClick={() => aendere({ ziele: ziel ? s.ziele.filter((z) => z !== t.id) : [...s.ziele, t.id] })}>{ziel ? 'Als Lernziel vorgemerkt' : 'Als Lernziel vormerken'}</button><a className="knopf klein" href="#ueben">{t.aufgaben.length} Aufgaben{status === 'sicher' ? ', sicher' : ''}</a></div>
        </div>
        <div id="erklaerung">
          <div className="reihe ebenen" role="group" aria-label="Erklärungsebene">{EBENEN.map((e) => <button key={e} type="button" className="knopf klein" aria-pressed={s.ebene === e} onClick={() => aendere({ ebene: e })}>{EBENE[e]}</button>)}</div>
          <Prosa>{t.ebenen[s.ebene]}</Prosa>
        </div>
      </header>

      <section id="buehne" ref={buehne} style={{ scrollMarginTop: '4.6rem' }} aria-label="Visualisierung">
        {t.werkzeuge.length > 1 && <div className="reiter" role="group" aria-label="Werkzeug wählen">{t.werkzeuge.map((w) => <button key={w} type="button" className="knopf klein" aria-pressed={simId === w} onClick={() => { if (w === simId) return; setVersuch(null); wartend.current = t.experimente.find((e) => (e.werkzeug ?? t.werkzeuge[0]) === w)?.werte ?? null; setSimId(w); }}>{werkzeugById.get(w)?.titel ?? w}</button>)}</div>}
        {sim && sim.id === simId ? <SimStage key={sim.id} def={sim.def} werte={werte} setze={setze} neustart={neustart} onReset={() => { setWerte({ ...startwerte(sim.def), ...v?.werte }); setNeustart((n) => n + 1); }} /> : <Aufbau />}
        <div className="versuche">
          <h2>Selbst experimentieren</h2>
          <div className="reihe">{t.experimente.map((x, i) => <button key={x.titel} type="button" className="knopf" aria-pressed={versuch === i} onClick={() => baueAuf(i)}>{x.titel}</button>)}</div>
          {v && (
            <div className="versuch-text" aria-live="polite">
              <p><Inline>{v.auftrag}</Inline></p>
              {aufgeloest ? <p><strong>Beobachtung: </strong><Inline>{v.beobachtung}</Inline></p> : <div><button type="button" className="knopf klein haupt" onClick={() => setAufgeloest(true)}>Beobachtung zeigen</button></div>}
            </div>
          )}
        </div>
      </section>

      <div className="thema-koerper">
        <nav className="inhalt" aria-label="Auf dieser Seite">
          {[['beispiele', 'Schritt für Schritt'], ['formeln', 'Formeln'], ...(t.beweise.length ? [['beweise', t.beweise.length > 1 ? 'Beweise' : 'Beweis']] : []), ['fehler', 'Typische Fehler'], ['ueben', 'Üben'], ['verbindungen', 'Zusammenhänge'], ['quellen', 'Quellen']].map(([a, n]) => <a key={a} href={`#${a}`} onClick={() => { const e = document.getElementById(a); if (e instanceof HTMLDetailsElement) e.open = true; }}>{n}</a>)}
        </nav>
        <div>
          <section className="teil" id="beispiele"><h2>Schritt für Schritt</h2>{t.beispiele.map((b) => <Beispiel key={b.titel} b={b} />)}</section>
          <Teil id="formeln" titel={t.formeln.length > 1 ? 'Wichtige Formeln' : 'Die wichtige Formel'} offen={s.ebene !== 'einfach'}>{t.formeln.map((f) => <FormelAnsicht key={f.name} f={f} />)}</Teil>
          {t.beweise.length > 0 && <Teil id="beweise" titel={t.beweise.length > 1 ? 'Beweise' : 'Beweis'} offen={s.ebene === 'universitaet' || s.ebene === 'fortgeschritten'}>{t.beweise.map((b) => <BeweisAnsicht key={b.id} b={b} />)}</Teil>}
          <section className="teil" id="fehler"><h2>Typische Fehler</h2><ul className="irrtuemer">{t.fehler.map((f) => <li key={f.falsch}><p><strong>Irrtum: </strong><Inline>{f.falsch}</Inline></p><p><strong>Richtig: </strong><Inline>{f.richtig}</Inline></p></li>)}</ul></section>
          <section className="teil" id="ueben"><h2>Üben</h2><Aufgabenfolge t={t} /></section>
          <section className="teil" id="verbindungen">
            <h2>Zusammenhänge</h2>
            <ul className="themenliste" style={{ gridTemplateColumns: '1fr' }}>{t.verbindungen.map((x) => { const z = themaById.get(x.zu)!; return <li key={x.zu}><Link to={`/thema/${x.zu}`} style={ton(z.fach)}><span><strong>{z.titel}</strong><small><Inline>{x.warum}</Inline></small></span></Link></li>; })}</ul>
            <div><Link className="knopf" to={`/landkarte?t=${t.id}`}>Auf der Landkarte zeigen</Link></div>
          </section>
          <section className="teil" id="quellen"><h2>Quellen und Vertiefung</h2><ul className="quellen">{t.quellen.map((q) => <li key={q.url}><a href={q.url} target="_blank" rel="noreferrer">{q.titel}</a>{q.hinweis && <small><br />{q.hinweis}</small>}</li>)}</ul></section>
        </div>
      </div>
    </article>
  );
}

function Beispiel({ b }: { b: ThemaTyp['beispiele'][number] }) {
  const [n, setN] = useState(1), alle = b.schritte.length;
  return (
    <div className="beispiel">
      <h3>{b.titel}</h3>
      <dl className="fakten"><dt>Gegeben</dt><dd><Inline>{b.gegeben}</Inline></dd><dt>Gesucht</dt><dd><Inline>{b.gesucht}</Inline></dd><dt>Methode</dt><dd><Inline>{b.methode}</Inline></dd><dt>Warum so?</dt><dd><Inline>{b.warum}</Inline></dd></dl>
      <Weg schritte={b.schritte.slice(0, n)} />
      {n < alle ? <div className="reihe"><button type="button" className="knopf haupt" onClick={() => setN(n + 1)}>Nächster Schritt</button><button type="button" className="knopf klein" onClick={() => setN(alle)}>Alle Schritte zeigen</button></div> : <p className="ergebnis"><strong>Ergebnis: </strong><Inline>{b.ergebnis}</Inline></p>}
    </div>
  );
}
export function FormelAnsicht({ f, titel = true }: { f: { name: string; latex: string; aussage: string; gilt: string }; titel?: boolean }) {
  return <div className="formel">{titel && <h3>{f.name}</h3>}<div className="formel-bild"><Tex block>{f.latex}</Tex></div><p className="lesetext"><Inline>{f.aussage}</Inline></p><p className="leise"><strong>Gilt: </strong><Inline>{f.gilt}</Inline></p></div>;
}

/** Aufgaben des Themas nacheinander, leichte zuerst. Jede Antwort geht in den Lernstand ein. */
function Aufgabenfolge({ t }: { t: ThemaTyp }) {
  const folge = t.aufgaben.map((a, i) => ({ a, id: `${t.id}-${i}` })).sort((x, y) => x.a.grad - y.a.grad), [i, setI] = useState(0), [erledigt, setErledigt] = useState<Record<number, boolean>>({}), s = useFortschritt();
  const da = erledigt[i] !== undefined, x = folge[i], richtig = Object.values(erledigt).filter(Boolean).length;
  if (!x) return <div className="stand"><h3 role="status">{richtig} von {folge.length} selbst gelöst</h3><p>{richtig === folge.length ? 'Alles geschafft. Im Übungsbereich warten Zufallsaufgaben und Wiederholungen.' : 'Schau dir die Lösungswege noch einmal an. Die offenen Aufgaben kommen in der Wiederholung wieder.'}</p><div className="reihe"><button type="button" className="knopf haupt" onClick={() => { setI(0); setErledigt({}); }}>Noch einmal</button><Link className="knopf" to={`/ueben?thema=${t.id}`}>Weiter üben</Link></div></div>;
  return (
    <div className="stand">
      <AufgabeKarte key={i} a={x.a} koennen={s.koennen[t.id] ?? START} kopf={<span>Aufgabe {i + 1} von {folge.length}</span>} onFertig={(ok, hilfe) => { setErledigt((e) => ({ ...e, [i]: ok })); aendere(nachAntwort(aktuellerStand(), { id: x.id, thema: t.id, grad: x.a.grad }, ok, hilfe)); }} />
      <div className="reihe">{da ? <button type="button" className="knopf haupt" onClick={() => setI(i + 1)}>{i + 1 < folge.length ? 'Nächste Aufgabe' : 'Ergebnis ansehen'}</button> : <button type="button" className="knopf klein" onClick={() => setI(i + 1)}>Überspringen</button>}</div>
    </div>
  );
}
