import katex from 'katex';
import { expect, it } from 'vitest';
import { Aufgabe, type Grad } from '../../src/content/schema';
import { GENERATOREN } from '../../src/exercises/generator';
import { pruefeFormel, pruefeZahl } from '../../src/learning/pruefen';
import { lies, vereinfache, wertVon } from '../../src/mathe/ausdruck';
import { zufall } from '../../src/mathe/statistik';

it.each(GENERATOREN.map((g) => [g.id, g] as const))('%s: gültig, lösbar, darstellbar', (_, g) => {
  const texte = new Set<string>();
  for (const grad of [1, 2, 3] as Grad[]) for (let i = 0; i < 60; i++) {
    const a = g.erzeuge(grad, zufall(i * 7 + grad)); Aufgabe.parse(a); texte.add(a.aufgabe); expect(a.grad).toBe(grad);
    // Dezimalzahl oder Bruch, so wie ein Lernender antworten würde
    const antwort = (q: string, tol?: number) => { const v = vereinfache(lies(q)); return v.t === 'z' ? v.w.text() : tol ? String(Math.round(wertVon(v) * 1000) / 1000) : q; };
    if (a.art === 'zahl') expect(pruefeZahl(antwort(a.ergebnis, a.toleranz), a.ergebnis, a).ok, `${a.aufgabe} → ${a.ergebnis}`).toBe(true);
    if (a.art === 'schritte') for (const t of a.teile) expect(pruefeZahl(antwort(t.ergebnis), t.ergebnis).ok, a.aufgabe).toBe(true);
    if (a.art === 'formel') expect(pruefeFormel(a.ergebnis, a.ergebnis, a.aufgabe).ok, a.aufgabe).toBe(true);
    for (const t of [a.aufgabe, ...a.hinweise, ...a.loesung.map((l) => l.text)]) { expect(t).not.toMatch(/NaN|undefined|--/); for (const m of t.match(/\$[^$]+\$/g) ?? []) katex.renderToString(m.slice(1, -1)); }
    for (const l of a.loesung) if (l.latex) { expect(l.latex).not.toMatch(/NaN|undefined/); katex.renderToString(l.latex, { strict: false }); }
  }
  expect(texte.size).toBeGreaterThan(20);
});
