import { modusById } from '../../src/calculators/kern';
import { MODI } from '../../src/calculators/titel';
import { expect, geladen, gruppen, test, themen } from './basis';

const SEITEN = ['/', '/stufen', '/stufe/1', '/stufe/3', '/stufe/5', '/faecher', '/fach/zahlen', '/fach/vertiefung', '/werkzeuge', '/beweise', '/beweise/pythagoras', '/formeln', '/editor', '/ueben', '/ueben?bereich=einmaleins', '/fortschritt', '/lernpfade', '/landkarte', '/wissen'];
for (const [name, viewport, darstellung] of [['Rechner, dunkel', { width: 1360, height: 860 }, 'dunkel'], ['Tablet, hell', { width: 820, height: 1100 }, 'hell'], ['Telefon, hell', { width: 360, height: 740 }, 'hell']] as const)
  test.describe(name, () => {
    test.use({ viewport, anfang: { version: 1, darstellung } });
    for (const g of gruppen(SEITEN, 7)) test(`Seiten ab ${g[0]}`, async ({ page }) => { for (const s of g) { await page.goto(s); await geladen(page); await expect(page.locator('html')).toHaveAttribute('data-darstellung', darstellung); } });
  });

test.describe('Themen', () => {
  // Die einfache Grafik genügt für diese Prüfung und schont den Prozessor.
  test.use({ viewport: { width: 390, height: 844 }, anfang: { version: 1, qualitaet: 'reduziert' }, contextOptions: { reducedMotion: 'reduce' } });
  for (const g of gruppen(themen, 6)) test(`Themen ab ${g[0]}: Ebenen und Versuche auf dem Telefon`, async ({ page }) => {
    for (const t of g) {
      const breit = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      await page.goto(`/thema/${t}`); await geladen(page); await expect(page.locator('.katex-error')).toHaveCount(0);
      for (const e of ['Einfach erklärt', 'Fortgeschritten', 'Universitätsniveau']) { await page.getByRole('button', { name: e }).click(); expect(await breit(), `${t}: ${e}`).toBeLessThanOrEqual(0); }
      const v = page.locator('.versuche .reihe').first().getByRole('button'), n = await v.count(); expect(n, t).toBeGreaterThan(1);
      for (let i = 0; i < n; i++) { await v.nth(i).click(); await expect(page.locator('.buehne .pult'), `${t}: Versuch ${i + 1}`).toBeVisible(); await expect(page.locator('.versuch-text')).toBeVisible(); expect(await breit(), `${t}: Versuch ${i + 1}`).toBeLessThanOrEqual(0); }
    }
  });
});

test('Hauptmenü öffnet jedes Untermenü, schließt mit Escape und führt weiter', async ({ page }) => {
  await page.goto('/'); const nav = page.getByRole('navigation', { name: 'Hauptmenü' });
  for (const g of ['Lernstufen', 'Fachgebiete', 'Explorer', 'Rechnen']) { await nav.getByRole('button', { name: g }).click(); await expect(nav.getByRole('button', { name: g })).toHaveAttribute('aria-expanded', 'true'); await page.keyboard.press('Escape'); await expect(nav.getByRole('button', { name: g })).toHaveAttribute('aria-expanded', 'false'); }
  await nav.getByRole('button', { name: 'Fachgebiete' }).click();
  for (const f of ['Zahlen und Rechnen', 'Algebra', 'Funktionen', 'Geometrie', 'Analysis', 'Lineare Algebra', 'Stochastik und Statistik', 'Diskrete Mathematik', 'Numerische Mathematik', 'Universität und Vertiefung']) await expect(nav.getByRole('link', { name: f, exact: true })).toBeVisible();
  await nav.getByRole('link', { name: 'Analysis', exact: true }).click(); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Analysis');
});
test('Menü auf dem Telefon', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await page.goto('/'); await page.getByRole('button', { name: 'Menü' }).click(); await page.getByRole('button', { name: 'Rechnen', exact: true }).click(); await page.getByRole('link', { name: 'Formeleditor', exact: true }).click(); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Formeleditor'); await expect(page.locator('#hauptmenue')).toBeHidden();
});
test('Suche mit der Tastatur', async ({ page }) => { await page.goto('/stufen'); await geladen(page); await page.keyboard.press('Control+k'); await page.getByRole('combobox').fill('Satz des Pythagoras'); await expect(page.getByRole('option').first()).toBeVisible(); await page.keyboard.press('Enter'); await expect(page.getByRole('heading', { level: 1 })).toContainText('Pythagoras'); });
test('Unbekannte Adressen erklären sich', async ({ page }) => { for (const u of ['/gibt/es/nicht', '/thema/nein', '/werkzeug/nein', '/rechner/nein', '/beweise/nein', '/stufe/9', '/fach/nein']) { await page.goto(u); await expect(page.getByRole('heading', { level: 1 }), u).toContainText(/gibt es nicht/); } });
test('Jeder Rechner rechnet seine Startaufgabe und alle Beispiele', async ({ page }) => {
  for (const m of MODI.filter((x) => x.id !== 'weg')) { await page.goto(`/rechner/${m.id}`); await expect(page.locator('.resultat .katex').first(), m.id).toBeVisible(); await expect(page.getByText('Das geht so nicht'), m.id).toHaveCount(0); const b = page.locator('main .reihe').filter({ has: page.getByText('Beispiele', { exact: true }) }).last().getByRole('button'); expect(await b.count(), m.id).toBe(modusById.get(m.id)!.beispiele.length); for (let i = 0; i < await b.count(); i++) { await b.nth(i).click(); await expect(page.locator('.resultat .katex').first(), `${m.id} Beispiel ${i}`).toBeVisible(); await expect(page.getByText('Das geht so nicht'), `${m.id} Beispiel ${i}`).toHaveCount(0); } await expect(page.locator('.katex-error')).toHaveCount(0); }
});
