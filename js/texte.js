/* Digle – alle sichtbaren Texte, Deutsch und Englisch. T('schluessel', {werte}) */
(function (D) {
  'use strict';
  const TEXTE = {
    meissel: ['Meissel und Hammer', 'Chisel and hammer'], hammer: ['Abklopfen', 'Tap'], schaber: ['Schaber', 'Scraper'], nadel: ['Nadel', 'Needle'], balg: ['Blasebalg', 'Air blower'], pinsel: ['Pinsel', 'Brush'], hand: ['Bergen', 'Lift out'],
    vitrine: ['Vitrine', 'Display case'], menue: ['Menü', 'Menu'], tonAus: ['Ton ausschalten', 'Mute'], tonAn: ['Ton einschalten', 'Unmute'],
    lampe: ['Lampe bewegen', 'Move the lamp'], schlagen: ['Schlagen', 'Strike'], winkel: ['Winkel', 'Angle'], schliessen: ['Schliessen', 'Close'],
    werkzeuge: ['Werkzeuge', 'Tools'],
    h_meissel: ['Halten holt aus. Solange der Ring grün ist, nimmt kein Fund Schaden.', 'Hold to swing. While the ring is green, no find takes damage.'],
    h_hammer: ['Abklopfen: Klingt es dumpf, liegt ein Fund darunter.', 'Tap: a dull sound means there is a find below.'],
    h_schaber: ['Schaber: trägt Gips flächig ab und verletzt keinen Fund.', 'Scraper: takes off plaster in layers and never harms a find.'],
    h_nadel: ['Nadel: löst Gips direkt am Fund, ohne ihn zu verletzen.', 'Needle: frees plaster right next to a find without harming it.'],
    h_balg: ['Blasebalg: pustet Staub und Loses weg.', 'Air blower: puffs away dust and loose bits.'],
    h_pinsel: ['Pinsel: kehrt Staub und löst die letzte Schicht.', 'Brush: sweeps dust and loosens the last layer.'],
    h_hand: ['Bergen: auf dem Fund halten. Knarrt er, lass los.', 'Lift out: hold on the find. If it creaks, let go.'],

    kamm: ['Kammmuschel', 'Scallop'], herz: ['Herzmuschel', 'Cockle'], turban: ['Turbanschnecke', 'Turban snail'], turm: ['Turmschnecke', 'Tower snail'], kauri: ['Kaurischnecke', 'Cowrie'],
    z97: ['makellos', 'flawless'], z90: ['sehr gut erhalten', 'very well preserved'], z75: ['gut erhalten', 'well preserved'], z50: ['beschädigt', 'damaged'], z30: ['stark beschädigt', 'badly damaged'], z0: ['zerbrochen', 'broken'],

    ohneSchaden: ['Ohne Schaden geborgen', 'Lifted out unharmed'],
    ursacheVoll: ['Voller Schlag, {d} mm daneben', 'Full blow, {d} mm away'], ursacheVollAuf: ['Voller Schlag direkt darauf', 'Full blow straight on it'],
    ursacheLeicht: ['Kräftiger Schlag, {d} mm daneben', 'Firm blow, {d} mm away'], ursacheLeichtAuf: ['Kräftiger Schlag direkt darauf', 'Firm blow straight on it'],
    ursacheZug: ['Zu früh gezogen', 'Pulled out too early'],
    neueArt: ['Neue Art, {a} von {v}', 'New species, {a} of {v}'], bestwert: ['Neuer Bestwert, vorher {z}', 'New personal best, was {z}'], proz: ['{z}\u00a0%', '{z}%'], vollzaehlig: ['Neue Art, {v} von {v}. Deine Sammlung ist vollständig!', 'New species, {v} of {v}. Your collection is complete!'], weitere: ['Weitere Treffer', 'Other hits'],
    entdeckt: ['Ein Fund kommt zum Vorschein', 'A find is emerging'], serie: ['{n} Tage in Folge', '{n} days in a row'], serie1: ['Erster Tag deiner Serie', 'First day of your streak'], serieHalten: ['{n} Tage in Folge. Heute geht es weiter.', '{n} days in a row. Keep it going today.'],
    sammlung: ['Gefundene Arten', 'Species found'],

    ergebnis: ['Block\u00a0{n} ist leer', 'Block\u00a0{n} is empty'], ergebnisErster: ['Dein erster Block', 'Your first block'], ergebnisTag: ['Tagesblock\u00a0{n}', 'Daily block\u00a0{n}'],
    ergebnisAuf: ['Block aufgegeben', 'Block abandoned'], schlaege: ['{n} Schläge', '{n} blows'], schlag1: ['1 Schlag', '1 blow'], nichtGeborgen: ['Nicht geborgen', 'Not recovered'],
    naechster: ['Nächster Block', 'Next block'], teilen: ['Ergebnis teilen', 'Share result'], kopiert: ['Ergebnis kopiert', 'Result copied'], kopierenGingNicht: ['Kopieren ging nicht. Hier ist der Text:', 'Copying failed. Here is the text:'],

    waehle: ['Welchen Block nimmst du?', 'Which block will you take?'], masse: ['Gips mit Sand, 12 × 9 × 4 cm', 'Plaster with sand, 12 × 9 × 4 cm'], dreiFunde: ['Drei Funde', 'Three finds'],
    gerippt: ['Darin steckt etwas Geripptes', 'Something ribbed is inside'], gewunden: ['Darin steckt etwas Gewundenes', 'Something coiled is inside'], glatt: ['Darin steckt etwas Glattes', 'Something smooth is inside'],
    blockN: ['Block\u00a0{n}', 'Block\u00a0{n}'], blockNb: ['Block\u00a0{n}, andere Schachtel', 'Block\u00a0{n}, other box'], tagN: ['Tagesblock\u00a0{n}', 'Daily block\u00a0{n}'], tagInfo: ['Heute für alle gleich', 'The same for everyone today'],
    tagFertig: ['Heute schon geöffnet: {z}', 'Already opened today: {z}'], tagMorgen: ['Der nächste kommt um Mitternacht', 'The next one arrives at midnight'], weiter: ['Weitergraben', 'Keep digging'],

    vitrineLeer: ['Noch leer. Was du birgst, kommt hierher.', 'Still empty. Whatever you recover ends up here.'], fehlt: ['Noch nicht gefunden', 'Not found yet'],
    vonErster: ['aus deinem ersten Block', 'from your first block'], vonBlock: ['aus Block\u00a0{n}', 'from block\u00a0{n}'], vonTag: ['aus Tagesblock\u00a0{n}', 'from daily block\u00a0{n}'],
    gefundenAm: ['Geborgen am {d}', 'Recovered on {d}'], stueck: ['{i} von {n}', '{i} of {n}'], vorige: ['Vorheriges Stück', 'Previous piece'], naechstes: ['Nächstes Stück', 'Next piece'], zurTafel: ['Zurück zur Vitrine', 'Back to the case'],
    nachweis: ['{a} von {v} Arten, bestes Stück {b}', '{a} of {v} species, best piece {b}'], nachweisZiel: ['Dein Ziel: alle fünf Arten, eine davon mit mindestens 90\u00a0%.', 'Your goal: all five species, one of them at 90% or better.'],
    nachweisDa: ['Ziel erreicht. Ab jetzt zählt jedes Prozent.', 'Goal reached. From now on, every percent counts.'], zumTisch: ['Zum Tisch', 'To the table'],

    laut: ['Lautstärke', 'Volume'], musik: ['Leise Musik', 'Quiet music'], kraftOpt: ['Schlagkraft', 'Striking force'], kraftHalten: ['Halten zum Ausholen', 'Hold to swing'], kraftFest: ['Ein Klick, feste Kraft', 'One click, fixed force'], kraftWert: ['Feste Kraft', 'Fixed force'],
    guete: ['Bildqualität', 'Image quality'], gueteAuto: ['Automatisch', 'Automatic'], gueteHoch: ['Hoch', 'High'], gueteTief: ['Sparsam', 'Low'], ruhig: ['Kein Wackeln der Kamera', 'No camera shake'], sprache: ['Sprache', 'Language'],
    aufgeben: ['Diesen Block aufgeben', 'Abandon this block'], aufgebenFrage: ['Was noch im Block steckt, ist dann verloren.', 'Anything still inside will be lost.'], aufgebenJa: ['Block aufgeben', 'Abandon block'], weitergraben: ['Weitergraben', 'Keep digging'],
    neuerBlock: ['Block wählen', 'Choose a block'], steuerung: ['Steuerung', 'Controls'], loeschen: ['Sammlung löschen', 'Delete collection'], loeschenFrage: ['Alle Funde, Tagesergebnisse und Einstellungen werden von diesem Gerät gelöscht. Das lässt sich nicht rückgängig machen.', 'All finds, daily results and settings will be deleted from this device. This cannot be undone.'], loeschenJa: ['Alles löschen', 'Delete everything'], abbrechen: ['Abbrechen', 'Cancel'],
    mehr: ['Mehr Spiele auf playle.io', 'More games on playle.io'],

    sMaus: ['Mit der Maus', 'With a mouse'], sFinger: ['Mit dem Finger', 'With a finger'],
    s1: ['Meissel', 'Chisel'], s1m: ['Halten holt aus, Loslassen schlägt. Solange der Ring grün ist, nimmt kein Fund Schaden.', 'Hold to swing, release to strike. While the ring is green, no find takes damage.'], s1f: ['Ziehen setzt an, die Schlagtaste schlägt. Solange ihr Ring grün ist, nimmt kein Fund Schaden.', 'Drag to place it, the strike button hits. While its ring is green, no find takes damage.'],
    s2: ['Winkel', 'Angle'], s2m: ['Mausrad', 'Mouse wheel'], s2f: ['Regler am linken Rand', 'Slider on the left edge'],
    s3: ['Schaber, Nadel, Pinsel', 'Scraper, needle, brush'], s3m: ['Gedrückt ziehen. Sie verletzen keinen Fund.', 'Press and drag. They never harm a find.'], s3f: ['Ziehen. Sie verletzen keinen Fund.', 'Drag. They never harm a find.'],
    s7: ['Blasebalg', 'Air blower'], s7m: ['Klicken pustet Staub und Loses weg, halten pustet weiter', 'Click to puff away dust and loose bits, hold to keep going'], s7f: ['Tippen pustet Staub und Loses weg, halten pustet weiter', 'Tap to puff away dust and loose bits, hold to keep going'],
    s4: ['Bergen', 'Lift out'], s4m: ['Auf dem Fund halten. Wackelt er frei, kommt er heil heraus. Knarrt er, lass los.', 'Hold on the find. If it wobbles freely, it comes out whole. If it creaks, let go.'], s4f: ['Auf dem Fund halten. Knarrt er, lass los.', 'Hold on the find. If it creaks, let go.'],
    s5: ['Block drehen', 'Turn the block'], s5m: ['Rechte Taste ziehen, Strg und Mausrad zum Heranholen', 'Drag with the right button, Ctrl and wheel to zoom'], s5f: ['Zwei Finger', 'Two fingers'],
    s6: ['Tasten', 'Keys'], s6m: ['1 bis 7 Werkzeug, Leertaste schlägt, Pfeile drehen', '1 to 7 for tools, space strikes, arrows turn'],

    zeigen: ['Weiter mit einem Klick', 'Click to continue'], ladeFehler: ['Digle braucht WebGL 2. Dieser Browser oder diese Grafikkarte bietet das nicht an. Mit einem aktuellen Firefox, Chrome, Edge oder Safari klappt es.', 'Digle needs WebGL 2, which this browser or graphics card does not offer. A current Firefox, Chrome, Edge or Safari will work.'],
    gipsblock: ['Gipsblock', 'Plaster block'], leereStelle: ['leer', 'empty']
  };
  let s = 0;
  D.T = (k, w) => { const t = TEXTE[k]; if (!t) return k; return t[s].replace(/\{(\w+)\}/g, (_, n) => (w && w[n] !== undefined ? w[n] : '')); };
  D.sprache = (neu) => { if (neu) s = neu === 'en' ? 1 : 0; return s ? 'en' : 'de'; };
  D.TEXTE = TEXTE;
  D.zustandWort = (z) => D.T(z >= 0.97 ? 'z97' : z >= 0.9 ? 'z90' : z >= 0.75 ? 'z75' : z >= 0.5 ? 'z50' : z >= 0.3 ? 'z30' : 'z0');
  // Prozent werden abgerundet, damit „90 %“ auch wirklich 90 % heisst.
  D.prozent = (z) => Math.floor(z * 100 + 1e-6);
  D.P = (z) => D.T('proz', { z: D.prozent(z) });
  D.ursache = (e) => {
    if (e.wkz === 'zug') return D.T('ursacheZug');
    const n = e.wkz === 'voll' ? 'ursacheVoll' : 'ursacheLeicht';
    return e.d < 1.3 ? D.T(n + 'Auf') : D.T(n, { d: Math.round(e.d) });
  };
  // Der schlimmste Schaden eines Funds
  D.hauptursache = (l) => { const s = l.filter((e) => e.t !== 'abbruch').sort((a, b) => b.s - a.s)[0]; return s ? D.ursache(s) : D.T('ohneSchaden'); };
})(globalThis.Digle = globalThis.Digle || {});
