import { Suspense, lazy, useEffect } from 'react';
import { Link } from 'react-router';
import { aendere, useFortschritt } from '../app/store';
import { SearchBox } from '../components/SearchBox';
import { ThemenListe } from '../components/ThemenListe';
import { faecher, lernpfade, stufen, themaById, themen, ton } from '../content';
import type { ThemaMeta } from '../content/schema';
import { datum, serie, themenStatus, vorschlaege } from '../learning/plan';

const Flaeche = lazy(() => import('../components/Flaeche'));

/** Fragen, die neugierig machen, je Bildungsstufe */
const FRAGEN: Record<number, [string, string, string][]> = {
  1: [['Warum ist 3 · 4 dasselbe wie 4 · 3?', '/werkzeug/einmaleins', 'zahlen'], ['Wie viel Geld bekommst du zurück?', '/werkzeug/geld', 'zahlen'], ['Welche Formen stecken im Tangram?', '/werkzeug/formen', 'geometrie'], ['Wie spät ist es, wenn der kleine Zeiger zwischen zwei Zahlen steht?', '/werkzeug/uhr', 'zahlen']],
  2: [['Warum braucht man einen gemeinsamen Nenner?', '/thema/bruchrechnung', 'zahlen'], ['Warum ist Minus mal Minus Plus?', '/thema/ganze-zahlen', 'zahlen'], ['Warum gilt a² + b² = c²?', '/beweise/pythagoras', 'geometrie'], ['Woher kommt die Zahl Pi?', '/werkzeug/kreis', 'geometrie']],
  3: [['Wie wird aus einer Sekante eine Tangente?', '/werkzeug/ableitung', 'analysis'], ['Was haben Flächen mit Ableitungen zu tun?', '/beweise/hauptsatz', 'analysis'], ['Wann ist ein Ergebnis kein Zufall mehr?', '/werkzeug/hypothesentest', 'stochastik'], ['Was macht eine Matrix mit der Ebene?', '/werkzeug/matrix', 'lineare-algebra']],
  4: [['Warum taucht überall die Glockenkurve auf?', '/werkzeug/grenzwertsatz', 'stochastik'], ['Welche Richtungen lässt eine Abbildung fest?', '/thema/eigenwerte', 'lineare-algebra'], ['Wie rechnet man, wenn es keine Formel gibt?', '/werkzeug/nullstellen', 'numerik'], ['Was unterscheidet „beliebig nah“ von „sehr nah“?', '/werkzeug/epsilon-delta', 'analysis']],
  5: [['Was ist die Winkelsumme auf einer Kugel?', '/werkzeug/kugeldreieck', 'vertiefung'], ['Wie integriert man anders herum?', '/werkzeug/lebesgue', 'analysis'], ['Welche Rutsche ist die schnellste?', '/werkzeug/brachistochrone', 'vertiefung'], ['Wie viel Information steckt in einer Nachricht?', '/werkzeug/entropie', 'diskret']],
};

