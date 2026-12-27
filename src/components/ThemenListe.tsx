import { Link } from 'react-router';
import { useFortschritt } from '../app/store';
import { ton } from '../content';
import type { ThemaMeta } from '../content/schema';
import { themenStatus } from '../learning/plan';
import { Inline } from './Text';

export function ThemenListe({ themen }: { themen: ThemaMeta[] }) {
  const s = useFortschritt();
  return (
    <ul className="themenliste">
      {themen.map((t) => { const st = themenStatus(s, t.id); return (
        <li key={t.id}><Link to={`/thema/${t.id}`} style={ton(t.fach)}><span><strong>{t.titel}{st !== 'neu' && <span className={`zustand ${st}`}>{st === 'sicher' ? 'sicher' : 'begonnen'}</span>}</strong><small><Inline>{t.teaser}</Inline></small></span></Link></li>); })}
    </ul>
  );
}
