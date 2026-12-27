import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Inline, Tex } from '../components/Text';
import { themaById } from '../content';
import type { GlossarEintrag } from '../content/schema';
import { normal } from '../services/suche';

const ZEICHEN: [string, string, string][] = [
  ['\\in,\\ \\notin', 'ist Element von, ist kein Element von', '3 \\in \\mathbb{N}'], ['\\subseteq', 'ist Teilmenge von', '\\mathbb{N} \\subseteq \\mathbb{Z}'], ['\\cup,\\ \\cap,\\ \\setminus', 'vereinigt, geschnitten, ohne', '\\{1,2\\} \\cap \\{2,3\\} = \\{2\\}'],
  ['\\mathbb{N}, \\mathbb{Z}, \\mathbb{Q}, \\mathbb{R}, \\mathbb{C}', 'natürliche, ganze, rationale, reelle, komplexe Zahlen', '\\sqrt{2} \\in \\mathbb{R}'], ['\\forall,\\ \\exists', 'für alle, es gibt', '\\forall x \\in \\mathbb{R}: x^2 \\ge 0'], ['\\Rightarrow,\\ \\Leftrightarrow', 'daraus folgt, genau dann wenn', 'x = 2 \\Rightarrow x^2 = 4'],
  ['=,\\ \\approx', 'ist genau gleich, ist ungefähr gleich', '\\pi \\approx 3{,}14'], ['\\sum,\\ \\prod', 'Summe, Produkt', '\\sum_{k=1}^{3} k = 6'], ['n!', 'Fakultät: Produkt der Zahlen von 1 bis n', '4! = 24'], ['\\binom{n}{k}', 'Binomialkoeffizient: Zahl der Auswahlen', '\\binom{4}{2} = 6'],
  ["f',\\ \\frac{\\mathrm{d}f}{\\mathrm{d}x}", 'Ableitung von f', "(x^2)' = 2x"], ['\\int', 'Integral', '\\int_0^1 x \\,\\mathrm{d}x = \\tfrac12'], ['\\perp,\\ \\parallel', 'senkrecht auf, parallel zu', 'g \\perp h'], ['\\lfloor x \\rfloor', 'größte ganze Zahl, die höchstens x ist', '\\lfloor 2{,}7 \\rfloor = 2'],
];
const QUELLEN: [string, string, string][] = [
  ['Kultusministerkonferenz: Bildungsstandards Mathematik', 'https://www.kmk.org/themen/qualitaetssicherung-in-schulen/bildungsstandards.html', 'Grundlage für die Zuordnung der Themen zu Grundschule, Sekundarstufe I und Oberstufe.'],
  ['OpenStax: Lehrbücher zu Mathematik', 'https://openstax.org/subjects/math', 'Freie Lehrbücher von Algebra bis Calculus und Statistik.'],
  ['Serlo: Mathematik', 'https://de.serlo.org/mathe', 'Freie Lernplattform für Schulmathematik.'],
  ['Wikibooks: Mathe für Nicht-Freaks', 'https://de.wikibooks.org/wiki/Mathe_f%C3%BCr_Nicht-Freaks', 'Beweise und Begriffe der ersten Semester, ausführlich erklärt.'],
  ['NIST: Digital Library of Mathematical Functions', 'https://dlmf.nist.gov/', 'Nachschlagewerk für Formeln und Funktionswerte.'],
];

export default function Wissen() {
  const { hash } = useLocation(), [wissen, setWissen] = useState<GlossarEintrag[] | null>(null), [suche, setSuche] = useState('');
  useEffect(() => { document.title = 'Glossar und Quellen | Mathematics Explorer'; let aktiv = true; void import('virtual:wissen').then((m) => aktiv && setWissen(m.glossar)); return () => { aktiv = false; }; }, []);
  useEffect(() => { if (hash && wissen) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash, wissen]);
  const glossar = useMemo(() => { const q = normal(suche); return (wissen ?? []).filter((g) => !q || normal(`${g.begriff} ${g.erklaerung}`).includes(q)).sort((a, b) => a.begriff.localeCompare(b.begriff, 'de')); }, [wissen, suche]);
  return (
    <div className="seite">
      <h1>Glossar und Quellen</h1>
      <div className="reihe" style={{ marginTop: '1.4rem' }}><a className="knopf" href="#zeichen">Zeichen</a><a className="knopf" href="#rechnen">So rechnet das Programm</a><a className="knopf" href="#quellen">Quellen</a></div>
      <section className="block" id="glossar">
        <h2>Fachbegriffe</h2>
        <div className="filter" style={{ margin: 0 }}><input type="search" aria-label="Glossar durchsuchen" placeholder="Begriff suchen" value={suche} onChange={(e) => setSuche(e.target.value)} /></div>
        {!wissen ? <p role="status">Wird geladen …</p> : glossar.length === 0 ? <p role="status">Dazu steht nichts im Glossar. Versuch es mit den <Link to="/faecher">Themen</Link>.</p> : <dl className="glossar spalten">{glossar.map((g) => <div key={g.begriff}><dt>{g.thema && themaById.has(g.thema) ? <Link to={`/thema/${g.thema}`}>{g.begriff}</Link> : g.begriff}</dt><dd><Inline>{g.erklaerung}</Inline></dd></div>)}</dl>}
      </section>
      <section className="block" id="zeichen"><h2>Mathematische Zeichen</h2><table className="tabelle" style={{ maxWidth: '60rem' }}><thead><tr><th>Zeichen</th><th>Bedeutung</th><th>Beispiel</th></tr></thead><tbody>{ZEICHEN.map(([z, n, b]) => <tr key={z}><td><Tex>{z}</Tex></td><td>{n}</td><td><Tex>{b}</Tex></td></tr>)}</tbody></table></section>
      <section className="block" id="rechnen">
        <h2>So rechnet das Programm</h2>
        <div className="lesetext" style={{ maxWidth: '46rem' }}>
          <p><Inline>{'Der Rechner arbeitet mit Brüchen aus beliebig langen ganzen Zahlen. Wurzeln, $\\pi$ und $e$ bleiben als Zeichen stehen. Solche Ergebnisse sind **exakt** und stehen hinter einem Gleichheitszeichen.'}</Inline></p>
          <p><Inline>{'Gibt es keinen exakten Weg, etwa bei $\\int_0^1 e^{-x^2}\\,\\mathrm{d}x$, rechnet er mit Näherungsverfahren. Das Ergebnis ist dann **gerundet** und steht hinter dem Zeichen $\\approx$.'}</Inline></p>
          <p>Graphen, Simulationen und Messwerte an den Bühnen sind immer gerundet. Was ein Bild vereinfacht, steht darunter bei „Modell und Grenzen“.</p>
        </div>
      </section>
      <section className="block" id="quellen">
        <h2>Quellen</h2>
        <p className="vorspann">Texte, Aufgaben und Beweise sind für dieses Projekt geschrieben. Diese Werke eignen sich zum Nachprüfen und Weiterlesen, passende Stellen stehen am Ende jedes Themas.</p>
        <ul className="quellen">{QUELLEN.map(([n, url, info]) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{n}</a><small><br />{info}</small></li>)}</ul>
      </section>
    </div>
  );
}
