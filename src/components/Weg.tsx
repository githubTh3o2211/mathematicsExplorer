import { useMemo } from 'react';
import { Link } from 'react-router';
import type { Ergebnis } from '../calculators/kern';
import { lies, tex } from '../mathe/ausdruck';
import { liesGleichung } from '../mathe/ausdruck';
import { Inline, Tex } from './Text';

/** Rechenweg als nummerierte Schritte */
export function Weg({ schritte }: { schritte: { text: string; tex?: string; latex?: string; op?: string }[] }) {
  return (
    <ol className="schritte lesetext">
      {schritte.map((s, i) => { const t = s.tex ?? s.latex; return <li key={i}><div><Inline>{s.text}</Inline>{s.op && <span className="umformung" aria-label={`Umformung auf beiden Seiten`}><Tex>{s.op.replace(/−/g, '-')}</Tex></span>}{t && <Tex block>{t}</Tex>}</div></li>; })}
    </ol>
  );
}

export const werkzeugUrl = (id: string, werte: Record<string, unknown>) => `/werkzeug/${id}?w=${encodeURIComponent(JSON.stringify(werte))}`;

/** Ergebnis eines Rechners: exakter Wert und Näherung getrennt, dann der Weg */
export function ErgebnisAnsicht({ e, ohneWeg = false }: { e: Ergebnis; ohneWeg?: boolean }) {
  return (
    <div className="ergebnisblock">
      <div className="resultat" role="status">
        <p className="leise">{e.exakt ? 'Exaktes Ergebnis' : 'Näherung, gerundet'}</p>
        <div className="resultat-zeile"><Tex block>{`${e.exakt ? '' : '\\approx '}${e.tex}`}</Tex></div>
        {e.naeherung && <p className="leise">Als Dezimalzahl gerundet: <Tex>{`\\approx ${e.naeherung}`}</Tex></p>}
      </div>
      {e.hinweis && <p className="hinweis ruhig"><strong>Hinweis</strong><span><Inline>{e.hinweis}</Inline></span></p>}
      {e.werkzeug && <p><Link className="knopf" to={werkzeugUrl(e.werkzeug.id, e.werkzeug.werte)}>{e.werkzeug.titel}</Link></p>}
      {!ohneWeg && e.schritte.length > 0 && <><h3>Rechenweg</h3><Weg schritte={e.schritte} /></>}
    </div>
  );
}

/** Gesetzte Vorschau einer Texteingabe. Zeigt sofort, wie der Rechner die Eingabe versteht. */
export function Vorschau({ text }: { text: string }) {
  const r = useMemo(() => {
    if (!text.trim()) return null;
    try { return { t: text.includes('=') ? liesGleichung(text).map((a) => tex(a)).join(' = ') : tex(lies(text)) }; } catch (e) { return { m: (e as Error).message }; }
  }, [text]);
  return <div className="vorschau" aria-live="polite">{r && ('t' in r && r.t !== undefined ? <Tex>{r.t}</Tex> : <small className="leise">{r.m}</small>)}</div>;
}
