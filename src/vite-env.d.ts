/// <reference types="vite/client" />
declare module 'virtual:inhalte' {
  export const faecher: import('./content/schema').Fach[];
  export const stufen: import('./content/schema').Bildungsstufe[];
  export const themen: import('./content/schema').ThemaMeta[];
  export const lernpfade: import('./content/schema').Lernpfad[];
}
declare module 'virtual:formeln' { export const formeln: import('./content/schema').FormelMitThema[]; }
declare module 'virtual:beweise' { export const beweise: import('./content/schema').BeweisMitThema[]; }
declare module 'virtual:wissen' { export const glossar: import('./content/schema').GlossarEintrag[]; }
declare module 'virtual:aufgaben' { export const aufgaben: import('./content/schema').AufgabeMitThema[]; }
declare module '@fontsource-variable/archivo/wdth.css';
declare module '@fontsource-variable/stix-two-text';
declare module '@fontsource-variable/stix-two-text/wght-italic.css';
