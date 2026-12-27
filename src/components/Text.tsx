import katex from 'katex';
import 'katex/dist/katex.min.css';
import { Fragment, useMemo, type ReactNode } from 'react';
import { Link } from 'react-router';

export function Tex({ children, block = false }: { children: string; block?: boolean }) {
  // Quelle sind ausschließlich die geprüften Inhaltsdateien des Projekts; KaTeX maskiert den Rest.
  const html = useMemo(() => katex.renderToString(children, { displayMode: block, throwOnError: false, output: 'htmlAndMathml', strict: false }), [children, block]);
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Kleine Auszeichnung für Inhaltstexte: **fett**, $Formel$ und [Text](thema:id), [Text](werkzeug:id), [Text](beweis:id), [Text](rechner:id). */
const ZIEL: Record<string, string> = { thema: '/thema/', werkzeug: '/werkzeug/', beweis: '/beweise/', rechner: '/rechner/' };
export function Inline({ children }: { children: string }): ReactNode {
  return children.split(/(\$[^$]+\$|\*\*[^*]+\*\*|\[[^\]]+\]\([a-z]+:[A-Za-z0-9-]+\))/).map((s, i) => {
    if (s.startsWith('$') && s.endsWith('$') && s.length > 2) return <Tex key={i}>{s.slice(1, -1)}</Tex>;
    if (s.startsWith('**')) return <strong key={i}>{s.slice(2, -2)}</strong>;
    const link = /^\[([^\]]+)\]\(([a-z]+):([A-Za-z0-9-]+)\)$/.exec(s);
    if (link && ZIEL[link[2]]) return <Link key={i} to={ZIEL[link[2]] + link[3]}>{link[1]}</Link>;
    return <Fragment key={i}>{s}</Fragment>;
  });
}

/** Setzt Trennstellen in lange Fachwörter, damit Überschriften auf schmale Bildschirme passen. */
export const trennbar = (s: string) => s.replace(/(Differential|Integral|Funktional|Wahrscheinlichkeits|Gleichungs|Vektor|Zahlen|Binomial|Normal|Potenz|Exponential|Matrizen|Grenzwert|Mittelwert|Primzahl|Informations|Variations|Diagonal|Verteilungs|Proportionali|Kurven|Rotations|Mehrfach|Haupt)(?=[a-zäöü]{4})/g, '$1\u00AD');

export function Prosa({ children }: { children: string }) {
  const teile: ReactNode[] = [];
  let liste: string[] = [];
  const schliesse = () => {
    if (liste.length) teile.push(<ul key={teile.length}>{liste.map((l) => <li key={l}><Inline>{l}</Inline></li>)}</ul>);
    liste = [];
  };
  for (const zeile of children.split('\n').map((z) => z.trim())) {
    if (zeile.startsWith('- ')) liste.push(zeile.slice(2));
    else if (zeile) { schliesse(); teile.push(<p key={teile.length}><Inline>{zeile}</Inline></p>); }
  }
  schliesse();
  return <div className="lesetext">{teile}</div>;
}
