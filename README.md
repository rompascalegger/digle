# Digle – Jeder Schlag zählt

Grabungsspiel nach dem Konzept «Fossile», mit drei Orten, einer Werkstatt und einem Juwelier. Es gibt keinen Treffer nach
Tabelle: Gips, Sand und Fels sind ein Raster aus Millimeterzellen, jeder Schlag bricht echtes Material weg, und was zu nah
am Fund landet, hinterlässt Kratzer, Risse und Bruchkanten, die für immer zu sehen sind.

- **Gipsblock** auf dem Küchentisch: drei Muscheln oder Schnecken, dazu der Tagesblock, der für alle gleich ist.
- **Strand** mit Sandbucht, Felsbucht und Lagune: Muscheln liegen im Sandhang vor der Brandung. Sand ist weich, rutscht nach
  und wird mit Schaufel, Harke, Kelle und Pinsel abgetragen. 35 Arten, darunter die fünf vom Tisch.
- **Berg** mit zehn Adern: 109 Edelsteine, Halbedelsteine, Erze und organische Schmucksteine, vom Malachit bis zum
  Rohdiamanten im Kimberlit. Beim Abbauen fällt je nach Ader ein anderes Erz an. Es wird gewogen, liefert Metall für
  Fassungen, und nach 300 g folgt eine reiche Ader mit einem sicher neuen Mineral.
- **Werkstatt**: Klare Rohsteine bekommen einen von zehn Facettenschliffen, undurchsichtige einen glatten Schliff. Lage im
  Rohstein, Winkel, Schleifen und Polieren bestimmen Gewicht und Brillanz. Geschliffen wird Facette um Facette unter
  Wasser: Stein gedrückt halten und loslassen, sobald seine Kanten grün leuchten. Danach fasst man ihn als Ring oder Anhänger.
- **Juwelier**: kauft Rohsteine, geschliffene Steine und Schmuck, verkauft Metall und Aderkarten. Jeden Tag sucht er etwas
  anderes und zahlt dafür die Hälfte mehr.

Reines HTML, CSS und JavaScript mit WebGL 2. Kein Build, keine Abhängigkeiten. Muscheln, Mineralien, Schliffe, Landschaft,
Werkzeuge und Klänge werden berechnet. Die einzige Bilddatei im Spiel, `bilder/arten.webp`, zeigt dieselben Körper klein für
Listen und Karten. Spielstand nur lokal im Browser.

**Spielen:** `index.html` doppelklicken, oder

```powershell
python tools/serve.py 8170
```

und http://localhost:8170 öffnen. Der Server verbietet das Zwischenspeichern, geänderte Dateien sind also sofort da.

## Steuerung

| | Maus und Tasten | Finger |
|---|---|---|
| Schlagen und Schaufeln | halten holt aus, loslassen schlägt. Solange der Ring grün ist, nimmt kein Fund Schaden | ziehen setzt an, rote Taste schlägt, ihr Ring zeigt die Kraft |
| Winkel des Werkzeugs | Mausrad | Regler links |
| Schaber, Nadel, Harke, Kelle, Pinsel | gedrückt ziehen | ziehen |
| Blasebalg | klicken, halten pustet weiter | tippen, halten pustet weiter |
| Werkzeug | Zifferntasten, die Zahl steht am Knopf | Leiste unten |
| Blick drehen | rechte Taste ziehen oder Pfeile, Strg und Mausrad zum Heranholen | zwei Finger |
| Ort, Werkstatt, Juwelier, Sammlung | Knöpfe oben rechts | gleich |
| Lampe, draussen die Sonne | Regler unten links. Flaches Licht zeigt Beulen und Risse über einem Fund | gleich |

Werkzeuge am Tisch und am Berg: Meissel, Spitzhacke, Abklopfen, Schaber (nur am Tisch), Nadel, Blasebalg, Pinsel, Bergen.
Am Strand: Schaufel, Suchstab, Harke, Kelle, Blasebalg, Pinsel, Bergen.

## Veröffentlichen

Das Spiel liegt auf https://digle.playle.io (Metanet, Plesk). **Ein Push auf `main` ist sofort live**, es gibt keinen
Zwischenschritt. Ausgeliefert werden nur statische Dateien, der Server braucht weder Node noch PHP.

Nach Änderungen an JS oder CSS in `index.html` die Zahl hinter `?v=` überall erhöhen, sonst sehen Rückkehrende die alten
Dateien aus dem Cache. Dasselbe gilt für `arten.webp?v=` in `css/stil.css`.

## Dateien

