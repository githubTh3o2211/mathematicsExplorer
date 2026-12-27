import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { beweise } from 'virtual:beweise';
import { NichtGefunden } from '../app/App';
import { Inline } from '../components/Text';
import { fachById, faecher, stufeByNr, stufen, themaById, ton } from '../content';
import { BeweisAnsicht } from '../proofs/BeweisAnsicht';
import { normal } from '../services/suche';

export default function Beweise() {
  const { id } = useParams(), b = id ? beweise.find((x) => x.id === id) : undefined, [q, setQ] = useState(''), [stufe, setStufe] = useState(0);
  useEffect(() => { document.title = `${b?.titel.replace(/\$/g, '') ?? 'Beweise'} | Mathematics Explorer`; }, [b]);
  if (id && !b) return <NichtGefunden />;
  if (b) {
    const t = themaById.get(b.thema)!, i = beweise.indexOf(b), weiter = beweise[(i + 1) % beweise.length];
    return (
      <div className="seite" style={ton(b.fach)}>
        <div className="pfad"><Link to="/beweise">Alle Beweise</Link><span className="leise">{fachById.get(b.fach)!.titel}, {stufeByNr.get(b.stufe)!.titel}</span></div>
        <h1 className="werkzeug-titel" style={{ marginBottom: '1.6rem' }}><Inline>{b.titel}</Inline></h1>
        <div style={{ maxWidth: '52rem' }}><BeweisAnsicht key={b.id} b={b} titel={false} /></div>
        <p className="reihe" style={{ marginTop: '2.4rem' }}><Link className="knopf" to={`/thema/${t.id}`}>Zum Thema {t.titel}</Link><Link className="knopf" to={`/beweise/${weiter.id}`}>Nächster Beweis</Link></p>
      </div>
    );
  }
  const worte = normal(q).split(' ').filter(Boolean), L = beweise.filter((x) => (!stufe || x.stufe === stufe) && worte.every((w) => normal(`${x.titel} ${x.satz} ${themaById.get(x.thema)?.titel}`).includes(w)));
  return (
    <div className="seite">
      <h1>Beweise</h1>
      <p className="vorspann" style={{ marginTop: '1rem' }}>Decke jeden Beweis Schritt für Schritt auf. Zu jedem Schritt steht, welcher Satz benutzt wird und warum er hier gilt.</p>
      <div className="filter"><input type="search" aria-label="Beweise durchsuchen" placeholder="Satz oder Stichwort" value={q} onChange={(e) => setQ(e.target.value)} /><select aria-label="Lernstufe" value={stufe} onChange={(e) => setStufe(Number(e.target.value))}><option value={0}>Alle Lernstufen</option>{stufen.filter((s) => beweise.some((x) => x.stufe === s.nr)).map((s) => <option key={s.nr} value={s.nr}>{s.titel}</option>)}</select></div>
      <p role="status" className="leise">{L.length ? `${L.length} von ${beweise.length} Beweisen` : 'Kein Beweis passt dazu. Lösche ein Wort oder wähle alle Lernstufen.'}</p>
      <div className="verzeichnis">{faecher.filter((f) => L.some((x) => x.fach === f.id)).map((f) => <section key={f.id}><h2>{f.titel}</h2><ul className="themenliste">{L.filter((x) => x.fach === f.id).map((x) => <li key={x.id}><Link to={`/beweise/${x.id}`} style={ton(f.id)}><span><strong><Inline>{x.titel}</Inline></strong><small><Inline>{x.idee}</Inline></small></span></Link></li>)}</ul></section>)}</div>
    </div>
  );
}
