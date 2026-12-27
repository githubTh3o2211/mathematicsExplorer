import type { SimDefinition } from './types';

/** Jede Datei sim/<id>.tsx ist automatisch unter ihrer ID verfügbar und wird erst bei Bedarf geladen. */
const files = import.meta.glob<{ default: SimDefinition }>('./sim/*.tsx');
export const simIds = Object.keys(files).map((p) => p.slice(6, -4));
export const ladeSim = async (id: string) => (await files[`./sim/${id}.tsx`]?.())?.default;
