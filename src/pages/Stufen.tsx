import { useEffect } from 'react';
import { Link, useParams } from 'react-router';
import { NichtGefunden } from '../app/App';
import { aendere, useFortschritt } from '../app/store';
import { ThemenListe } from '../components/ThemenListe';
import { faecher, fachById, stufeByNr, stufen, themen, ton } from '../content';
import type { StufeNr } from '../content/schema';
import { themenStatus } from '../learning/plan';
import { WERKZEUGE } from '../visualizations/katalog';

/** Übersicht aller fünf Bildungsstufen */
export function Stufen() {
  const s = useFortschritt();
  useEffect(() => { document.title = 'Lernstufen | Mathematics Explorer'; }, []);
  return (
    <div className="seite">
      <h1>Lernstufen</h1>
      <p className="vorspann" style={{ marginTop: '1rem' }}>Fünf Stufen, ein durchgehender Weg. Jedes Thema lässt sich auf vier Ebenen lesen, du darfst also jederzeit vorausschauen.</p>
      <div className="pfade" style={{ marginTop: '2.4rem' }}>
        {stufen.map((x) => {
          const T = themen.filter((t) => t.stufe === x.nr), n = T.filter((t) => themenStatus(s, t.id) !== 'neu').length;
          return (
            <section key={x.nr}>
              <div>
                <h2><Link to={`/stufe/${x.nr}`} style={{ textDecoration: 'none' }}>{x.titel}</Link></h2>
                <p className="leise">{x.klassen}</p>
                <p>{x.beschreibung}</p>
                <progress aria-label={`${n} von ${T.length} Themen begonnen`} value={n} max={T.length || 1} />
                <div className="reihe"><Link className="knopf klein haupt" to={`/stufe/${x.nr}`}>{T.length} Themen ansehen</Link>{s.stufe !== x.nr ? <button type="button" className="knopf klein" onClick={() => aendere({ stufe: x.nr })}>Als meine Stufe wählen</button> : <span className="leise">Deine Stufe</span>}</div>
              </div>
              <ul className="stufenfaecher">{faecher.map((f) => { const k = T.filter((t) => t.fach === f.id).length; return k ? <li key={f.id}><Link to={`/fach/${f.id}?stufe=${x.nr}`} style={ton(f.id)}>{f.titel}</Link><small className="leise">{k === 1 ? '1 Thema' : `${k} Themen`}</small></li> : null; })}</ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** Eine Stufe mit allen Themen und passenden Werkzeugen */
export default function StufeSeite() {
  const nr = Number(useParams().nr) as StufeNr, x = stufeByNr.get(nr);
  useEffect(() => { if (x) document.title = `${x.titel} | Mathematics Explorer`; }, [x]);
  if (!x) return <NichtGefunden />;
  const T = themen.filter((t) => t.stufe === nr), W = WERKZEUGE.filter((w) => w.ab === nr);
  return (
    <div className="seite">
      <div className="thema-kopf"><div><div className="pfad"><Link to="/stufen">Alle Lernstufen</Link><span className="leise">{x.klassen}</span></div><h1>{x.titel}</h1></div><p className="vorspann">{x.beschreibung} {x.ansprache}</p></div>
      <div className="verzeichnis">
        {faecher.filter((f) => T.some((t) => t.fach === f.id)).map((f) => <section key={f.id}><div><h2><Link to={`/fach/${f.id}`}>{fachById.get(f.id)!.titel}</Link></h2></div><ThemenListe themen={T.filter((t) => t.fach === f.id)} /></section>)}
      </div>
      {W.length > 0 && <section className="block"><h2>Werkzeuge ab dieser Stufe</h2><ul className="themenliste">{W.map((w) => <li key={w.id}><Link to={`/werkzeug/${w.id}`} style={ton(w.fach)}><span><strong>{w.titel}</strong><small>{w.kurz}</small></span></Link></li>)}</ul></section>}
      <p className="reihe" style={{ marginTop: '3rem' }}><Link className="knopf haupt" to={`/ueben?stufe=${nr}`}>Aufgaben dieser Stufe</Link>{nr < 5 && <Link className="knopf" to={`/stufe/${nr + 1}`}>Weiter zu {stufeByNr.get((nr + 1) as StufeNr)!.titel}</Link>}</p>
    </div>
  );
}
