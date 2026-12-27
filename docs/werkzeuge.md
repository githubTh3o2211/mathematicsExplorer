# Werkzeuge und ihre Parameter

Verbindliche Schnittstelle zwischen Inhalten (`content/`) und Werkzeugen (`src/visualizations/sim/<id>.tsx`). Experimente in den Themen setzen genau diese Schlüssel. Ein Test vergleicht beides.

Schreibweise: `key: min..max = Startwert` ist ein Regler, `key: a|b|c` eine Auswahl (erste Option ist der Start), `key: ja/nein` ein Schalter (der erste Wert ist der Start), `key: "…"` eine freie Eingabe mit Startwert. Eine leere Eingabe bei `punkte`, `werte`, `zug` oder `kanten` bedeutet: Es gilt das gewählte Beispiel. Das Werkzeug füllt sie selbst, sobald jemand zieht oder zeichnet.

## Zahlen und Rechnen

| ID | Titel | Zeigt | Parameter |
| --- | --- | --- | --- |
| `mengen` | Mengen legen | Plättchen im Zehnerfeld, zwei Mengen vergleichen, zusammenlegen, wegnehmen | `modus: zaehlen\|vergleichen\|plus\|minus`, `a: 0..20 = 7`, `b: 0..20 = 5`, `anordnung: zehnerfeld\|wuerfel\|bunt` |
| `zahlenstrahl` | Zahlenstrahl | Zahl ablesen, Sprünge für plus und minus, Vorgänger und Nachfolger | `bereich: 20\|100\|1000\|1000000\|negativ\|dezimal`, `zahl: -20..1000000 = 7`, `sprung: -1000..1000 = 5` (Bereiche je nach Zahlenraum), `nachbarn: nein/ja` |
| `rechenbrett` | Rechenbrett | Einer, Zehner, Hunderter … als Perlen, Stellenwerttafel, Zahlwort | `zahl: 0..9999999 = 342`, `darstellung: perlen\|bloecke` |
| `einmaleins` | Einmaleins-Feld | a Reihen mit b Punkten, Tauschaufgabe, Teilen mit Rest | `modus: mal\|geteilt`, `a: 1..12 = 4`, `b: 1..12 = 6`, `zahl: 1..144 = 26` (nur geteilt), `getauscht: nein/ja` |
| `schriftlich` | Schriftlich rechnen | Rechnung in Kästchen, Schritt für Schritt mit Übertrag, dazu Überschlag | `op: plus\|minus\|mal\|geteilt`, `a: 0..99999 = 3847`, `b: 1..9999 = 586`, `schritt` (Bühne) |
| `uhr` | Uhr | Zeiger ziehen, digitale Zeit, Sprechweise, Zeitspanne | `stunde: 0..23 = 8`, `minute: 0..59 = 15`, `spanne: 0..240 = 0`, `sprechweise: hochdeutsch\|regional` |
| `geld` | Geld | Betrag legen, bezahlen, Rückgeld mit wenigen Münzen | `betrag: 0.01..200 = 7.35`, `gezahlt: 0..200 = 10` |
| `groessen` | Größen umrechnen | Maßband, Waage, Messbecher, Thermometer; Umrechnung mit Faktor | `groesse: laenge\|masse\|volumen\|temperatur\|zeit`, `wert: -90..400 = 2.5` (Bereich je nach Größe), `laenge: m\|mm\|cm\|dm\|km`, `masse: kg\|mg\|g\|t`, `volumen: l\|ml\|cl\|dl\|m³`, `temperatur: °C\|°F\|K`, `zeit: h\|s\|min\|d` |
| `brueche` | Bruch-Explorer | zwei Brüche als Kreis, Rechteck, Zahlenstrahl oder Menge; vergleichen, erweitern, kürzen und alle Grundrechenarten mit Schritten | `op: zeigen\|vergleichen\|erweitern\|kuerzen\|plus\|minus\|mal\|geteilt`, `z1: 0..24 = 3`, `n1: 1..24 = 4`, `z2: 0..24 = 1`, `n2: 1..24 = 6`, `faktor: 1..12 = 2` (erweitern, kürzen), `bild: kreis\|rechteck\|strahl\|menge`, `schritt` (Bühne) |
| `prozent` | Prozent und Zinsen | Hunderterfeld und Streifen; Kapital mit Zinseszins über Jahre | `modus: anteil\|aenderung\|zinsen`, `g: 1..2000 = 240`, `p: -100..200 = 15` (Bereich je nach Modus), `jahre: 1..50 = 10`, `zinseszins: ja/nein` |
| `zahl` | Zahlen-Explorer | Teiler als Rechtecke, Primfaktorbaum, Zahlensysteme 2, 10, 16 und frei | `n: 1..9999 = 60`, `ansicht: teiler\|faktorbaum\|stellen`, `basis: 2..16 = 2`, `baum: ausgewogen\|klein` |
| `primzahlen` | Primzahlen | Sieb des Eratosthenes, Ulam-Spirale, Primzahlzählfunktion mit x/ln x | `ansicht: sieb\|spirale\|anzahl`, `n: 50..20000 = 100` |

