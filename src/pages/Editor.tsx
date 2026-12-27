import type { MathfieldElement } from 'mathlive';
import { useEffect, useRef, useState } from 'react';
import type { Ergebnis } from '../calculators/kern';
import { Tex } from '../components/Text';
import { ErgebnisAnsicht } from '../components/Weg';
import FormelFeld from '../formula-editor/FormelFeld';
import { ERKANNT, werteAus } from '../formula-editor/auswerten';

/** Beschriftung (LaTeX), eingefügter Code, Name. #0 ist die Auswahl, #? eine leere Stelle. */
type Taste = [string, string, string];
const TAFEL: { titel: string; tasten: Taste[] }[] = [
  { titel: 'Grundlagen', tasten: [['\\frac{a}{b}', '\\frac{#0}{#?}', 'Bruch'], ['\\sqrt{x}', '\\sqrt{#0}', 'Wurzel'], ['\\sqrt[n]{x}', '\\sqrt[#?]{#0}', 'n-te Wurzel'], ['x^{n}', '#0^{#?}', 'Potenz'], ['x_{n}', '#0_{#?}', 'Index'], ['|x|', '\\left|#0\\right|', 'Betrag'], ['\\cdot', '\\cdot', 'mal'], ['\\pm', '\\pm', 'plus minus'], ['\\le', '\\le', 'kleiner gleich'], ['\\ge', '\\ge', 'größer gleich'], ['\\ne', '\\ne', 'ungleich'], ['\\infty', '\\infty', 'unendlich']] },
  { titel: 'Funktionen', tasten: [['\\sin', '\\sin\\left(#0\\right)', 'Sinus'], ['\\cos', '\\cos\\left(#0\\right)', 'Kosinus'], ['\\tan', '\\tan\\left(#0\\right)', 'Tangens'], ['\\arcsin', '\\arcsin\\left(#0\\right)', 'Arkussinus'], ['\\arccos', '\\arccos\\left(#0\\right)', 'Arkuskosinus'], ['\\arctan', '\\arctan\\left(#0\\right)', 'Arkustangens'], ['\\ln', '\\ln\\left(#0\\right)', 'natürlicher Logarithmus'], ['\\log_a', '\\log_{#?}\\left(#0\\right)', 'Logarithmus mit Basis'], ['e^x', 'e^{#0}', 'e hoch']] },
  { titel: 'Analysis', tasten: [['\\frac{d}{dx}', '\\frac{d}{dx}\\left(#0\\right)', 'Ableitung'], ['\\frac{d^2}{dx^2}', '\\frac{d^2}{dx^2}\\left(#0\\right)', 'zweite Ableitung'], ['\\int', '\\int #0\\,dx', 'unbestimmtes Integral'], ['\\int_a^b', '\\int_{#?}^{#?} #0\\,dx', 'bestimmtes Integral'], ['\\lim', '\\lim_{x\\to #?} #0', 'Grenzwert'], ['\\sum', '\\sum_{k=#?}^{#?} #0', 'Summe'], ['\\prod', '\\prod_{k=#?}^{#?} #0', 'Produkt']] },
  { titel: 'Matrizen und Systeme', tasten: [['\\binom{a}{b}', '\\begin{pmatrix}#?\\\\#?\\end{pmatrix}', 'Spaltenvektor'], ['\\begin{pmatrix}a&b\\\\c&d\\end{pmatrix}', '\\begin{pmatrix}#?&#?\\\\#?&#?\\end{pmatrix}', '2-mal-2-Matrix'], ['3{\\times}3', '\\begin{pmatrix}#?&#?&#?\\\\#?&#?&#?\\\\#?&#?&#?\\end{pmatrix}', '3-mal-3-Matrix'], ['\\det', '\\det #0', 'Determinante'], ['A^{-1}', '#0^{-1}', 'Inverse'], ['A^{\\mathsf T}', '#0^{T}', 'Transponierte'], ['\\begin{cases}\\cdot\\\\ \\cdot\\end{cases}', '\\begin{cases}#?=#?\\\\#?=#?\\end{cases}', 'Gleichungssystem']] },
  { titel: 'Griechisch', tasten: ['alpha', 'beta', 'gamma', 'delta', 'varepsilon', 'lambda', 'mu', 'pi', 'sigma', 'varphi', 'omega', 'Delta', 'Sigma', 'Omega'].map((g): Taste => [`\\${g}`, `\\${g}`, g.replace('var', '')]) },
];
const BEISPIELE: [string, string][] = [
  ['Bruchterm', '\\frac{3}{4}+\\frac{5}{6}'], ['Quadratische Gleichung', 'x^2-5x+6=0'], ['Ableitung', '\\frac{d}{dx}\\left(x^2\\sin\\left(x\\right)\\right)'], ['Integral', '\\int_{0}^{2} x^2\\,dx'], ['Grenzwert', '\\lim_{x\\to 0}\\frac{\\sin\\left(x\\right)}{x}'], ['Summe', '\\sum_{k=1}^{10}k^2'], ['Matrizen', '\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}\\begin{pmatrix}0&1\\\\1&0\\end{pmatrix}'], ['Gleichungssystem', '\\begin{cases}2x+y=7\\\\x-y=2\\end{cases}'],
];

