# Stand

Version 1.0.0 vom 27.12.2026. Alle geforderten Module sind gebaut und getestet. Was fehlt oder vereinfacht ist, steht unter [Bekannte Grenzen](#bekannte-grenzen).

## Umfang

| Bereich | Inhalt |
| --- | --- |
| Themen | 107 in zehn Fachgebieten und fünf Lernstufen, jedes in vier Erklärungsebenen |
| Werkzeuge | 82, dazu 369 vorbereitete Versuche |
| Rechner | 17 Rechenarten einschließlich „Rechenweg prüfen“ |
| Beweise | 149, dazu 129 durchgerechnete Beispiele und 347 Formeln |
| Üben | 612 Aufgaben in acht Arten, Zufallsaufgaben, Wissenstest, Einmaleins-Trainer |
| Lernen | 15 Lernpfade, 125 Fachbegriffe, Landkarte, Lernfortschritt |

## Geforderte Punkte

| Punkt | Stand |
| --- | --- |
| Anwendung startet lokal | Erfüllt |
| Dashboard und Navigation | Erfüllt, alle 16 Hauptbereiche sind im Menü oder in seinen Untermenüs |
| Gestaltung erkennbar verwandt | Erfüllt, siehe [Design-Referenz](design-reference.md) |
| Explorer A bis M | Erfüllt, bedienbar und mit Messwerten |
| Grundschule | Erfüllt: Zahlenstrahl, Rechenbrett, Mengen, Formen, Uhr, Geld, Einmaleins |
| Formeleditor und Rechner | Erfüllt, exakte und gerundete Ergebnisse getrennt |
| Aufgaben und Lernpfade | Erfüllt, mit Hinweisen vor der Lösung und angepasster Schwierigkeit |
| Beweise | Erfüllt, jeder Schritt mit Begründung |
| Tutor | Eingebaut und regelbasiert. Für ein Sprachmodell gibt es nur die Schnittstelle |
| Handy bis Desktop | Erfüllt, in mehreren Breiten geprüft |
| Tests | Erfüllt, siehe unten |
| Dokumentation | Erfüllt |
| Docker | Dateien vorbereitet, **nicht ausprobiert**, siehe [Speicherkonzept](speicherkonzept.md#docker) |
| Dateien nur auf F: | Das Projekt schreibt nichts nach C:. Browser und Claude Code führen eigene Dateien im Benutzerordner |
| Vorbilder unverändert | Erfüllt, vorher und nachher verglichen |

## Geprüft

| Prüfung | Ergebnis |
| --- | --- |
| Typprüfung und Bau | ohne Fehler |
| Tests für Rechenkern, Inhalte, Geometrie, Aufgaben, Tutor, Speicherung | 215 von 215 bestanden |
| Browsertests in Chrome 159 | 67 von 67 bestanden, darunter jedes Thema mit allen Ebenen und Versuchen und jedes Werkzeug mit allen Reglern |
| Rechenkern | Ergebnisse mit math.js und durch Einsetzen oder Ableiten gegengerechnet |
| Inhalte | Musterlösungen, Verweise, Formelsatz und Zahlengleichungen in den Texten werden automatisch geprüft |
| Beweise | von KI-Prüfern Schritt für Schritt nachvollzogen. Acht kleine Lücken geschlossen, kein falscher Satz gefunden |
| Quellenadressen | 164, alle erreichbar |
| Speicherort | keine Verweise auf C:, keine Verknüpfung nach außen |
| Vorbilder | 379 und 404 Dateien mit gleicher Größe und Änderungszeit (ohne `node_modules`, `.git` und `.cache`) |

## Bekannte Grenzen

- **Der Rechner ist kein vollständiges Computeralgebrasystem.** Findet er keine Stammfunktion oder keine exakte Lösung, sagt er das und zeigt höchstens eine gekennzeichnete Näherung.
- **Texte, Aufgaben und Beweise** hat ein KI-Programm geschrieben und geprüft. Eine Mathematiklehrkraft hat sie noch nicht durchgesehen.
- **Themen der höchsten Stufe** sind Einführungen. Sie ersetzen kein Lehrbuch, große Sätze werden teils nur mit Quelle genannt.
- **Keine Konten und kein Abgleich zwischen Geräten.** Die Schnittstelle dafür ist vorbereitet, mehr nicht.
- **Zeichnungen rechnen gerundet.** Was das im Einzelfall heißt, steht unter jedem Werkzeug.
- **Nicht getestet:** Edge, Firefox, Safari, echte Handys, Vorleseprogramme, Docker und das Startskript unter Linux und macOS. Die Browsertests rechnen 3D ohne Grafikkarte, sie sagen nichts über die Geschwindigkeit.
- **Keine Lizenz.** Sie muss vor einer Veröffentlichung noch gewählt werden.
