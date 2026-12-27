/**
 * Speicherschnittstelle des Lernfortschritts. Heute gibt es eine Umsetzung: eine Datei auf diesem Rechner.
 * Für Benutzerkonten genügt eine zweite Umsetzung, die `profil` und `geaendert` zum Abgleich nutzt.
 */
export interface Speicher<T> { lade(): Promise<Partial<T> | null>; sichere(daten: T): Promise<void> }

const url = '/api/fortschritt';
export const dateiSpeicher = <T,>(): Speicher<T> => ({
  async lade() {
    // Großzügig: Ein ausgelasteter Rechner antwortet spät. Fehlt der Server, schlägt die Anfrage sofort fehl.
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    return res.ok && res.headers.get('content-type')?.includes('json') ? ((await res.json()) as Partial<T>) : null;
  },
  async sichere(daten) {
    await fetch(url, { method: 'PUT', keepalive: true, headers: { 'Content-Type': 'application/json', 'X-Mathematics-Explorer': '1' }, body: JSON.stringify(daten) });
  },
});
