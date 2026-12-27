import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { aendere, istSpeicherbar, leer, pruefeStand, useFortschritt, type Fortschritt } from '../app/store';
import { faecher, lernpfade, themaById, themen, ton } from '../content';
import { datum, serie, themenStatus, vorschlaege } from '../learning/plan';

const TAG = 86_400_000;
/** Aufgaben je Tag in den letzten vier Wochen. Balken mit Tabelle dahinter für Vorleseprogramme. */
function Kalender({ s }: { s: Fortschritt }) {
  const mitte = new Date(); mitte.setHours(12, 0, 0, 0);
  const tage = Array.from({ length: 28 }, (_, i) => { const t = mitte.getTime() - (27 - i) * TAG; return { t, n: s.tage[datum(t)] ?? 0 }; }), max = Math.max(s.tagesziel, ...tage.map((d) => d.n)), name = (t: number) => new Date(t).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
  const y = (n: number) => 96 - (n / max) * 84;
  return (
    <figure className="kalender">
      <svg viewBox="0 0 560 116" role="img" aria-label={`Gelöste Aufgaben in den letzten 28 Tagen, zusammen ${tage.reduce((a, d) => a + d.n, 0)}`}>
        <line x1="0" x2="560" y1={y(s.tagesziel)} y2={y(s.tagesziel)} className="ziel" />
        {tage.map((d, i) => <g key={d.t}><rect x={i * 20 + 3} width="14" y={d.n ? y(d.n) : 94} height={d.n ? 96 - y(d.n) : 2} rx="2" className={d.n >= s.tagesziel ? 'voll' : d.n ? 'teil' : 'null'}><title>{`${name(d.t)}: ${d.n} ${d.n === 1 ? 'Aufgabe' : 'Aufgaben'}`}</title></rect>{i % 7 === 6 && <text x={i === 27 ? 558 : i * 20 + 10} y="112" textAnchor={i === 27 ? 'end' : 'middle'}>{i === 27 ? 'heute' : name(d.t).split(', ')[1]}</text>}</g>)}
      </svg>
      <figcaption className="leise">Gelöste Aufgaben je Tag. Die Linie ist dein Tagesziel.</figcaption>
    </figure>
  );
}

