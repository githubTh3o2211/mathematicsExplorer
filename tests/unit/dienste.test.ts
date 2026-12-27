import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { handleProgress } from '../../backend/progress-api.mjs';
import { faecher, themen } from '../../src/content';
import { Suche } from '../../src/services/suche';
import { WERKZEUGE } from '../../src/visualizations/katalog';

describe('Suche', () => {
  const s = new Suche(themen, faecher, WERKZEUGE.map((w) => ({ art: 'Werkzeug' as const, titel: w.titel, info: w.kurz, url: `/werkzeug/${w.id}`, fach: w.fach })));
  it.each([['Wie addiert man Brüche?', '/thema/bruchrechnung'], ['pytagoras', 'pythagoras'], ['Mitternachtsformel', 'quadratische-gleichungen'], ['Eigenwerte', 'eigenwerte'], ['Ableitung', 'ableitung'], ['Kreiszahl pi', 'kreis'], ['Mandelbrot', 'fraktal'], ['Satz von Bolzano Weierstraß', 'bolzano-weierstrass'], ['Uhrzeit lesen', 'uhr'], ['Graphen Eulerweg', 'graph']])('„%s“ führt zu %s', (frage, ziel) => { const t = s.suche(frage).map((x) => x.url); expect(t.slice(0, 4).some((u) => u.includes(ziel)), t.join(' ')).toBe(true); });
  it('findet zu Unsinn nichts', () => expect(s.suche('xqzwv')).toEqual([]));
});

describe('Speicher-Schnittstelle', () => {
  let server: Server, port = 0, ordner = '', datei = '';
  beforeAll(async () => { ordner = mkdtempSync(join(process.env.TEMP!, 'me-')); datei = join(ordner, 'tief', 'fortschritt.json'); server = createServer((q, r) => void handleProgress(q, r, datei)); await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok)); port = (server.address() as AddressInfo).port; });
  afterAll(() => { server.close(); rmSync(ordner, { recursive: true, force: true }); });
  const ruf = (method: string, body?: string, headers: Record<string, string> = { 'x-mathematics-explorer': '1' }) => new Promise<[number, string]>((ok, nein) => { const q = request({ host: '127.0.0.1', port, method, headers }, (r) => { let t = ''; r.on('data', (c) => (t += c)); r.on('end', () => ok([r.statusCode!, t])); }); q.on('error', nein); q.end(body); });
  it('liegt der Testordner auf F:', () => expect(ordner[0].toUpperCase()).toBe(process.cwd()[0].toUpperCase()));
  it('beginnt leer, speichert und liest', async () => { expect(await ruf('GET')).toEqual([200, '{}']); expect((await ruf('PUT', '{"stufe":3}'))[0]).toBe(200); expect(JSON.parse((await ruf('GET'))[1])).toEqual({ stufe: 3 }); expect(JSON.parse(readFileSync(datei, 'utf8'))).toEqual({ stufe: 3 }); });
  it('weist Fremdes und Kaputtes ab', async () => {
    expect((await ruf('PUT', '{}', {}))[0]).toBe(403); expect((await ruf('GET', undefined, { host: 'boese.example' }))[0]).toBe(403); expect((await ruf('PUT', '{kaputt'))[0]).toBe(400); expect((await ruf('PUT', '[1]'))[0]).toBe(400); expect((await ruf('PUT', JSON.stringify({ x: 'a'.repeat(250_000) })))[0]).toBe(413); expect((await ruf('DELETE'))[0]).toBe(405); expect(JSON.parse((await ruf('GET'))[1])).toEqual({ stufe: 3 });
  });
  it('gleichzeitige Schreiber hinterlassen eine ganze Datei', async () => { const r = await Promise.all(Array.from({ length: 25 }, (_, i) => ruf('PUT', JSON.stringify({ nr: i, fuell: 'x'.repeat(2000) })))); expect(r.every(([s]) => s === 200)).toBe(true); expect(JSON.parse(readFileSync(datei, 'utf8')).nr).toBeTypeOf('number'); });
});
