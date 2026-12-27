import type { Aufgabe } from '../content/schema';
import { latexZuText } from '../formula-editor/latex';
import { alsText, gleichwertig, kompiliere, lies, variablen, vereinfache, wertVon, type A } from '../mathe/ausdruck';
import { fastGleich, normal } from '../services/suche';

export interface Urteil { ok: boolean; /** Rückmeldung, die beim Weiterdenken hilft */ text: string }
const gut = (text = 'Richtig.'): Urteil => ({ ok: true, text }), nein = (text: string): Urteil => ({ ok: false, text });

/** Bringt Schreibweisen aus dem Alltag in die Form des Rechenkerns: gemischte Zahlen, Tausenderabstände, Einheiten, „x =“ */
export function bereinige(eingabe: string, einheit?: string): string {
  let q = eingabe.trim().replace(/\u00a0|\u202f/g, ' ').replace(/^[a-zA-Z](?:\([a-z]\))?\s*=\s*/, '');
  if (einheit) { const e = einheit.replace(/\$/g, ''); if (q.toLowerCase().endsWith(e.toLowerCase())) q = q.slice(0, -e.length).trim(); }
  q = q.replace(/^≈\s*/, '').replace(/(\d) (?=\d{3}(?!\d))/g, '$1');
  const gemischt = /^([-−]?)(\d+) +(\d+)\s*\/\s*(\d+)$/.exec(q);
  return gemischt ? `${gemischt[1] ? '-' : ''}(${gemischt[2]}+${gemischt[3]}/${gemischt[4]})` : q;
}

/** Eine einzelne Zahl: ganze Zahl, Dezimalzahl, Bruch, gemischte Zahl oder Prozent */
const FERTIG = /^[-+−]?(\(\d+\+\d+\/\d+\)|\d+([.,]\d+)?(\s*\/\s*[-−]?\d+)?\s*%?)$/;

export function pruefeZahl(eingabe: string, ergebnis: string, opt: { toleranz?: number; einheit?: string } = {}): Urteil {
  const q = bereinige(eingabe, opt.einheit); if (!q) return nein('Hier fehlt noch deine Antwort.');
  let a: A; try { a = lies(q); } catch (e) { return nein((e as Error).message); }
  if (variablen(a).size) return nein('Gesucht ist eine Zahl, deine Antwort enthält noch eine Variable.');
  const soll = lies(ergebnis), w = wertVon(soll), v = wertVon(a), passt = (x: number) => (opt.toleranz === undefined ? false : Math.abs(x - w) <= opt.toleranz * (1 + 1e-9));
  if (passt(v) || gleichwertig(a, soll)) {
    const k = vereinfache(soll);
    if (k.t !== 'z' || FERTIG.test(q)) { const m = /^[-−]?(\d+)\/(\d+)$/.exec(q.replace(/\s/g, '')); return m && k.t === 'z' && BigInt(m[2]) !== k.w.n ? gut(`Richtig. Vollständig gekürzt: ${k.w.text()}.`) : gut(); }
    return nein('Der Wert stimmt, aber das ist noch eine Rechnung. Gib das Ergebnis als eine Zahl an.');
  }
  // „1.250“ ist nach deutscher Schreibweise eintausendzweihundertfünfzig
  if (/^\d{1,3}(\.\d{3})+$/.test(q)) { const t = Number(q.replaceAll('.', '')); if (t === w || passt(t)) return gut(); }
  if (Math.abs(v + w) <= Math.abs(w) * 1e-9 + 1e-12 && w !== 0) return nein('Der Betrag stimmt, das Vorzeichen nicht.');
  if (opt.toleranz === undefined && Math.abs(v - w) <= Math.abs(w) * 0.01 && w !== 0) return nein('Das ist nah dran, aber gerundet. Gefragt ist der genaue Wert, zum Beispiel als Bruch oder Wurzel.');
  if (w !== 0) { const k = Math.log10(Math.abs(v / w)); if (Math.abs(k) > 0.5 && Math.abs(k - Math.round(k)) < 1e-9) return nein('Die Ziffern stimmen, das Komma steht an der falschen Stelle.'); }
  if (w !== 0 && v !== 0 && Math.abs(v * w - 1) < 1e-9 && Math.abs(w) !== 1) return nein('Das ist der Kehrwert der Lösung.');
  return nein('Das stimmt noch nicht.');
}

