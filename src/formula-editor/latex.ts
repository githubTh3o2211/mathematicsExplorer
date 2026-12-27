import { Eingabefehler } from '../mathe/ausdruck';

/**
 * Übersetzt LaTeX aus dem Formeleditor in die Schreibweise des Rechenkerns.
 * `latexZuText` liefert einen Rechenausdruck, `deute` erkennt zusätzlich Integrale, Grenzwerte, Matrizen, Gleichungen und Systeme.
 */
const FUNKTION: Record<string, string> = { sin: 'sin', cos: 'cos', tan: 'tan', cot: 'cot', ln: 'ln', lg: 'lg', exp: 'exp', arcsin: 'asin', arccos: 'acos', arctan: 'atan', sinh: 'sinh', cosh: 'cosh', tanh: 'tanh', min: 'min', max: 'max' };
const ZEICHEN: Record<string, string> = { cdot: '*', times: '*', ast: '*', div: '/', le: '<=', leq: '<=', ge: '>=', geq: '>=', lt: '<', gt: '>', pi: ' pi ', exponentialE: ' e ', imaginaryI: ' i ', infty: ' oo ', lbrack: '(', rbrack: ')', lparen: '(', rparen: ')', lbrace: '(', rbrace: ')', minus: '-', colon: '/' };
const GRIECHISCH = ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'lambda', 'theta', 'sigma', 'omega', 'mu', 'rho', 'tau', 'phi'];
const STILL = new Set(['left', 'right', 'displaystyle', 'limits', 'nolimits', 'quad', 'qquad', 'big', 'Big', 'bigl', 'bigr', 'middle', 'textstyle', ',', ';', ':', '!', ' ']);

/** Nächstes Argument ab Stelle i: Gruppe {…}, Befehl oder einzelnes Zeichen */
export function argument(t: string, i: number): [string, number] {
  while (t[i] === ' ') i++;
  if (i >= t.length) throw new Eingabefehler('Die Formel hört mittendrin auf.');
  if (t[i] === '{') { let n = 0; for (let k = i; k < t.length; k++) { if (t[k] === '\\') { k++; continue; } if (t[k] === '{') n++; else if (t[k] === '}' && --n === 0) return [t.slice(i + 1, k), k + 1]; } throw new Eingabefehler('Eine geschweifte Klammer ist nicht geschlossen.'); }
  if (t[i] === '\\') { const m = /^\\([a-zA-Z]+|.)/.exec(t.slice(i))!; let e = i + m[0].length; if (['frac', 'dfrac', 'tfrac'].includes(m[1])) { e = argument(t, e)[1]; e = argument(t, e)[1]; } else if (m[1] === 'sqrt') { if (t[e] === '[') e = t.indexOf(']', e) + 1; e = argument(t, e)[1]; } else if (['mathrm', 'operatorname', 'text', 'mathbf', 'vec'].includes(m[1])) e = argument(t, e)[1]; return [t.slice(i, e), e]; }
  return [t[i], i + 1];
}

