import type { Aufgabe, Ebene, Thema } from '../content/schema';
import type { Schritt } from '../mathe/analysis';
import { type A, alsText, ersetze, gleichwertig, hoch, kompiliere, kurz, lies, liesGleichung, minus, neg, plus, tex, variablen, vereinfache, wurzel, z } from '../mathe/ausdruck';
import { loeseGleichung } from '../mathe/gleichung';

/**
 * Schnittstelle des Mathematik-Tutors.
 *
 * Eingebaut ist ein Anbieter, der vollständig auf diesem Rechner arbeitet: Er nutzt die Inhalte und den Rechenkern.
 * Ein Sprachmodell lässt sich später als weiterer Anbieter mit `meldeAn` ergänzen. Es wird nur benutzt, wenn der
 * Lernende es ausdrücklich auswählt. Dieses Modul baut keine Netzwerkverbindung auf.
 */
export interface Lage { aufgabe: Aufgabe; /** bereits gezeigte Hinweise */ gezeigt: number; letzteAntwort?: string; koennen: number }
export interface Zeilenurteil { zeile: string; tex: string; ok: boolean; text: string }
export interface Wegpruefung { zeilen: Zeilenurteil[]; ok: boolean; zusammenfassung: string }
export interface TutorAnbieter {
  id: string; name: string;
  /** Verlassen Eingaben diesen Rechner? Wird vor der Auswahl angezeigt. */
  extern: boolean;
  erklaere(thema: Thema, ebene: Ebene): Promise<string>;
  hinweis(lage: Lage): Promise<string | null>;
  pruefeWeg(zeilen: string[]): Promise<Wegpruefung>;
  /** Andere Lösungswege zu einer Gleichung */
  alternativen(gleichung: string): Promise<{ titel: string; schritte: Schritt[] }[]>;
}

