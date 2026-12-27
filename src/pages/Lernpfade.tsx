import { useEffect } from 'react';
import { Link } from 'react-router';
import { aendere, useFortschritt } from '../app/store';
import { lernpfade, stufeByNr, themaById, ton } from '../content';
import type { Lernpfad } from '../content/schema';
import { themenStatus } from '../learning/plan';

export default function Lernpfade() {
  const s = useFortschritt();
  useEffect(() => { document.title = 'Lernpfade | Mathematics Explorer'; }, []);
  const eigene = (a: Lernpfad, b: Lernpfad) => Number(b.stufe === s.stufe) - Number(a.stufe === s.stufe) || a.stufe - b.stufe;
  const zeige = (p: Lernpfad) => {
    const fertig = p.themen.filter((t) => themenStatus(s, t) === 'sicher').length, begonnen = p.themen.some((t) => themenStatus(s, t) !== 'neu'), naechstes = p.themen.find((t) => themenStatus(s, t) !== 'sicher') ?? p.themen[0], alleZiel = p.themen.every((t) => s.ziele.includes(t));
    return (
      <section key={p.id} id={p.id}>
        <div>
          <h3>{p.titel}</h3><p className="leise">{stufeByNr.get(p.stufe)!.titel}, {p.themen.length} Themen</p><p>{p.ziel}</p>
          <progress aria-label={`${fertig} von ${p.themen.length} Themen sicher`} value={fertig} max={p.themen.length} /><p className="leise">{fertig} von {p.themen.length} sicher</p>
          <div className="reihe"><Link className="knopf klein haupt" to={`/thema/${naechstes}`}>{!begonnen ? 'Lernpfad beginnen' : fertig < p.themen.length ? 'Weiterlernen' : 'Wiederholen'}</Link><button type="button" className="knopf klein" aria-pressed={alleZiel} onClick={() => aendere({ ziele: alleZiel ? s.ziele.filter((z) => !p.themen.includes(z)) : [...new Set([...s.ziele, ...p.themen])] })}>{alleZiel ? 'Als Lernziel vorgemerkt' : 'Als Lernziel vormerken'}</button></div>
        </div>
        <ol>{p.themen.map((t) => { const x = themaById.get(t)!, st = themenStatus(s, t); return <li key={t} className={st === 'sicher' ? 'fertig' : undefined}><Link to={`/thema/${t}`} style={ton(x.fach)}>{x.titel}</Link><small>{st === 'neu' ? '' : st === 'sicher' ? 'sicher' : s.koennen[t] === undefined ? 'angesehen' : `${Math.round(s.koennen[t] * 100)} %`}</small></li>; })}</ol>
      </section>
    );
  };
  return (
    <div className="seite">
      <h1>Lernpfade</h1>
      <p className="vorspann" style={{ marginTop: '1rem' }}>Jeder Pfad baut Schritt für Schritt auf. Ein Haken heißt, dass du das Thema in den Aufgaben sicher beherrschst.</p>
      <section className="block"><h2>Nach Lernstufe</h2><div className="pfade">{lernpfade.filter((p) => p.art === 'stufe').sort(eigene).map(zeige)}</div></section>
      <section className="block"><h2>Nach Thema</h2><div className="pfade">{lernpfade.filter((p) => p.art === 'thema').sort(eigene).map(zeige)}</div></section>
    </div>
  );
}
