# Design-Referenz

Vorbilder sind der [Physics Explorer](https://github.com/githubTh3o2211/physicsExplorer) und der [Chemistry Explorer](https://github.com/githubTh3o2211/chemistryExplorer). Beide wurden nur gelesen. Diese Seite hält fest, was untersucht wurde, was übernommen ist und wo der Mathematics Explorer bewusst abweicht.

## Was untersucht wurde

| Merkmal | Physics Explorer | Chemistry Explorer |
| --- | --- | --- |
| Farben | Dunkles Petrol `#0c2028`, Bühnen `#07161c`, Flächen `#13303a`, Natriumgelb `#f5b94a` für alles Bedienbare | dieselben, dazu eine helle Darstellung |
| Schrift | Archivo Variable für Bedienung und Überschriften (118 % breit), STIX Two Text zum Lesen | gleich |
| Fachfarben | Bereiche bilden zusammen ein Spektrum aus Linien | gleich |
| Kopf | Feste Leiste mit Marke, Hauptmenü und Suche, schmal ein Menüknopf | gleich, acht Einträge |
| Startseite | Raumfüllende 3D-Szene, die auf den Zeiger reagiert | Eisgitter, das der Zeiger erwärmt |
| Themenseite | Kopf, Bühne, Versuche, Text mit mitlaufendem Verzeichnis | gleich, kürzere Abschnitte |
| Bühne | Bild links, Regler und Messwerte rechts, darunter immer die Grenzen des Modells | dazu Schrittleiste und Tempo |
| Bedienung | Start, Pause, Zurücksetzen, Vollbild, Vorher-Nachher-Vergleich, Blickwinkel in 3D | gleich |
| Listen und Karten | Kaum Kästen, dafür Linien, Weißraum und ein Farbstrich | gleich |
| Bewegung | Kurz und selten, gezeichnet wird vor allem in den Simulationen | gleich |
| Inhalte | YAML, geprüft beim Bauen | gleich |

## Übernommen

- **Farbwerte, Schriften, Abstände und Größenstufen** mit denselben Namen in `src/styles/app.css`. Eigene Ergänzungen stehen getrennt in `src/styles/mathe.css`.
- **Bausteine:** Knöpfe, Kopf- und Fußleiste, Suchdialog, Themenlisten, Bühne, Messwerttabelle, Vergleich, Landkarte.
- **Aufbau der Themenseite** mit Versuchen vor der Theorie und dem Hinweis auf die Grenzen des Modells unter jeder Bühne.
- **Technik dahinter:** Werkzeuge als einzelne Dateien, Lernstand über den lokalen Server, keine Anfragen nach außen.
- **Haltung:** Erst ausprobieren, dann erklären.

Die Bausteine sind Kopien. Es gibt keine Verknüpfung und keine Abhängigkeit zu den beiden Projekten.

## Eigenständig in der Mathematik

| Komponente | Datei | Zweck |
| --- | --- | --- |
| Funktionsgebirge | `src/components/Flaeche.tsx` | Startbild. Am Zeiger liegen Tangentialebene, Gradient und Höhenlinie, die Zahlen daneben sind echte Werte |
| Koordinatenebene | `src/visualizations/Ebene.tsx` | Achsen, Zoom, Verschieben, ziehbare Punkte. Grundlage aller 2D-Werkzeuge |
| Rechenweg | `src/components/Weg.tsx` | Nummerierte Schritte mit Begründung, exaktes Ergebnis und Näherung getrennt |
| Beweisansicht | `src/proofs/BeweisAnsicht.tsx` | Aussage, benutzter Satz und Begründung, Schritt für Schritt aufdeckbar |
| Aufgabenkarte | `src/exercises/AufgabeKarte.tsx` | Acht Aufgabenarten mit Hinweisen vor der Lösung |
| Formeleditor | `src/formula-editor/` | MathLive mit deutscher Vorlagentafel |
| Rechner | `src/pages/Rechner.tsx` | Eingabe, gesetzte Vorschau, Ergebnis, Weg |
| Geometrie-Editor | `src/visualizations/sim/geometrie.tsx` | Werkzeugleiste, Blatt, Konstruktionsprotokoll |

**Farben tragen Bedeutung.** Gelb ist das, was du bewegst oder untersuchst. Blau ist der Vergleich oder die zweite Größe, Grün das Ergebnis oder Bild, Rot ein Fehler oder eine Auswahl. Zehn Fachgebiete teilen sich das Spektrum von Rot bis Violett bei gleicher Helligkeit.

## Abweichungen und Gründe

| Abweichung | Grund |
| --- | --- |
| **Menü mit Untermenüs** | 16 geforderte Hauptbereiche passen nicht nebeneinander. Sie stehen in sieben Einträgen, vier davon klappen auf |
| **Vier Erklärungsebenen statt zwei** | War gefordert: einfach, Schule, fortgeschritten, Universität. Die Ebene steht neben dem Titel und gilt für alle Themen |
| **Lernstufen als zweite Gliederung** | Dasselbe Fachgebiet reicht von der Grundschule bis zum Master. Man findet Themen über das Fach oder über die Stufe |
| **Aufgaben auf eigener Seite und im Thema** | Üben mit Wiederholung braucht mehr Platz als ein Quiz am Ende |
| **Formeln in STIX und KaTeX** | Fließtext und Formeln haben so eine ähnliche Anmutung |
| **Keine Kennzeichnung „gesichert“ oder „offen“** | Bewiesene Sätze sind gesichert. Wichtiger ist hier die Trennung von Anschauung und Beweis und von exakt und gerundet |

## Bedienbarkeit

- Alle Regler, Menüs und Aufgaben gehen mit der Tastatur, der Fokus ist sichtbar. Im Geometrie-Editor lassen sich Punkte über Koordinaten setzen, mit Pfeilknöpfen verschieben und über das Protokoll auswählen.
- Farbe ist nie der einzige Hinweis. Antworten beginnen mit „Richtig“ oder nennen den Fehler, Werte stehen als Text in der Messwerttabelle.
- Jede Zeichnung hat eine Beschreibung für Vorleseprogramme.
- Wer im System weniger Bewegung eingestellt hat, bekommt keine Animationen beim Blättern und ein ruhendes Startbild.
- Die Darstellung ist zuerst dunkel, der Knopf im Kopf schaltet um. Bühnen und Startbild bleiben auch hell dunkel, damit Linien und Farben gleich gut zu sehen sind.
- Getestet sind Breiten von 360 bis 1360 Pixeln.
