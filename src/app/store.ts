import { useSyncExternalStore } from 'react';
import type { Ebene, StufeNr } from '../content/schema';
import { dateiSpeicher } from '../services/speicher';

export type Qualitaet = 'hoch' | 'reduziert';
export type Darstellung = 'dunkel' | 'hell';
/** Stand einer einzelnen Aufgabe. `fach` ist das Karteifach (0 bis 5), `faellig` der nächste Wiederholungstermin. */
export interface AufgabenStand { richtig: number; falsch: number; fach: number; faellig: number }
export interface TestErgebnis { richtig: number; gesamt: number; zeit: number }
/** Alles, was über einen Lernenden gespeichert wird. `version`, `profil` und `geaendert` sind für spätere Konten und Abgleich vorgesehen. */
export interface Fortschritt {
  version: 1; profil: string; geaendert: number;
  /** eigene Bildungsstufe, 0 = noch nicht gewählt */ stufe: StufeNr | 0;
  ebene: Ebene; qualitaet: Qualitaet; darstellung: Darstellung;
  /** Themen-ID → Zeitpunkt des letzten Besuchs */ besucht: Record<string, number>;
  /** Themen-ID → Nummern der aufgebauten Experimente */ experimente: Record<string, number[]>;
  /** Aufgaben-ID → Stand */ aufgaben: Record<string, AufgabenStand>;
  /** Themen-ID → geschätztes Können von 0 bis 1 */ koennen: Record<string, number>;
  /** Themen-ID oder „gemischt“ → bestes Testergebnis */ tests: Record<string, TestErgebnis>;
  /** Datum JJJJ-MM-TT → gelöste Aufgaben */ tage: Record<string, number>;
  /** Lernziel: Aufgaben je Tag */ tagesziel: number;
  /** Themen, die als persönliches Ziel vorgemerkt sind */ ziele: string[];
}

export const EBENEN: Ebene[] = ['einfach', 'schule', 'fortgeschritten', 'universitaet'];
export const leer: Fortschritt = { version: 1, profil: 'lokal', geaendert: 0, stufe: 0, ebene: 'schule', qualitaet: 'hoch', darstellung: 'dunkel', besucht: {}, experimente: {}, aufgaben: {}, koennen: {}, tests: {}, tage: {}, tagesziel: 5, ziele: [] };
const objekt = <T,>(v: unknown) => (typeof v === 'object' && v !== null && !Array.isArray(v) ? v : {}) as T;

/** Macht aus gelesenen Daten einen gültigen Stand. Unbekanntes und Kaputtes fällt weg. */
export function pruefeStand(d: Partial<Fortschritt>): Fortschritt {
  return {
    ...leer, profil: typeof d.profil === 'string' ? d.profil : leer.profil, geaendert: Number(d.geaendert) || 0,
    stufe: [1, 2, 3, 4, 5].includes(d.stufe as number) ? d.stufe! : 0, ebene: EBENEN.includes(d.ebene!) ? d.ebene! : 'schule',
    qualitaet: d.qualitaet === 'reduziert' ? 'reduziert' : 'hoch', darstellung: d.darstellung === 'hell' ? 'hell' : 'dunkel',
    besucht: objekt(d.besucht), experimente: objekt(d.experimente), aufgaben: objekt(d.aufgaben), koennen: objekt(d.koennen), tests: objekt(d.tests), tage: objekt(d.tage),
    tagesziel: Math.min(50, Math.max(1, Number(d.tagesziel) || leer.tagesziel)), ziele: Array.isArray(d.ziele) ? d.ziele.filter((z) => typeof z === 'string') : [],
  };
}

let state: Fortschritt = leer;
/** Falsch, wenn der lokale Server fehlt oder die Datei unlesbar ist. Dann wird nichts überschrieben. */
let speicherbar = false;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;
const speicher = dateiSpeicher<Fortschritt>();
const zeige = () => { if (typeof document !== 'undefined') document.documentElement.dataset.darstellung = state.darstellung; };

export async function ladeFortschritt() {
  try {
    const d = await speicher.lade();
    if (!d) return;
    state = pruefeStand(d); speicherbar = true;
  } catch {
    // Ohne Server läuft die Anwendung weiter, der Fortschritt gilt dann nur für diese Sitzung.
  } finally { zeige(); }
}
function speichern() {
  clearTimeout(timer); timer = undefined;
  if (speicherbar) void speicher.sichere(state).catch(() => {});
}
export function aendere(patch: Partial<Fortschritt> | ((s: Fortschritt) => Partial<Fortschritt>)) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch), geaendert: Date.now() };
  zeige();
  listeners.forEach((l) => l());
  clearTimeout(timer);
  timer = setTimeout(speichern, 500);
}
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => timer && speichern());

const subscribe = (l: () => void) => { listeners.add(l); return () => void listeners.delete(l); };
export const useFortschritt = () => useSyncExternalStore(subscribe, () => state);
export const aktuellerStand = () => state;
export const istSpeicherbar = () => speicherbar;
