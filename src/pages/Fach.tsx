import { useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { NichtGefunden } from '../app/App';
import { Inline, trennbar } from '../components/Text';
import { ThemenListe } from '../components/ThemenListe';
import { fachById, faecher, stufen, themaById, themen, ton } from '../content';
import { WERKZEUGE } from '../visualizations/katalog';

/** Passende Rechner je Fachgebiet */
const RECHNER: Record<string, [string, string][]> = {
  zahlen: [['rechnen', 'Rechnen'], ['brueche', 'Brüche'], ['zahlentheorie', 'Teiler und Primzahlen']], algebra: [['gleichung', 'Gleichungen'], ['system', 'Gleichungssysteme'], ['komplex', 'Komplexe Zahlen'], ['weg', 'Rechenweg prüfen']], funktionen: [['untersuchung', 'Funktion untersuchen']],
  analysis: [['ableitung', 'Ableitungen'], ['integral', 'Integrale'], ['grenzwert', 'Grenzwerte'], ['summe', 'Summen und Produkte']], 'lineare-algebra': [['matrix', 'Matrizen'], ['vektor', 'Vektoren'], ['system', 'Gleichungssysteme']], stochastik: [['statistik', 'Statistik'], ['regression', 'Regression'], ['verteilung', 'Verteilungen']],
  diskret: [['zahlentheorie', 'Teiler und Primzahlen'], ['summe', 'Summen und Produkte']], numerik: [['integral', 'Integrale'], ['gleichung', 'Gleichungen']],
};

export default function Fach() {
  const b = fachById.get(useParams().id ?? ''), [q, setQ] = useSearchParams(), stufe = Number(q.get('stufe')) || 0;
  useEffect(() => { if (b) document.title = `${b.titel} | Mathematics Explorer`; }, [b]);
  if (!b) return <NichtGefunden />;
  const alle = themen.filter((t) => t.fach === b.id), eigene = alle.filter((t) => !stufe || t.stufe === stufe), W = WERKZEUGE.filter((w) => w.fach === b.id), da = stufen.filter((s) => alle.some((t) => t.stufe === s.nr));
  const ids = new Set(alle.map((t) => t.id)), nachbarn = [...new Set(alle.flatMap((t) => t.verbindungen.map((v) => v.zu)))].filter((id) => !ids.has(id)).slice(0, 6).map((id) => themaById.get(id)!), weiter = faecher[(faecher.indexOf(b) + 1) % faecher.length];
  const beweise = eigene.flatMap((t) => t.beweise);
  return (
    <div className="seite" style={ton(b.id)}>
      <div className="thema-kopf"><div><div className="pfad"><Link to="/faecher">Alle Fachgebiete</Link></div><h1>{trennbar(b.titel)}</h1></div><p className="vorspann">{b.beschreibung}</p></div>
      {da.length > 1 && <div className="reihe" role="group" aria-label="Lernstufe">{[{ nr: 0, titel: 'Alle Stufen' }, ...da].map((s) => <button key={s.nr} type="button" className="knopf klein" aria-pressed={stufe === s.nr} onClick={() => setQ(s.nr ? { stufe: String(s.nr) } : {}, { replace: true })}>{s.titel}</button>)}</div>}
      <div className="verzeichnis" style={{ marginTop: '1.6rem' }}>
        {da.filter((s) => !stufe || s.nr === stufe).map((s) => <section key={s.nr}><div><h2>{s.titel}</h2><p className="leise">{s.klassen}</p></div><ThemenListe themen={eigene.filter((t) => t.stufe === s.nr)} /></section>)}
        {W.length > 0 && <section><div><h2>Werkzeuge</h2><p className="leise">Zum Ausprobieren, mit Reglern und Messwerten</p></div><ul className="themenliste">{W.map((w) => <li key={w.id}><Link to={`/werkzeug/${w.id}`} style={ton(w.fach)}><span><strong>{w.titel}</strong><small>{w.kurz}</small></span></Link></li>)}</ul></section>}
        {beweise.length > 0 && <section><div><h2>Beweise</h2><p className="leise">Schritt für Schritt zum Aufklappen</p></div><ul className="themenliste">{beweise.map((x) => <li key={x.id}><Link to={`/beweise/${x.id}`} style={ton(b.id)}><strong><Inline>{x.titel}</Inline></strong></Link></li>)}</ul></section>}
      </div>
      <p className="reihe" style={{ marginTop: '2.4rem' }}><Link className="knopf haupt" to={`/ueben?fach=${b.id}`}>Aufgaben aus diesem Gebiet</Link>{RECHNER[b.id]?.map(([id, n]) => <Link key={id} className="knopf" to={`/rechner/${id}`}>{n}</Link>)}</p>
      {nachbarn.length > 0 && <section className="block"><h2>Verwandte Themen</h2><ThemenListe themen={nachbarn} /></section>}
      <p style={{ marginTop: '3rem' }}><Link className="knopf" to={`/fach/${weiter.id}`}>Nächstes Fachgebiet: {weiter.titel}</Link></p>
    </div>
  );
}

export function Faecher() {
  useEffect(() => { document.title = 'Alle Fachgebiete | Mathematics Explorer'; }, []);
  return (
    <div className="seite">
      <h1>Alle Fachgebiete</h1>
      <div className="verzeichnis">{faecher.map((b) => <section key={b.id}><div><h2><Link to={`/fach/${b.id}`}>{b.titel}</Link></h2><p className="leise" style={{ marginTop: '0.4rem' }}>{b.beschreibung}</p></div><ThemenListe themen={themen.filter((t) => t.fach === b.id)} /></section>)}</div>
    </div>
  );
}