## Algebra

| ID | Titel | Zeigt | Parameter |
| --- | --- | --- | --- |
| `gleichung` | Gleichungs-Explorer | jede Gleichung mit einer Variablen Schritt für Schritt, dazu Waage (linear) oder Graphen beider Seiten | `gleichung: "2x + 3 = 11"`, `schritt` (Bühne), `modus: schritte\|selbst`, `bild: waage\|graph`, `probe: nein/ja`, `x: -10..10 = 0` |
| `binomische-formel` | Binomische Formeln | (a+b)², (a−b)², (a+b)(a−b) als Flächen | `formel: plus\|minus\|plusminus`, `a: 1..10 = 5`, `b: 0.5..9 = 2`, `zerlegt: ja/nein` |
| `lgs` | Zwei Gleichungen, zwei Geraden | a₁x + b₁y = c₁ und a₂x + b₂y = c₂ mit Lösung und Lösungsfall | `a1,b1,c1: -9..9 = 1,1,5`, `a2,b2,c2: -9..9 = 2,-1,1` |
| `komplex` | Gaußsche Zahlenebene | z und w ziehen; Summe, Produkt als Drehstreckung, Quotient, Potenz, Wurzeln, Polarform | `op: zeigen\|plus\|mal\|geteilt\|potenz\|wurzel`, `re: -4..4 = 2`, `im: -4..4 = 1`, `re2: -4..4 = 0.5`, `im2: -4..4 = 1`, `n: 2..12 = 3` |

## Funktionen

| ID | Titel | Zeigt | Parameter |
| --- | --- | --- | --- |
| `funktionen` | Funktions-Explorer | Plotter mit bis zu drei Funktionen, besonderen Punkten, Tangente, Ableitung, Integral, Parameterkurven | `modus: funktion\|parameter`, `f: "0,5x^2 - 2"`, `g: ""`, `h: ""`, `kurve: "3cos(t); 2sin(2t)"`, `tmax: 1..40 = 6.3`, `a,b,c: -5..5 = 1,0,0`, `punkte: ja/nein`, `ableitung: nein/ja`, `tangente: nein/ja`, `x0: -10..10 = 1`, `integral: nein/ja`, `von: -10..10 = 0`, `bis: -10..10 = 2`, `zwischen: nein/ja`, `pi: nein/ja` |
| `proportional` | Proportional und antiproportional | Tabelle, Graph und Dreisatz in drei Zeilen | `art: proportional\|antiproportional`, `x1: 1..20 = 4`, `y1: 1..200 = 12`, `x2: 1..20 = 7` |
| `einheitskreis` | Einheitskreis | Winkel am Kreis, sin, cos und tan als Strecken, daneben der Graph | `winkel: 0..720 = 35` (Grad), `zeige: sin\|cos\|tan\|alle` |

## Geometrie

