# Architektur

```text
content/**/*.yaml ──► Prüfung mit zod beim Bauen ──► dist/ ──► backend/server.mjs ──► Browser
                                                                    │
src/mathe/ (Rechenkern) ──► Rechner, Werkzeuge, Aufgaben, Tutor      └── data/fortschritt.json
```

Die Anwendung läuft vollständig im Browser. Ein kleiner Node-Server liefert die fertigen Dateien aus und speichert den Lernstand. Es gibt keine Datenbank und keine Anfragen ins Internet.

## Ordner

| Ordner | Inhalt |
| --- | --- |
| `content/` | Ein Unterordner je Fachgebiet, eine YAML-Datei je Thema, dazu Fachgebiete, Lernstufen, Lernpfade und Glossar |
| `src/mathe/` | Rechenkern ohne Oberfläche: Brüche, Ausdrücke, Ableitung, Integral, Grenzwert, Gleichungen, Matrizen, komplexe Zahlen, Statistik, Numerik |
| `src/geometry/` | Konstruktionen in der Ebene, Körper, Netze, Schnitte, 4D-Projektion |
| `src/calculators/` | Die Rechenarten des Rechners, gebaut aus dem Rechenkern |
| `src/formula-editor/` | MathLive-Feld, Übersetzung von LaTeX in Ausdrücke, Deutung der Eingabe |
| `src/visualizations/` | Bühne, 2D- und 3D-Grundlagen. In `sim/` liegt je Werkzeug eine Datei |
| `src/exercises/`, `learning/` | Aufgabenkarten, Zufallsaufgaben, Prüfung der Antworten, Lernplan |
| `src/proofs/` | Beweisansicht |
| `src/services/` | Suche, Tutor, Speicherschnittstelle |
| `src/pages/`, `components/`, `app/` | Seiten, Bausteine, Navigation, Lernstand |
| `backend/` | Server und Speicherschnittstelle, ohne fremde Pakete |
| `content-plugin.ts` | Vite-Erweiterung, die Inhalte prüft und bereitstellt |

## Technik und Bibliotheken

| Bibliothek | Wofür |
| --- | --- |
| React 19, React Router, TypeScript, Vite | Oberfläche und Bau |
| Three.js mit React Three Fiber und Drei | 3D-Werkzeuge und Startbild |
| Canvas 2D und SVG | alle ebenen Zeichnungen |
| KaTeX | gesetzte Formeln |
| MathLive | Formeleditor, wird nur dort geladen |
| zod, yaml | Prüfung der Inhalte |
| d3-force | Landkarte |
| math.js | **nur in den Tests**, als unabhängige zweite Rechnung |
| Vitest, Playwright | Tests |

Genaue Versionen stehen in `package-lock.json`.

## Der Rechenkern

**Warum ein eigener?** Gefordert sind nachvollziehbare Schritte und exakte Ergebnisse auf Deutsch. math.js rechnet überwiegend mit Gleitkommazahlen und nennt keine Rechenregeln. Der eigene Kern stellt Zahlen als Brüche aus beliebig großen ganzen Zahlen dar, hält Wurzeln, π und e symbolisch und schreibt jede Umformung mit.

- **Ausdruck** (`ausdruck.ts`): liest `3/4 + sqrt(2)`, vereinfacht, setzt in LaTeX. Variablen gelten als reell.
- **Ableiten** nennt die Regel je Schritt. **Integrieren** kennt Grundintegrale, lineare Substitution, Substitution, partielle Integration und Partialbrüche. Jede Stammfunktion wird durch Ableiten geprüft. Greift keine Regel, sagt der Rechner das und bietet mit Grenzen eine gekennzeichnete Näherung an.
- **Gleichungen** erkennt der Kern nach Art (linear, quadratisch, höheren Grades, mit Bruch, Wurzel, Exponent, Logarithmus) und setzt Lösungen zur Probe ein. Scheinlösungen werden benannt.
- **Exakt und gerundet** sind getrennte Felder. Alles Gerundete trägt ≈.