export default function Editor() {
  const [latex, setLatex] = useState(BEISPIELE[1][1]), [r, setR] = useState<{ art: keyof typeof ERKANNT; ergebnis: Ergebnis } | { fehler: string } | null>(null), [kopiert, setKopiert] = useState(''), feld = useRef<MathfieldElement | null>(null);
  useEffect(() => { document.title = 'Formeleditor | Mathematics Explorer'; }, []);
  const werte = (q: string) => { try { setR(werteAus(q)); } catch (e) { setR({ fehler: (e as Error).message }); } };
  const setze = (q: string) => { setLatex(q); setR(null); };
  const kopiere = async (was: string, text: string) => { try { await navigator.clipboard.writeText(text); setKopiert(`${was} kopiert`); } catch { setKopiert('Der Browser erlaubt das Kopieren hier nicht. Markiere den Text und kopiere ihn von Hand.'); } };
  return (
    <div className="seite">
      <h1>Formeleditor</h1>
      <p className="vorspann" style={{ marginTop: '1rem' }}>Schreib Formeln so, wie sie im Buch stehen. Der Editor erkennt, was du meinst, und rechnet es mit allen Schritten aus.</p>
      <div className="editor">
        <div className="editor-feld">
          <FormelFeld wert={latex} onChange={setze} onEnter={() => werte(feld.current?.value ?? latex)} beschriftung="Formel" feld={(f) => { feld.current = f; }} start />
          <p className="leise">Tippe zum Beispiel „/“ für einen Bruch, „^“ für hoch oder „sqrt“ für eine Wurzel. Mit den Pfeiltasten kommst du aus einem Feld wieder heraus.</p>
          <div className="tafeln">
            {TAFEL.map((t) => <div key={t.titel} role="group" aria-label={t.titel}><h3>{t.titel}</h3><div className="reihe">{t.tasten.map(([z, c, n]) => <button key={n} type="button" className="knopf klein" aria-label={n} title={n} onPointerDown={(e) => e.preventDefault()} onClick={() => { feld.current?.insert(c, { focus: true, selectionMode: 'placeholder' }); if (feld.current) setze(feld.current.value); }}><Tex>{z}</Tex></button>)}</div></div>)}
          </div>
          <div className="reihe"><button type="button" className="knopf haupt" disabled={!latex.trim()} onClick={() => werte(latex)}>Ausrechnen</button><button type="button" className="knopf" onClick={() => { setze(''); feld.current?.focus(); }}>Leeren</button><button type="button" className="knopf klein" disabled={!latex} onClick={() => void kopiere('LaTeX', latex)}>LaTeX kopieren</button><button type="button" className="knopf klein" disabled={!latex} onClick={() => void kopiere('MathML', feld.current?.getValue('math-ml') ?? '')}>MathML kopieren</button><span role="status" className="leise">{kopiert}</span></div>
          <div className="reihe"><span className="leise">Beispiele</span>{BEISPIELE.map(([n, q]) => <button key={n} type="button" className="knopf klein" onClick={() => { setLatex(q); werte(q); }}>{n}</button>)}</div>
          <div className="eingabe"><label htmlFor="latexquelle">LaTeX-Quelltext</label><textarea id="latexquelle" rows={2} value={latex} spellCheck={false} onChange={(e) => setze(e.target.value)} /></div>
        </div>
        <div aria-live="polite">
          {!r ? <p className="leise">Drück auf „Ausrechnen“ oder die Eingabetaste.</p> : 'fehler' in r ? <p className="hinweis"><strong>Das geht so nicht</strong><span>{r.fehler}</span></p> : <><p className="leise" style={{ marginBottom: '0.8rem' }}>Erkannt: {ERKANNT[r.art]}</p><ErgebnisAnsicht e={r.ergebnis} /></>}
        </div>
      </div>
    </div>
  );
}
