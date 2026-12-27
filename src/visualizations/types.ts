import type { FC } from 'react';
import type { ParamWert } from '../content/schema';
import { type Belegung, funktion, funktion2, lies } from '../mathe/ausdruck';

export type Werte = Record<string, ParamWert>;
interface Basis { key: string; label: string; hinweis?: string; /** Regler nur anzeigen, wenn erfüllt */ wenn?: (p: any) => boolean; /** Beschriftung, die von anderen Werten abhängt */ name?: (p: any) => string }
export type Param =
  | (Basis & { typ: 'regler'; min: number; max: number; schritt?: number; start: number; einheit?: string; log?: boolean; zeige?: (v: number) => string })
  | (Basis & { typ: 'auswahl'; optionen: { wert: string; label: string }[]; start: string })
  | (Basis & { typ: 'schalter'; start: boolean })
  /** Freie Eingabe. `pruefe` liefert eine Fehlermeldung oder null. Ohne Angabe wird ein Rechenausdruck erwartet. */
  | (Basis & { typ: 'eingabe'; start: string; leer?: boolean; pruefe?: (s: string) => string | null; vorschlaege?: string[] });

/** Ablaufgeschwindigkeit der einen sichtbaren Bühne. Zeichenschleifen lesen den Wert in jedem Bild. */
export const zeit = { tempo: 1 };
export interface Schritt { titel: string; text: string }
/** `wert` darf eine Formel in $…$ enthalten */
export interface Messwert { label: string; wert: string }

export interface SimProps {
  /** aktuelle Parameterwerte; Schlüssel wie in `params` */
  p: any;
  setze: (patch: Werte) => void;
  laeuft: boolean;
  /** steigt bei jedem Zurücksetzen */
  neustart: number;
  /** meldet laufend gemessene Werte an das Pult */
  melde: (m: Messwert[]) => void;
}

/** Jedes Werkzeug exportiert genau eine Definition. Regler, Messwerte und Vergleich baut die Bühne selbst. */
export interface SimDefinition {
  params: Param[];
  /** direkt aus den Parametern berechnete Werte */
  werte?: (p: any) => Messwert[];
  /** Was vereinfacht, gerundet oder nur ein Bild ist. Immer sichtbar unter der Bühne */
  modell: string;
  /** Bedienhinweis im Pult */
  hilfe?: string;
  /** Ablauf in einzelnen Schritten. Der Regler `schritt` (ab 0) wird dann von der Bühne bedient. */
  schritte?: (p: any) => Schritt[] | undefined;
  /** Ohne Zeitablauf gibt es keinen Start/Pause-Knopf */
  statisch?: boolean;
  /** Inhalt bestimmt die Höhe, etwa bei Rechenwegen in HTML */
  frei?: boolean;
  Ansicht: FC<SimProps>;
}

export const startwerte = (d: SimDefinition): Werte => Object.fromEntries(d.params.map((p) => [p.key, p.start]));

/** Fehlermeldung zu einem Rechenausdruck oder null */
export function pruefeAusdruck(q: string): string | null { try { lies(q); return null; } catch (e) { return (e as Error).message; } }
const leerlauf = () => NaN;
/** f(x) aus einer Eingabe. Bei einem Tippfehler NaN statt Absturz, die Meldung zeigt das Pult. */
export function fn(q: string, fest: Belegung = {}, x = 'x'): (x: number) => number { try { return q.trim() ? funktion(q, x, fest) : leerlauf; } catch { return leerlauf; } }
export function fn2(q: string, fest: Belegung = {}): (x: number, y: number) => number { try { return funktion2(q, fest); } catch { return leerlauf; } }
