import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { formeln } from 'virtual:formeln';
import { Tex } from '../components/Text';
import { fachById, faecher, stufeByNr, stufen, themaById } from '../content';
import { normal } from '../services/suche';
import { FormelAnsicht } from './Thema';

export default function Formeln() {
  const [param, setParam] = useSearchParams(), q0 = param.get('q') ?? '', [fach, setFach] = useState(''), [stufe, setStufe] = useState(0), [offen, setOffen] = useState<string | null>(q0 ? '*' : null);
  useEffect(() => { document.title = 'Formelsammlung | Mathematics Explorer'; }, []);
  const liste = useMemo(() => {
    const q = normal(q0).split(' ').filter(Boolean);
    return formeln.map((f, i) => ({ ...f, key: `${f.thema}-${i}` })).filter((f) => { const t = themaById.get(f.thema)!; return (!fach || f.fach === fach) && (!stufe || t.stufe === stufe) && q.every((w) => normal(`${f.name} ${f.aussage} ${t.titel} ${fachById.get(f.fach)?.titel}`).includes(w)); });
  }, [q0, fach, stufe]);
  return (
    <div className="seite">
      <h1>Formelsammlung</h1>
      <p className="vorspann" style={{ marginTop: '1rem' }}>Klapp eine Formel auf und lies, was sie sagt und wann sie gilt.</p>
      <div className="filter">
        <input type="search" aria-label="Formeln durchsuchen" placeholder="Name oder Stichwort, zum Beispiel Kreis" value={q0} onChange={(e) => setParam(e.target.value ? { q: e.target.value } : {}, { replace: true })} />
        <select aria-label="Fachgebiet" value={fach} onChange={(e) => setFach(e.target.value)}><option value="">Alle Fachgebiete</option>{faecher.filter((b) => formeln.some((f) => f.fach === b.id)).map((b) => <option key={b.id} value={b.id}>{b.titel}</option>)}</select>
        <select aria-label="Lernstufe" value={stufe} onChange={(e) => setStufe(Number(e.target.value))}><option value={0}>Alle Lernstufen</option>{stufen.map((s) => <option key={s.nr} value={s.nr}>{s.titel}</option>)}</select>
      </div>
      <p role="status" className="leise" style={{ marginBottom: '1rem' }}>{liste.length === 0 ? 'Keine Formel passt dazu. Lösche ein Wort oder wähle alle Fachgebiete.' : `${liste.length} von ${formeln.length} Formeln`}</p>
      <div className="formelliste">
        {liste.map((f) => { const auf = offen === f.key || (offen === '*' && liste.length === 1); return (
          <details key={f.key} open={auf} onToggle={(e) => { const o = e.currentTarget.open; if (o !== auf) setOffen(o ? f.key : null); }}>
            <summary><span><strong>{f.name}</strong><br /><span className="leise">{themaById.get(f.thema)!.titel}, {stufeByNr.get(themaById.get(f.thema)!.stufe)!.titel}</span></span><span><Tex>{f.latex}</Tex></span></summary>
            {auf && <><FormelAnsicht f={f} titel={false} /><p style={{ paddingBottom: '2rem' }}><Link className="knopf klein" to={`/thema/${f.thema}`}>Zum Thema {themaById.get(f.thema)!.titel}</Link></p></>}
          </details>); })}
      </div>
    </div>
  );
}
