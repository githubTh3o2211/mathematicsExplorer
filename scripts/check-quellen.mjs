// Prüft alle Quellen in content/: DOI-Titel über Crossref, übrige Adressen per Abruf.
// Es werden keine persönlichen Daten gesendet.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parse } from 'yaml';

const AGENT = 'Mozilla/5.0 (compatible; mathematics-explorer-linkcheck/1.0)';
const alle = new Map();
const sammle = (v, datei) => {
  if (Array.isArray(v)) v.forEach((x) => sammle(x, datei));
  else if (v && typeof v === 'object') {
    if (typeof v.url === 'string' && typeof v.titel === 'string') {
      const e = alle.get(v.url) ?? { url: v.url, titel: v.titel, dateien: [] };
      e.dateien.push(datei);
      alle.set(v.url, e);
    }
    Object.values(v).forEach((x) => sammle(x, datei));
  }
};
const lauf = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) lauf(p);
    else if (f.endsWith('.yaml')) sammle(parse(readFileSync(p, 'utf8')), f);
  }
};
lauf(resolve('content'));

const warte = (ms) => new Promise((r) => setTimeout(r, ms));
/** Bei „zu viele Anfragen“ wird bis zu viermal mit wachsendem Abstand wiederholt. */
async function hole(u, versuch = 0) {
  const r = await fetch(u, { headers: { 'User-Agent': AGENT }, redirect: 'follow', signal: AbortSignal.timeout(15000) });
  if (r.status !== 429 || versuch >= 4) return r;
  await warte(1000 * 2 ** versuch);
  return hole(u, versuch + 1);
}

async function pruefe(q, versuch = 0) {
  try {
    if (q.url.startsWith('https://doi.org/')) {
      const doi = q.url.slice('https://doi.org/'.length);
      const r = await hole(`https://api.crossref.org/works/${encodeURIComponent(doi)}`);
      if (!r.ok) return { ...q, ok: false, info: `Crossref ${r.status}` };
      const m = (await r.json()).message;
      const jahr = m.issued?.['date-parts']?.[0]?.[0];
      return { ...q, ok: true, info: `${m.author?.[0]?.family ?? '?'} (${jahr}): ${(m.title?.[0] ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()}` };
    }
    const r = await hole(q.url);
    const t = /<title[^>]*>([^<]*)/i.exec(await r.text())?.[1]?.trim().replace(/\s+/g, ' ').slice(0, 110);
    return { ...q, ok: r.ok, gesperrt: [401, 403, 405, 429].includes(r.status), info: `${r.status} ${t ?? ''}` };
  } catch (e) {
    const code = String(e.cause?.code ?? e.message);
    if (code === 'ECONNRESET' && versuch < 3) { await warte(1500); return pruefe(q, versuch + 1); }
    // Manche Hochschulserver liefern die Zertifikatskette unvollständig aus. Browser ergänzen sie, Node nicht.
    return { ...q, ok: false, gesperrt: code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' || code === 'ECONNRESET', info: code };
  }
}

const ergebnis = [];
const reihe = async (liste, breite) => { await Promise.all(Array.from({ length: breite }, async () => { while (liste.length) ergebnis.push(await pruefe(liste.shift())); })); };
const doi = (q) => q.url.startsWith('https://doi.org/');
// Crossref erlaubt nur wenige gleichzeitige Anfragen, die übrigen Adressen verteilen sich auf viele Server.
await Promise.all([reihe([...alle.values()].filter(doi), 2), reihe([...alle.values()].filter((q) => !doi(q)), 6)]);
ergebnis.sort((a, b) => a.ok - b.ok || a.url.localeCompare(b.url));
for (const e of ergebnis) console.log(`${e.ok ? 'OK    ' : e.gesperrt ? 'SPERRE' : 'FEHLER'} ${e.url}\n         angegeben: ${e.titel}\n         gefunden:  ${e.info}   [${[...new Set(e.dateien)].join(', ')}]`);
const fehler = ergebnis.filter((e) => !e.ok && !e.gesperrt).length;
console.log(`\n${ergebnis.length} Quellen, ${ergebnis.filter((e) => e.ok).length} erreichbar, ${ergebnis.filter((e) => !e.ok && e.gesperrt).length} nicht automatisch prüfbar, ${fehler} Fehler`);
process.exitCode = fehler ? 1 : 0;
