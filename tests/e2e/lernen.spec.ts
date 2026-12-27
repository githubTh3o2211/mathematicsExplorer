import { expect, test } from './basis';

test('Auswahlaufgabe: Hinweis, Antwort, Begründung, Lösung', async ({ page }) => {
  await page.goto('/ueben?thema=bruchrechnung&art=wahl&grad=0'); await page.getByRole('button', { name: 'Übung starten' }).click(); const a = page.locator('.aufgabe').first(); await expect(a).toBeVisible();
  await a.getByRole('button', { name: /Hinweis/ }).click(); await expect(a.locator('.tipps')).toBeVisible(); await a.locator('.antwort').first().click(); await expect(a.locator('.antwort.richtig')).toHaveCount(1); await expect(a.locator('.antwort small').first()).toBeVisible(); await expect(page.getByRole('button', { name: /Nächste Aufgabe|Ergebnis ansehen/ })).toBeVisible();
});
test('Zahlaufgabe: falsche Antwort lässt weiterversuchen, danach Lösungsweg', async ({ page }) => {
  await page.goto('/ueben?bereich=zufall&stufe=2'); const a = page.locator('.aufgabe').first(); await expect(a).toBeVisible(); await a.locator('input').first().fill('987654321'); await a.getByRole('button', { name: 'Prüfen' }).click(); await expect(a.getByRole('button', { name: 'Prüfen' })).toBeVisible();
  await a.getByRole('button', { name: 'Lösung zeigen' }).click(); await expect(a.locator('.loesung')).toBeVisible();
});
test('Beweis Schritt für Schritt aufdecken', async ({ page }) => {
  await page.goto('/beweise/pythagoras'); await expect(page.locator('.beweisschritte > li')).toHaveCount(0); await page.getByRole('button', { name: 'Beweis beginnen' }).click(); await expect(page.locator('.beweisschritte > li')).toHaveCount(1);
  await page.getByRole('button', { name: 'Alle Schritte zeigen' }).click(); expect(await page.locator('.beweisschritte > li').count()).toBeGreaterThan(3); await expect(page.locator('.schluss')).toBeVisible();
});
test('Formeleditor: tippen, Vorlage einfügen, ausrechnen', async ({ page }) => {
  await page.goto('/editor'); const f = page.locator('math-field'); await expect(f).toBeVisible(); await page.getByRole('button', { name: 'Leeren' }).click(); await f.click(); await page.keyboard.type('x^2'); await page.keyboard.press('ArrowRight'); await page.keyboard.type('-9=0'); await page.getByRole('button', { name: 'Ausrechnen' }).click();
  await expect(page.locator('main')).toContainText('Gleichung'); await expect(page.locator('.ergebnis, .weg, main').last().locator('.katex').first()).toBeVisible(); await expect(page.getByText('Das geht so nicht')).toHaveCount(0);
});
test('Rechner: exakt und gerundet getrennt, Fehler verständlich, Link behält die Eingabe', async ({ page }) => {
  await page.goto('/rechner/rechnen'); await page.getByRole('textbox', { name: 'Ausdruck' }).fill('sqrt(8) + 1/3'); await page.keyboard.press('Enter'); await expect(page.getByText('Exaktes Ergebnis')).toBeVisible(); await expect(page.locator('main')).toContainText('gerundet'); await expect(page.locator('main')).toContainText('3,1617');
  await page.reload(); await expect(page.getByRole('textbox', { name: 'Ausdruck' })).toHaveValue('sqrt(8) + 1/3'); await page.getByRole('textbox', { name: 'Ausdruck' }).fill('1/0'); await page.keyboard.press('Enter'); await expect(page.getByText('Das geht so nicht')).toBeVisible();
});
test('Rechenweg prüfen findet die falsche Zeile', async ({ page }) => { await page.goto('/rechner/weg'); await page.locator('main textarea').fill('2(x + 3) = 10\n2x + 3 = 10\nx = 3,5'); await page.getByRole('button', { name: 'Weg prüfen' }).click(); await expect(page.locator('main')).toContainText(/Klammer/); });
test('Einmaleins-Trainer', async ({ page }) => { await page.goto('/ueben?bereich=einmaleins'); await page.getByRole('button', { name: /Los geht/ }).click(); const t = await page.locator('.grosse-aufgabe').innerText(), z = t.match(/(\d+)\s*[·*]\s*(\d+)/)!; await page.locator('.grosse-aufgabe input').fill(String(+z[1] * +z[2])); await page.keyboard.press('Enter'); await expect(page.locator('.trainer')).toContainText(/1 richtig|Richtig|1 von/i); });
test('Thema führt durch Versuch, Ebenen, Beispiel und Aufgabe', async ({ page }) => {
  await page.goto('/thema/quadratische-gleichungen'); await page.getByRole('button', { name: 'Universitätsniveau' }).click(); await page.locator('.versuche .reihe button').first().click(); await expect(page.locator('.versuch-text')).not.toContainText('Beobachtung:'); await page.getByRole('button', { name: 'Beobachtung zeigen' }).click(); await expect(page.getByText('Beobachtung:').first()).toBeVisible(); for (const h of ['Typische Fehler', 'Quellen und Vertiefung', 'Zusammenhänge']) await expect(page.getByRole('heading', { name: h })).toBeVisible();
});
test('Dunkel und hell umschalten', async ({ page }) => { await page.goto('/stufen'); await page.getByRole('button', { name: 'Helle Darstellung einschalten' }).click(); await expect(page.locator('html')).toHaveAttribute('data-darstellung', 'hell'); await page.getByRole('button', { name: 'Dunkle Darstellung einschalten' }).click(); await expect(page.locator('html')).toHaveAttribute('data-darstellung', 'dunkel'); });

test.describe('Speichern in der Datei', () => {
  test.use({ echterSpeicher: true });
  test('Fortschritt übersteht Neuladen, Sichern, Löschen und Laden', async ({ page }) => {
    await page.goto('/thema/bruchrechnung'); await page.getByRole('button', { name: 'Als Lernziel vormerken' }).click(); await expect.poll(async () => (await (await page.request.get('/api/fortschritt')).json()).ziele).toEqual(['bruchrechnung']);
    await page.goto('/fortschritt'); await expect(page.locator('main')).toContainText('Bruchrechnung');
    const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Als Datei sichern' }).click()]), datei = `.cache/tmp/e2e-sicherung.json`; await d.saveAs(datei);
    page.on('dialog', (x) => void x.accept()); await page.getByRole('button', { name: 'Lernstand löschen' }).click(); const ja = page.getByRole('button', { name: /Ja|endgültig|wirklich/i }); if (await ja.count()) await ja.first().click(); await expect.poll(async () => (await (await page.request.get('/api/fortschritt')).json()).ziele).toEqual([]);
    await page.locator('input[type=file]').setInputFiles(datei); await expect.poll(async () => (await (await page.request.get('/api/fortschritt')).json()).ziele).toEqual(['bruchrechnung']);
  });
});
