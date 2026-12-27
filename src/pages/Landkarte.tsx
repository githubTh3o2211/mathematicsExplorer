import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useFortschritt } from '../app/store';
import { Inline } from '../components/Text';
import { fachById, faecher, stufeByNr, stufen, themaById, themen, ton } from '../content';
import type { ThemaMeta } from '../content/schema';

interface Knoten extends SimulationNodeDatum { id: string; x: number; y: number }

/** Ordnet die Themen: waagerecht nach Lernstufe, senkrecht nach Fachgebiet, dazwischen ziehen die Verbindungen. */
function karte(T: ThemaMeta[]) {
  const da = new Set(T.map((t) => t.id)), nr = [...new Set(T.map((t) => t.stufe))].sort(), fach = faecher.filter((f) => T.some((t) => t.fach === f.id)).map((f) => f.id);
  const gross = T.length > 40, B = gross ? Math.max(1100, 260 * Math.sqrt(T.length)) : 880, H = gross ? 130 * Math.sqrt(T.length) : Math.max(520, 150 * Math.sqrt(T.length));
  const zx = (t: ThemaMeta) => 110 + ((nr.indexOf(t.stufe) + 0.5) / nr.length) * (B - 220), zy = (t: ThemaMeta) => 50 + ((fach.indexOf(t.fach) + 0.5) / fach.length) * (H - 110);
  const nodes: Knoten[] = T.map((t, i) => ({ id: t.id, x: zx(t) + Math.cos(i * 2.4) * 40, y: zy(t) + Math.sin(i * 2.4) * 40 }));
  const paare = new Map<string, { a: string; b: string; warum: string }>();
  for (const t of T) for (const v of t.verbindungen) { const k = [t.id, v.zu].sort().join('|'); if (da.has(v.zu) && !paare.has(k)) paare.set(k, { a: t.id, b: v.zu, warum: v.warum }); }
  const kanten = [...paare.values()], thema = (n: Knoten) => themaById.get(n.id)!;
  forceSimulation(nodes)
    .force('link', forceLink<Knoten, any>(kanten.map((k) => ({ source: k.a, target: k.b }))).id((d) => d.id).distance(110).strength(0.12))
    .force('ladung', forceManyBody().strength(-260))
    .force('x', forceX<Knoten>((n) => zx(thema(n))).strength(nr.length > 1 ? 0.14 : 0.04)).force('y', forceY<Knoten>((n) => zy(thema(n))).strength(0.12))
    .force('platz', forceCollide(64).strength(1).iterations(3))
    .stop().tick(320);
  const xs = nodes.map((n) => n.x), ys = nodes.map((n) => n.y), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  for (const n of nodes) { n.x = 110 + ((n.x - x0) / (x1 - x0 || 1)) * (B - 220); n.y = 36 + ((n.y - y0) / (y1 - y0 || 1)) * (H - 96); }
  return { B, H, nodes, kanten, pos: new Map(nodes.map((n) => [n.id, n])) };
}
/** Lange Titel auf höchstens zwei Zeilen verteilen */
function zeilen(s: string): string[] {
  if (s.length < 20) return [s];
  const w = s.split(' '); let best: string[] = [s], b = Infinity;
  for (let i = 1; i < w.length; i++) { const p = [w.slice(0, i).join(' '), w.slice(i).join(' ')], m = Math.max(p[0].length, p[1].length); if (m < b) { b = m; best = p; } }
  return best;
}

