import { useState } from 'react';
import { Inline, Tex } from '../components/Text';
import type { Beweis } from '../content/schema';

/** Ein Beweis zum schrittweisen Aufdecken. Zu jedem Schritt stehen Aussage, Grund und warum er erlaubt ist. */
export function BeweisAnsicht({ b, titel = true }: { b: Beweis; titel?: boolean }) {
  const [n, setN] = useState(0), alle = b.schritte.length, fertig = n >= alle;
  return (
    <div className="beweis">
      {titel && <h3>{b.titel}</h3>}
      <div className="satz lesetext"><p><strong>Satz. </strong><Inline>{b.satz}</Inline></p></div>
      <div className="lesetext">
        <p><strong>Voraussetzungen</strong></p>
        <ul>{b.voraussetzungen.map((v) => <li key={v}><Inline>{v}</Inline></li>)}</ul>
        <p><strong>Idee. </strong><Inline>{b.idee}</Inline></p>
      </div>
      <ol className="schritte lesetext beweisschritte" aria-live="polite">
        {b.schritte.slice(0, n).map((s, i) => (
          <li key={i}><div>
            <Inline>{s.aussage}</Inline>{s.latex && <Tex block>{s.latex}</Tex>}
            <dl className="begruendung"><dt>Grund</dt><dd><Inline>{s.grund}</Inline></dd><dt>Warum erlaubt?</dt><dd><Inline>{s.warum}</Inline></dd></dl>
          </div></li>
        ))}
      </ol>
      {fertig && <div className="satz lesetext schluss"><p><Inline>{b.schluss}</Inline> <span aria-label="Ende des Beweises">∎</span></p></div>}
      <div className="reihe">
        {!fertig && <button type="button" className="knopf haupt" onClick={() => setN(n + 1)}>{n === 0 ? 'Beweis beginnen' : `Schritt ${n + 1} von ${alle}`}</button>}
        {!fertig && <button type="button" className="knopf klein" onClick={() => setN(alle)}>Alle Schritte zeigen</button>}
        {n > 0 && <button type="button" className="knopf klein" onClick={() => setN(0)}>Von vorn</button>}
      </div>
    </div>
  );
}
