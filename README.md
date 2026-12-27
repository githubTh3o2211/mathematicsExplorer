# Mathematics Explorer

**Mathematik zum Anfassen, von der 1. Klasse bis zum Master.** Verschieb einen Punkt, dreh an einem Regler und sieh sofort, was passiert. 107 Themen aus zehn Fachgebieten mit 82 interaktiven Werkzeugen. Zu jedem Thema gibt es vier Erklärungen, von ganz einfach bis Universität.

![Startseite: eine Funktion als Landschaft, darauf Tangentialebene, Gradient und Höhenlinie](docs/bilder/startseite.png)

| Geometrie-Editor | Rechner mit Rechenweg |
| --- | --- |
| ![Umkreis eines Dreiecks mit Mittelsenkrechten und Messwerten](docs/bilder/geometrie.png) | ![Partielle Integration Schritt für Schritt](docs/bilder/rechner.png) |
| **Matrix-Explorer** | **Flächen in 3D** |
| ![Eine Scherung verformt Gitter und Einheitsquadrat](docs/bilder/matrix.png) | ![Fläche mit Tangentialebene und Höhenlinien](docs/bilder/flaeche.png) |

Der Mathematics Explorer gehört zu einer Familie mit dem [Physics Explorer](https://github.com/githubTh3o2211/physicsExplorer) und dem [Chemistry Explorer](https://github.com/githubTh3o2211/chemistryExplorer).

## Voraussetzungen

- [Node.js](https://nodejs.org/) ab Version 22
- ein aktueller Browser mit WebGL (Chrome, Edge oder Firefox)

## Installation

```sh
git clone https://github.com/githubTh3o2211/mathematicsExplorer.git
cd mathematicsExplorer
npm ci
npm run build
```

Die beiden npm-Befehle sind nur beim ersten Mal nötig und wenn sich Dateien geändert haben.

## Starten

- **Windows:** Doppelklick auf `Mathematics Explorer starten.cmd`. Zum Beenden das schwarze Fenster schließen.
- **Linux und macOS:** `sh mathematics-explorer-starten.sh`. Beenden mit Strg+C.

Der Browser öffnet sich von selbst. Falls nicht: <http://127.0.0.1:4373>. Alles läuft auf deinem Rechner, ohne Anmeldung, ohne Internet und ohne KI-Dienst.

## Was es kann

- **Themen** mit gleichem Aufbau: Fragen, Werkzeug, Versuche, vier Erklärungsebenen, Formeln mit Voraussetzungen, durchgerechnete Beispiele, Beweise, typische Fehler, Aufgaben und Quellen.
- **Explorer** für Zahlen, Brüche, Gleichungen, Funktionen, Geometrie, Körper, Vektoren, Matrizen, Ableitung und Integral, Wahrscheinlichkeit, komplexe Zahlen und Differentialgleichungen, dazu viele kleinere Werkzeuge.
- **Rechner** mit 17 Rechenarten. Er rechnet exakt, solange es geht, nennt jede benutzte Regel und zeigt gerundete Werte getrennt. „Rechenweg prüfen“ findet die erste falsche Zeile in deiner eigenen Rechnung.
- **Formeleditor** mit Tastatur, Vorlagen und LaTeX. Formeln lassen sich ausrechnen, zeichnen und speichern.
- **Beweise:** 149 Beweise, Schritt für Schritt aufdeckbar. Jeder Schritt nennt seinen Grund.
- **Üben:** 612 Aufgaben in acht Arten, dazu Zufallsaufgaben, Wissenstest und Einmaleins-Trainer. Hinweise kommen vor der Lösung, die Schwierigkeit passt sich an, und Geübtes kommt nach Tagen wieder.
- **Lernfortschritt**, 15 Lernpfade, Landkarte der Themen, 347 Formeln, Glossar und Suche in Alltagssprache (Strg+K).
- **Helle und dunkle Darstellung**, nutzbar vom Handy bis zum großen Bildschirm.

Unter jedem Werkzeug steht, was daran vereinfacht oder gerundet ist. Ruckelt eine 3D-Ansicht, hilft im Seitenfuß die einfachere Grafik.

## Befehle

| Befehl | Zweck |
| --- | --- |
| `npm start` | fertige Anwendung starten (Port 4373) |
| `npm run dev` | Entwicklungsmodus mit sofortiger Aktualisierung (Port 5373) |
| `npm run build` | Typen prüfen und `dist` neu erzeugen |
| `npm test` | Tests für Rechenkern, Inhalte, Geometrie, Aufgaben, Tutor und Speicherung |
| `npm run test:e2e` | Bedienung im installierten Chrome testen (vorher `npm run build`) |
| `npm run check:quellen` | Quellenadressen prüfen (braucht Internet) |
| `npm run check:speicherort` | prüfen, ob das Projekt außerhalb von C: liegt und nichts dorthin verweist |

Wer unter Windows verhindern will, dass npm einen kleinen Zwischenspeicher auf C: anlegt, führt vorher einmal je Fenster `. .\scripts\env.ps1` in PowerShell aus.

## Docker (optional)

```sh
docker compose -f docker/compose.yaml up --build
```

Danach ist die Anwendung unter <http://127.0.0.1:4373> erreichbar, der Lernstand liegt in `data/`. Die Dateien sind vorbereitet, aber noch nicht ausprobiert. Wo Docker seine Images ablegt, steht im [Speicherkonzept](docs/speicherkonzept.md#docker).

## Aufbau

```text
content/            Texte, Formeln, Beweise und Aufgaben als YAML, ein Ordner je Fachgebiet
src/
  mathe/            Rechenkern: exakte Zahlen, Ableiten, Integrieren, Gleichungen, Matrizen
  calculators/      die Rechenarten des Rechners
  formula-editor/   Formeleditor
  geometry/         Konstruktionen und Körper
  visualizations/   Bühne und Zeichenhilfen, in sim/ eine Datei je Werkzeug
  exercises/  learning/  proofs/  services/
  app/  pages/  components/  content/  styles/  utils/
backend/            kleiner Server ohne fremde Pakete
scripts/            Start und Prüfungen
tests/unit/         Vitest
tests/e2e/          Playwright
docker/             Dockerfile und Compose-Datei
docs/               Dokumentation
```

**Technik:** React, TypeScript und Vite. Zeichnungen in Canvas und SVG, 3D mit Three.js. Formeln mit KaTeX, Eingabe mit MathLive. Den Rechenweg liefert ein eigener Rechenkern, in den Tests rechnet math.js zur Kontrolle nach. Gründe und Grenzen stehen in der [Architektur](docs/architektur.md).

**Daten:** Ein Thema ist eine YAML-Datei nach dem Schema in `src/content/schema.ts`. Der Lernstand ist eine JSON-Datei, ihr Aufbau steht in `src/app/store.ts`.

## Erweitern

Ein neues Thema ist eine YAML-Datei in `content/`, ein neues Werkzeug eine Datei in `src/visualizations/sim/` mit einem Eintrag in `src/visualizations/katalog.ts`. Themen werden beim Bauen geprüft, Werkzeuge in den Tests. Die Anleitung steht in [docs/neue-inhalte.md](docs/neue-inhalte.md).

## Dokumentation

- [Architektur](docs/architektur.md): Aufbau, Rechenkern, Lernsystem, Entscheidungen
- [Design-Referenz](docs/design-reference.md): was von den Vorbildern übernommen wurde und was nicht
- [Neue Inhalte](docs/neue-inhalte.md): Themen und Werkzeuge ergänzen
- [Werkzeuge](docs/werkzeuge.md): alle 82 Werkzeuge mit ihren Reglern
- [Speicherkonzept](docs/speicherkonzept.md): wo Dateien liegen
- [Bestandsaufnahme](docs/bestandsaufnahme.md): Ausgangslage vor dem Bau
- [Stand](docs/status.md): was fertig ist, was getestet wurde und was fehlt

## Lizenz

- **Code:** [MIT](LICENSE)
- **Texte:** [CC BY 4.0](LICENSE-CONTENT). Das sind alle Inhalte im Ordner `content/` und die Dokumentation.

Bibliotheken und Schriften behalten ihre eigenen Bedingungen. Ihre Lizenztexte liegen nach `npm ci` in `node_modules`.
