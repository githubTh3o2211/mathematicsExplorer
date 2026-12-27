import { normalizePath, type Plugin } from 'vite';
import { handleProgress } from './backend/progress-api.mjs';
import { loadAll, parseYaml } from './src/content/load.ts';
import { Thema, type AufgabeMitThema, type ThemaMeta } from './src/content/schema.ts';

/**
 * Macht aus content/**\/*.yaml geprüfte JavaScript-Module.
 * Ein ungültiges Modul bricht den Build mit einer lesbaren Meldung ab.
 *  - virtual:inhalte   Metadaten aller Themen (klein, sofort geladen)
 *  - virtual:formeln, virtual:beweise, virtual:wissen, virtual:aufgaben   bei Bedarf geladen
 */
export function contentPlugin(dir: string): Plugin {
  const virtual = ['virtual:inhalte', 'virtual:formeln', 'virtual:beweise', 'virtual:wissen', 'virtual:aufgaben'], root = normalizePath(dir);
  let alle: ReturnType<typeof loadAll> | null = null;
  return {
    name: 'mathe-content',
    enforce: 'pre',
    buildStart() { alle = null; },
    resolveId: (id) => (virtual.includes(id) ? '\0' + id : undefined),
    load(id) {
      const js = (o: object) => Object.entries(o).map(([k, v]) => `export const ${k} = ${JSON.stringify(v)};`).join('\n');
      if (id.startsWith('\0virtual:')) {
        const all = (alle ??= loadAll(dir));
        if (id.endsWith('inhalte')) {
          const themen: ThemaMeta[] = all.themen.map((t) => ({
            id: t.id, titel: t.titel, fach: t.fach, stufe: t.stufe, grad: t.grad, teaser: t.teaser, umfasst: t.umfasst, fragen: t.fragen, werkzeuge: t.werkzeuge, verbindungen: t.verbindungen,
            formeln: t.formeln.map(({ name, aussage }) => ({ name, aussage })), beweise: t.beweise.map(({ id, titel }) => ({ id, titel })), anzahlAufgaben: t.aufgaben.length,
          }));
          return js({ faecher: all.faecher, stufen: all.stufen, themen, lernpfade: all.lernpfade });
        }
        if (id.endsWith('formeln')) return js({ formeln: all.themen.flatMap((t) => t.formeln.map((f) => ({ ...f, thema: t.id, fach: t.fach }))) });
        if (id.endsWith('beweise')) return js({ beweise: all.themen.flatMap((t) => t.beweise.map((b) => ({ ...b, thema: t.id, fach: t.fach, stufe: t.stufe }))) });
        if (id.endsWith('aufgaben')) return js({ aufgaben: all.themen.flatMap((t) => t.aufgaben.map((a, i) => ({ ...a, id: `${t.id}-${i}`, thema: t.id, fach: t.fach, stufe: t.stufe }) as AufgabeMitThema)) });
        return js({ glossar: all.glossar });
      }
      const file = normalizePath(id.split('?')[0]);
      if (file.endsWith('.yaml') && file.startsWith(root)) return `export default ${JSON.stringify(parseYaml(file, Thema))};`;
    },
    configureServer(server) {
      server.watcher.add(dir);
      server.watcher.on('all', (_e, file) => {
        if (!normalizePath(file).startsWith(root)) return;
        alle = null;
        server.moduleGraph.invalidateAll();
        server.ws.send({ type: 'full-reload' });
      });
    },
  };
}

/** Im Entwicklungsmodus übernimmt Vite die Speicher-Schnittstelle des Produktionsservers. */
export function progressPlugin(file: string): Plugin {
  return { name: 'mathe-progress', configureServer(server) { server.middlewares.use('/api/fortschritt', (req, res) => void handleProgress(req, res, file)); } };
}
