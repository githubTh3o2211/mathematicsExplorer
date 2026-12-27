# Speicherkonzept

Alles, was zum Projekt gehört, liegt im Projektordner auf F:. Es wurden keine Programme installiert und keine Systemeinstellungen geändert.

## Pfade

| Pfad | Inhalt | Löschbar? |
| --- | --- | --- |
| `data/fortschritt.json` | Lernstand, Einstellungen, eigene Formeln und Rechnerverlauf. Entsteht beim ersten Benutzen | Ja, der Lernstand beginnt dann neu |
| `dist/` | fertige Anwendung | Ja, `npm run build` erzeugt sie neu |
| `node_modules/` | Bibliotheken | Ja, `npm ci` holt sie neu |
| `.cache/` | Zwischenspeicher von npm, Vite, Node und den Tests, temporäre Dateien | Ja |
| `test-results/`, `playwright-report/` | Ergebnisse der Browsertests | Ja |

Keiner dieser Ordner gehört ins Git-Repository.

## Umleitung

Die Umleitung gilt nur für den jeweiligen Befehl oder das jeweilige Fenster:

- `scripts/lauf.mjs` startet Vite, TypeScript, Vitest und Playwright mit `TEMP`, `TMP`, `TMPDIR`, `NODE_COMPILE_CACHE` und `PLAYWRIGHT_BROWSERS_PATH` in `.cache`. Alle Befehle in `package.json` nutzen es, wo es nötig ist.
- `.npmrc` legt den Zwischenspeicher von npm nach `.cache/npm`.
- `scripts/env.ps1` lenkt zusätzlich um, was npm selbst schreibt. Aufruf einmal je PowerShell-Fenster: `. .\scripts\env.ps1`
- Der normale Start braucht kein npm und schreibt nur nach `data/`.

Einstellbar sind `PORT`, `HOST` und `MATHEMATICS_DATA_FILE` für den Server und `E2E_PORT` für die Browsertests.

## Lernstand

Die Anwendung legt im Browser nichts ab, weder Cookies noch `localStorage`. Der Server verbietet mit `Cache-Control: no-store` auch das Zwischenspeichern der Seiten.

Die Oberfläche spricht nur mit der Schnittstelle `Speicher` in `src/services/speicher.ts`. Für Konten oder einen Abgleich zwischen Geräten käme dort eine zweite Umsetzung hinzu. Beides gibt es heute nicht.

## Docker

`docker/compose.yaml` öffnet nur `127.0.0.1:4373` und bindet `data/` aus dem Projekt ein. Benannte Volumes gibt es nicht. Images und Baustufen liegen dort, wo Docker eingerichtet ist, und das ist oft C:. Wer C: frei halten will, verzichtet auf Docker oder verlegt vorher dessen Speicherort. Für den normalen Betrieb wird Docker nicht gebraucht.

## Was trotzdem auf C: geschehen kann

Diese Programme verwaltet das Projekt nicht:

1. **Browser** führen ihr Profil im Benutzerordner, wie bei jeder besuchten Seite.
2. **Grafiktreiber** legen übersetzte Shader im Benutzerordner ab, sobald der Browser 3D mit der Grafikkarte zeichnet. Die automatischen Tests rechnen deshalb ohne Grafikkarte.
3. **npm ohne `env.ps1`** legt einen kleinen Zwischenspeicher im Temp-Ordner an, bevor es die Projekteinstellungen liest.
4. **Docker Desktop** führt Protokolle und Einstellungen im Benutzerordner.
5. **Claude Code**, mit dem das Projekt gebaut wurde, führt dort sein Sitzungsprotokoll und die Ausgaben gestarteter Befehle.

`npm run check:speicherort` prüft, dass das Projekt nicht auf C: liegt, dass keine Verknüpfung hinausführt und dass kein Quelltext auf C: verweist.
