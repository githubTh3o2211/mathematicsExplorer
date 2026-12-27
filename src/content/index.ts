import type { CSSProperties } from 'react';
import { faecher, lernpfade, stufen, themen } from 'virtual:inhalte';
import type { Ebene, Grad, Thema } from './schema';

export { faecher, lernpfade, stufen, themen };
export const themaById = new Map(themen.map((t) => [t.id, t]));
export const fachById = new Map(faecher.map((b) => [b.id, b]));
export const stufeByNr = new Map(stufen.map((s) => [s.nr, s]));
export const GRAD: Record<Grad, string> = { 1: 'Einstieg', 2: 'Aufbau', 3: 'Vertiefung' };
export const EBENE: Record<Ebene, string> = { einfach: 'Einfach erklärt', schule: 'Schulniveau', fortgeschritten: 'Fortgeschritten', universitaet: 'Universitätsniveau' };

const files = import.meta.glob<{ default: Thema }>('../../content/*/*.yaml');
const byId = new Map(Object.entries(files).map(([p, f]) => [p.split('/').pop()!.replace('.yaml', ''), f]));
export const ladeThema = async (id: string) => (await byId.get(id)?.())?.default;

/** Jedes Fachgebiet bekommt eine feste Linie im Spektrum, von Rot bis Violett. Die Helligkeit folgt der Darstellung (hell oder dunkel). */
export const farbe = (fach: string) => {
  const i = faecher.findIndex((b) => b.id === fach);
  return `oklch(var(--tonhell) 0.125 ${24 + (Math.max(0, i) / Math.max(1, faecher.length - 1)) * 288})`;
};
export const ton = (fach: string) => ({ '--ton': farbe(fach) }) as CSSProperties;
