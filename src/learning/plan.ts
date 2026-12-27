import type { AufgabenStand, Fortschritt } from '../app/store';
import type { Grad, Lernpfad, StufeNr, ThemaMeta } from '../content/schema';

const TAG = 86_400_000;
/** Abstände der Karteifächer 0 bis 5 bis zur nächsten Wiederholung */
export const ABSTAND = [10 * 60_000, TAG, 3 * TAG, 7 * TAG, 21 * TAG, 60 * TAG];
const SCHWERE: Record<Grad, number> = { 1: 0.25, 2: 0.5, 3: 0.75 };
export const START = 0.3;
export const datum = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Erwartete Trefferquote bei gegebenem Können und Schwierigkeitsgrad (logistisches Modell, wie bei Spielstärken) */
export const erwartung = (koennen: number, grad: Grad) => 1 / (1 + Math.exp(-6 * (koennen - SCHWERE[grad])));
/** Neues Können nach einer Antwort. Überraschende Ergebnisse zählen mehr als erwartete. */
export const lerne = (koennen: number, grad: Grad, ok: boolean) => Math.min(1, Math.max(0, koennen + 0.22 * ((ok ? 1 : 0) - erwartung(koennen, grad))));
export const passenderGrad = (koennen: number): Grad => (koennen < 0.42 ? 1 : koennen < 0.7 ? 2 : 3);

export interface Uebbar { id: string; thema: string; grad: Grad }
/** Folgen einer Antwort für den gespeicherten Stand. Mit Hilfe gelöst zählt für die Kartei, aber nicht für das Können. */
export function nachAntwort(s: Fortschritt, a: Uebbar, ok: boolean, mitHilfe = false, jetzt = Date.now()): Partial<Fortschritt> {
  const alt: AufgabenStand = s.aufgaben[a.id] ?? { richtig: 0, falsch: 0, fach: 0, faellig: 0 }, fach = ok ? Math.min(5, mitHilfe ? Math.max(1, alt.fach) : alt.fach + 1) : 0, tag = datum(jetzt);
  const k = s.koennen[a.thema] ?? START;
  return {
    aufgaben: { ...s.aufgaben, [a.id]: { richtig: alt.richtig + (ok ? 1 : 0), falsch: alt.falsch + (ok ? 0 : 1), fach, faellig: jetzt + ABSTAND[fach] } },
    koennen: ok && mitHilfe ? s.koennen : { ...s.koennen, [a.thema]: lerne(k, a.grad, ok) },
    tage: ok ? { ...s.tage, [tag]: (s.tage[tag] ?? 0) + 1 } : s.tage,
  };
}
export const istFaellig = (s: Fortschritt, id: string, jetzt = Date.now()) => { const a = s.aufgaben[id]; return !!a && a.faellig <= jetzt; };
export const faellige = <T extends Uebbar>(pool: T[], s: Fortschritt, jetzt = Date.now()) => pool.filter((a) => istFaellig(s, a.id, jetzt)).sort((a, b) => s.aufgaben[a.id].faellig - s.aufgaben[b.id].faellig);

/** Zieht Aufgaben passend zum Können: Der passende Grad kommt am häufigsten, falsch gelöste und fällige eher, sichere selten. */
export function ziehe<T extends Uebbar>(pool: T[], s: Fortschritt, anzahl: number, zufall = Math.random, jetzt = Date.now()): T[] {
  const gewicht = (a: T) => {
    const st = s.aufgaben[a.id], abstand = Math.abs(a.grad - passenderGrad(s.koennen[a.thema] ?? START));
    return [1, 0.4, 0.1][abstand] * (!st ? 1 : st.fach === 0 ? 1.8 : st.faellig <= jetzt ? 1.3 : 0.15);
  };
  return pool.map((a) => ({ a, k: -Math.log(1 - zufall()) / gewicht(a) })).sort((a, b) => a.k - b.k).slice(0, anzahl).map((x) => x.a);
}

export type ThemenStatus = 'neu' | 'begonnen' | 'sicher';
export const themenStatus = (s: Fortschritt, id: string): ThemenStatus => ((s.koennen[id] ?? 0) >= 0.7 ? 'sicher' : s.besucht[id] || s.koennen[id] !== undefined ? 'begonnen' : 'neu');
/** Tage in Folge mit mindestens einer gelösten Aufgabe. Heute darf noch fehlen. */
export function serie(s: Fortschritt, jetzt = Date.now()): number {
  let n = 0, t = new Date(jetzt); t.setHours(12, 0, 0, 0); if (!s.tage[datum(t.getTime())]) t.setDate(t.getDate() - 1);
  while (s.tage[datum(t.getTime())]) { n++; t.setDate(t.getDate() - 1); }
  return n;
}

export interface Vorschlag { thema: ThemaMeta; grund: string }
/** Was als Nächstes sinnvoll ist: Lücken schließen, Angefangenes sichern, dann weiter im Lernpfad der eigenen Stufe. */
export function vorschlaege(s: Fortschritt, themen: ThemaMeta[], pfade: Lernpfad[], max = 3): Vorschlag[] {
  const byId = new Map(themen.map((t) => [t.id, t])), r: Vorschlag[] = [], dazu = (t: ThemaMeta | undefined, grund: string) => { if (t && r.length < max && !r.some((v) => v.thema.id === t.id)) r.push({ thema: t, grund }); };
  for (const z of s.ziele) if (themenStatus(s, z) !== 'sicher') dazu(byId.get(z), 'Dein Lernziel');
  const wackelig = Object.entries(s.koennen).filter(([, k]) => k < START).sort((a, b) => a[1] - b[1]);
  for (const [id] of wackelig.slice(0, 1)) dazu(byId.get(id), 'Hier war noch etwas unsicher');
  const letzte = Object.entries(s.besucht).sort((a, b) => b[1] - a[1]).map(([id]) => id);
  for (const id of letzte.slice(0, 5)) if (themenStatus(s, id) === 'begonnen') { dazu(byId.get(id), 'Begonnen, noch nicht sicher'); break; }
  const stufe = (s.stufe || byId.get(letzte[0] ?? '')?.stufe || 1) as StufeNr;
  for (const p of pfade.filter((x) => x.art === 'stufe' && x.stufe >= stufe).sort((a, b) => a.stufe - b.stufe)) for (const id of p.themen) if (themenStatus(s, id) === 'neu') dazu(byId.get(id), `Nächster Schritt in „${p.titel}“`);
  return r;
}