export default function Start() {
  const s = useFortschritt(), heute = s.tage[datum()] ?? 0, tage = serie(s), gesehen = themen.filter((t) => s.besucht[t.id]).length, sicher = themen.filter((t) => themenStatus(s, t.id) === 'sicher').length;
  useEffect(() => { document.title = 'Mathematics Explorer'; }, []);
  const naechste = vorschlaege(s, themen, lernpfade), zuletzt = Object.entries(s.besucht).sort((a, b) => b[1] - a[1]).map(([id]) => themaById.get(id)).filter((t): t is ThemaMeta => !!t).slice(0, 3), stufe = s.stufe || 2;
  return (
    <>
      <section className="halle">
        <div className="halle-bild" aria-hidden="true"><Suspense fallback={null}><Flaeche /></Suspense></div>
        <div className="halle-text">
          <h1>Fass die Mathematik an.</h1>
          <p className="vorspann">Beweg den Zeiger über die Landschaft. Die gelbe Fläche zeigt, wie steil es an dieser Stelle ist. Das ist schon eine Ableitung. Alles hier funktioniert so: verändern, zusehen, verstehen.</p>
          <SearchBox schwebend />
          <div className="reihe"><Link className="knopf haupt" to="/werkzeug/funktionen">Funktion zeichnen</Link><Link className="knopf" to="/ueben">Aufgaben üben</Link></div>
        </div>
      </section>

      <section className="abschnitt" aria-labelledby="h-stufe">
        <h2 id="h-stufe">Wo stehst du gerade?</h2>
        <div className="stufenwahl" role="group" aria-label="Eigene Lernstufe">
          {stufen.map((x) => <button key={x.nr} type="button" aria-pressed={s.stufe === x.nr} onClick={() => aendere({ stufe: s.stufe === x.nr ? 0 : x.nr, ebene: x.nr === 1 ? 'einfach' : x.nr <= 3 ? 'schule' : 'universitaet' })}><strong>{x.titel}</strong><small>{x.klassen}</small></button>)}
        </div>
        <p className="leise">Die Wahl bestimmt Vorschläge und Erklärungsebene. Du kannst sie jederzeit ändern. <Link to="/stufen">Alle Lernstufen ansehen</Link></p>
      </section>

      <section className="abschnitt" aria-labelledby="h-weiter">
        <h2 id="h-weiter">{gesehen ? 'Hier geht es weiter' : 'Ein guter Anfang'}</h2>
        <div className="zweispaltig" style={{ marginTop: 0 }}>
          <ul className="themenliste" style={{ gridTemplateColumns: '1fr' }}>
            {naechste.map(({ thema, grund }) => <li key={thema.id}><Link to={`/thema/${thema.id}`} style={ton(thema.fach)}><span><strong>{thema.titel}</strong><small>{grund}. {thema.teaser}</small></span></Link></li>)}
          </ul>
          <div className="stand">
            <div><label htmlFor="heute">Heute {heute} von {s.tagesziel} Aufgaben gelöst</label><progress id="heute" value={Math.min(heute, s.tagesziel)} max={s.tagesziel} /></div>
            <div><label htmlFor="gesehen">{gesehen} von {themen.length} Themen angesehen, {sicher} sicher</label><progress id="gesehen" value={gesehen} max={themen.length} /></div>
            <p>{tage > 1 ? `${tage} Tage in Folge geübt.` : tage === 1 ? 'Ein Anfang ist gemacht.' : 'Schon eine Aufgabe am Tag hält das Wissen wach.'}</p>
            <div className="reihe"><Link className="knopf haupt" to="/ueben">Jetzt üben</Link><Link className="knopf" to="/fortschritt">Lernfortschritt</Link></div>
          </div>
        </div>
      </section>

      <section className="abschnitt" aria-labelledby="h-faecher">
        <h2 id="h-faecher">Zehn Fachgebiete, ein Spektrum</h2>
        <p className="vorspann">Jede Linie führt in ein Gebiet, von den ersten Zahlen bis zur heutigen Forschung.</p>
      </section>
      <ul className="spektrum" style={{ marginTop: '1.8rem' }}>
        {faecher.map((b) => <li key={b.id}><Link to={`/fach/${b.id}`} style={ton(b.id)}><span>{b.titel}</span></Link></li>)}
      </ul>

      <section className="abschnitt" aria-labelledby="h-fragen">
        <h2 id="h-fragen">Finde es selbst heraus</h2>
        <ul className="fragenliste">{[...FRAGEN[stufe], ...FRAGEN[stufe === 5 ? 4 : stufe + 1]].map(([frage, to, b]) => <li key={frage}><Link to={to} style={ton(b)}>{frage}</Link></li>)}</ul>
      </section>

      {zuletzt.length > 0 && <section className="abschnitt" aria-labelledby="h-zuletzt"><h2 id="h-zuletzt">Zuletzt angesehen</h2><ThemenListe themen={zuletzt} /></section>}
    </>
  );
}