| ID | Titel | Zeigt | Parameter |
| --- | --- | --- | --- |
| `geometrie` | Geometrie-Explorer | freier Editor: Punkte, Geraden, Strecken, Kreise, Vielecke, Lot, Parallele, Mittelsenkrechte, Winkelhalbierende, Spiegeln, Drehen, Strecken; Maße laufen mit | `vorlage: leer\|dreieck\|umkreis\|thales\|viereck\|spiegelung`, `gitter: ja/nein`, `fang: ja/nein` |
| `formen` | Formen legen | Tangram und Grundformen ziehen, drehen, zusammensetzen | `satz: tangram\|grundformen`, `umriss: frei\|quadrat\|haus\|dreieck` |
| `symmetrie` | Symmetrie | Muster spiegeln, Achsen regelmäßiger Vielecke | `modus: zeichnen\|vieleck`, `ecken: 3..12 = 5`, `achse: senkrecht\|waagerecht\|beide`, `farbe: gelb\|blau\|rot\|gruen`, `nr: 1..12 = 1`, `falten: 0..1 = 0` |
| `dreieck` | Dreieck | Ecken ziehen; Winkel, Fläche, Höhen, Seitenhalbierende, Umkreis, Inkreis | `linien: keine\|hoehen\|seitenhalbierende\|mittelsenkrechte\|winkelhalbierende`, `winkelsumme: nein/ja`, `ax: -8..8 = -4`, `ay: -6..6 = -2.5`, `bx: -8..8 = 4`, `by: -6..6 = -2.5`, `cx: -8..8 = -1`, `cy: -6..6 = 2` |
| `viereck` | Vierecke | Ecken ziehen oder Art wählen; Name der Form, Fläche durch Zerlegen | `art: frei\|quadrat\|rechteck\|parallelogramm\|raute\|trapez\|drachen`, `a: 1..8 = 5`, `h: 1..6 = 3`, `zerlegen: nein/ja`, `ax: -6..6 = -3.5`, `ay: -4..4 = -2`, `bx: -6..6 = 2.5`, `by: -4..4 = -2`, `cx: -6..6 = 4`, `cy: -4..4 = 1.5`, `dx: -6..6 = -1.5`, `dy: -4..4 = 2` |
| `kreis` | Kreis und Pi | Umfang abrollen, Fläche aus Sektoren, Annäherung durch Vielecke | `ansicht: abrollen\|sektoren\|vielecke`, `r: 0.5..3 = 1`, `n: 3..96 = 12`, `t: 0..1 = 1` |
| `thales` | Satz des Thales | Punkt auf dem Halbkreis, rechter Winkel, zwei gleichschenklige Dreiecke | `winkel: 5..175 = 65`, `hilfslinie: nein/ja` |
| `pythagoras` | Satz des Pythagoras | Quadrate über den Seiten, Umlegebeweis | `a: 1..6 = 3`, `b: 1..6 = 4`, `ansicht: quadrate\|umlegen`, `t: 0..1 = 0` (umlegen) |
| `strahlensatz` | Ähnlichkeit und Strahlensätze | zentrische Streckung, Verhältnisse | `k: -2..3 = 1.5`, `zeige: dreiecke\|strahlen`, `zx: -4..4 = -2`, `zy: -2..2 = 0` |
| `koerper` | 3D-Körper | Körper drehen, schneiden, Netz auffalten; Volumen und Oberfläche; 4D-Würfel als Projektion | `koerper: wuerfel\|quader\|kugel\|zylinder\|kegel\|pyramide\|prisma\|tetraeder\|oktaeder\|dodekaeder\|ikosaeder\|tesserakt\|fuenfzeller\|sechzehnzeller`, `a: 0.5..4 = 2`, `b: 0.5..4 = 2`, `h: 0.5..5 = 2.5`, `schnitt: nein/ja`, `hoehe: -1..1 = 0` (Schnittebene), `netz: 0..1 = 0` (Netz auffalten), `kanten: ja/nein`, `n: 3..8 = 4`, `zerlegt: 0..1 = 0`, `neigung: 0..80 = 0` |
| `rotationskoerper` | Rotationskörper | f um die x-Achse gedreht, Scheiben, Volumen | `f: "sqrt(x)"`, `von: -4..4 = 0`, `bis: -4..6 = 4`, `n: 3..60 = 12`, `scheiben: ja/nein` |

## Analysis

