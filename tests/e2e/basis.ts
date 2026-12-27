import { test as basis, expect, type Page } from '@playwright/test';
import { readdirSync } from 'node:fs';

/** Meldungen aus Bibliotheken und Grafiktreibern, die nichts über die Anwendung sagen */
const HARMLOS = /THREE\.Clock|GPU stall|GL Driver|GroupMarkerNotSet|WebGL-/;
interface Wache { fehler: string[]; speicher: { stand: string } }
/**
 * Jeder Test läuft unter Aufsicht: Konsolenfehler, Abstürze und Anfragen an fremde Server lassen ihn scheitern.
 * Der Lernstand liegt je Test im Speicher, damit parallele Läufe sich nicht stören. `echterSpeicher` nutzt die Datei.
 */
export const test = basis.extend<{ wache: Wache; echterSpeicher: boolean; anfang: object }>({
  echterSpeicher: [false, { option: true }],
  anfang: [{}, { option: true }],
  wache: [async ({ page, baseURL, echterSpeicher, anfang }, use) => {
    const w: Wache = { fehler: [], speicher: { stand: JSON.stringify(anfang) } };
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !HARMLOS.test(m.text())) w.fehler.push(`${page.url()} ${m.type()}: ${m.text().slice(0, 300)}`); });
    page.on('pageerror', (e) => w.fehler.push(`${page.url()} Absturz: ${e.message.slice(0, 300)}`));
    page.on('request', (r) => { if (!r.url().startsWith(baseURL!) && !/^(data|blob):/.test(r.url())) w.fehler.push(`Fremde Anfrage: ${r.url()}`); });
    if (!echterSpeicher) await page.route('**/api/fortschritt', async (r) => { if (r.request().method() === 'PUT') w.speicher.stand = r.request().postData()!; await r.fulfill({ json: r.request().method() === 'PUT' ? { ok: true } : JSON.parse(w.speicher.stand) }); });
    await use(w);
    expect(w.fehler).toEqual([]);
  }, { auto: true }],
});
export { expect };
export const themen = readdirSync('content', { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) => readdirSync(`content/${d.name}`).map((f) => f.replace('.yaml', '')));
export const werkzeuge = readdirSync('src/visualizations/sim').map((f) => f.replace('.tsx', ''));
export const gruppen = <T,>(l: T[], n: number): T[][] => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n));
/** Die Seite ist geladen und nirgends breiter als das Fenster */
export async function geladen(page: Page) {
  await expect(page.locator('main h1').first()).toBeVisible();
  await expect(page.getByText('Wird geladen …')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${page.url()} ist zu breit`).toBeLessThanOrEqual(0);
}
export const BEREIT = '.buehne .pult';