/* ---------- Fehlersuche in Rechenwegen ---------- */
/** Typische falsche Umformungen eines Ausdrucks, jeweils mit Erklärung */
export function falscheUmformungen(a: A): { text: string; a: A }[] {
  const out: { text: string; a: A }[] = [], wende = (k: A, setze: (n: A) => A) => {
    const neu = (text: string, n: A) => out.push({ text, a: setze(n) });
    if (k.t === '^') {
      if (k.b.t === '+' && k.e.t === 'z' && k.e.w.istGanz && k.e.w.z > 1n) neu('Eine Summe darf man nicht gliedweise potenzieren. Beim Quadrat fehlt der gemischte Term $2ab$.', plus(...k.b.a.map((s) => hoch(s, k.e))));
      if (k.b.t === '+' && k.e.t === 'z' && !k.e.w.istGanz) neu('Die Wurzel aus einer Summe ist nicht die Summe der Wurzeln.', plus(...k.b.a.map((s) => (s.t === '^' ? hoch(s.b, vereinfache({ t: '*', a: [s.e, k.e] })) : hoch(s, k.e)))));
      if (k.b.t === '+' && k.e.t === 'z' && k.e.w.z === -1n && k.e.w.istGanz) neu('Der Kehrwert einer Summe ist nicht die Summe der Kehrwerte.', plus(...k.b.a.map((s) => hoch(s, -1))));
      if (k.b.t === '^') neu('Bei einer Potenz von einer Potenz werden die Exponenten multipliziert, nicht addiert.', hoch(k.b.b, plus(k.b.e, k.e)));
      if (k.b.t === '*') neu('Der Exponent gilt für jeden Faktor in der Klammer.', { t: '*', a: [...k.b.a.slice(0, -1), hoch(k.b.a[k.b.a.length - 1], k.e)] });
      if (k.e.t === 'z' && k.e.w.istGanz && k.e.w.z > 1n && k.b.t !== '+') neu('Potenzieren heißt mehrfach mit sich selbst malnehmen, nicht mit dem Exponenten malnehmen.', { t: '*', a: [k.e, k.b] });
    }
    if (k.t === '*') {
      const s = k.a.findIndex((q) => q.t === '+');
      if (s >= 0 && k.a.length >= 2) {
        const S = k.a[s] as Extract<A, { t: '+' }>, rest = k.a.filter((_, i) => i !== s);
        if (!(rest.length === 1 && rest[0].t === 'z' && rest[0].w.z === -1n && rest[0].w.istGanz)) neu('Der Faktor vor der Klammer gilt für jeden Summanden, nicht nur für den ersten.', plus({ t: '*', a: [...rest, S.a[0]] }, ...S.a.slice(1)));
        if (rest.length === 1 && rest[0].t === 'z' && rest[0].w.istNegativ) neu('Ein Minus vor der Klammer dreht jedes Vorzeichen in der Klammer um.', plus({ t: '*', a: [rest[0], S.a[0]] }, ...S.a.slice(1).map((q): A => ({ t: '*', a: [neg(rest[0]), q] }))));
      }
      const pot = k.a.map((q) => (q.t === '^' ? q : null)), i = pot.findIndex(Boolean), j = pot.findIndex((q, n) => n > i && q && i >= 0 && alsText(q.b) === alsText(pot[i]!.b));
      if (j > 0) neu('Beim Multiplizieren von Potenzen mit gleicher Basis werden die Exponenten addiert, nicht multipliziert.', { t: '*', a: [...k.a.filter((_, n) => n !== i && n !== j), hoch(pot[i]!.b, { t: '*', a: [pot[i]!.e, pot[j]!.e] })] });
    }
    if (k.t === '+') {
      const teil = k.a.map((q) => { const f = q.t === '*' ? q.a : [q], n = f.filter((v) => v.t === '^' && v.e.t === 'z' && v.e.w.z === -1n && v.e.w.istGanz); return { q, z: vereinfache({ t: '*', a: [z(1), ...f.filter((v) => !n.includes(v))] }), n: vereinfache({ t: '*', a: [z(1), ...n.map((v) => (v as Extract<A, { t: '^' }>).b)] }) }; });
      const roh = k.a.map((q) => (q.t === 'z' && !q.w.istGanz ? { q, z: z(q.w.z), n: z(q.w.n) } : null)), br = teil.map((t, i) => roh[i] ?? t);
      if (br.filter((t) => tex(t.n) !== '1').length >= 2) neu('Brüche werden nicht addiert, indem man Zähler und Nenner getrennt addiert. Erst auf einen gemeinsamen Nenner bringen.', { t: '*', a: [plus(...br.map((t) => t.z)), hoch(plus(...br.map((t) => t.n)), -1)] });
    }
    if (k.t === '^') { wende(k.b, (n) => setze(hoch(n, k.e))); wende(k.e, (n) => setze(hoch(k.b, n))); }
    else if (k.t !== 'z' && k.t !== 's') k.a.forEach((q, i) => wende(q, (n) => { const a2 = [...k.a]; a2[i] = n; return setze({ ...k, a: a2 } as A); }));
  };
  wende(a, (n) => n);
  return out;
}
const glieder = (a: A): A[] => { const v = vereinfache(a); return v.t === '+' ? v.a : [v]; };
/** Typische Fehler beim Umformen einer Gleichung */
function falscheGleichungen(l: A, r: A): { text: string; g: [A, A] }[] {
  const out: { text: string; g: [A, A] }[] = [];
  for (const [a, b, dreh] of [[l, r, false], [r, l, true]] as const) {
    const G = (x: A, y: A): [A, A] => (dreh ? [y, x] : [x, y]);
    for (const t of glieder(a)) { if (t.t === 'z' && t.w.istNull) continue; out.push({ text: `Beim Herüberbringen von $${tex(t)}$ muss sich das Vorzeichen umdrehen. Auf beiden Seiten wird dasselbe abgezogen.`, g: G(minus(a, t), plus(b, t)) }, { text: `$${tex(t)}$ wurde nur auf einer Seite entfernt. Was du links tust, musst du auch rechts tun.`, g: G(minus(a, t), b) }); }
    const v = vereinfache(a), k = v.t === '*' && v.a[0].t === 'z' ? v.a[0] : null;
    if (k) { const rest = vereinfache({ t: '*', a: [v, hoch(k, -1)] }); out.push({ text: `Der Faktor $${tex(k)}$ gehört durch Teilen weg, nicht durch Subtrahieren.`, g: G(rest, minus(b, k)) }, { text: `Beim Teilen durch $${tex(k)}$ muss auch die andere Seite geteilt werden.`, g: G(rest, b) }, { text: `Zum Auflösen teilt man durch $${tex(k)}$. Hier wurde malgenommen.`, g: G(rest, { t: '*', a: [k, b] }) }, ...(k.w.istNegativ ? [{ text: 'Beim Teilen durch eine negative Zahl ging das Vorzeichen verloren.', g: G(rest, { t: '*', a: [b, hoch(neg(k), -1)] }) as [A, A] }] : [])); }
    const g = glieder(b); if (k && g.length > 1) out.push({ text: `Beim Teilen durch $${tex(k)}$ muss jeder Summand der anderen Seite geteilt werden.`, g: G(vereinfache({ t: '*', a: [v, hoch(k, -1)] }), plus({ t: '*', a: [g[0], hoch(k, -1)] }, ...g.slice(1))) });
    if (v.t === '^' && v.e.t === 'z' && v.e.w.z === 2n && v.e.w.istGanz) out.push({ text: 'Beim Wurzelziehen gibt es zwei Lösungen, eine positive und eine negative.', g: G(v.b, wurzel(b)) });
    for (const f of falscheUmformungen(a)) out.push({ text: f.text, g: G(f.a, b) });
  }
  return out;
}
const loesungen = (g: [A, A]): { w: number[]; alle: boolean } | null => { try { const e = loeseGleichung(g); return { w: e.loesungen.map((l) => l.wert), alle: !!e.alle }; } catch { return null; } };
const gleicheMenge = (a: { w: number[]; alle: boolean }, b: { w: number[]; alle: boolean }) => a.alle === b.alle && a.w.length === b.w.length && a.w.every((v, i) => Math.abs(v - b.w[i]) <= 1e-7 * Math.max(1, Math.abs(v)));
/** Beide Seiten bis auf einen gemeinsamen Faktor gleich? Dann ist die Gleichung dieselbe, auch mit mehreren Variablen. */
const gleicheGleichung = (a: [A, A], b: [A, A]) => {
  const d = minus(...a), e = minus(...b), v = [...new Set([...variablen(d), ...variablen(e)])], D = kompiliere(d), E = kompiliere(e);
  const q = [0.7, 1.9, -1.3, 2.6, 0.31].map((k) => { const w = Object.fromEntries(v.map((n, i) => [n, k + 0.77 * i])); return D(w) / E(w); }).filter(Number.isFinite);
  return q.length >= 4 && Math.abs(q[0]) > 1e-9 && q.every((k) => Math.abs(k - q[0]) < 1e-8 * Math.abs(q[0]));
};

