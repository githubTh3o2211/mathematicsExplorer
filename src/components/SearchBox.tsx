import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { MODI } from '../calculators/titel';
import { faecher, themen, ton } from '../content';
import { Suche, type Zusatz } from '../services/suche';
import { WERKZEUGE } from '../visualizations/katalog';
import { Inline } from './Text';

let suche: Suche | undefined;
const zusatz = (): Zusatz[] => [...WERKZEUGE.map((w) => ({ art: 'Werkzeug' as const, titel: w.titel, info: w.kurz, url: `/werkzeug/${w.id}`, fach: w.fach })), ...MODI.map((m) => ({ art: 'Rechner' as const, titel: m.titel, info: m.kurz, url: `/rechner/${m.id}`, fach: 'algebra' }))];

export function SearchBox({ schwebend = false, autoFocus = false, onDone }: { schwebend?: boolean; autoFocus?: boolean; onDone?: () => void }) {
  const [text, setText] = useState('');
  const [aktiv, setAktiv] = useState(0);
  const [offen, setOffen] = useState(true);
  const deferred = useDeferredValue(text);
  const treffer = useMemo(() => (deferred.trim().length < 2 ? [] : (suche ??= new Suche(themen, faecher, zusatz())).suche(deferred)), [deferred]);
  const navigate = useNavigate();
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => setAktiv(0), [deferred]);
  const fertig = () => { setText(''); onDone?.(); };
  const zeigen = offen && deferred.trim().length >= 2;

  return (
    <div className="suche" ref={box} role="search" onBlur={(e) => { if (schwebend && !box.current?.contains(e.relatedTarget)) setOffen(false); }} onFocus={() => setOffen(true)}>
      <label className="nur-vorlesen" htmlFor={id}>Suche in Themen, Werkzeugen, Formeln und Beweisen</label>
      <input
        id={id} type="search" value={text} autoFocus={autoFocus} autoComplete="off" role="combobox" aria-expanded={zeigen && treffer.length > 0}
        aria-controls={`${id}-liste`} aria-activedescendant={zeigen && treffer[aktiv] ? `${id}-${aktiv}` : undefined}
        placeholder="Wie addiert man Brüche?"
        onChange={(e) => { setText(e.target.value); setOffen(true); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setAktiv((a) => Math.min(a + 1, treffer.length - 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setAktiv((a) => Math.max(a - 1, 0)); }
          else if (e.key === 'Enter' && treffer[aktiv]) { navigate(treffer[aktiv].url); fertig(); }
          else if (e.key === 'Escape' && schwebend) setOffen(false);
        }}
      />
      {zeigen && (
        <ul className={`treffer${schwebend ? ' schwebend' : ''}`} id={`${id}-liste`} role="listbox" aria-label="Suchergebnisse">
          {treffer.map((t, i) => (
            <li key={t.art + t.url + t.titel} id={`${id}-${i}`} role="option" aria-selected={i === aktiv}>
              <Link to={t.url} className={i === aktiv ? 'aktiv' : ''} style={ton(t.fach)} tabIndex={-1} onClick={fertig}>
                {t.titel} <span className="leise">({t.art})</span>
                <small><Inline>{t.info}</Inline></small>
              </Link>
            </li>
          ))}
          {!treffer.length && <li style={{ padding: '0.7rem' }}>Nichts gefunden. Versuche ein einzelnes Wort, zum Beispiel „Bruch“, „Parabel“ oder „Matrix“.</li>}
        </ul>
      )}
    </div>
  );
}