**Grenzen:** Der Kern ist kein vollständiges Computeralgebrasystem. Nicht jede elementare Stammfunktion wird gefunden, und Gleichungen ohne passende Regel löst er nur näherungsweise in einem begrenzten Bereich. Beides steht dann am Ergebnis.

## Lernsystem

- **Aufgaben** haben acht Arten: Auswahl, Zahl, Formel, Text, Teilschritte, Ordnen (für Beweise), Punkte im Koordinatensystem und Konstruktion. Formeln gelten, wenn sie gleichwertig sind. Wer nur die Aufgabe abschreibt, bekommt einen Hinweis.
- **Zufallsaufgaben** erzeugt `generator.ts` mit Lösungsweg aus dem Rechenkern.
- **Können** je Thema ist eine Zahl zwischen 0 und 1, die nach jeder Antwort in Richtung Ergebnis rückt. Daraus folgt der passende Schwierigkeitsgrad. Mit Hilfe gelöste Aufgaben erhöhen sie nicht.
- **Wiederholung** nach Karteikasten: 10 Minuten, dann 1, 3, 7, 21 und 60 Tage.
- **Vorschläge** kommen aus begonnenen Themen, der gewählten Stufe und den Lernpfaden.

## Tutor

`src/services/tutor.ts` beschreibt die Schnittstelle `TutorAnbieter`: ein Thema auf einer Ebene erklären, den nächsten Hinweis geben, einen Rechenweg prüfen, andere Lösungswege zeigen. Den passenden Schwierigkeitsgrad bestimmt `src/learning/plan.ts`. Eingebaut ist ein regelbasierter Tutor, der ganz ohne KI auskommt. Er vergleicht Zeilen eines Rechenwegs und erkennt häufige Fehler wie vergessene Klammern oder Vorzeichen.

Ein lokales oder entferntes Modell ließe sich mit `meldeAn` ergänzen und mit `waehleTutor` auswählen. **Vorhanden ist heute keines**, auch keine Auswahl in der Oberfläche. Ohne diesen ausdrücklichen Schritt im Code wird nie eines angesprochen.

## Weitere Entscheidungen

**YAML und Prüfung beim Bauen.** Fehlt ein Feld oder zeigt ein Verweis ins Leere, bricht der Bau mit Datei und Grund ab. Der Browser lädt zuerst nur Kurzangaben, den vollen Text erst beim Öffnen.

**Werkzeuge beschreiben sich selbst.** Jede Datei in `sim/` nennt Regler, Messwerte, Modellgrenzen und Ansicht (`types.ts`). Die Bühne baut daraus Bedienung, Vergleich und Schrittleiste. Ein Test vergleicht jedes Experiment in den Texten mit den vorhandenen Reglern.

**Lernstand als Datei, erweiterbar.** Der Browserspeicher läge im Browserprofil auf C:. Deshalb speichert der Server nach `data/fortschritt.json`. Die Oberfläche kennt nur `lade` und `sichere` aus `src/services/speicher.ts`. Für einen Abgleich genügt eine zweite Umsetzung. Konten und Abgleich gibt es heute nicht.

**Nur lokal erreichbar.** Der Server lauscht auf 127.0.0.1. Die Speicherschnittstelle prüft den Rechnernamen und verlangt zum Schreiben einen eigenen Kopfeintrag. Fremde Webseiten können den Lernstand deshalb nicht ändern, und das Lesen verhindert der Browser, weil der Server keine fremde Herkunft freigibt.

**Geometrie als Abhängigkeitskette.** Jedes Objekt im Editor hängt nur von früheren ab. Beim Ziehen wird die Kette neu berechnet. Was es gerade nicht gibt, etwa der Schnitt paralleler Geraden, verschwindet und kommt wieder.

## Leistung

Seiten, 3D-Bibliothek, Formeleditor, Themen und Werkzeuge werden erst bei Bedarf geladen. Die größte Datei ist die 3D-Bibliothek mit 945 kB (249 kB komprimiert). „Einfachere Grafik“ im Seitenfuß senkt Auflösung und Detailstufen.