/** Prüft einen Rechenweg Zeile für Zeile. Jede Zeile muss gleichwertig zur vorigen sein. */
export function pruefeRechenweg(eingabe: string[]): Wegpruefung {
  const zeilen: Zeilenurteil[] = []; let vor: { a?: A; g?: [A, A] } | null = null, alles = true;
  for (const roh of eingabe.map((s) => s.trim()).filter(Boolean)) {
    const q = roh.replace(/^(=|⇔|<=>|→|=>)\s*/, ''), istG = q.includes('=');
    let jetzt: { a?: A; g?: [A, A] };
    // „x = 2 oder x = -2“ und „x1 = 2“ sind übliche Schlusszeilen
    const teile = q.split(/\s+(?:oder|v|∨)\s+/i);
    try { if (teile.length > 1) { const w = teile.map(liesGleichung); jetzt = { g: [w.map(([l, r]) => minus(l, r)).reduce((x, y): A => ({ t: '*', a: [x, y] })), z(0)] }; } else jetzt = istG ? { g: liesGleichung(q) } : { a: lies(q) }; } catch (e) { zeilen.push({ zeile: roh, tex: '', ok: false, text: (e as Error).message }); alles = false; break; }
    const t = teile.length > 1 ? teile.map((s) => liesGleichung(s).map((s2) => tex(s2)).join(' = ')).join(' \\ \\lor\\ ') : jetzt.g ? `${tex(jetzt.g[0])} = ${tex(jetzt.g[1])}` : tex(jetzt.a!);
    if (!vor) { zeilen.push({ zeile: roh, tex: t, ok: true, text: 'Ausgangszeile' }); vor = jetzt; continue; }
    let ok = false, text = '';
    if (vor.a && jetzt.a) {
      ok = gleichwertig(vor.a, jetzt.a);
      if (!ok) text = falscheUmformungen(vor.a).find((f) => gleichwertig(f.a, jetzt.a!))?.text ?? (gleichwertig(neg(vor.a), jetzt.a) ? 'Das Vorzeichen hat sich umgedreht.' : 'Diese Zeile hat einen anderen Wert als die vorige. Rechne diesen Schritt noch einmal in kleineren Teilen.');
      else text = 'Gleichwertig zur vorigen Zeile.';
    } else if (vor.g && jetzt.g) {
      if (gleicheGleichung(vor.g, jetzt.g)) { ok = true; text = 'Äquivalente Umformung.'; }
      else {
        const L = loesungen(vor.g), M = loesungen(jetzt.g);
        if (L && M && gleicheMenge(L, M)) { ok = true; text = 'Dieselben Lösungen wie in der vorigen Zeile.'; }
        else if (L && M) {
          const f = falscheGleichungen(...vor.g).find((x) => gleicheGleichung(x.g, jetzt.g!)) ?? falscheGleichungen(...vor.g).find((x) => { const F = loesungen(x.g); return F && F.w.length > 0 && gleicheMenge(F, M); });
          const fehlt = L.w.filter((v) => !M.w.some((m) => Math.abs(m - v) < 1e-7)), neu = M.w.filter((v) => !L.w.some((m) => Math.abs(m - v) < 1e-7));
          text = f?.text ?? (fehlt.length && !neu.length ? 'Hier geht eine Lösung verloren. Wurde durch einen Term mit der Variablen geteilt oder beim Wurzelziehen das Minus vergessen?' : neu.length && !fehlt.length ? 'Hier kommt eine Lösung dazu, die vorher keine war. Beim Quadrieren passiert das. Dann ist am Ende eine Probe nötig.' : 'Diese Gleichung hat andere Lösungen als die vorige. Prüfe, ob du auf beiden Seiten dasselbe getan hast.');
        } else text = 'Diese beiden Zeilen kann ich nicht sicher vergleichen.';
      }
    } else text = jetzt.g ? 'Die vorige Zeile war ein Ausdruck ohne Gleichheitszeichen. Beides lässt sich nicht vergleichen.' : 'Hier fehlt das Gleichheitszeichen.';
    zeilen.push({ zeile: roh, tex: t, ok, text }); alles &&= ok; vor = jetzt;
  }
  const n = zeilen.findIndex((s) => !s.ok), zusammenfassung = zeilen.length < 2 ? 'Schreibe mindestens zwei Zeilen, damit es etwas zu vergleichen gibt.' : n < 0 ? 'Jeder Schritt stimmt.' : `Bis Zeile ${n} stimmt alles. Der erste Fehler steckt in Zeile ${n + 1}.`;
  return { zeilen, ok: alles && zeilen.length > 1, zusammenfassung };
}