| ID | Titel | Zeigt | Parameter |
| --- | --- | --- | --- |
| `ableitung` | Ableitungs-Explorer | Sekante wird zur Tangente, Steigungsdreieck, f′ entsteht als Spur, höhere Ableitungen | `f: "x^2/2"`, `x0: -5..5 = 1`, `h: 0.001..3 = 2` (log), `strich: ja/nein`, `zweite: nein/ja` |
| `integral` | Integral-Explorer | Summen mit Streifen, Integralwert, Integralfunktion | `f: "x^2/4+1"`, `von: -5..5 = 0`, `bis: -5..5 = 3`, `n: 1..200 = 6`, `regel: links\|rechts\|mitte\|trapez\|simpson`, `stamm: nein/ja` |
| `folgen` | Folgen und Reihen | Glieder aₙ, ε-Streifen mit Index N, Partialsummen | `a: "1/n"` (Ausdruck in n), `reihe: nein/ja`, `grenze: "0"`, `eps: 0.01..1 = 0.2`, `n: 5..200 = 30` |
| `epsilon-delta` | Epsilon und Delta | Streifen um f(x₀) und passendes δ | `f: "x^2/2"`, `x0: -3..3 = 1`, `eps: 0.05..2 = 0.8`, `delta: 0.01..2 = 0.5` |
| `taylor` | Taylorpolynome | f und Taylorpolynom, Fehler | `f: "sin(x)"`, `x0: -3..3 = 0`, `n: 0..12 = 3`, `stelle: -6..6 = 2` |
| `mittelwertsatz` | Mittelwertsatz | Sekante und parallele Tangenten, Satz von Rolle | `f: "x^3/6-x/2+1"`, `a: -4..4 = -2.5`, `b: -4..4 = 3`, `hilfs: nein/ja` |
| `flaeche3d` | Flächen z = f(x, y) | 3D-Fläche, Punkt, partielle Ableitungen, Gradient, Tangentialebene, Höhenlinien | `f: "sin(x)*cos(y)"`, `x0: -3..3 = 0.6`, `y0: -3..3 = 0.4`, `tangential: ja/nein`, `hoehenlinien: ja/nein` |
| `vektorfeld` | Vektorfelder | Pfeile, Divergenz, Rotation, Kurvenintegral längs eines Kreises | `p: "-y"`, `q: "x"`, `r: 0.3..3 = 1.5`, `mx: -2..2 = 0`, `my: -2..2 = 0`, `zeige: zirkulation\|fluss`, `teilchen: ja/nein` |
| `fourier` | Fourier-Explorer | Fourier-Summe, umlaufende Zeiger, Spektrum | `signal: rechteck\|saegezahn\|dreieck\|puls`, `n: 1..60 = 5`, `ansicht: summe\|zeiger\|spektrum` |
| `lebesgue` | Riemann und Lebesgue | senkrechte gegen waagrechte Zerlegung derselben Fläche | `f: "sin(x)+x/3+1,2"`, `n: 2..60 = 10`, `art: lebesgue\|riemann`, `stufe: 1..60 = 7` |

## Lineare Algebra

| ID | Titel | Zeigt | Parameter |
| --- | --- | --- | --- |
| `vektor2d` | Vektoren in der Ebene | Pfeile ziehen; Summe, Differenz, Vielfaches, Skalarprodukt mit Projektion, Abhängigkeit | `op: plus\|minus\|vielfaches\|skalarprodukt\|abhaengigkeit`, `ax: -6..6 = 3`, `ay: -6..6 = 1`, `bx: -6..6 = 1`, `by: -6..6 = 3`, `k: -3..3 = 2` |
| `vektor3d` | Vektoren im Raum | Summe, Kreuzprodukt mit Parallelogramm, Spat | `op: plus\|kreuz\|spat`, `ax,ay,az: -4..4 = 3,0,1`, `bx,by,bz: -4..4 = 0,3,1`, `cx,cy,cz: -4..4 = 1,1,3` |
| `ebenen` | Geraden und Ebenen | Gerade x = p + t·u, Ebene n·x = d, Schnittpunkt, Winkel, Abstand; zwei Ebenen | `modus: gerade-ebene\|zwei-ebenen\|punkt-ebene`, `px,py,pz: -4..4 = 0,0,3`, `ux,uy,uz: -3..3 = 1,1,-2`, `nx,ny,nz: -3..3 = 1,1,2`, `d: -8..8 = 2`, `mx,my,mz: -3..3 = 1,-1,1`, `e: -8..8 = 0` (zweite Ebene m·x = e) |
| `matrix` | Matrix-Explorer | Matrix als Abbildung der Ebene: Gitter, Einheitsquadrat, Determinante, Eigenrichtungen, Verkettung | `vorlage: frei\|drehung\|streckung\|spiegelung\|scherung\|projektion`, `a: -3..3 = 1`, `b: -3..3 = 1`, `c: -3..3 = 0`, `d: -3..3 = 1`, `winkel: -180..180 = 45`, `t: 0..1 = 1`, `eigen: ja/nein`, `zweite: nein/ja`, `a2,b2,c2,d2: -3..3 = 0,-1,1,0` |

