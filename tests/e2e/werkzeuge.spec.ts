import { BEREIT, expect, geladen, gruppen, test, werkzeuge } from './basis';

for (const g of gruppen(werkzeuge, 7)) test(`Werkzeuge ab ${g[0]} reagieren auf jeden Regler`, async ({ page }) => {
  for (const id of g) {
    await page.goto(`/werkzeug/${id}`); await geladen(page); await page.waitForSelector(BEREIT); const pult = page.locator('.pult').first();
    await expect(page.locator('.buehne').first().locator('canvas, svg, .katex, table').first(), id).toBeAttached();
    const regler = pult.locator('input[type=range]'); for (let i = 0; i < Math.min(4, await regler.count()); i++) { const r = regler.nth(i); if (!(await r.isVisible().catch(() => false))) continue; const vor = await r.inputValue(); await r.focus(); await page.keyboard.press('ArrowRight'); if ((await r.inputValue()) === vor) await page.keyboard.press('ArrowLeft'); expect(await r.inputValue(), `${id}: Regler ${i}`).not.toBe(vor); }
    const wahl = pult.locator('select'); for (let i = 0; i < await wahl.count(); i++) { const n = await wahl.nth(i).locator('option').count(); for (let k = 0; k < n; k++) { if (i < await wahl.count()) await wahl.nth(i).selectOption({ index: k }); await page.waitForTimeout(40); } }
    const haken = pult.locator('input[type=checkbox]'); for (let i = 0; i < await haken.count(); i++) await haken.nth(i).click();
    const start = page.locator('.buehne').first().getByRole('button', { name: /^(Start|Pause)$/ }); if (await start.count()) await start.first().click();
    const zurueck = page.locator('.buehne').first().getByRole('button', { name: 'Zurücksetzen' }); if (await zurueck.count()) await zurueck.first().click();
    await expect(page.getByText('konnte nicht'), id).toHaveCount(0);
  }
});
for (const g of gruppen(werkzeuge, 9)) test(`Werkzeuge ab ${g[0]} passen auf das Telefon`, async ({ page }) => { await page.setViewportSize({ width: 360, height: 740 }); for (const id of g) { await page.goto(`/werkzeug/${id}`); await page.waitForSelector(BEREIT); await geladen(page); } });

test('Geometrie-Editor: Dreieck zeichnen, Mittelsenkrechte, Schnittpunkt, Kreis, ziehen, rückgängig', async ({ page }) => {
  await page.goto('/werkzeug/geometrie'); await page.waitForSelector(BEREIT); const blatt = page.locator('.geo-blatt canvas'), b = (await blatt.boundingBox())!, liste = page.locator('.geo-protokoll li');
  const k = Math.min(b.width / 14, b.height / 9), klick = (x: number, y: number) => blatt.click({ position: { x: b.width / 2 + x * k, y: b.height / 2 - y * k } });
  await page.getByRole('button', { name: 'Vieleck' }).click(); for (const [x, y] of [[-3, -1], [3, -1], [0, 2], [-3, -1]]) await klick(x, y);
  await expect(liste).toHaveCount(4); await expect(liste.nth(3)).toContainText('Dreieck ABC'); await expect(liste.nth(3)).toContainText('Fläche 9');
  await page.getByRole('button', { name: 'Mittelsenkrechte', exact: true }).click(); await klick(-3, -1); await klick(3, -1); await klick(3, -1); await klick(0, 2); await expect(liste).toHaveCount(6);
  await page.getByRole('button', { name: 'Punkt', exact: true }).click(); await klick(0, -1); await expect(liste.last()).toContainText('Schnittpunkt');
  await page.getByRole('button', { name: 'Kreis', exact: true }).click(); await page.locator('.geo-name').last().click(); await page.locator('.geo-name').first().click(); await expect(liste.last()).toContainText('r = 3');
  await page.getByRole('button', { name: 'Bewegen', exact: true }).click(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 - 2 * k); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 - 3 * k, { steps: 5 }); await page.mouse.up();
  await expect(liste.nth(3)).toContainText('Fläche 12'); await page.getByRole('button', { name: 'Rückgängig' }).click(); await expect(liste.nth(3)).toContainText('Fläche 9');
  await page.getByRole('button', { name: 'Löschen', exact: true }).click(); await page.locator('.geo-name').first().click(); await expect(liste).toHaveCount(3);
});
test('Gleichungs-Explorer löst eine eigene Gleichung und meldet Tippfehler', async ({ page }) => {
  await page.goto('/werkzeug/gleichung'); const feld = page.locator('.pult input[type=text]').first(); await feld.fill('5x - 3 = 2x + 9'); await expect(page.locator('.messwerte')).toContainText('4'); await feld.fill('5x - = 3'); await expect(page.locator('.pult')).toContainText('hört mittendrin auf'); await feld.fill('x^2 = 2'); await expect(page.locator('.messwerte .sqrt').first()).toBeVisible();
});
test('3D-Körper lässt sich mit der Maus drehen', async ({ page }) => {
  await page.goto('/werkzeug/koerper'); const c = page.locator('.buehne canvas').first(); await expect(c).toBeVisible(); await page.getByRole('button', { name: 'Pause' }).click(); await page.waitForTimeout(1200); const vor = await c.screenshot(), b = (await c.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + 160, b.y + b.height / 2 + 30, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(800); expect((await c.screenshot()).equals(vor)).toBe(false);
});