/** Zusätzliche Lösungswege, die sich mit dem Rechenkern belegen lassen */
export function andereWege(q: string): { titel: string; schritte: Schritt[] }[] {
  const [l, r] = liesGleichung(q), v = [...new Set([...variablen(l), ...variablen(r)])]; if (v.length !== 1) return [];
  const x = v[0], L = loeseGleichung(q), d = kurz(minus(l, r)), wege: { titel: string; schritte: Schritt[] }[] = [];
  if (L.loesungen.length) wege.push({ titel: 'Probe durch Einsetzen', schritte: L.loesungen.map((w) => { const e = (a: A) => (w.a ? tex(kurz(ersetze(a, x, w.a))) : `\\approx ${kompiliere(a)({ [x]: w.wert }).toPrecision(6).replace('.', '{,}')}`); return { text: `$${x} = ${w.tex}$ einsetzen`, tex: `\\text{links: } ${e(l)}, \\qquad \\text{rechts: } ${e(r)}` }; }) });
  wege.push({ titel: 'Grafisch lösen', schritte: [{ text: 'Beide Seiten als Funktion zeichnen. Die Lösungen sind die Stellen, an denen sich die Graphen schneiden.', tex: `y = ${tex(l)}, \\qquad y = ${tex(r)}` }, { text: 'Gleichwertig: die Nullstellen der Differenz suchen.', tex: `y = ${tex(d)}` }] });
  if (L.typ.toLowerCase().includes('quadratisch') && L.loesungen.length === 2 && L.loesungen.every((w) => w.a)) { const [a, b] = L.loesungen.map((w) => w.a!); wege.push({ titel: 'Mit dem Satz von Vieta prüfen', schritte: [{ text: 'Bei $x^2 + px + q = 0$ ist die Summe der Lösungen $-p$ und das Produkt $q$.', tex: `x_1 + x_2 = ${tex(kurz(plus(a, b)))}, \\qquad x_1 \\cdot x_2 = ${tex(kurz({ t: '*', a: [a, b] }))}` }] }); }
  return wege;
}

const eingebaut: TutorAnbieter = {
  id: 'eingebaut', name: 'Eingebauter Tutor', extern: false,
  erklaere: async (t, e) => t.ebenen[e],
  // Erst Hinweise, dann erst die Lösung. Wer noch unsicher ist, bekommt den ersten Lösungsschritt als zusätzlichen Anstoß.
  hinweis: async ({ aufgabe, gezeigt, koennen }) => aufgabe.hinweise[gezeigt] ?? (gezeigt === aufgabe.hinweise.length && koennen < 0.5 && aufgabe.loesung.length > 1 ? `Der erste Schritt lautet: ${aufgabe.loesung[0].text}${aufgabe.loesung[0].latex ? ` $${aufgabe.loesung[0].latex}$` : ''}` : null),
  pruefeWeg: async (zeilen) => pruefeRechenweg(zeilen),
  alternativen: async (q) => andereWege(q),
};
const anbieter = new Map<string, TutorAnbieter>([[eingebaut.id, eingebaut]]);
/** Weiteren Anbieter anmelden. Er wird erst benutzt, wenn `waehleTutor` mit seiner Kennung aufgerufen wird. */
export const meldeAn = (a: TutorAnbieter) => { anbieter.set(a.id, a); };
export const tutoren = () => [...anbieter.values()];
let aktiv = eingebaut.id;
export const waehleTutor = (id: string) => { if (!anbieter.has(id)) throw new Error(`Unbekannter Tutor: ${id}`); aktiv = id; };
export const tutor = () => anbieter.get(aktiv)!;
