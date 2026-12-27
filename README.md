# Digle – Jeder Schlag zählt

Grabungsspiel nach dem Konzept «Fossile». In einem Gipsblock stecken drei Muscheln oder Schnecken. Du legst sie mit
Meissel, Hammer und Pinsel frei und hebst sie von Hand heraus. Es gibt keinen Treffer nach Tabelle: Der Gips ist ein
Raster aus Millimeterzellen, jeder Schlag bricht echtes Material weg, und was zu nah am Fund landet, hinterlässt Kratzer,
Risse und Bruchkanten, die für immer in der Vitrine zu sehen sind.

Reines HTML, CSS und JavaScript mit WebGL 2. Kein Build, keine Abhängigkeiten, keine Bilddateien im Spiel: Muscheln,
Werkzeuge, Oberflächen und Klänge werden berechnet. Spielstand nur lokal im Browser.

**Spielen:** `index.html` doppelklicken, oder

```powershell
python tools/serve.py 8170
```

und http://localhost:8170 öffnen. Der Server verbietet das Zwischenspeichern, geänderte Dateien sind also sofort da.

## Steuerung

| | Maus und Tasten | Finger |
|---|---|---|
| Schlagen | halten holt aus, loslassen schlägt. Solange der Ring grün ist, nimmt kein Fund Schaden | ziehen setzt an, rote Taste schlägt, ihr Ring zeigt die Kraft |
| Winkel des Meissels | Mausrad | Regler links |
| Schaber, Nadel, Pinsel | gedrückt ziehen | ziehen |
| Blasebalg | klicken, halten pustet weiter | tippen, halten pustet weiter |
| Werkzeug | `1` Meissel, `2` Abklopfen, `3` Schaber, `4` Nadel, `5` Blasebalg, `6` Pinsel, `7` Bergen | Leiste unten |
| Block drehen | rechte Taste ziehen oder Pfeile, Strg und Mausrad zum Heranholen | zwei Finger |
| Lampe | Regler unten links. Flaches Licht zeigt Beulen und Risse über einem Fund | gleich |

## Veröffentlichen

Das Spiel liegt auf https://digle.playle.io (Metanet, Plesk). **Ein Push auf `main` ist sofort live**, es gibt keinen
Zwischenschritt. Ausgeliefert werden nur statische Dateien, der Server braucht weder Node noch PHP.

Nach Änderungen an JS oder CSS in `index.html` die Zahl hinter `?v=` überall erhöhen, sonst sehen Rückkehrende die alten
Dateien aus dem Cache.

## Dateien

- `js/regeln.js` – alle Zahlen und Formeln: Abtrag, Schaden, Arten, Inhalt der Blöcke, Tagesblock, Serie
- `js/muscheln.js` – die fünf Arten als berechnete Körper
- `js/block.js` – der Gips: Schlag, schonende Werkzeuge, Blasebalg, lose Brocken, freier Anteil, Bergen, Speichern
- `js/netz.js` – Oberfläche aus dem Raster (Surface Nets), rechnet im Worker und zur Not ohne
- `js/formen.js` – Werkzeuge, Tisch, Schrank
- `js/bild.js` – Renderer: Licht, Schatten, Staub, Tiefenschärfe, Schäden auf der Schale
- `js/ton.js` – alle Klänge per WebAudio
- `js/spiel.js` – Ablauf am Tisch, Kamera, Werkzeugführung, Enthüllung
- `js/vitrine.js`, `js/stand.js`, `js/texte.js` (Deutsch und Englisch), `js/app.js` (Oberfläche und Eingaben)

## Tests

`tests/test.js` prüft Formeln, Muscheln, Block und drei Probespieler (grob, normal, vorsichtig). Mit Node:

```powershell
node tests/test.js
```

Ohne Node geht es auch mit dem Programm von VS Code:

```powershell
$env:ELECTRON_RUN_AS_NODE = '1'; & "$env:LOCALAPPDATA\Programs\Microsoft VS Code\Code.exe" tests/test.js | Out-Host; Remove-Item Env:ELECTRON_RUN_AS_NODE
```

Einzelne Gruppen: `regeln`, `muscheln`, `block`, `schonend` oder `spiel` anhängen.

Im Browser: `?dev=1` legt `window.digle` offen. Danach in der Konsole `await import('/tools/probe.js')`, dann spielt
`await probe.fund(0)` einen Fund frei, und `await probe.pixel()` sucht ungültige Bildpunkte. Das spielt im echten Spielstand.
Zum Testen darum http://127.0.0.1:8170 öffnen: Diese Adresse hat einen eigenen Speicher.

## Stand

Gebaut ist **Stufe 1** des Konzepts, der Gipsblock auf dem Küchentisch: fünf Arten, sieben Werkzeuge, Streiflicht,
Vitrine, Blockwahl, Tagesblock mit Serie und Teilen.

Noch nicht gebaut: Testgrube, Wasser, Lager, Geld, Museum, Fossilien und alles Weitere ab Stufe 2. Formeln, die im
Konzept schon feststehen (Aufweichen durch Wasser, Wert eines Funds), sind in `regeln.js` angelegt und getestet, im
Spiel aber noch nicht zu sehen.

Abweichungen vom Konzept:

- Eigener Renderer statt Three.js und TypeScript. So bleibt es bei statischen Dateien ohne Build.
- Funde halten mehr aus. Bis gut ein Drittel der vollen Kraft (`D.schonKraft`) schadet ein Schlag keiner Art, auch nicht
  direkt darauf. Stärkere Schläge geben Kratzer und Risse, Stücke brechen erst ab einem Viertel Verlust ab. Der Gips leitet
  Erschütterung schlechter weiter als Stein (`leitung`). Probespieler: nur volle Kraft 61 %, gemischt 73 %, dosiert 99 %.
- Schaber, Nadel, Pinsel und Blasebalg verletzen nie einen Fund. Allein damit dauert ein Block rund zweieinhalb Minuten
  reine Arbeitszeit, der Meissel trägt gut dreimal so schnell ab wie der Schaber.
- Neu dazu: Lichtband und Klang beim ersten Zipfel eines Funds, Enthüllung mit Zählwerk, Artenreihe, Tagesserie.
  Ein Tag zählt nur, wenn mindestens ein Fund geborgen wurde.

Offen: Test auf echten Handys und schwachen Laptops, und der Versuch mit acht Personen aus dem Konzept.