export function latexZuText(latex: string): string {
  const t = latex.replace(/\{,\}/g, ',').replace(/\\(?:placeholder)(?:\[[^\]]*\])?\{\s*\}/g, '\u0000').replace(/~/g, ' ');
  if (t.includes('\u0000')) throw new Eingabefehler('Ein Feld in der Formel ist noch leer.');
  let out = '', i = 0;
  const nimm = () => { const [a, e] = argument(t, i); i = e; return a; };
  /** Argument einer Funktion ohne Klammern: „\sin 2x“ meint sin(2x) */
  const ohneKlammer = () => {
    const start = i;
    while (i < t.length) {
      const c = t[i];
      if (c === ' ') { i++; continue; }
      if (/[0-9a-zA-Z,.]/.test(c)) { i++; while (t[i] === '^' || t[i] === '_') { i++; nimm(); } continue; }
      if (c === '\\') { const n = /^\\([a-zA-Z]+)/.exec(t.slice(i))?.[1] ?? ''; if (n === 'pi' || GRIECHISCH.includes(n) || ['frac', 'dfrac', 'sqrt', 'exponentialE'].includes(n)) { nimm(); while (t[i] === '^' || t[i] === '_') { i++; nimm(); } continue; } }
      break;
    }
    return latexZuText(t.slice(start, i));
  };
  const beginntKlammer = () => { const r = t.slice(i).replace(/^(\s|\\,)+/, ''); return /^(\(|\\left|\{|\\lparen|\[|\\vert|\\lvert|\|)/.test(r); };
  while (i < t.length) {
    const c = t[i];
    if (c === '\\') {
      const n = /^\\([a-zA-Z]+|.)/.exec(t.slice(i))?.[1] ?? ''; i += n.length + 1;
      if (n === 'left' || n === 'bigl' || n === 'Bigl') { const r = t.slice(i).replace(/^\s+/, ''); if (/^(\||\\vert|\\lvert)/.test(r)) { const ab = t.indexOf(r[0] === '|' ? '|' : r.startsWith('\\vert') ? '\\vert' : '\\lvert', i) + (r[0] === '|' ? 1 : r.startsWith('\\vert') ? 5 : 6); let tiefe = 1, k = ab; while (k < t.length && tiefe) { if (t.startsWith('\\left', k) && !/[a-zA-Z]/.test(t[k + 5] ?? ' ')) tiefe++; else if (t.startsWith('\\right', k) && !/[a-zA-Z]/.test(t[k + 6] ?? ' ')) tiefe--; if (tiefe) k++; } out += `abs(${latexZuText(t.slice(ab, k))})`; i = k + 6; const zu = /^\s*(\||\\vert|\\rvert)/.exec(t.slice(i)); i += zu?.[0].length ?? 0; } continue; }
      if (STILL.has(n)) { if (n === ' ') out += ' '; continue; }
      if (n === 'frac' || n === 'dfrac' || n === 'tfrac') { const a = nimm(), b = nimm(); out += `((${latexZuText(a)})/(${latexZuText(b)}))`; continue; }
      if (n === 'sqrt') { let g = ''; if (t[i] === '[') { const e = t.indexOf(']', i); g = t.slice(i + 1, e); i = e + 1; } const a = nimm(); out += g ? `sqrt(${latexZuText(g)};${latexZuText(a)})` : `sqrt(${latexZuText(a)})`; continue; }
      if (n === 'binom') { const a = latexZuText(nimm()), b = latexZuText(nimm()); out += `(fak(${a})/(fak(${b})*fak((${a})-(${b}))))`; continue; }
      if (n === 'log') { let basis = '', hoch = ''; while (t[i] === '_' || t[i] === '^') { if (t[i++] === '_') basis = latexZuText(nimm()); else hoch = latexZuText(nimm()); } out += ` log${basis ? `_(${basis})` : ''}${hoch ? `^(${hoch})` : ''}${beginntKlammer() ? '' : `(${ohneKlammer()})`}`; continue; }
      const name = n === 'operatorname' || n === 'mathrm' || n === 'text' ? nimm().trim() : n;
      if (FUNKTION[name]) { let hoch = ''; if (t[i] === '^') { i++; hoch = latexZuText(nimm()); } if (hoch.replace(/[()\s]/g, '') === '-1' && ['sin', 'cos', 'tan'].includes(name)) { out += ` a${name}`; hoch = ''; } else out += ` ${FUNKTION[name]}${hoch ? `^(${hoch})` : ''}`; if (!beginntKlammer()) out += `(${ohneKlammer()})`; continue; }
      if (name !== n) { out += name === 'e' || name.length === 1 ? ` ${name} ` : name === 'lb' || name === 'ld' ? ' ld' : ` ${name} `; continue; }
      if (GRIECHISCH.includes(n)) { out += ` ${n} `; continue; }
      if (n === 'varphi') { out += ' phi '; continue; }
      if (n === 'vartheta') { out += ' theta '; continue; }
      if (n === 'varepsilon') { out += ' epsilon '; continue; }
      if (n === '%') { out += '%'; continue; }
      if (n === 'lvert' || n === 'rvert' || n === 'vert' || n === 'mid') { out += '|'; continue; }
      if (n === '{') { out += '('; continue; } if (n === '}') { out += ')'; continue; }
      if (ZEICHEN[n] !== undefined) { out += ZEICHEN[n]; continue; }
      if (n === 'degree') { out += '*pi/180'; continue; }
      throw new Eingabefehler(`Den Befehl „\\${n}“ kann ich an dieser Stelle nicht auswerten.`);
    }
    if (c === '{') { out += `(${latexZuText(nimm())})`; continue; }
    if (c === '^') { i++; const a = nimm(); out += /^\s*(\\circ|\\degree)\s*$/.test(a) ? '*pi/180' : `^(${latexZuText(a)})`; continue; }
    if (c === '_') { i++; const a = nimm().replace(/\\mathrm|\\text|[{}\s]/g, ''); if (!/^[a-zA-Z0-9]+$/.test(a)) throw new Eingabefehler('Als Index sind nur Buchstaben und Ziffern erlaubt.'); out = `${out.trimEnd()}_${a.length > 1 ? `{${a}}` : a} `; continue; }
    if (/[a-zA-Z]/.test(c)) { out += ` ${c} `; i++; continue; }
    if (c === "'") throw new Eingabefehler('Für Ableitungen nimm die Vorlage d/dx.');
    out += c; i++;
  }
  return out.replace(/\s+/g, ' ').trim();
}

export type Auftrag =
  | { art: 'ausdruck'; text: string } | { art: 'gleichung'; text: string }
  | { art: 'ableitung'; f: string; x: string; n: number }
  | { art: 'integral'; f: string; x: string; von?: string; bis?: string }
  | { art: 'grenzwert'; f: string; x: string; gegen: string; seite: 'beide' | 'links' | 'rechts' }
  | { art: 'summe' | 'produkt'; f: string; k: string; von: string; bis: string }
  | { art: 'matrix'; faktoren: MatrixTeil[] } | { art: 'system'; zeilen: string[] };
export interface MatrixTeil { /** Verknüpfung mit dem Vorherigen */ op: '' | '+' | '-' | '*'; zellen: string[][] | null; zahl?: string; hoch?: string; det?: boolean }

const grenzen = (t: string, i: number) => { let u: string | undefined, o: string | undefined; for (;;) { while (t[i] === ' ') i++; if (t.startsWith('\\limits', i)) { i += 7; continue; } if (t[i] === '_') { [u, i] = argument(t, i + 1); } else if (t[i] === '^') { [o, i] = argument(t, i + 1); } else return { u, o, i }; } };
const D = String.raw`(?:\\differentialD|\\mathrm\{\s*d\s*\}|\\partial|d)`;

/** Erkennt, was mit der Formel gemeint ist */
export function deute(latex: string): Auftrag {
  const t = latex.trim().replace(/\\displaystyle/g, '').replace(/\\(?:operatorname|mathrm)\{lim\}/g, '\\lim').trim();
  if (!t) throw new Eingabefehler('Schreibe zuerst eine Formel.');
  if (/\\placeholder(\[[^\]]*\])?\{\s*\}/.test(t)) throw new Eingabefehler('Ein Feld in der Formel ist noch leer.');
  if (/^\\int/.test(t)) {
    const { u, o, i } = grenzen(t, 4), rest = t.slice(i), m = new RegExp(`^(.*?)(?:\\\\[,;: ]|\\s)*${D}\\s*([a-zA-Z])\\s*$`).exec(rest);
    if (!m) throw new Eingabefehler('Am Ende des Integrals fehlt, nach welcher Variablen integriert wird, zum Beispiel dx.');
    // „dx“ im Zähler: ∫ dx/x wird als ∫ 1/x dx gelesen, deshalb darf der Integrand leer sein
    return { art: 'integral', f: latexZuText(m[1]) || '1', x: m[2], ...(u !== undefined && o !== undefined ? { von: latexZuText(u), bis: latexZuText(o) } : {}) };
  }
  if (/^\\lim/.test(t)) {
    const { u, i } = grenzen(t, 4), m = /^\s*([a-zA-Z])\s*(?:\\to|\\rightarrow)\s*(.+?)\s*(\^\s*\{?\s*([+-])\s*\}?)?\s*$/.exec(u ?? '');
    if (!m) throw new Eingabefehler('Unter dem Grenzwert fehlt, wogegen die Variable läuft, zum Beispiel x → 0.');
    return { art: 'grenzwert', f: latexZuText(t.slice(i)), x: m[1], gegen: latexZuText(m[2]).replace(/\s/g, ''), seite: m[4] === '+' ? 'rechts' : m[4] === '-' ? 'links' : 'beide' };
  }
  if (/^\\(sum|prod)/.test(t)) {
    const n = t.startsWith('\\sum') ? 4 : 5, { u, o, i } = grenzen(t, n), m = /^\s*([a-zA-Z])\s*=(.+)$/.exec(u ?? '');
    if (!m || o === undefined) throw new Eingabefehler('Unter dem Zeichen steht der Anfang, zum Beispiel k=1, darüber das Ende.');
    return { art: n === 4 ? 'summe' : 'produkt', f: latexZuText(t.slice(i)), k: m[1], von: latexZuText(m[2]), bis: latexZuText(o) };
  }
  const abl = new RegExp(`^\\\\[dt]?frac\\{\\s*${D}\\s*(?:\\^\\s*\\{?(\\d)\\}?)?\\s*(.*?)\\}\\s*\\{\\s*${D}\\s*([a-zA-Z])\\s*(?:\\^\\s*\\{?\\d\\}?)?\\s*\\}(.*)$`).exec(t);
  if (abl) return { art: 'ableitung', f: latexZuText(abl[2].trim() || abl[4]), x: abl[3], n: Number(abl[1] ?? 1) };
  if (/^\\(?:left\s*\\\{\s*\\)?begin\{(cases|array|aligned)\}/.test(t) && /=/.test(t)) {
    const innen = /\\begin\{(?:cases|array|aligned)\}(?:\{[^}]*\})?(.*)\\end\{/s.exec(t)?.[1] ?? '';
    return { art: 'system', zeilen: innen.split('\\\\').map((z) => z.replace(/&/g, '').trim()).filter(Boolean).map(gleichungZuText) };
  }
  if (/\\begin\{[pbv]?matrix\}/.test(t)) return { art: 'matrix', faktoren: matrixTeile(t) };
  return t.includes('=') ? { art: 'gleichung', text: gleichungZuText(t) } : { art: 'ausdruck', text: latexZuText(t) };
}
const gleichungZuText = (t: string) => t.split('=').map(latexZuText).join(' = ');

function matrixTeile(t: string): MatrixTeil[] {
  const teile: MatrixTeil[] = []; let i = 0, op: MatrixTeil['op'] = '', det = false, zahl = '';
  const abschluss = () => { if (zahl.trim()) { teile.push({ op, zellen: null, zahl: latexZuText(zahl) }); op = '*'; } zahl = ''; };
  while (i < t.length) {
    const r = t.slice(i), b = /^\\begin\{([pbv]?)matrix\}/.exec(r);
    if (b) {
      abschluss();
      const ende = t.indexOf('\\end{', i), zellen = t.slice(i + b[0].length, ende).split('\\\\').map((z) => z.trim()).filter(Boolean).map((z) => z.split('&').map(latexZuText));
      if (new Set(zellen.map((z) => z.length)).size !== 1) throw new Eingabefehler('In der Matrix haben nicht alle Zeilen gleich viele Einträge.');
      i = t.indexOf('}', ende) + 1; let hoch: string | undefined; while (t[i] === ' ') i++;
      if (t[i] === '^') { const [a, e] = argument(t, i + 1); hoch = /^\\?(T|top|mathsf\{T\}|mathrm\{T\}|intercal)$/.test(a.trim()) ? 'T' : latexZuText(a); i = e; }
      teile.push({ op, zellen, hoch, det: det || b[1] === 'v' }); op = '*'; det = false; continue;
    }
    if (/^\\det/.test(r)) { abschluss(); det = true; i += 4; continue; }
    if (/^(\\cdot|\\times)/.test(r)) { abschluss(); op = '*'; i += r.startsWith('\\cdot') ? 5 : 6; continue; }
    if (r[0] === '+' || (r[0] === '-' && (teile.length || zahl))) { abschluss(); op = r[0] as '+' | '-'; i++; continue; }
    if (/^(\s|\\[,;: ]|\\left\(|\\right\))/.test(r)) { i += /^(\s|\\[,;: ]|\\left\(|\\right\))/.exec(r)![0].length; continue; }
    const [, e] = argument(t, i); zahl += t.slice(i, e); i = e;
  }
  if (zahl.trim()) throw new Eingabefehler('Nach der Matrix steht etwas, das ich nicht verstehe.');
  return teile;
}
