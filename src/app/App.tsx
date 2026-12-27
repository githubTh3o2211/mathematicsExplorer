import { Component, Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router';
import { SearchBox } from '../components/SearchBox';
import { faecher, stufen, ton } from '../content';
import Start from '../pages/Start';
import { EXPLORER, werkzeugById } from '../visualizations/katalog';
import { aendere, istSpeicherbar, useFortschritt } from './store';

const Stufe = lazy(() => import('../pages/Stufen'));
const Stufen = lazy(() => import('../pages/Stufen').then((m) => ({ default: m.Stufen })));
const Fach = lazy(() => import('../pages/Fach'));
const Faecher = lazy(() => import('../pages/Fach').then((m) => ({ default: m.Faecher })));
const Thema = lazy(() => import('../pages/Thema'));
const Werkzeuge = lazy(() => import('../pages/Werkzeuge'));
const Werkzeug = lazy(() => import('../pages/Werkzeuge').then((m) => ({ default: m.WerkzeugSeite })));
const Beweise = lazy(() => import('../pages/Beweise'));
const Formeln = lazy(() => import('../pages/Formeln'));
const Editor = lazy(() => import('../pages/Editor'));
const Rechner = lazy(() => import('../pages/Rechner'));
const Ueben = lazy(() => import('../pages/Ueben'));
const FortschrittSeite = lazy(() => import('../pages/Fortschritt'));
const Lernpfade = lazy(() => import('../pages/Lernpfade'));
const Landkarte = lazy(() => import('../pages/Landkarte'));
const Wissen = lazy(() => import('../pages/Wissen'));

interface Punkt { to: string; titel: string; fach?: string }
interface Gruppe { titel: string; bereich: RegExp; punkte: Punkt[] }
/** Das Menü. Einträge mit Unterpunkten klappen auf, einzelne führen direkt auf ihre Seite. */
const MENUE: (Punkt | Gruppe)[] = [
  { to: '/', titel: 'Dashboard' },
  { titel: 'Lernstufen', bereich: /^\/(stufen?|lernpfade|landkarte)/, punkte: [...stufen.map((s) => ({ to: `/stufe/${s.nr}`, titel: s.titel })), { to: '/stufen', titel: 'Alle Lernstufen' }, { to: '/lernpfade', titel: 'Lernpfade' }, { to: '/landkarte', titel: 'Landkarte' }] },
  { titel: 'Fachgebiete', bereich: /^\/(fach|faecher|thema)/, punkte: [...faecher.map((f) => ({ to: `/fach/${f.id}`, titel: f.titel, fach: f.id })), { to: '/faecher', titel: 'Alle Themen' }] },
  { titel: 'Explorer', bereich: /^\/werkzeug/, punkte: [...EXPLORER.map((id) => ({ to: `/werkzeug/${id}`, titel: werkzeugById.get(id)!.titel, fach: werkzeugById.get(id)!.fach })), { to: '/werkzeuge', titel: 'Alle Werkzeuge' }] },
  { titel: 'Rechnen', bereich: /^\/(rechner|editor|formeln|beweise|wissen)/, punkte: [{ to: '/rechner', titel: 'Mathematischer Rechner' }, { to: '/editor', titel: 'Formeleditor' }, { to: '/rechner/weg', titel: 'Rechenweg prüfen' }, { to: '/formeln', titel: 'Formelsammlung' }, { to: '/beweise', titel: 'Beweise' }, { to: '/wissen', titel: 'Glossar und Quellen' }] },
  { to: '/ueben', titel: 'Aufgaben und Übungen' },
  { to: '/fortschritt', titel: 'Lernfortschritt' },
];

class SeitenGrenze extends Component<{ children: ReactNode; pfad: string }, { pfad: string | null }> {
  state = { pfad: null };
  static getDerivedStateFromError() { return { pfad: '' }; }
  componentDidCatch(e: unknown) { console.error(e); }
  componentDidUpdate(alt: { pfad: string }) { if (alt.pfad !== this.props.pfad && this.state.pfad !== null) this.setState({ pfad: null }); }
  render() {
    return this.state.pfad === null ? this.props.children : (
      <div className="seite" style={{ display: 'grid', gap: '1rem' }}>
        <h1>Diese Seite ließ sich nicht laden</h1>
        <p className="vorspann">Prüfe, ob der lokale Server noch läuft, und lade die Seite neu.</p>
        <div><button type="button" className="knopf haupt" onClick={() => location.reload()}>Seite neu laden</button></div>
      </div>
    );
  }
}

function Hauptmenue({ offen, schliesse }: { offen: boolean; schliesse: () => void }) {
  const [auf, setAuf] = useState<string | null>(null), ref = useRef<HTMLElement>(null), { pathname } = useLocation();
  useEffect(() => setAuf(null), [pathname]);
  useEffect(() => {
    if (!auf) return;
    const weg = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setAuf(null); };
    const taste = (e: KeyboardEvent) => { if (e.key === 'Escape') { ref.current?.querySelector<HTMLElement>('[aria-expanded="true"]')?.focus(); setAuf(null); } };
    addEventListener('pointerdown', weg); addEventListener('focusin', weg); addEventListener('keydown', taste);
    return () => { removeEventListener('pointerdown', weg); removeEventListener('focusin', weg); removeEventListener('keydown', taste); };
  }, [auf]);
  const fertig = () => { setAuf(null); schliesse(); };
  return (
    <nav className={offen ? 'offen' : ''} id="hauptmenue" aria-label="Hauptmenü" ref={ref}>
      {MENUE.map((m) => 'to' in m ? <NavLink key={m.to} to={m.to} end={m.to === '/'} onClick={fertig}>{m.titel}</NavLink> : (
        <div key={m.titel} className="menuegruppe">
          <button type="button" className={m.bereich.test(pathname) ? 'aktiv' : ''} aria-expanded={auf === m.titel} aria-controls={`m-${m.titel}`} onClick={() => setAuf(auf === m.titel ? null : m.titel)}>{m.titel}</button>
          <ul id={`m-${m.titel}`} className={m.punkte.length > 8 ? 'zwei' : ''} hidden={auf !== m.titel}>
            {m.punkte.map((p) => <li key={p.to}><NavLink to={p.to} end className={p.fach ? 'mit-ton' : ''} style={p.fach ? ton(p.fach) : undefined} onClick={fertig}>{p.titel}</NavLink></li>)}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function App() {
  const [menue, setMenue] = useState(false), dialog = useRef<HTMLDialogElement>(null), [sucheOffen, setSucheOffen] = useState(false);
  const { pathname } = useLocation(), { qualitaet, darstellung } = useFortschritt();

  useEffect(() => { setMenue(false); scrollTo(0, 0); }, [pathname]);
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      const tippt = (e.target as HTMLElement).closest?.('input, textarea, select, math-field');
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !tippt)) { e.preventDefault(); setSucheOffen(true); }
    };
    addEventListener('keydown', taste);
    return () => removeEventListener('keydown', taste);
  }, []);
  useEffect(() => { if (sucheOffen) dialog.current?.showModal(); else dialog.current?.close(); }, [sucheOffen]);

  return (
    <>
      <a className="sprung" href="#inhalt">Zum Inhalt springen</a>
      <header className="kopf">
        <Link to="/" className="marke">
          <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 25.5C9 25.5 10 6.5 16 6.5s7 19 13 19" fill="none" stroke="var(--leise)" strokeWidth="2.4" strokeLinecap="round" /><path d="M6.5 6.5h19" stroke="#f5b94a" strokeWidth="2.6" strokeLinecap="round" /><circle cx="16" cy="6.5" r="3.6" fill="#f5b94a" /></svg>
          Mathematics Explorer
        </Link>
        <Hauptmenue offen={menue} schliesse={() => setMenue(false)} />
        <button type="button" className="knopf klein" aria-label={darstellung === 'hell' ? 'Dunkle Darstellung einschalten' : 'Helle Darstellung einschalten'} onClick={() => aendere({ darstellung: darstellung === 'hell' ? 'dunkel' : 'hell' })}>{darstellung === 'hell' ? 'Dunkel' : 'Hell'}</button>
        <button type="button" className="knopf klein" onClick={() => setSucheOffen(true)} aria-keyshortcuts="Control+K /">Suchen</button>
        <button type="button" className="knopf klein menue-knopf" aria-expanded={menue} aria-controls="hauptmenue" onClick={() => setMenue(!menue)}>Menü</button>
      </header>
      <dialog ref={dialog} className="suchdialog" aria-label="Suche" onClose={() => setSucheOffen(false)} onClick={(e) => e.target === dialog.current && setSucheOffen(false)}>
        {sucheOffen && <SearchBox autoFocus onDone={() => setSucheOffen(false)} />}
        <div className="reihe" style={{ marginTop: '0.8rem', justifyContent: 'flex-end' }}><button type="button" className="knopf klein" onClick={() => setSucheOffen(false)}>Suche schließen</button></div>
      </dialog>
      <main id="inhalt" tabIndex={-1} style={{ outline: 'none' }}>
        <SeitenGrenze pfad={pathname}>
          <Suspense fallback={<div className="seite" role="status">Wird geladen …</div>}>
            <Routes>
              <Route path="/" element={<Start />} />
              <Route path="/stufen" element={<Stufen />} />
              <Route path="/stufe/:nr" element={<Stufe />} />
              <Route path="/faecher" element={<Faecher />} />
              <Route path="/fach/:id" element={<Fach />} />
              <Route path="/thema/:id" element={<Thema />} />
              <Route path="/werkzeuge" element={<Werkzeuge />} />
              <Route path="/werkzeug/:id" element={<Werkzeug />} />
              <Route path="/beweise/:id?" element={<Beweise />} />
              <Route path="/formeln" element={<Formeln />} />
              <Route path="/editor" element={<Editor />} />
              <Route path="/rechner/:id?" element={<Rechner />} />
              <Route path="/ueben" element={<Ueben />} />
              <Route path="/fortschritt" element={<FortschrittSeite />} />
              <Route path="/lernpfade" element={<Lernpfade />} />
              <Route path="/landkarte" element={<Landkarte />} />
              <Route path="/wissen" element={<Wissen />} />
              <Route path="*" element={<NichtGefunden />} />
            </Routes>
          </Suspense>
        </SeitenGrenze>
      </main>
      <footer className="fuss">
        <p>{istSpeicherbar() ? 'Dein Fortschritt liegt nur auf diesem Rechner, im Projektordner.' : 'Der lokale Server speichert gerade nicht. Dein Fortschritt gilt nur für diese Sitzung.'}</p>
        <nav aria-label="Weitere Seiten" className="reihe"><Link to="/formeln">Formelsammlung</Link><Link to="/beweise">Beweise</Link><Link to="/landkarte">Landkarte</Link><Link to="/wissen">Glossar</Link><Link to="/wissen#quellen">Quellen</Link></nav>
        <label className="schalter"><input type="checkbox" checked={qualitaet === 'reduziert'} onChange={(e) => aendere({ qualitaet: e.target.checked ? 'reduziert' : 'hoch' })} />Einfachere Grafik für langsame Rechner</label>
      </footer>
    </>
  );
}

export function NichtGefunden() {
  return (
    <div className="seite" style={{ display: 'grid', gap: '1.2rem' }}>
      <h1>Diese Seite gibt es nicht</h1>
      <p className="vorspann">Vielleicht findest du dein Thema über die Suche oder im Verzeichnis.</p>
      <div className="reihe"><Link className="knopf haupt" to="/faecher">Alle Themen ansehen</Link></div>
    </div>
  );
}