## Stochastik und Statistik

| ID | Titel | Zeigt | Parameter |
| --- | --- | --- | --- |
| `diagramm` | Daten und Diagramme | Strichliste, Balken-, Kreisdiagramm; Klick ändert Werte | `art: strichliste\|balken\|kreis`, `a: 0..20 = 6`, `b: 0..20 = 9`, `c: 0..20 = 4`, `d: 0..20 = 3` |
| `kennwerte` | Mittelwert und Median | Datenpunkte ziehen; Mittelwert als Gleichgewicht, Median, Quartile, Streuung | `datensatz: noten\|ausreisser\|symmetrisch`, `zeige: lage\|streuung\|boxplot`, `werte: ""` |
| `zufall` | Zufallsexperimente | Würfel, Münze, zwei Würfel; relative Häufigkeit nähert sich der Wahrscheinlichkeit | `experiment: wuerfel\|muenze\|zweiwuerfel`, `tempo: 1..1000 = 20` (Würfe je Sekunde, log), `ereignis: 1..12 = 6` |
| `baumdiagramm` | Baumdiagramm | zweistufig, mit und ohne Zurücklegen, Pfadregeln, bedingte Wahrscheinlichkeit | `modus: urne\|test`, `rot: 1..10 = 3`, `blau: 1..10 = 2`, `zurueck: ja/nein`, `basis: 0.001..0.5 = 0.01` (log), `sens: 0.5..1 = 0.95`, `spez: 0.5..1 = 0.9`, `ereignis: keins\|gleich\|verschieden\|mindestens` |
| `binomial` | Binomialverteilung | Säulen, Bereich, Erwartungswert, Standardabweichung, Normalkurve | `n: 1..100 = 20`, `p: 0..1 = 0.4`, `von: 0..100 = 6`, `bis: 0..100 = 10`, `normal: nein/ja` |
| `galton` | Galtonbrett | Kugeln fallen, Häufigkeiten bilden die Binomialverteilung | `reihen: 2..16 = 10`, `p: 0.1..0.9 = 0.5`, `rate: 1..300 = 12` |
| `normalverteilung` | Normalverteilung | Dichte, Fläche, σ-Regeln | `mu: -5..5 = 0`, `sigma: 0.3..3 = 1`, `von: -8..8 = -1`, `bis: -8..8 = 1`, `regeln: ja/nein` |
| `grenzwertsatz` | Zentraler Grenzwertsatz | Mittelwerte vieler Stichproben aus wählbarer Verteilung | `verteilung: gleich\|exponential\|zweigipflig`, `n: 1..50 = 5` |
| `konfidenz` | Konfidenzintervalle | viele Stichproben, Anteil der Intervalle mit wahrem Wert | `niveau: 80\|90\|95\|99` (Auswahl, Start 95), `n: 5..200 = 25`, `rate: 1..300 = 8` |
| `hypothesentest` | Hypothesentest | Binomialtest, Ablehnungsbereich, Fehler 1. und 2. Art | `seite: rechts\|links\|zweiseitig`, `n: 10..200 = 50`, `p0: 0.05..0.95 = 0.5`, `p1: 0.05..0.95 = 0.65`, `alpha: 0.01..0.2 = 0.05` |
| `regression` | Regression und Korrelation | Punkte ziehen und setzen, Ausgleichsgerade, Residuenquadrate | `daten: positiv\|negativ\|ohne\|ausreisser`, `quadrate: ja/nein`, `punkte: ""` |
| `bayes` | Bayes-Schätzung | Vorwissen Beta(a, b), Daten, Ergebnis | `a: 1..20 = 2`, `b: 1..20 = 2`, `treffer: 0..50 = 7`, `nieten: 0..50 = 3` |
| `irrfahrt` | Irrfahrt | Zufallswege in 1D und 2D, Streuung wächst mit √t | `art: linie\|ebene`, `wege: 1..60 = 12` |

