import type { Fach, ThemaMeta } from '../content/schema';

export interface Treffer { art: 'Thema' | 'Formel' | 'Beweis' | 'Werkzeug' | 'Rechner' | 'Fachgebiet'; titel: string; info: string; url: string; fach: string; punkte: number }
/** Werkzeuge und Rechner, die neben den Themen gefunden werden sollen */
export interface Zusatz { art: 'Werkzeug' | 'Rechner'; titel: string; info: string; url: string; fach: string }
interface Eintrag extends Omit<Treffer, 'punkte'> { felder: { w: number; worte: string[] }[] }

const stopp = new Set(
  `aber alle allen alles als also am an anders auch auf aus bei beim bin bis bitte da damit dann das dass dein dem den der des die dies diese diesen dieser dieses dir doch du durch ein eine einem einen einer eines er erklaer erklaere erklaeren es etwas fuer gibt habe haben hat hier ich ihr im immer in ins ist ja kann kannst kein keine koennen macht man mehr mein mich mir mit muss nach nicht noch nur ob oder ohne sein sehr sich sie sind so soll ueber um und uns unser unsere unter viel vom von vor wann warum was weil welche welcher welches wenn wer werden weshalb wie wieso wieviel wir wird wo woher wohin zu zum zur funktioniert passiert eigentlich genau einfach`.split(/\s+/),
);
/** Alltagswörter, die in den Texten anders heißen. */
const synonyme: Record<string, string[]> = {
  plus: ['addition', 'addieren'], minus: ['subtraktion', 'subtrahieren'], malnehmen: ['multiplikation'], mal: ['multiplikation', 'einmaleins'], teilen: ['division', 'geteilt'], geteilt: ['division'], malreihe: ['einmaleins'],
  pizza: ['bruch', 'teile'], halb: ['bruch', 'halbe'], rabatt: ['prozent'], mehrwertsteuer: ['prozent'], sparen: ['zinsen'], kredit: ['zinsen'], bank: ['zinsen'], geld: ['zinsen', 'rueckgeld'],
  uhr: ['uhrzeit'], zeit: ['uhrzeit'], steigung: ['ableitung', 'gerade'], ableiten: ['ableitung'], aufleiten: ['stammfunktion', 'integral'], flaeche: ['integral', 'flaecheninhalt'], tempo: ['ableitung'], geschwindigkeit: ['ableitung'],
  wuerfel: ['wahrscheinlichkeit', 'koerper'], muenze: ['wahrscheinlichkeit'], lotto: ['kombinatorik', 'wahrscheinlichkeit'], zufall: ['wahrscheinlichkeit'], durchschnitt: ['mittelwert'], schnitt: ['mittelwert', 'schnittpunkt'], umfrage: ['konfidenzintervall', 'schaetzen'], test: ['hypothesentest'],
  unendlich: ['grenzwert'], limes: ['grenzwert'], parabel: ['quadratisch'], mitternachtsformel: ['quadratisch'], pq: ['quadratisch'], abc: ['quadratisch'], gauss: ['gleichungssystem', 'normalverteilung'], glocke: ['normalverteilung'], gauß: ['gleichungssystem'],
  dreieck: ['winkel', 'pythagoras'], hypotenuse: ['pythagoras'], pfeil: ['vektor'], tabelle: ['matrix', 'daten'], imaginaer: ['komplex'], wellen: ['fourier', 'schwingung'], ton: ['fourier'], musik: ['fourier'], verschluesselung: ['zahlentheorie'], rsa: ['zahlentheorie'], internet: ['graph'], navi: ['graph', 'dijkstra'], donut: ['topologie', 'torus'], apfelmaennchen: ['mandelbrot', 'fraktal'], sonnenblume: ['fibonacci'], kompression: ['entropie'], bakterien: ['exponential', 'wachstum'], wachstum: ['exponential'], zerfall: ['exponential'],
};

export const normal = (s: string) =>
  s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/²/g, '2').replace(/³/g, '3').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const stamm = (w: string) => {
  for (const e of ['ungen', 'enden', 'ens', 'ern', 'ung', 'est', 'en', 'er', 'es', 'em', 'e', 'n', 's', 't'])
    if (w.length - e.length >= 4 && w.endsWith(e)) return w.slice(0, -e.length);
  return w;
};
export const worte = (s: string) => normal(s).split(' ').filter((w) => w && !stopp.has(w)).map(stamm);

