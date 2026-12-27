# Neue Inhalte schreiben

Ein Thema ist eine Datei `content/<fach>/<id>.yaml`. Der Aufbau steht in `src/content/schema.ts`, ein vollständiges Vorbild in `content/zahlen/bruchrechnung.yaml`. Der Bau bricht mit einer lesbaren Meldung ab, wenn etwas nicht stimmt.

## Felder

| Feld | Inhalt |
| --- | --- |
| `id`, `titel`, `fach`, `stufe` (1 bis 5), `grad` (1 bis 3) | Dateiname gleich `id`. `grad` ist die Schwierigkeit innerhalb der Stufe |
| `teaser` | Ein Satz, der neugierig macht |
| `umfasst` | Unterthemen, auch für die Suche |
| `fragen` | 2 bis 4 Fragen in Alltagssprache |
| `werkzeuge` | 1 bis 3 IDs aus `docs/werkzeuge.md`. Das erste öffnet sich zuerst |
| `experimente` | 2 bis 4. `werte` nutzt genau die Schlüssel und Bereiche aus `docs/werkzeuge.md`, `werkzeug` nur, wenn es nicht das erste ist. Der Auftrag stellt eine Frage, die Beobachtung beantwortet sie |
| `ebenen` | Vier Texte: `einfach`, `schule`, `fortgeschritten`, `universitaet`. Jeder erklärt dasselbe Thema auf seiner Ebene |
| `formeln` | `name`, `latex`, `aussage` (in Worten), `gilt` (Voraussetzungen) |
| `beispiele` | Vollständig gerechnet: gegeben, gesucht, Methode, **warum diese Methode**, Schritte, Ergebnis mit Plausibilitätsprüfung |
| `beweise` | Wo es einen lohnenden, vollständigen Beweis gibt. Jeder Schritt nennt Aussage, Grund (Definition oder Satz) und warum er erlaubt ist |
| `fehler` | Mindestens 2 typische Fehlvorstellungen mit Richtigstellung |
| `aufgaben` | Mindestens 4, gemischte Arten und Schwierigkeiten |
| `verbindungen` | 2 bis 4 vorhandene Themen mit Grund |
| `quellen` | 1 bis 3 stabile Adressen, nur `https` |

## Aufgabenarten

Alle haben `grad`, `aufgabe`, `hinweise` (erst ein Anstoß, zuletzt fast die Lösung), `loesung` (Schritte mit `text` und `latex`) und wenn möglich `irrtum`.

| `art` | Zusätzlich |
| --- | --- |
| `wahl` | `antworten: [{ t, richtig: true, weil }]`, genau eine richtig, jede mit Begründung |
| `zahl` | `ergebnis`, optional `einheit`, `toleranz` (absolut). Ohne Toleranz wird exakt verglichen |
| `formel` | `ergebnis` als Ausdruck. Jede gleichwertige Eingabe gilt |
| `text` | `akzeptiert: [Wort, Synonym]`. Groß- und Kleinschreibung zählt nicht |
| `schritte` | `teile: [{ frage, ergebnis }]`, nacheinander zu lösen |
| `ordnen` | `teile` in der **richtigen** Reihenfolge, gemischt wird beim Anzeigen. Gut für Beweise |
| `punkt` | `x: [min, max]`, `y: [min, max]`, `ziele: [[x, y]]` auf ganzen Zahlen, optional `graph` (Ausdruck in x) |
| `konstruktion` | `x`, `y`, `punkte: { A: [0, 0] }`, `beweglich: [C]`, `strecken: [AB]`, `bedingungen: [{ text, 'null': 'x_C-2' }] (Schlüssel in Anführungszeichen)`. Lösbar auf einem Raster von 0,5 |

**`ergebnis` als Rechnung schreiben**, also `'240*0,15'` statt `36`. Der Rechenkern wertet aus, so schleichen sich keine Rechenfehler ein.

Schreibweise der Ausdrücke: `+ - * / ^`, `sqrt(x)`, `e^x`, `ln(x)`, `log(2; 8)`, `sin(x)`, `pi`, `|x|`, `5!`. Argumente trennt ein Semikolon, Dezimalzahlen haben ein Komma.

## Text und Formeln

- `**fett**`, `$Formel$`, Verweise `[Text](thema:id)`, `[Text](werkzeug:id)`, `[Text](beweis:id)`. Zeilen mit `- ` werden zur Liste, jede andere Zeile ist ein Absatz. Mehr Auszeichnung gibt es nicht.
- LaTeX für KaTeX. Dezimalkomma als `3{,}5`.
- In YAML Texte mit Doppelpunkt, `#`, `{` oder Backslash in einfache Anführungszeichen setzen. Ein Apostroph darin wird verdoppelt: `'f''(x)'`. In Blöcken mit `|` gilt das nicht.
- Deutsch, du-Form, kurze Sätze, keine Füllwörter, keine Emojis. Grundschulthemen: Alltagswörter und sehr kurze Sätze in `einfach`, in den höheren Ebenen darf es anspruchsvoller werden.

## Fachliche Regeln

1. Voraussetzungen von Sätzen immer nennen. Anschauung ist kein Beweis, eine Näherung kein exaktes Ergebnis.
2. Beweise vollständig führen oder ehrlich als Beweisidee kennzeichnen. Benutzte Sätze beim Namen nennen.
3. Jede Zahl nachrechnen. Beobachtungen müssen zu den eingestellten Werten passen.
4. `universitaet` enthält Definitionen und Sätze in exakter Sprache, gern mit einem Gegenbeispiel.
5. Schreibweisen: $\mathbb{N} = \{0, 1, 2, \dots\}$, Skalarprodukt $\langle x, y \rangle$ (Schule: $\vec a \cdot \vec b$), $\ln$, $\log_{10} = \lg$.

## Neues Werkzeug

Eine Datei `src/visualizations/sim/<id>.tsx` mit einer `SimDefinition` (`src/visualizations/types.ts`), dazu eine Zeile in `docs/werkzeuge.md` und ein Eintrag in `src/visualizations/katalog.ts`. Regler, Messwerte, Vergleich, Vollbild und Schrittleiste baut die Bühne. Für Koordinatensysteme gibt es `Ebene.tsx`, für Raumbilder `Stage3D.tsx`.
