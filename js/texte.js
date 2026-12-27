/* Digle – alle sichtbaren Texte, Deutsch und Englisch. T('schluessel', {werte})
   Am Berg gelten zuerst die Einträge mit angehängtem @, am Strand die mit ~ (D.ort). */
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
    ursacheSchaufel: ['Schaufel, {d} mm daneben', 'Shovel, {d} mm away'], ursacheSchaufelAuf: ['Schaufel direkt darauf', 'Shovel straight on it'],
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

    vitrineLeer: ['Noch leer. Was du birgst, kommt hierher.', 'Still empty. Whatever you recover ends up here.'],
    vonErster: ['aus deinem ersten Block', 'from your first block'], vonBlock: ['aus Block\u00a0{n}', 'from block\u00a0{n}'], vonTag: ['aus Tagesblock\u00a0{n}', 'from daily block\u00a0{n}'],
    gefundenAm: ['Geborgen am {d}', 'Recovered on {d}'], stueck: ['{i} von {n}', '{i} of {n}'], vorige: ['Vorheriges Stück', 'Previous piece'], naechstes: ['Nächstes Stück', 'Next piece'], zurTafel: ['Zurück zur Vitrine', 'Back to the case'],
    nachweis: ['{a} von {v} Arten, bestes Stück {b}', '{a} of {v} species, best piece {b}'], zumTisch: ['Zum Tisch', 'To the table'],

    laut: ['Lautstärke', 'Volume'], musik: ['Leise Musik', 'Quiet music'], kraftOpt: ['Schlagkraft', 'Striking force'], kraftHalten: ['Halten zum Ausholen', 'Hold to swing'], kraftFest: ['Ein Klick, feste Kraft', 'One click, fixed force'], kraftWert: ['Feste Kraft', 'Fixed force'],
    guete: ['Bildqualität', 'Image quality'], gueteAuto: ['Automatisch', 'Automatic'], gueteHoch: ['Hoch', 'High'], gueteTief: ['Sparsam', 'Low'], ruhig: ['Kein Wackeln der Kamera', 'No camera shake'], sprache: ['Sprache', 'Language'],
    aufgeben: ['Diesen Block aufgeben', 'Abandon this block'], aufgebenFrage: ['Was noch im Block steckt, ist dann verloren.', 'Anything still inside will be lost.'], aufgebenJa: ['Block aufgeben', 'Abandon block'], weitergraben: ['Weitergraben', 'Keep digging'],
    neuerBlock: ['Block wählen', 'Choose a block'], steuerung: ['Steuerung', 'Controls'], loeschen: ['Sammlung löschen', 'Delete collection'], loeschenFrage: ['Alle Funde, Tagesergebnisse und Einstellungen werden von diesem Gerät gelöscht. Das lässt sich nicht rückgängig machen.', 'All finds, daily results and settings will be deleted from this device. This cannot be undone.'], loeschenJa: ['Alles löschen', 'Delete everything'], abbrechen: ['Abbrechen', 'Cancel'],
    mehr: ['Mehr Spiele auf playle.io', 'More games on playle.io'],

    sMaus: ['Mit der Maus', 'With a mouse'], sFinger: ['Mit dem Finger', 'With a finger'],
    s1: ['Meissel, Spitzhacke', 'Chisel, pick'], s1m: ['Halten holt aus, Loslassen schlägt. Solange der Ring grün ist, nimmt kein Fund Schaden.', 'Hold to swing, release to strike. While the ring is green, no find takes damage.'], s1f: ['Ziehen setzt an, die Schlagtaste schlägt. Solange ihr Ring grün ist, nimmt kein Fund Schaden.', 'Drag to place it, the strike button hits. While its ring is green, no find takes damage.'],
    s2: ['Winkel', 'Angle'], s2m: ['Mausrad', 'Mouse wheel'], s2f: ['Regler am linken Rand', 'Slider on the left edge'],
    s3: ['Schaber, Nadel, Pinsel', 'Scraper, needle, brush'], s3m: ['Gedrückt ziehen. Sie verletzen keinen Fund.', 'Press and drag. They never harm a find.'], s3f: ['Ziehen. Sie verletzen keinen Fund.', 'Drag. They never harm a find.'],
    s7: ['Blasebalg', 'Air blower'], s7m: ['Klicken pustet Staub und Loses weg, halten pustet weiter', 'Click to puff away dust and loose bits, hold to keep going'], s7f: ['Tippen pustet Staub und Loses weg, halten pustet weiter', 'Tap to puff away dust and loose bits, hold to keep going'],
    s4: ['Bergen', 'Lift out'], s4m: ['Auf dem Fund halten. Wackelt er frei, kommt er heil heraus. Knarrt er, lass los.', 'Hold on the find. If it wobbles freely, it comes out whole. If it creaks, let go.'], s4f: ['Auf dem Fund halten. Knarrt er, lass los.', 'Hold on the find. If it creaks, let go.'],
    s5: ['Block drehen', 'Turn the block'], s5m: ['Rechte Taste ziehen, Strg und Mausrad zum Heranholen', 'Drag with the right button, Ctrl and wheel to zoom'], s5f: ['Zwei Finger', 'Two fingers'],
    s6: ['Tasten', 'Keys'], s6m: ['1 bis 8 Werkzeug, Leertaste schlägt, Pfeile drehen', '1 to 8 for tools, space strikes, arrows turn'],

    zeigen: ['Weiter mit einem Klick', 'Click to continue'], ladeFehler: ['Digle braucht WebGL 2. Dieser Browser oder diese Grafikkarte bietet das nicht an. Mit einem aktuellen Firefox, Chrome, Edge oder Safari klappt es.', 'Digle needs WebGL 2, which this browser or graphics card does not offer. A current Firefox, Chrome, Edge or Safari will work.'],
    gipsblock: ['Gipsblock', 'Plaster block'],

    // ---------- Berg ----------
    pickel: ['Spitzhacke', 'Pick'], malachit: ['Malachit', 'Malachite'], azurit: ['Azurit', 'Azurite'], kupfer: ['Gediegenes Kupfer', 'Native copper'], tigerauge: ['Tigerauge', 'Tiger\u2019s eye'], granat: ['Granat', 'Garnet'], pyrit: ['Pyrit', 'Pyrite'],
    amethyst: ['Amethyst', 'Amethyst'], bergkristall: ['Bergkristall', 'Rock crystal'], gold: ['Gold', 'Gold'],
    floez_kupfer: ['Kupferflöz', 'Copper seam'], floez_eisen: ['Eisenflöz', 'Iron seam'], floez_quarz: ['Quarzflöz', 'Quartz seam'],
    orte: ['Ort wechseln', 'Change location'], wohin: ['Wo gräbst du?', 'Where will you dig?'], ort_tisch: ['Gipsblock', 'Plaster block'], ort_strand: ['Strand', 'Beach'], ort_berg: ['Berg', 'Mountain'], zumBerg: ['Auf den Berg', 'Up the mountain'],
    ortInfo_tisch: ['Drei Muscheln, sauber in Gips gegossen', 'Three shells, neatly cast in plaster'], ortInfo_strand: ['Muscheln und Schnecken im nassen Sand', 'Shells and snails in wet sand'], ortInfo_berg: ['Edelsteine, Mineralien und Erz im Fels', 'Gems, minerals and ore in the rock'],
    ortNeu_tisch: ['Block wählen', 'Choose a block'], ortNeu_strand: ['Bucht wählen', 'Choose a cove'], ortNeu_berg: ['Ader wählen', 'Choose a vein'], gefundenVon: ['{a} von {v} gefunden', '{a} of {v} found'], angefangenN: ['Weitergraben: {n}', 'Keep digging: {n}'],
    waehleF: ['Welche Ader baust du ab?', 'Which vein will you mine?'], angefangen: ['Angefangen', 'In progress'],
    erz: ['Erz', 'Ore'], gramm: ['{n}\u00a0g', '{n}\u00a0g'], erzStand: ['{n} von {v}\u00a0g Erz. Dann steckt in der nächsten Wand sicher ein neues Mineral.', '{n} of {v}\u00a0g of ore. Then the next wall is sure to hold a new mineral.'],
    erzAlle: ['Insgesamt {n}\u00a0g Erz abgebaut.', '{n}\u00a0g of ore mined in total.'], reich: ['Reiche Ader: ein neues Mineral ist sicher', 'Rich vein: a new mineral is certain'], reichDa: ['Reiche Ader! In der nächsten Wand steckt sicher ein neues Mineral.', 'Rich vein! The next wall is sure to hold a new mineral.'],
    h_berg: ['Folge der farbigen Ader in den Fels. Darin stecken drei Mineralien, und jeder Schlag bringt Erz.', 'Follow the coloured vein into the rock. It holds three minerals, and every blow yields ore.'],
    h_pickel: ['Spitzhacke: reisst viel auf einmal heraus. Nah an einem Fund lieber den Meissel nehmen.', 'Pick: tears out a lot at once. Close to a find, use the chisel instead.'],
    ergebnisBerg: ['{f}, Wand\u00a0{n}', '{f}, wall\u00a0{n}'], erzWeg: ['{n}\u00a0g {e}, Ader zu {p} abgebaut', '{n}\u00a0g of {e}, {p} of the vein mined'], vonBerg: ['aus Wand\u00a0{n}, {f}', 'from wall\u00a0{n}, {f}'],
    v_muscheln: ['Muscheln', 'Shells'], v_steine: ['Mineralien', 'Minerals'], v_schmuck: ['Schmuck', 'Gems'], vorigerKasten: ['Vorheriger Kasten', 'Previous case'], naechsterKasten: ['Nächster Kasten', 'Next case'], gewicht: ['Gewicht', 'Weight'],
    nachweisB: ['{a} von {v} Mineralien, bestes Stück {b}', '{a} of {v} minerals, best piece {b}'],
    vitrineLeerB: ['Noch leer. Mineralien findest du in den Adern am Berg.', 'Still empty. You will find minerals in the veins on the mountain.'], neuesMineral: ['Neues Mineral, {a} von {v}', 'New mineral, {a} of {v}'], alleMineralien: ['Neues Mineral, {v} von {v}. Deine Sammlung ist vollständig!', 'New mineral, {v} of {v}. Your collection is complete!'],
    ursachePickel: ['Spitzhacke, {d} mm daneben', 'Pick, {d} mm away'], ursachePickelAuf: ['Spitzhacke direkt darauf', 'Pick straight on it'], sammlungB: ['Gefundene Mineralien', 'Minerals found'],

    // ---------- Werkstatt ----------
    werkstatt: ['Werkstatt', 'Workshop'], werkWahl: ['Welchen Rohstein schleifst du?', 'Which rough stone will you cut?'], werkLeer: ['Noch kein Rohstein da. Edelsteine findest du am Berg. Mit dem Übungsstein kannst du das Schleifen gleich ausprobieren.', 'No rough stones yet. You will find gems on the mountain. Try cutting right away with the practice stone.'],
    uebungsstein: ['Übungsstein schleifen', 'Cut a practice stone'], uebungFertig: ['Übungsstein. Am Berg warten die echten.', 'Practice stone. The real ones are waiting on the mountain.'], malN: ['{n} Stück', '{n} pieces'],
    karat: ['{n}\u00a0ct', '{n}\u00a0ct'], ausbeute: ['{p} vom Rohstein', '{p} of the rough'], drehTipp: ['Zieh am Stein und such die beste Lage im Rohstein.', 'Drag the stone to find its best place in the rough.'], schliffform: ['Schliffform', 'Cut'],
    pav: ['Unterteil', 'Pavilion'], kro: ['Oberteil', 'Crown'], brillanz: ['Brillanz', 'Brilliance'], praezision: ['Präzision', 'Precision'], reinheit: ['Reinheit', 'Clarity'], andererStein: ['Anderer Stein', 'Other stone'], besteLage: ['Beste Lage', 'Best fit'], schleifen: ['Schleifen', 'Cut'],
    polieren: ['Polieren', 'Polish'], haltSchleifen: ['Halten zum Schleifen', 'Hold to grind'], haltPolieren: ['Halten zum Polieren', 'Hold to polish'], schleifTipp: ['Halten schleift. Lass los, sobald der Strich im grünen Feld steht. Danach kostet jeder Moment Grösse und Präzision.', 'Hold to grind. Let go as soon as the mark is in the green field. After that, every moment costs size and precision.'],
    genau: ['Genau getroffen', 'Spot on'], fastGenau: ['Etwas zu tief', 'Slightly too deep'], zuTief: ['Zu tief geschliffen', 'Ground too deep'],
    st_unten: ['Hauptfacetten unten', 'Pavilion mains'], st_untenRand: ['Randfacetten unten', 'Lower girdle facets'], st_rand: ['Rundiste', 'Girdle'], st_oben: ['Hauptfacetten oben', 'Crown mains'], st_obenRand: ['Randfacetten oben', 'Upper girdle facets'], st_stern: ['Sternfacetten', 'Star facets'], st_tafel: ['Tafel', 'Table'], st_boden: ['Boden', 'Base'], st_kuppe: ['Kuppel', 'Dome'],
    st_untenN: ['Unterteil, Stufe {n}', 'Pavilion, step {n}'], st_obenN: ['Oberteil, Stufe {n}', 'Crown, step {n}'],
    g95: ['vollendet geschliffen', 'a perfect cut'], g85: ['ausgezeichnet geschliffen', 'an excellent cut'], g70: ['gut geschliffen', 'a good cut'], g50: ['ordentlich geschliffen', 'a fair cut'], g0: ['grob geschliffen', 'a rough cut'],
    fassen: ['Fassen', 'Set in metal'], ring: ['Ring', 'Ring'], anhaenger: ['Anhänger', 'Pendant'], ringAus: ['Ring aus {m}', 'Ring in {m}'], anhaengerAus: ['Anhänger aus {m}', 'Pendant in {m}'], naechsterStein: ['Nächster Stein', 'Next stone'], nichts: ['nichts', 'nothing'],
    keinErz: ['Für eine Fassung brauchst du {n}\u00a0g Erz aus derselben Ader. Dein grösster Vorrat: {e}.', 'A setting takes {n}\u00a0g of ore from the same vein. Your largest stock: {e}.'],
    vitrineLeerS: ['Noch leer. Schleif in der Werkstatt deinen ersten Stein.', 'Still empty. Cut your first stone in the workshop.'], schmuckZahl: ['{n} geschliffene Steine, zusammen {k}', '{n} cut stones, {k} in total'], schmuckZahl1: ['1 geschliffener Stein, {k}', '1 cut stone, {k}'], geschliffenAm: ['Geschliffen am {d}', 'Cut on {d}'],

    // ---------- Juwelier ----------
    juwelier: ['Juwelier', 'Jeweller'], taler: ['{n}\u00a0Taler', '{n}\u00a0coins'], j_alle: ['Alle', 'All'], j_roh: ['Roh', 'Rough'], j_geschliffen: ['Geschliffen', 'Cut'], roh: ['roh', 'rough'], j_leer: ['Davon hast du gerade nichts.', 'You have none of these right now.'],
    j_nichts: ['Der Juwelier kauft Mineralien, Edelsteine und Schmuck. Bring ihm etwas vom Berg.', 'The jeweller buys minerals, gems and jewellery. Bring something from the mountain.'], j_kaufen: ['Beim Juwelier kaufen', 'Buy from the jeweller'],
    j_info: ['Jede Portion Metall reicht für eine Fassung. Mit der Aderkarte steckt in der nächsten Wand sicher ein neues Mineral.', 'Each portion of metal is enough for one setting. With the vein map, the next wall is sure to hold a new mineral.'], aderkarte: ['Aderkarte', 'Vein map'],
    waehleAus: ['Tippe an, was du verkaufen willst', 'Tap what you want to sell'], verkaufe1: ['Für {p} verkaufen', 'Sell for {p}'], verkaufeN: ['{n} Stücke für {p} verkaufen', 'Sell {n} pieces for {p}'], verkaufen: ['Verkaufen', 'Sell'], einzig: ['dein einziges', 'your only one'], gesucht: ['heute gesucht', 'wanted today'],
    sucht_ader: ['Heute zahlt er die Hälfte mehr für Steine aus dieser Ader: {x}.', 'Today he pays half again as much for stones from this vein: {x}.'], sucht_form: ['Heute zahlt er die Hälfte mehr für diesen Schliff: {x}.', 'Today he pays half again as much for this cut: {x}.'], sucht_ring: ['Heute zahlt er die Hälfte mehr für Ringe.', 'Today he pays half again as much for rings.'], sucht_anhaenger: ['Heute zahlt er die Hälfte mehr für Anhänger.', 'Today he pays half again as much for pendants.'],
    gekauftMetall: ['{m} für eine Fassung gekauft', 'Bought {m} for one setting'], gekauftKarte: ['Aderkarte gekauft. In der nächsten Wand steckt sicher ein neues Mineral.', 'Vein map bought. The next wall is sure to hold a new mineral.'], ortInfo_juwelier: ['Rohsteine, geschliffene Steine und Schmuck verkaufen', 'Sell rough stones, cut gems and jewellery'], keinErzKauf: ['Beim Juwelier kaufen', 'Buy from the jeweller'],

    'h_nadel@': ['Nadel: löst Lehm und Gestein direkt am Fund, ohne ihn zu verletzen.', 'Needle: frees clay and rock right next to a find without harming it.'],
    'lampe@': ['Sonne bewegen', 'Move the sun'], 'naechster@': ['Nächste Wand', 'Next wall'], 'neuerBlock@': ['Ader wählen', 'Choose a vein'], 'gipsblock@': ['Felswand mit Ader', 'Rock face with a vein'],
    'aufgeben@': ['Diese Wand aufgeben', 'Abandon this wall'], 'aufgebenFrage@': ['Was noch in der Ader steckt, ist dann verloren. Das abgebaute Erz behältst du.', 'Anything still in the vein will be lost. You keep the ore you have mined.'], 'aufgebenJa@': ['Wand aufgeben', 'Abandon wall'], 'ergebnisAuf@': ['Wand aufgegeben', 'Wall abandoned'], 'zumTisch@': ['Zum Berg', 'To the mountain'],
    // ---------- Strand ----------
    schaufel: ['Schaufel', 'Shovel'], stab: ['Suchstab', 'Probe'], harke: ['Handharke', 'Hand rake'], kelle: ['Kelle', 'Trowel'],
    h_strand: ['Unter dem Sand liegen drei Muscheln. Der Suchstab spürt sie auf, die Schaufel hebt den Sand ab.', 'Three shells lie under the sand. The probe finds them, the shovel lifts off the sand.'],
    h_schaufel: ['Schaufel: Halten holt aus. Solange der Ring grün ist, nimmt keine Muschel Schaden.', 'Shovel: hold to swing. While the ring is green, no shell takes damage.'], h_stab: ['Suchstab: Je dumpfer und schneller es klopft, desto näher liegt eine Muschel.', 'Probe: the duller and faster it knocks, the closer a shell is.'],
    h_harke: ['Handharke: zieht Sand flächig ab und verletzt keine Muschel.', 'Hand rake: pulls sand away in layers and never harms a shell.'], h_kelle: ['Kelle: löst Sand direkt an der Muschel, ohne sie zu verletzen.', 'Trowel: frees sand right next to a shell without harming it.'],
    'h_balg~': ['Blasebalg: pustet losen Sand weg.', 'Air blower: puffs away loose sand.'], 'h_pinsel~': ['Pinsel: kehrt die letzten Körner von der Schale.', 'Brush: sweeps the last grains off the shell.'],
    strandN: ['Bucht\u00a0{n}', 'Cove\u00a0{n}'], ergebnisStrand: ['Bucht\u00a0{n} ist abgesucht', 'Cove\u00a0{n} is searched'], vonStrand: ['vom Strand, Bucht\u00a0{n}', 'from the beach, cove\u00a0{n}'], waehleS: ['Welche Bucht suchst du ab?', 'Which cove will you search?'],
    buchtInfo_sand: ['Heller, feiner Sand, flaches Wasser', 'Pale, fine sand and shallow water'], buchtInfo_fels: ['Dunkler, grober Sand zwischen Felsen', 'Dark, coarse sand among rocks'], buchtInfo_lagune: ['Weisser Korallensand, warmes Wasser', 'White coral sand and warm water'],
    'gerippt~': ['Hier liegt etwas Geripptes', 'Something ribbed lies here'], 'gewunden~': ['Hier liegt etwas Gewundenes', 'Something coiled lies here'], 'glatt~': ['Hier liegt etwas Glattes', 'Something smooth lies here'],
    'lampe~': ['Sonne bewegen', 'Move the sun'], 'naechster~': ['Nächste Bucht', 'Next cove'], 'neuerBlock~': ['Bucht wählen', 'Choose a cove'], 'gipsblock~': ['Sandstrand', 'Sandy beach'], 'zumTisch~': ['Zum Strand', 'To the beach'],
    'aufgeben~': ['Diese Bucht verlassen', 'Leave this cove'], 'aufgebenFrage~': ['Was noch im Sand liegt, holt sich die Flut.', 'The tide will take anything still in the sand.'], 'aufgebenJa~': ['Bucht verlassen', 'Leave cove'], 'ergebnisAuf~': ['Bucht verlassen', 'Cove left'],
    'schlaege~': ['{n} Stiche', '{n} digs'], 'schlag1~': ['1 Stich', '1 dig'],
    's1~': ['Schaufel', 'Shovel'], 's3~': ['Harke, Kelle, Pinsel', 'Rake, trowel, brush'], 's5~': ['Blick drehen', 'Turn the view'],

    's3@': ['Nadel, Pinsel', 'Needle, brush'], 's5@': ['Blick drehen', 'Turn the view']
  };
  for (const a in D.EDEL) TEXTE[a] = D.EDEL[a].name;
  for (const k in D.ADERN) { const a = D.ADERN[k]; TEXTE['floez_' + k] = a.name; TEXTE['erz_' + k] = a.erz; TEXTE['metall_' + k] = a.metall; }
  for (const k in D.MEER || {}) TEXTE[k] = D.MEER[k].name;
  for (const k in D.BUCHTEN || {}) TEXTE['bucht_' + k] = D.BUCHTEN[k].name;
  for (const l of [D.schliff.SCHLIFFE, D.schliff.GLATTE]) for (const k in l) TEXTE['f_' + k] = l[k].name;
  let s = 0;
  D.ort = 'tisch'; const ZUSATZ = { berg: '@', strand: '~' };
  D.T = (k, w) => { const t = (ZUSATZ[D.ort] && TEXTE[k + ZUSATZ[D.ort]]) || TEXTE[k]; if (!t) return k; return t[s].replace(/\{(\w+)\}/g, (_, n) => (w && w[n] !== undefined ? w[n] : '')); };
  D.sprache = (neu) => { if (neu) s = neu === 'en' ? 1 : 0; return s ? 'en' : 'de'; };
  D.TEXTE = TEXTE;
  D.zustandWort = (z) => D.T(z >= 0.97 ? 'z97' : z >= 0.9 ? 'z90' : z >= 0.75 ? 'z75' : z >= 0.5 ? 'z50' : z >= 0.3 ? 'z30' : 'z0');
  // Prozent werden abgerundet, damit „90 %“ auch wirklich 90 % heisst.
  D.prozent = (z) => Math.floor(z * 100 + 1e-6);
  D.P = (z) => D.T('proz', { z: D.prozent(z) });
  D.ursache = (e) => {
    if (e.wkz === 'zug') return D.T('ursacheZug');
    const n = e.wkz === 'pickel' ? 'ursachePickel' : e.wkz === 'schaufel' ? 'ursacheSchaufel' : e.wkz === 'voll' ? 'ursacheVoll' : 'ursacheLeicht';
    return e.d < 1.3 ? D.T(n + 'Auf') : D.T(n, { d: Math.round(e.d) });
  };
  // Der schlimmste Schaden eines Funds
  D.hauptursache = (l) => { const s = l.filter((e) => e.t !== 'abbruch').sort((a, b) => b.s - a.s)[0]; return s ? D.ursache(s) : D.T('ohneSchaden'); };
})(globalThis.Digle = globalThis.Digle || {});