/** Höchstens ein Tippfehler: einfügen, löschen, ersetzen oder zwei Nachbarn vertauschen. */
export function fastGleich(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const x = a.slice(i), y = b.slice(i);
  return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}
const passung = (q: string, w: string) => {
  if (q === w) return 1;
  if (q.length >= 3 && w.startsWith(q)) return 0.75;
  if (q.length >= 4 && w.includes(q)) return 0.55;
  if (w.length >= 5 && q.includes(w)) return 0.5;
  if (q.length >= 5 && w.length >= 5 && fastGleich(q, w)) return 0.45;
  return 0;
};

export class Suche {
  private index: Eintrag[] = [];
  private haeufigkeit = new Map<string, number>();
  constructor(themen: ThemaMeta[], faecher: Fach[], zusatz: Zusatz[] = []) {
    const add = (e: Omit<Eintrag, 'felder'>, felder: [number, string][]) => this.index.push({ ...e, felder: felder.map(([w, t]) => ({ w, worte: [...new Set(worte(t))] })) });
    for (const t of themen) {
      add({ art: 'Thema', titel: t.titel, info: t.teaser, url: `/thema/${t.id}`, fach: t.fach }, [[6, t.titel], [4, t.umfasst.join(' ')], [3.2, t.fragen.join(' ')], [1.6, t.teaser]]);
      for (const f of t.formeln) add({ art: 'Formel', titel: f.name, info: f.aussage, url: `/formeln?q=${encodeURIComponent(f.name)}`, fach: t.fach }, [[4.6, f.name], [1.2, f.aussage]]);
      for (const b of t.beweise) add({ art: 'Beweis', titel: b.titel, info: `Schritt für Schritt, aus dem Thema ${t.titel}`, url: `/beweise/${b.id}`, fach: t.fach }, [[4.4, b.titel], [2, 'Beweis']]);
    }
    for (const z of zusatz) add(z, [[5, z.titel], [1.8, z.info], [1, z.art]]);
    for (const b of faecher) add({ art: 'Fachgebiet', titel: b.titel, info: b.beschreibung, url: `/fach/${b.id}`, fach: b.id }, [[5, b.titel], [1, b.beschreibung]]);
    for (const e of this.index) for (const w of new Set(e.felder.flatMap((f) => f.worte))) this.haeufigkeit.set(w, (this.haeufigkeit.get(w) ?? 0) + 1);
  }
  suche(text: string, max = 9): Treffer[] {
    let q = worte(text);
    if (!q.length) q = normal(text).split(' ').filter((w) => w.length > 2).map(stamm);
    if (!q.length) return [];
    const roh = new Set(normal(text).split(' '));
    const begriffe = [
      ...[...new Set(q)].map((w) => ({ w, faktor: 1 })),
      ...Object.entries(synonyme).filter(([k]) => roh.has(k)).flatMap(([, v]) => v.map((w) => ({ w: stamm(w), faktor: 0.55 }))),
    ];
    const N = this.index.length;
    const ganz = normal(text);
    return this.index
      .map(({ felder, ...e }) => {
        let punkte = 0, gefunden = 0;
        for (const { w, faktor } of begriffe) {
          let best = 0;
          for (const f of felder) for (const x of f.worte) {
            const p = passung(w, x);
            if (p) best = Math.max(best, p * f.w * Math.log(1 + N / (this.haeufigkeit.get(x) ?? 1)));
          }
          if (best && faktor === 1) gefunden++;
          punkte += best * faktor;
        }
        punkte *= 0.45 + 0.55 * (gefunden / new Set(q).size);
        if (normal(e.titel) === ganz) punkte *= 2;
        if (e.art === 'Thema') punkte *= 1.15;
        return { ...e, punkte };
      })
      .filter((t) => t.punkte > 2.2)
      .sort((a, b) => b.punkte - a.punkte)
      .slice(0, max);
  }
}