export default function FortschrittSeite() {
  const s = useFortschritt(), [sicher, setSicher] = useState(false), [meldung, setMeldung] = useState('');
  useEffect(() => { document.title = 'Lernfortschritt | Mathematics Explorer'; }, []);
  const A = Object.values(s.aufgaben), richtig = A.reduce((n, a) => n + a.richtig, 0), alle = A.reduce((n, a) => n + a.richtig + a.falsch, 0), faellig = A.filter((a) => a.faellig <= Date.now()).length, tage = serie(s), nichts = !Object.keys(s.besucht).length && !Object.keys(s.koennen).length;
  const K = Object.entries(s.koennen).filter(([id]) => themaById.has(id)).sort((a, b) => a[1] - b[1]), sichere = themen.filter((t) => themenStatus(s, t.id) === 'sicher').length;
  const sichere_datei = () => { const u = URL.createObjectURL(new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = `mathematics-explorer-lernstand-${datum()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); };
  const lies = async (f: File | undefined) => { if (!f) return; try { const d = JSON.parse(await f.text()); if (typeof d !== 'object' || !d || d.version !== 1 || typeof d.koennen !== 'object') throw 0; aendere(pruefeStand(d)); setMeldung('Lernstand übernommen.'); } catch { setMeldung('Diese Datei ist kein Lernstand von Mathematics Explorer. Es wurde nichts geändert.'); } };
  return (
    <div className="seite">
      <h1>Lernfortschritt</h1>
      <p className="vorspann" style={{ marginTop: '1rem' }}>{nichts ? 'Noch ist hier alles leer. Sieh dir ein Thema an oder löse eine Aufgabe, dann füllt sich diese Seite.' : `${richtig} Aufgaben gelöst, ${sichere} ${sichere === 1 ? 'Thema sitzt' : 'Themen sitzen'} sicher${tage > 1 ? `, ${tage} Tage in Folge geübt` : ''}.`}</p>

      <div className="zweispaltig">
        <section>
          <h2>Üben</h2>
          <Kalender s={s} />
          <div className="regler" style={{ maxWidth: '26rem' }}><label htmlFor="tagesziel">Tagesziel<output htmlFor="tagesziel">{s.tagesziel} {s.tagesziel === 1 ? 'Aufgabe' : 'Aufgaben'}</output></label><input id="tagesziel" type="range" min={1} max={30} value={s.tagesziel} onChange={(e) => aendere({ tagesziel: Number(e.target.value) })} /></div>
          <p>{faellig ? `${faellig} ${faellig === 1 ? 'Aufgabe ist' : 'Aufgaben sind'} zur Wiederholung fällig.` : 'Zur Wiederholung ist gerade nichts fällig.'}{alle > 0 && ` Trefferquote ${Math.round((richtig / alle) * 100)} %.`}</p>
          <div className="reihe"><Link className="knopf haupt" to={faellig ? '/ueben?bereich=wiederholen' : '/ueben'}>{faellig ? 'Jetzt wiederholen' : 'Weiter üben'}</Link><Link className="knopf" to="/ueben?bereich=test">Wissenstest</Link></div>
        </section>
        <section>
          <h2>Als Nächstes</h2>
          <ul className="themenliste" style={{ gridTemplateColumns: '1fr' }}>{vorschlaege(s, themen, lernpfade, 4).map(({ thema, grund }) => <li key={thema.id}><Link to={`/thema/${thema.id}`} style={ton(thema.fach)}><span><strong>{thema.titel}</strong><small>{grund}</small></span></Link></li>)}</ul>
          {s.ziele.length > 0 && <><h3>Deine Lernziele</h3><ul className="zielliste">{s.ziele.filter((z) => themaById.has(z)).map((z) => <li key={z}><Link to={`/thema/${z}`}>{themaById.get(z)!.titel}</Link><span className="leise">{themenStatus(s, z) === 'sicher' ? 'erreicht' : 'offen'}</span><button type="button" className="knopf klein" aria-label={`Lernziel ${themaById.get(z)!.titel} entfernen`} onClick={() => aendere({ ziele: s.ziele.filter((x) => x !== z) })}>Entfernen</button></li>)}</ul></>}
        </section>
      </div>

      <section className="block"><h2>Fachgebiete</h2><div className="lernstand">{faecher.map((b) => { const T = themen.filter((t) => t.fach === b.id), n = T.filter((t) => themenStatus(s, t.id) === 'sicher').length, g = T.filter((t) => s.besucht[t.id]).length; return <div key={b.id} style={ton(b.id)}><label htmlFor={`s-${b.id}`}><Link to={`/fach/${b.id}`}>{b.titel}</Link><span>{g} von {T.length} angesehen, {n} sicher</span></label><progress id={`s-${b.id}`} value={g} max={T.length || 1} /></div>; })}</div></section>

      {K.length > 0 && <section className="block"><h2>Dein Können je Thema</h2><p className="leise">Geschätzt aus deinen Antworten. Schwere Aufgaben zählen mehr, mit Hinweisen gelöste nicht. Ab 70 % gilt ein Thema als sicher.</p><div className="lernstand">{K.map(([id, k]) => { const t = themaById.get(id)!; return <div key={id} style={ton(t.fach)}><label htmlFor={`k-${id}`}><Link to={`/thema/${id}`}>{t.titel}</Link><span>{Math.round(k * 100)} %</span></label><progress id={`k-${id}`} value={k} max={1} /></div>; })}</div></section>}

      {Object.keys(s.tests).length > 0 && <section className="block"><h2>Beste Testergebnisse</h2><table className="tabelle" style={{ maxWidth: '46rem' }}><thead><tr><th>Test</th><th>Richtig</th><th>Am</th></tr></thead><tbody>{Object.entries(s.tests).map(([id, t]) => <tr key={id}><td>{themaById.get(id)?.titel ?? 'Gemischt'}</td><td>{t.richtig} von {t.gesamt}</td><td>{new Date(t.zeit).toLocaleDateString('de-DE')}</td></tr>)}</tbody></table></section>}

      <section className="block"><h2>Deine Daten</h2>
        <p>{istSpeicherbar() ? 'Der Lernstand liegt in der Datei data/fortschritt.json im Projektordner. Nichts verlässt diesen Rechner.' : 'Der lokale Server speichert gerade nicht. Sichere deinen Lernstand als Datei, wenn du ihn behalten möchtest.'}</p>
        <div className="reihe">
          <button type="button" className="knopf" onClick={sichere_datei}>Als Datei sichern</button>
          <label className="knopf dateiwahl">Aus Datei laden<input type="file" accept="application/json,.json" onChange={(e) => { void lies(e.target.files?.[0]); e.target.value = ''; }} /></label>
          {!sicher ? <button type="button" className="knopf" disabled={nichts} onClick={() => setSicher(true)}>Lernstand löschen</button>
            : <><span>Wirklich alles löschen? Das lässt sich nicht rückgängig machen.</span><button type="button" className="knopf haupt" onClick={() => { aendere({ ...leer, darstellung: s.darstellung, qualitaet: s.qualitaet }); setSicher(false); setMeldung('Lernstand gelöscht.'); }}>Endgültig löschen</button><button type="button" className="knopf" onClick={() => setSicher(false)}>Behalten</button></>}
        </div>
        <p role="status">{meldung}</p>
      </section>
    </div>
  );
}