export default function Landkarte() {
  const s = useFortschritt(), [suche, setSuche] = useSearchParams(), navigate = useNavigate(), gewuenscht = suche.get('t');
  const stufe = Number(suche.get('stufe') ?? (gewuenscht && themaById.has(gewuenscht) ? themaById.get(gewuenscht)!.stufe : s.stufe || 2));
  const T = useMemo(() => themen.filter((t) => !stufe || t.stufe === stufe), [stufe]), { B, H, nodes, kanten, pos } = useMemo(() => karte(T), [T]);
  const wahl = gewuenscht && pos.has(gewuenscht) ? gewuenscht : T[0].id, [schwebt, setSchwebt] = useState<string | null>(null), rahmen = useRef<HTMLDivElement>(null);
  const setze = (t: string) => setSuche({ stufe: String(stufe), t }, { replace: true });
  useEffect(() => { document.title = 'Landkarte | Mathematics Explorer'; }, []);
  // Breite Karten und schmale Bildschirme: Das gewählte Thema rückt in die Mitte.
  useEffect(() => { const r = rahmen.current!, n = pos.get(wahl)!; r.scrollLeft = (n.x / B) * r.scrollWidth - r.clientWidth / 2; r.scrollTop = (n.y / H) * r.scrollHeight - r.clientHeight / 2; }, [wahl, pos, B, H]);
  const fokus = schwebt && pos.has(schwebt) ? schwebt : wahl, nah = new Set(kanten.filter((k) => k.a === fokus || k.b === fokus)), nachbarn = new Set([fokus, ...[...nah].flatMap((k) => [k.a, k.b])]), t = themaById.get(wahl)!;
  // Im Text stehen alle Verbindungen, auch die zu anderen Stufen
  const eigene = new Map<string, string>(); for (const v of t.verbindungen) eigene.set(v.zu, v.warum); for (const x of themen) for (const v of x.verbindungen) if (v.zu === wahl && !eigene.has(x.id)) eigene.set(x.id, v.warum);
  return (
    <div className="seite">
      <h1>Wie alles zusammenhängt</h1>
      <p className="vorspann" style={{ marginTop: '1rem' }}>Wähle ein Thema und sieh, womit es verbunden ist. Ein Doppelklick öffnet es.</p>
      <div className="reihe" role="group" aria-label="Lernstufe" style={{ marginTop: '1.4rem' }}>{[{ nr: 0, titel: 'Alle Stufen' }, ...stufen].map((x) => <button key={x.nr} type="button" className="knopf klein" aria-pressed={stufe === x.nr} onClick={() => setSuche({ stufe: String(x.nr) }, { replace: true })}>{x.titel}</button>)}</div>
      <div className="karte">
        <div className="karte-rahmen dunkel" ref={rahmen} tabIndex={0} role="region" aria-label="Karte, verschiebbar">
          <svg viewBox={`0 0 ${B} ${H}`} style={{ width: T.length > 40 ? B : undefined, minWidth: T.length > 40 ? undefined : 760 }} role="group" aria-label="Wissenslandkarte">
            {kanten.map((k) => { const a = pos.get(k.a)!, b = pos.get(k.b)!; return <line key={k.a + k.b} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={nah.has(k) ? 'an' : 'aus'} />; })}
            {nodes.map((n) => { const th = themaById.get(n.id)!; return (
              <g key={n.id} role="button" tabIndex={0} aria-pressed={wahl === n.id} aria-label={th.titel} transform={`translate(${n.x} ${n.y})`} style={ton(th.fach)} className={`knoten${nachbarn.has(n.id) ? '' : ' aus'}${wahl === n.id ? ' gewaehlt' : ''}`}
                onPointerEnter={() => setSchwebt(n.id)} onPointerLeave={() => setSchwebt(null)} onClick={() => setze(n.id)} onDoubleClick={() => navigate(`/thema/${n.id}`)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setze(n.id); } }}>
                <rect className="fang" x={-60} y={-18} width={120} height={60} /><circle r={wahl === n.id ? 13 : 9} />{zeilen(th.titel).map((z, i) => <text key={i} y={27 + i * 15} textAnchor="middle">{z}</text>)}
              </g>); })}
          </svg>
        </div>
        <aside aria-live="polite" style={ton(t.fach)}>
          <div className="pfad">{fachById.get(t.fach)!.titel}<span className="leise">{stufeByNr.get(t.stufe)!.titel}</span></div>
          <h2>{t.titel}</h2><p><Inline>{t.teaser}</Inline></p>
          <div><Link className="knopf haupt" to={`/thema/${t.id}`}>Thema öffnen</Link></div>
          <h3>Verbunden mit</h3>
          <ul>{[...eigene].map(([id, warum]) => { const z = themaById.get(id)!; return <li key={id}><Link to={`/landkarte?stufe=${pos.has(id) ? stufe : z.stufe}&t=${id}`} replace>{z.titel}</Link>{!pos.has(id) && <span className="leise"> ({stufeByNr.get(z.stufe)!.titel})</span>}<br /><span className="leise"><Inline>{warum}</Inline></span></li>; })}</ul>
        </aside>
      </div>
    </div>
  );
}
