import { z } from 'zod';

/** Einheitliches Datenformat aller Inhalte. Beschreibung für Autoren: docs/neue-inhalte.md */
const slug = z.string().regex(/^[a-z0-9-]+$/, 'nur Kleinbuchstaben, Ziffern und Bindestriche');
const text = z.string().trim().min(1);
/** Rechenausdruck, den der Rechenkern auswertet, etwa "3/4+1/6" oder "sqrt(2)/2" */
const rechnung = z.union([z.number(), text]).transform((v) => String(v));

export const Quelle = z.strictObject({ titel: text, url: z.url({ protocol: /^https$/ }), hinweis: text.optional() });
export const Zeile = z.strictObject({ text, latex: text.optional() });
/** 1 leicht, 2 mittel, 3 schwer */
export const Grad = z.union([z.literal(1), z.literal(2), z.literal(3)]);
export const Stufe = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]);
export const ParamWert = z.union([z.number(), z.string(), z.boolean()]);

const basis = {
  grad: Grad.default(1),
  aufgabe: text,
  hinweise: z.array(text).min(1).describe('Vom sanften Anstoß bis kurz vor die Lösung'),
  loesung: z.array(Zeile).min(1).describe('Vollständiger Lösungsweg'),
  irrtum: text.optional().describe('Häufiger Fehler und woran man ihn erkennt'),
};
const punkt = z.tuple([z.number(), z.number()]);
export const Aufgabe = z.discriminatedUnion('art', [
  z.strictObject({ art: z.literal('wahl'), ...basis, antworten: z.array(z.strictObject({ t: text, richtig: z.boolean().default(false), weil: text })).min(2) }),
  z.strictObject({ art: z.literal('zahl'), ...basis, ergebnis: rechnung, einheit: text.optional(), toleranz: z.number().positive().optional().describe('erlaubte absolute Abweichung, ohne Angabe wird exakt verglichen') }),
  z.strictObject({ art: z.literal('formel'), ...basis, ergebnis: text }),
  z.strictObject({ art: z.literal('text'), ...basis, akzeptiert: z.array(text).min(1) }),
  z.strictObject({ art: z.literal('schritte'), ...basis, teile: z.array(z.strictObject({ frage: text, ergebnis: rechnung, einheit: text.optional(), toleranz: z.number().positive().optional() })).min(2) }),
  z.strictObject({ art: z.literal('ordnen'), ...basis, teile: z.array(text).min(3).describe('in der richtigen Reihenfolge') }),
  z.strictObject({ art: z.literal('punkt'), ...basis, x: punkt, y: punkt, graph: text.optional(), ziele: z.array(punkt).min(1).max(4) }),
  z.strictObject({ art: z.literal('konstruktion'), ...basis, x: punkt, y: punkt, punkte: z.record(z.string().regex(/^[A-Z]$/), punkt), beweglich: z.array(z.string()).min(1), strecken: z.array(z.string().regex(/^[A-Z]{2}$/)).default([]),
    bedingungen: z.array(z.strictObject({ text, null: text.describe('Ausdruck in x_A, y_A, …, der null sein muss') })).min(1) }),
]);

export const Beweis = z.strictObject({
  id: slug, titel: text, satz: text,
  voraussetzungen: z.array(text).min(1),
  idee: text.describe('Der Plan in ein bis zwei Sätzen'),
  schritte: z.array(z.strictObject({ aussage: text, latex: text.optional(), grund: text.describe('Definition oder Satz, der benutzt wird'), warum: text.describe('Warum der Schritt erlaubt ist und wo Voraussetzungen eingehen') })).min(2),
  schluss: text,
});

export const Thema = z.strictObject({
  id: slug, titel: text, fach: slug, stufe: Stufe, grad: Grad, teaser: text,
  umfasst: z.array(text).min(2).describe('Unterthemen und Stichworte'),
  fragen: z.array(text).min(1).describe('Fragen in Alltagssprache für die Suche'),
  werkzeuge: z.array(slug).min(1),
  experimente: z.array(z.strictObject({ titel: text, werkzeug: slug.optional(), werte: z.record(z.string(), ParamWert), auftrag: text, beobachtung: text })).min(2),
  ebenen: z.strictObject({ einfach: text, schule: text, fortgeschritten: text, universitaet: text }),
  formeln: z.array(z.strictObject({ name: text, latex: text, aussage: text, gilt: text })).min(1),
  beispiele: z.array(z.strictObject({ titel: text, gegeben: text, gesucht: text, methode: text, warum: text, schritte: z.array(Zeile).min(2), ergebnis: text })).min(1),
  beweise: z.array(Beweis).default([]),
  fehler: z.array(z.strictObject({ falsch: text, richtig: text })).min(2),
  aufgaben: z.array(Aufgabe).min(4),
  verbindungen: z.array(z.strictObject({ zu: slug, warum: text })).min(1),
  quellen: z.array(Quelle).min(1),
});
export const Fach = z.strictObject({ id: slug, titel: text, beschreibung: text });
export const Bildungsstufe = z.strictObject({ nr: Stufe, titel: text, klassen: text, beschreibung: text, ansprache: text });
export const GlossarEintrag = z.strictObject({ begriff: text, erklaerung: text, thema: slug.optional() });
export const Lernpfad = z.strictObject({ id: slug, titel: text, stufe: Stufe, art: z.enum(['stufe', 'thema']), ziel: text, themen: z.array(slug).min(3) });

export type Thema = z.infer<typeof Thema>;
export type Aufgabe = z.infer<typeof Aufgabe>;
export type AufgabeArt = Aufgabe['art'];
export type Beweis = z.infer<typeof Beweis>;
export type Zeile = z.infer<typeof Zeile>;
export type Grad = z.infer<typeof Grad>;
export type StufeNr = z.infer<typeof Stufe>;
export type Fach = z.infer<typeof Fach>;
export type Bildungsstufe = z.infer<typeof Bildungsstufe>;
export type GlossarEintrag = z.infer<typeof GlossarEintrag>;
export type Lernpfad = z.infer<typeof Lernpfad>;
export type ParamWert = z.infer<typeof ParamWert>;
export type Ebene = keyof Thema['ebenen'];

/** Leichtgewichtige Metadaten, die beim Start der Anwendung geladen werden. */
export type ThemaMeta = Pick<Thema, 'id' | 'titel' | 'fach' | 'stufe' | 'grad' | 'teaser' | 'umfasst' | 'fragen' | 'werkzeuge' | 'verbindungen'>
  & { formeln: { name: string; aussage: string }[]; beweise: { id: string; titel: string }[]; anzahlAufgaben: number };
export type FormelMitThema = Thema['formeln'][number] & { thema: string; fach: string };
export type BeweisMitThema = Beweis & { thema: string; fach: string; stufe: StufeNr };
/** Aufgabe mit fester Kennung und Herkunft, so wie Übungssystem und Lernstand sie brauchen */
export type AufgabeMitThema = Aufgabe & { id: string; thema: string; fach: string; stufe: StufeNr };