## Diskrete Mathematik

| ID | Titel | Zeigt | Parameter |
| --- | --- | --- | --- |
| `wahrheitstafel` | Aussagenlogik | Wahrheitstafel mit Zwischenspalten, Tautologie, Äquivalenz zweier Formeln | `formel: "(A -> B) & A -> B"`, `zweite: ""` (Zeichen: `!`, `&`, `\|`, `->`, `<->`, `^`) |
| `venn` | Mengen | Venn-Diagramm mit 2 oder 3 Mengen, Mengenausdruck färbt Gebiete | `ausdruck: "A & B"` (`&` Schnitt, `\|` Vereinigung, `\` Differenz, `!` Komplement), `mengen: 2\|3` |
| `graph` | Graphen | Knoten und Kanten setzen; Breiten- und Tiefensuche, Dijkstra, Spannbaum, Eulerweg, Färbung, Schritt für Schritt | `verfahren: bfs\|dfs\|dijkstra\|spannbaum\|euler\|faerbung`, `beispiel: netz\|haus\|petersen\|frei`, `schritt` (Bühne), `start: 1..15 = 1`, `kanten: ""` |
| `sortieren` | Sortieren und Aufwand | Einfügen, Verschmelzen, Quicksort; Vergleiche gegen n² und n log n | `verfahren: einfuegen\|verschmelzen\|quicksort`, `n: 5..100 = 30`, `anfang: zufall\|sortiert\|umgekehrt`, `takt: 3..2000 = 40` |
| `modulo` | Rechnen im Kreis | Restklassen auf der Uhr, Multiplikation als Sehnen | `m: 2..200 = 12`, `k: 0..20 = 2`, `ansicht: addition\|multiplikation`, `start: 0..199 = 7` |
| `euklid` | Euklidischer Algorithmus | Rechteck mit Quadraten auslegen, ggT | `a: 1..200 = 48`, `b: 1..200 = 18` |
| `fibonacci` | Fibonacci und Goldener Schnitt | Quadrate, Spirale, Quotienten | `n: 2..16 = 9`, `ansicht: spirale\|quotienten\|sonnenblume`, `winkel: 130..145 = 137.508` (Sonnenblume) |

## Numerische Mathematik

| ID | Titel | Zeigt | Parameter |
| --- | --- | --- | --- |
| `nullstellen` | Nullstellenverfahren | Newton, Bisektion, Sekanten; Fehler je Schritt | `f: "x^2-2"`, `verfahren: newton\|bisektion\|sekanten`, `start: -5..5 = 2.5`, `zweiter: -5..5 = 0.5`, `n: 0..12 = 3` |
| `interpolation` | Interpolation | Polynom und Spline durch ziehbare Stützstellen, Runge-Phänomen | `f: "1/(1+x^2)"`, `n: 2..15 = 7`, `stellen: gleich\|tschebyscheff`, `spline: nein/ja`, `zug: ""` |
| `dgl` | Differentialgleichungen | Richtungsfeld y′ = f(x, y), Klick setzt Anfangswert, Vergleich der Verfahren | `f: "x-y"`, `x0: -5..5 = -2`, `y0: -5..5 = 1`, `h: 0.05..1.5 = 0.5`, `euler: ja/nein`, `heun: nein/ja`, `rk4: ja/nein` |
| `dgl-system` | Systeme und Phasenporträt | x′ = ax + by, y′ = cx + dy, Pendel, Räuber und Beute | `modell: linear\|pendel\|raeuber`, `a,b,c,d: -3..3 = 0,1,-1,-0.3`, `x0: -5..5 = 3`, `y0: -5..5 = 0`, `reibung: 0..1 = 0.2` |
| `waerme` | Wärme und Wellen | 1D-Wärmeleitungs- und Wellengleichung | `gleichung: waerme\|welle`, `anfang: stufe\|spitze\|sinus`, `k: 0.1..3 = 1` |
| `konditionierung` | Fehler im Computer | Rundung, Auslöschung, schlecht gestellte Systeme | `beispiel: ausloeschung\|ableitung\|gleichungssystem`, `stellen: 3..15 = 6`, `stelle: 0..14 = 3` |
| `optimierung` | Optimierung | Gradientenabstieg auf Höhenlinien, mit Schrittweite und Trägheit | `f: "x^2+4y^2"`, `x0: -4..4 = 3`, `y0: -4..4 = 2`, `rate: 0.01..1 = 0.1` (log), `traegheit: 0..0.95 = 0` |
| `lineare-optimierung` | Lineare Optimierung | Zielfunktion über Vieleck schieben | `cx: -5..5 = 3`, `cy: -5..5 = 2`, `r1: 2..20 = 8`, `r2: 2..20 = 12`, `z: -100..200 = 8` |

## Universität und Vertiefung

| ID | Titel | Zeigt | Parameter |
| --- | --- | --- | --- |
| `gruppen` | Gruppen | Verknüpfungstafel, Untergruppen, Nebenklassen, Symmetrien des Vielecks | `gruppe: zyklisch\|dieder\|klein`, `n: 2..8 = 4`, `faerbe: elemente\|nebenklassen`, `untergruppe: 1..19 = 2`, `links: 0..15 = 1`, `rechts: 0..15 = 2` |
| `metriken` | Metriken | Einheitskreise der p-Normen, Abstand zweier Punkte | `p: 0.5..10 = 2`, `zeige: kreise\|abstand`, `ax: -5..5 = -2`, `ay: -4..4 = -1`, `bx: -5..5 = 2`, `by: -4..4 = 2` |
| `topologie` | Flächen | Kugel, Torus, Möbiusband, Kleinsche Flasche; Euler-Charakteristik | `flaeche: kugel\|torus\|doppeltorus\|moebius\|klein`, `netz: ja/nein`, `t: 0..1 = 1` (vom Rechteck zur Fläche, Torus und Möbiusband) |
| `kugeldreieck` | Geometrie auf der Kugel | Dreieck aus Großkreisen, Winkelsumme, Krümmung | `a: 10..170 = 90`, `b: 10..170 = 90`, `c: 10..170 = 90` (Seiten b, c und Winkel; `a` Winkel am Nordpol, `b`, `c` Seitenlängen in Grad) |
| `komplexe-abbildung` | Komplexe Abbildungen | Gitter unter w = f(z), Winkeltreue | `f: quadrat\|kehrwert\|exp\|joukowski\|moebius`, `t: 0..1 = 1`, `x: -2..2 = 1`, `y: -2..2 = 0.5` |
| `fraktal` | Fraktale | Mandelbrot- und Julia-Mengen, Zoom durch Klick | `art: mandelbrot\|julia`, `cre: -1.5..1.5 = -0.7`, `cim: -1.5..1.5 = 0.27`, `iterationen: 50..1000 = 200`, `mx: -2.5..2.5 = -0.6`, `my: -2..2 = 0`, `zoom: 1..1000000000000 = 1` |
| `elliptische-kurve` | Elliptische Kurven | Addition von Punkten auf y² = x³ + ax + b | `a: -5..5 = -2`, `b: -5..5 = 2`, `x1: -3..5 = -1`, `x2: -3..5 = 0`, `unten1: nein/ja`, `unten2: nein/ja` |
| `brachistochrone` | Schnellste Bahn | Kugelrennen auf Gerade, Kreisbogen, Parabel, Zykloide | `breite: 1..6 = 4`, `hoehe: 1..4 = 2` |
| `spieltheorie` | Spiele | Auszahlungsmatrix 2×2, beste Antworten, Nash-Gleichgewichte | `spiel: gefangene\|feigling\|abstimmung\|elfmeter`, `x: 0..1 = 0.5` (Zeilenspieler mischt), `y: 0..1 = 0.5` |
| `entropie` | Information und Entropie | Entropie einer Quelle, Huffman-Baum | `p1,p2,p3,p4: 1..20 = 8,4,2,2` (Gewichte), `ansicht: verteilung\|huffman` |