/** Steht der eingegebene Ausdruck schon so in der Aufgabe? Dann wurde nur abgeschrieben. */
export function abgeschrieben(a: A, aufgabe: string): boolean {
  const t = alsText(a);
  return (aufgabe.match(/\$[^$]+\$/g) ?? []).some((m) => m.slice(1, -1).split('=').some((teil) => { try { return alsText(lies(latexZuText(teil))) === t; } catch { return false; } }));
}

export function pruefeFormel(eingabe: string, ergebnis: string, aufgabe = ''): Urteil {
  const q = eingabe.trim().replace(/^[a-zA-Z]'{0,2}(?:\([a-z]\))?\s*=\s*/, ''); if (!q) return nein('Hier fehlt noch deine Antwort.');
  let a: A; try { a = lies(q); } catch (e) { return nein((e as Error).message); }
  const soll = lies(ergebnis); if (gleichwertig(a, soll)) return abgeschrieben(a, aufgabe) && alsText(a) !== alsText(soll) ? nein('Das ist der Ausdruck aus der Aufgabe. Forme ihn um.') : gut();
  const vs = variablen(soll), fremd = [...variablen(a)].filter((v) => !vs.has(v)), fehlt = [...vs].filter((v) => !variablen(a).has(v));
  if (fehlt.includes('C')) return nein('Fast. Bei einem unbestimmten Integral gehört die Konstante C dazu.');
  if (fremd.length) return nein(`Die Variable ${fremd[0]} kommt in der gesuchten Formel nicht vor.`);
  // Stimmt die Formel für einen Testwert? Dann ist der Ansatz nah dran.
  const g = kompiliere(a), h = kompiliere(soll), probe = (k: number) => Object.fromEntries([...vs].map((v, i) => [v, k + i * 0.37]));
  const verhaeltnis = [1.3, 2.1, 3.7].map((k) => g(probe(k)) / h(probe(k)));
  if (verhaeltnis.every((r) => Number.isFinite(r) && Math.abs(r - verhaeltnis[0]) < 1e-9 * Math.abs(r))) return nein(Math.abs(verhaeltnis[0] + 1) < 1e-9 ? 'Bis auf das Vorzeichen stimmt es.' : 'Bis auf einen festen Faktor stimmt es.');
  return nein('Das ist nicht gleichwertig zur gesuchten Formel. Setze zur Kontrolle einmal eine Zahl ein.');
}

export function pruefeText(eingabe: string, akzeptiert: string[]): Urteil {
  const q = normal(eingabe); if (!q) return nein('Hier fehlt noch deine Antwort.');
  for (const a of akzeptiert) { const n = normal(a); if (q === n || q.replaceAll(' ', '') === n.replaceAll(' ', '')) return gut(); if (n.length >= 6 && fastGleich(q, n)) return gut(`Richtig. Schreibweise: ${a}.`); }
  return nein('Das passt noch nicht.');
}

/** Reihenfolge der gemischten Teile, null beim ersten falschen Platz */
export const ersterFehler = (folge: number[]) => { const i = folge.findIndex((v, k) => v !== k); return i < 0 ? null : i; };

export function pruefePunkte(gewaehlt: [number, number][], ziele: [number, number][]): Urteil {
  const da = ziele.filter((z) => gewaehlt.some((g) => Math.hypot(g[0] - z[0], g[1] - z[1]) < 1e-9)).length;
  if (da === ziele.length && gewaehlt.length === ziele.length) return gut();
  if (!gewaehlt.length) return nein('Klicke erst auf eine Stelle im Bild.');
  return nein(da ? `${da} von ${ziele.length} Punkten ${da === 1 ? 'stimmt' : 'stimmen'}.` : ziele.length === 1 && gewaehlt.length === 1 && gewaehlt[0][0] === ziele[0][1] && gewaehlt[0][1] === ziele[0][0] ? 'Du hast x und y vertauscht. Erst nach rechts, dann nach oben.' : 'Das stimmt noch nicht.');
}

/** Bedingungen einer Konstruktion, die bei der aktuellen Lage erfüllt sind */
export function erfuellt(a: Extract<Aufgabe, { art: 'konstruktion' }>, lage: Record<string, [number, number]>): boolean[] {
  const v: Record<string, number> = {}; for (const [n, [x, y]] of Object.entries(lage)) { v[`x_${n}`] = x; v[`y_${n}`] = y; }
  return a.bedingungen.map((b) => Math.abs(wertVon(lies(b.null), v)) < 1e-6);
}
