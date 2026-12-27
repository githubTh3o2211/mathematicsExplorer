import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const MAX_BYTES = 200_000;
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
let queue = Promise.resolve();
/** Lesen und Schreiben laufen streng nacheinander. */
const nacheinander = (aufgabe) => {
  const job = queue.then(aufgabe);
  queue = job.catch(() => {});
  return job;
};
/** Unter Windows scheitert das Umbenennen kurzzeitig, wenn etwa ein Virenscanner die Datei offen hält. */
async function ersetze(von, nach) {
  for (let versuch = 0; ; versuch++) {
    try {
      return await rename(von, nach);
    } catch (e) {
      if (versuch >= 8 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e;
      await new Promise((r) => setTimeout(r, 15 * 2 ** versuch));
    }
  }
}

const send = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
};

/**
 * GET liefert den gespeicherten Lernfortschritt, PUT ersetzt ihn.
 * Die Host-Prüfung und der eigene Header verhindern, dass fremde Webseiten die Schnittstelle ansprechen.
 */
export async function handleProgress(req, res, file) {
  if (!LOCAL.test(req.headers.host ?? '')) return send(res, 403, { fehler: 'Nur lokal erreichbar' });
  try {
    if (req.method === 'GET') {
      try {
        return send(res, 200, JSON.parse(await nacheinander(() => readFile(file, 'utf8'))));
      } catch (e) {
        if (e.code === 'ENOENT') return send(res, 200, {});
        throw e;
      }
    }
    if (req.method === 'PUT') {
      if (req.headers['x-mathematics-explorer'] !== '1') return send(res, 403, { fehler: 'Header fehlt' });
      const chunks = [];
      let size = 0;
      for await (const c of req) {
        size += c.length;
        if (size > MAX_BYTES) return send(res, 413, { fehler: 'Zu groß' });
        chunks.push(c);
      }
      let data;
      try {
        data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      } catch {
        return send(res, 400, { fehler: 'Kein gültiges JSON' });
      }
      if (typeof data !== 'object' || data === null || Array.isArray(data)) return send(res, 400, { fehler: 'Objekt erwartet' });
      // Nacheinander und über eine Zwischendatei schreiben, damit nie eine halbe Datei zurückbleibt.
      await nacheinander(async () => {
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file + '.neu', JSON.stringify(data, null, 2));
        await ersetze(file + '.neu', file);
      });
      return send(res, 200, { ok: true });
    }
    send(res, 405, { fehler: 'Methode nicht erlaubt' });
  } catch (e) {
    console.error('Lernfortschritt:', e.message);
    if (!res.headersSent) send(res, 500, { fehler: 'Speichern oder Lesen fehlgeschlagen' });
  }
}
