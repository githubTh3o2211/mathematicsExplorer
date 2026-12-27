import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { NichtGefunden } from '../app/App';
import { useFortschritt } from '../app/store';
import { ThemenListe } from '../components/ThemenListe';
import { faecher, stufeByNr, stufen, themen, ton } from '../content';
import { normal } from '../services/suche';
import { Versuch } from '../visualizations/Versuch';
import { EXPLORER, WERKZEUGE, werkzeugById } from '../visualizations/katalog';
import type { Werte } from '../visualizations/types';

/** Alle Werkzeuge: große Explorer zuerst, dann nach Fachgebiet */
export default function Werkzeuge() {
  const { stufe } = useFortschritt(), [q, setQ] = useState(''), [ab, setAb] = useState(0);
  useEffect(() => { document.title = 'Explorer und Werkzeuge | Mathematics Explorer'; }, []);
  const worte = normal(q).split(' ').filter(Boolean), W = WERKZEUGE.filter((w) => (!ab || w.ab <= ab) && worte.every((x) => normal(`${w.titel} ${w.kurz}`).includes(x)));
  const liste = (l: typeof WERKZEUGE) => <ul className="themenliste">{l.map((w) => <li key={w.id}><Link to={`/werkzeug/${w.id}`} style={ton(w.fach)}><span><strong>{w.titel}</strong><small>{w.kurz}</small></span></Link></li>)}</ul>;
  return (
    <div className="seite">
      <h1>Explorer</h1>
      <p className="vorspann" style={{ marginTop: '1rem' }}>{WERKZEUGE.length} Werkzeuge zum Anfassen. Zieh Punkte, dreh Körper, ändere Formeln und lies ab, was passiert.</p>
      <div className="filter">
        <input type="search" aria-label="Werkzeuge durchsuchen" placeholder="Suchen, zum Beispiel Vektor oder Würfel" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Lernstufe" value={ab} onChange={(e) => setAb(Number(e.target.value))}><option value={0}>Alle Lernstufen</option>{stufen.map((s) => <option key={s.nr} value={s.nr}>bis {s.titel}{s.nr === stufe ? ' (deine Stufe)' : ''}</option>)}</select>
      </div>
      {!q && !ab && <section className="block" style={{ marginTop: 0, marginBottom: '2.6rem' }}><h2>Die großen Explorer</h2>{liste(EXPLORER.map((id) => werkzeugById.get(id)!))}</section>}
      {W.length === 0 ? <p role="status">Kein Werkzeug passt dazu. Lösche ein Wort oder wähle alle Lernstufen.</p> : <div className="verzeichnis" style={{ marginTop: 0 }}>{faecher.filter((f) => W.some((w) => w.fach === f.id)).map((f) => <section key={f.id}><h2><Link to={`/fach/${f.id}`}>{f.titel}</Link></h2>{liste(W.filter((w) => w.fach === f.id))}</section>)}</div>}
    </div>
  );
}

/** Ein einzelnes Werkzeug. `?w=` übernimmt Startwerte, etwa aus dem Rechner. */
export function WerkzeugSeite() {
  const { id = '' } = useParams(), w = werkzeugById.get(id), [such, setSuche] = useSearchParams(), roh = such.get('w');
  const vorgabe = useMemo<Werte>(() => { try { const o = JSON.parse(roh ?? '{}'); return typeof o === 'object' && o ? Object.fromEntries(Object.entries(o).filter(([, v]) => ['string', 'number', 'boolean'].includes(typeof v))) as Werte : {}; } catch { return {}; } }, [roh]);
  const [jetzt, setJetzt] = useState<Werte>({}), [kopiert, setKopiert] = useState(false);
  useEffect(() => { if (w) document.title = `${w.titel} | Mathematics Explorer`; setJetzt({}); }, [w]);
  if (!w) return <NichtGefunden />;
  const T = themen.filter((t) => t.werkzeuge.includes(id)), andere = WERKZEUGE.filter((x) => x.fach === w.fach && x.id !== id).slice(0, 8);
  const merke = async () => { const u = new URLSearchParams({ w: JSON.stringify({ ...vorgabe, ...jetzt }) }); setSuche(u, { replace: true }); try { await navigator.clipboard.writeText(`${location.origin}${location.pathname}?${u}`); setKopiert(true); setTimeout(() => setKopiert(false), 2500); } catch { /* ohne Zwischenablage steht die Einstellung trotzdem in der Adresszeile */ } };
  return (
    <div className="seite" style={ton(w.fach)}>
      <div className="pfad"><Link to="/werkzeuge">Alle Explorer</Link><span className="leise">ab {stufeByNr.get(w.ab)!.titel}</span></div>
      <h1 className="werkzeug-titel">{w.titel}</h1>
      <p className="vorspann" style={{ margin: '0.6rem 0 1.4rem' }}>{w.kurz}</p>
      <Versuch key={id} id={id} vorgabe={vorgabe} onWerte={(x) => setJetzt((a) => ({ ...a, ...x }))} />
      <p className="reihe" style={{ marginTop: '1rem' }}><button type="button" className="knopf klein" onClick={() => void merke()}>{kopiert ? 'Link kopiert' : 'Link zu dieser Einstellung kopieren'}</button></p>
      {T.length > 0 && <section className="block"><h2>Dazu lernen</h2><ThemenListe themen={T} /></section>}
      {andere.length > 0 && <section className="block"><h2>Weitere Werkzeuge</h2><ul className="themenliste">{andere.map((x) => <li key={x.id}><Link to={`/werkzeug/${x.id}`} style={ton(x.fach)}><span><strong>{x.titel}</strong><small>{x.kurz}</small></span></Link></li>)}</ul></section>}
    </div>
  );
}
