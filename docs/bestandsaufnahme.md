# Bestandsaufnahme

Ausgangslage am 26.12.2026, bevor die erste Zeile geschrieben wurde.

## Arbeitsumgebung

Der Projektordner war leer. Diese Programme waren vorhanden und reichten aus:

| Programm | Version | Zweck |
| --- | --- | --- |
| Windows | 11 Pro | |
| Node.js | 26.13.0 | Bauen, Testen, Server |
| Git | 2.29.1 | Versionsverwaltung |
| Chrome | 159 | Browsertests |
| Docker | 29.9.3 | nicht verwendet, siehe [Speicherkonzept](speicherkonzept.md#docker) |

Zusätzlich installiert wurden nur Bibliotheken in `node_modules/`.

## Die Vorbilder

Der [Physics Explorer](https://github.com/githubTh3o2211/physicsExplorer) und der [Chemistry Explorer](https://github.com/githubTh3o2211/chemistryExplorer) wurden nur gelesen. Vor Beginn entstand eine Liste ihrer Dateien mit Größe und Änderungszeit. Das Ergebnis des Vergleichs am Ende steht im [Stand](status.md).

| Frage | Befund in beiden Projekten |
| --- | --- |
| Oberfläche | React 19 mit TypeScript, gebaut mit Vite |
| 3D | Three.js mit React Three Fiber und Drei |
| Formeln | KaTeX |
| Inhalte | YAML-Dateien, beim Bauen geprüft |
| Server | kleines Node-Programm ohne fremde Pakete |
| Lernstand | JSON-Datei im Projektordner |
| Tests | Vitest und Playwright mit dem installierten Chrome |
| Gestaltung | eine zentrale CSS-Datei, Schriften liegen im Projekt |

## Entscheidungen daraus

- **Gleiche Technik.** Sie erfüllt die Anforderungen und macht die drei Projekte gleich wartbar.
- **Eigenständige Kopie.** Gemeinsame Bausteine wurden übernommen und angepasst. Es gibt keine Abhängigkeit und keine Verknüpfung zu den Vorbildern.
- **Neu gebaut** wurden Rechenkern, Rechner, Formeleditor, Aufgabensystem, Beweisansicht, Tutor-Schnittstelle, alle Werkzeuge und alle Texte.
- **Neu hinzugekommen** sind MathLive für die Formeleingabe und math.js als Gegenprobe in den Tests.

Was von der Gestaltung übernommen wurde, steht in der [Design-Referenz](design-reference.md), die Gründe für die Technik in der [Architektur](architektur.md).