- `js/katalog.js` – alle Mineralien, Adern, Muschelarten und Buchten mit Namen, Farben, Härte, Brechzahl und Seltenheit
- `js/regeln.js` – Zahlen und Formeln: Abtrag, Schaden, Inhalt von Blöcken, Wänden und Buchten, Tagesblock, Serie
- `js/muscheln.js`, `js/meer.js` – die fünf Arten vom Tisch und die dreissig vom Strand als berechnete Körper
- `js/steine.js` – Rohsteine und glatt geschliffene Steine, mit ihrem Werkstoff für den Shader
- `js/schliff.js` – Facettenschliffe als Ebenen, Einpassen in den Rohstein, Karat, beste Winkel, Brillanz
- `js/schmuck.js` – Ringe und Anhänger
- `js/berg.js`, `js/strand.js` – Gelände, Pflanzen, Steine und Farben draussen, am Strand auch das Wasser
- `js/block.js` – Gips, Fels oder Sand mit Härte je Zelle: Schlag, Erzwaage, schonende Werkzeuge, nachrutschender Sand, lose Brocken, freier Anteil, Bergen, Speichern
- `js/netz.js` – Oberfläche aus dem Raster (Surface Nets), rechnet im Worker und zur Not ohne
- `js/formen.js` – Werkzeuge, Tisch, Schrank, Schleifscheibe
- `js/bild.js` – Renderer: Licht, Schatten, Tiefenschärfe, Schäden, Gestein, Sand, Meer, Kristalle, matte und polierte Facetten, Lichtwege im geschliffenen Stein, Lichthof und Sternstrahlen
- `js/ton.js` – alle Klänge per WebAudio
- `js/spiel.js` – Ablauf an den drei Orten, Kamera, Werkzeugführung, Enthüllung
- `js/werkstatt.js`, `js/pult.js` – Schleifen und Fassen, dazu die Bedienung
- `js/funkeln.js` – Lichtflecken auf dem Tisch: verfolgt Lampenstrahlen durch den geschliffenen Stein, je Farbe gebrochen
- `js/juwelier.js` – Preise, Tageswunsch, Theke
- `js/vitrine.js`, `js/stand.js`, `js/texte.js` (Deutsch und Englisch), `js/app.js` (Oberfläche und Eingaben)
- `js/bilder.js`, `bilder/arten.webp` – Reihenfolge und Blatt der kleinen Bilder, gemacht mit `tools/bilder.js`

Neue Art aufnehmen: in `katalog.js` eintragen, bei Muscheln den Körper in `meer.js` bauen, danach mit `tools/bilder.js` das
Bilderblatt neu machen. Die Tests melden, wenn etwas davon fehlt.

## Tests

`tests/test.js` prüft Formeln, alle 144 Körper, Schliffe, die Werkstatt, Preise, Block, Fels und Sand, und an jedem Ort spielen drei
Probespieler (grob, normal, vorsichtig). Lange Durchläufe verteilen sich auf mehrere Kerne. Mit Node:

```powershell
node tests/test.js
```

Ohne Node geht es auch mit dem Programm von VS Code:

```powershell
$env:ELECTRON_RUN_AS_NODE = '1'; & "$env:LOCALAPPDATA\Programs\Microsoft VS Code\Code.exe" tests/test.js | Out-Host; Remove-Item Env:ELECTRON_RUN_AS_NODE
```

Einzelne Gruppen: `regeln`, `muscheln`, `steine`, `schliff`, `werkstatt`, `laden`, `block`, `schonend`, `spiel`, `berg`, `hang`,
`hiebe`, `abbau`, `strand` oder `graben` anhängen.

Im Browser: `?dev=1` legt `window.digle` offen. Danach in der Konsole `await import('/tools/probe.js')`, dann spielt
`await probe.fund(0)` einen Fund frei, und `await probe.pixel()` sucht ungültige Bildpunkte. `tools/schau.js` zeigt viele
Steine oder Muscheln nebeneinander. Das spielt im echten Spielstand. Zum Testen darum http://127.0.0.1:8170 öffnen: Diese
Adresse hat einen eigenen Speicher.

## Stand

Gebaut ist **Stufe 1** des Konzepts, der Gipsblock auf dem Küchentisch. Strand, Berg, Werkstatt und Juwelier kommen im
Konzept nicht vor oder sind dort anders gedacht. Noch nicht gebaut sind Testgrube, Wasser am Gips, Lager, Museum, Fossilien
und alles Weitere ab Stufe 2.

Abweichungen vom Konzept und eigene Setzungen:

- Eigener Renderer statt Three.js und TypeScript. So bleibt es bei statischen Dateien ohne Build.
- Funde halten mehr aus. Bis gut ein Drittel der vollen Kraft (`D.schonKraft`) schadet ein Schlag keiner Art, auch nicht
  direkt darauf. Stärkere Schläge geben Kratzer und Risse, Stücke brechen erst ab einem Viertel Verlust ab.
- Schaber, Nadel, Harke, Kelle, Pinsel und Blasebalg verletzen nie einen Fund.
- Zustand der Funde bei den Probespielern, grob, normal und vorsichtig: Gipsblock 56, 69 und 100 %, Strand 71, 91 und
  99 %, Berg 68, 94 und 99 %.
- Härte: Deckgestein 1,6, Ader 0,8, Kluftlehm 0,4, trockener Sand 0,7, nasser Sand 1 (`WERTE`).
- In rund 60 % der Wände und Buchten steckt sicher eine Art, die noch fehlt. Im Kimberlit liegt ein Rohdiamant, bis der
  erste gefunden ist.
- Preise folgen Seltenheit, Gewicht und Schliff, nicht echten Marktpreisen. Verkaufte Arten bleiben entdeckt.

Offen: Test auf echten Handys und schwachen Laptops, und der Versuch mit acht Personen aus dem Konzept.
