/* Digle – Katalog: zehn Adern mit Gestein und Erz, dazu alle Edelsteine und Halbedelsteine, die darin stecken.
   Reine Daten, läuft auch in Node. Farben als sRGB-Hexwerte, Gesteinsfarben linear. */
(function (D) {
  'use strict';

  /* Adern. fels: Deckgestein dunkel und hell, Korn, Flöz zweimal, Ader, Letten, Kluftlehm. dichte in g/cm³ für die Erzwaage.
     erz: Name des Erzes, metall: was die Werkstatt daraus macht, farbe und rau für die Fassung */
  const ADERN = {
    kupfer: {
      name: ['Kupfergang', 'Copper vein'], erz: ['Kupfererz', 'Copper ore'], metall: ['Kupfer', 'Copper'], farbe: 'f0a07c', rau: 0.22, dichte: 3.4,
      farben: [[0.155, 0.14, 0.12], [0.265, 0.24, 0.205], [0.4, 0.37, 0.32], [0.075, 0.045, 0.026], [0.2, 0.105, 0.042], [0.02, 0.21, 0.105], [0.04, 0.03, 0.024], [0.3, 0.19, 0.095]], glatt: 0.8, staub: [0.47, 0.42, 0.35], splitter: [[0.32, 0.295, 0.26], [0.2, 0.16, 0.09]]
    },
    eisen: {
      name: ['Eisenflöz', 'Iron seam'], erz: ['Eisenerz', 'Iron ore'], metall: ['Stahl', 'Steel'], farbe: 'b9bdc2', rau: 0.26, dichte: 3.8,
      farben: [[0.14, 0.125, 0.115], [0.235, 0.21, 0.185], [0.37, 0.33, 0.29], [0.2, 0.034, 0.016], [0.035, 0.03, 0.033], [0.4, 0.18, 0.035], [0.035, 0.022, 0.018], [0.34, 0.14, 0.055]], glatt: 0.62, staub: [0.45, 0.31, 0.23], splitter: [[0.28, 0.26, 0.24], [0.23, 0.06, 0.035]]
    },
    quarz: {
      name: ['Quarzgang', 'Quartz vein'], erz: ['Golderz', 'Gold ore'], metall: ['Gold', 'Gold'], farbe: 'ffcf70', rau: 0.16, dichte: 2.8,
      farben: [[0.05, 0.056, 0.066], [0.105, 0.113, 0.125], [0.24, 0.245, 0.255], [0.58, 0.55, 0.51], [0.4, 0.38, 0.39], [0.36, 0.16, 0.05], [0.13, 0.07, 0.03], [0.34, 0.23, 0.125]], glatt: 0.42, staub: [0.48, 0.47, 0.46], splitter: [[0.14, 0.15, 0.165], [0.62, 0.6, 0.57]]
    },
    kimberlit: {
      name: ['Kimberlitschlot', 'Kimberlite pipe'], erz: ['Titanerz', 'Titanium ore'], metall: ['Titan', 'Titanium'], farbe: 'a9a9b4', rau: 0.34, dichte: 3.1,
      farben: [[0.19, 0.15, 0.1], [0.31, 0.25, 0.17], [0.45, 0.38, 0.28], [0.03, 0.055, 0.062], [0.075, 0.115, 0.11], [0.2, 0.27, 0.17], [0.025, 0.03, 0.03], [0.3, 0.25, 0.12]], glatt: 0.6, staub: [0.42, 0.41, 0.35], splitter: [[0.34, 0.28, 0.2], [0.09, 0.13, 0.13]]
    },
    pegmatit: {
      name: ['Pegmatit', 'Pegmatite'], erz: ['Tantalerz', 'Tantalum ore'], metall: ['Tantal', 'Tantalum'], farbe: '7f8794', rau: 0.24, dichte: 3.5,
      farben: [[0.075, 0.075, 0.078], [0.155, 0.152, 0.15], [0.33, 0.32, 0.31], [0.56, 0.41, 0.31], [0.52, 0.5, 0.47], [0.05, 0.047, 0.05], [0.16, 0.12, 0.08], [0.4, 0.29, 0.18]], glatt: 0.46, staub: [0.5, 0.46, 0.41], splitter: [[0.19, 0.185, 0.18], [0.6, 0.48, 0.38]]
    },
    greisen: {
      name: ['Greisengang', 'Greisen vein'], erz: ['Zinnerz', 'Tin ore'], metall: ['Zinn', 'Pewter'], farbe: 'd3d2cc', rau: 0.3, dichte: 3.6,
      farben: [[0.19, 0.17, 0.165], [0.3, 0.265, 0.25], [0.44, 0.39, 0.37], [0.29, 0.155, 0.3], [0.5, 0.42, 0.47], [0.52, 0.17, 0.26], [0.09, 0.06, 0.075], [0.36, 0.24, 0.2]], glatt: 0.4, staub: [0.5, 0.45, 0.46], splitter: [[0.33, 0.3, 0.29], [0.44, 0.31, 0.44]]
    },
    glimmer: {
      name: ['Glimmerschiefer', 'Mica schist'], erz: ['Kobalterz', 'Cobalt ore'], metall: ['Kobalt', 'Cobalt'], farbe: 'b4c0d2', rau: 0.18, dichte: 3.3,
      farben: [[0.1, 0.095, 0.075], [0.18, 0.17, 0.135], [0.34, 0.32, 0.27], [0.05, 0.075, 0.058], [0.2, 0.225, 0.205], [0.56, 0.55, 0.5], [0.05, 0.045, 0.035], [0.3, 0.22, 0.12]], glatt: 0.3, staub: [0.43, 0.42, 0.37], splitter: [[0.23, 0.215, 0.17], [0.21, 0.235, 0.215]]
    },
    marmor: {
      name: ['Marmorgang', 'Marble vein'], erz: ['Silbererz', 'Silver ore'], metall: ['Silber', 'Silver'], farbe: 'f1efea', rau: 0.13, dichte: 3.2,
      farben: [[0.13, 0.135, 0.145], [0.22, 0.228, 0.235], [0.37, 0.375, 0.38], [0.66, 0.645, 0.62], [0.47, 0.48, 0.5], [0.3, 0.2, 0.085], [0.11, 0.1, 0.09], [0.42, 0.26, 0.14]], glatt: 0.36, staub: [0.56, 0.55, 0.53], splitter: [[0.24, 0.245, 0.25], [0.68, 0.67, 0.65]]
    },
    lava: {
      name: ['Lavastrom', 'Lava flow'], erz: ['Platinerz', 'Platinum ore'], metall: ['Platin', 'Platinum'], farbe: 'e2e4e8', rau: 0.15, dichte: 3.3,
      farben: [[0.04, 0.038, 0.041], [0.088, 0.08, 0.079], [0.2, 0.185, 0.18], [0.27, 0.085, 0.05], [0.4, 0.235, 0.16], [0.42, 0.45, 0.48], [0.03, 0.02, 0.018], [0.36, 0.2, 0.12]], glatt: 0.66, staub: [0.38, 0.32, 0.29], splitter: [[0.11, 0.1, 0.1], [0.37, 0.2, 0.14]]
    },
    kohle: {
      name: ['Kohleflöz', 'Coal seam'], erz: ['Kohle', 'Coal'], metall: ['Karbon', 'Carbon'], farbe: '3c3f45', rau: 0.42, dichte: 1.9,
      farben: [[0.24, 0.175, 0.105], [0.38, 0.29, 0.185], [0.5, 0.41, 0.29], [0.011, 0.011, 0.013], [0.032, 0.032, 0.036], [0.26, 0.19, 0.075], [0.06, 0.045, 0.035], [0.3, 0.235, 0.155]], glatt: 0.3, staub: [0.27, 0.23, 0.18], splitter: [[0.4, 0.31, 0.2], [0.03, 0.03, 0.034]]
    }
  };

  /* Muster für undurchsichtige und trübe Steine (id = Werkstoff im Shader):
     1 Malachitringe, 2 Seidenglanz, 3 Metall, 5 glasig dicht, 6 Bänder, 7 Opal, 8 Schiller, 9 Adern und Flecken, 10 Trübe, 11 Stern oder Katzenauge.
     b, c = weitere Farben, m = vier Stellgrössen je Muster */
  const M = (id, b, c, ...m) => ({ id, b: b || '808080', c: c || '808080', m });
  const baender = (b, c, dichte, wild, art, trueb) => M(6, b, c, dichte, wild, art || 0, trueb || 0), opal = (korn, kraft, ab, breit) => M(7, 0, 0, korn, kraft, ab, breit), schiller = (b, c, art, kraft) => M(8, b, c, art, kraft || 1, 0, 0);
  const adern = (b, c, korn, ader, fleck, metall) => M(9, b, c, korn, ader, fleck, metall || 0), trueb = (b, wolke, licht, c, ader) => M(10, b, c, wolke, licht, ader || 0, 0), stern = (arme) => M(11, 0, 0, arme, 0, 0, 0);

  /* Steine je Ader: [Kennung, Deutsch, Englisch, Wuchs, Muster oder 0 für klar, Mohshärte, Lichtbrechung, Feuer, Dichte, Häufigkeit, drei Farben, Zusatz]
     Zusatz: zwei = zweite Farbe im Stein, mal = Farbe am Lampenlicht, innen = 'rutil' */
  const L = {
    kupfer: [
      ['malachit', 'Malachit', 'Malachite', 'alt', M(1), 4, 0, 0, 3.9, 1, '3a9c74 34918a 53a064'],
      ['azurit', 'Azurit', 'Azurite', 'alt', M(5), 4, 0, 0, 3.8, 0.9, '1f3fae 1a359b 265abd'],
      ['kupfer', 'Gediegenes Kupfer', 'Native copper', 'alt', 0, 3, 0, 0, 8.9, 0.8, 'f0a07c'],
      ['tuerkis', 'Türkis', 'Turquoise', 'knolle', adern('3a2a1c', 'cfe9e2', 1, 0.5, 0.1), 6, 0, 0, 2.7, 0.9, '45b9bd 5cc6ad 3aa7c9'],
      ['chrysokoll', 'Chrysokoll', 'Chrysocolla', 'knolle', adern('0f6b5c', '1d3f8f', 1.5, 0.35, 0.5), 4, 0, 0, 2.3, 0.9, '3cc2b4 2fb5c4 55c79a'],
      ['dioptas', 'Dioptas', 'Dioptase', 'stufe', 0, 5, 1.67, 0.03, 3.3, 0.5, '0a8f62 0b9a74 087d50'],
      ['cuprit', 'Cuprit', 'Cuprite', 'oktaeder', 0, 4, 2.85, 0.08, 6.1, 0.4, '8f1020 a01818 7a0a26'],
      ['variszit', 'Variszit', 'Variscite', 'knolle', adern('c9b487', '4a8f5a', 1.2, 0.45, 0.2), 4.5, 0, 0, 2.5, 0.8, '8fd19e 79c98e a5d8a4'],
      ['smithsonit', 'Smithsonit', 'Smithsonite', 'traube', trueb('d9f3ee', 0.6, 0.6), 4.5, 0, 0, 4.4, 0.7, '79cfd0 a5d6a0 e5b7cf'],
      ['larimar', 'Larimar', 'Larimar', 'knolle', trueb('f2fbfd', 1.6, 0.35, 'ffffff', 0.6), 5, 0, 0, 2.8, 0.6, '63bfdc 4fb0d8 86cfd9']
    ],
    eisen: [
      ['tigerauge', 'Tigerauge', 'Tiger’s eye', 'alt', M(2), 7, 0, 0, 2.6, 1, 'd6a04e cb8f49 9ea19c'],
      ['granat', 'Almandin', 'Almandine garnet', 'alt', 0, 7.5, 1.79, 0.024, 4.1, 0.9, '9a1626 8c1030 a82a1a'],
      ['pyrit', 'Pyrit', 'Pyrite', 'alt', M(3), 6.3, 0, 0, 5, 0.9, 'eddcae'],
      ['falkenauge', 'Falkenauge', 'Hawk’s eye', 'kiesel', M(2), 7, 0, 0, 2.6, 0.7, '6f8ea6 5b7f93 7d8f9c'],
      ['haematit', 'Hämatit', 'Hematite', 'traube', M(3), 6, 0, 0, 5.2, 0.9, '8c8b93 7f7f8a 97908f'],
      ['rhodochrosit', 'Rhodochrosit', 'Rhodochrosite', 'knolle', baender('fbe3e4', 'c23a52', 1.1, 0.8, 0, 0.3), 4, 0, 0, 3.6, 0.6, 'ea7d8e e4687a f09a9f'],
      ['sphalerit', 'Sphalerit', 'Sphalerite', 'tetraeder', 0, 4, 2.37, 0.156, 4.1, 0.5, 'e59a2a d87a1c c9b23a'],
      ['rhodonit', 'Rhodonit', 'Rhodonite', 'knolle', adern('17100f', 'f0b9c2', 0.8, 0.6, 0.25), 6, 0, 0, 3.6, 0.9, 'd9607c cf4f70 e27f92'],
      ['vesuvian', 'Vesuvian', 'Vesuvianite', 'saeule4', 0, 6.5, 1.71, 0.02, 3.4, 0.6, '7f8f2a 9a7a2c 5f8a3a'],
      ['sugilith', 'Sugilith', 'Sugilite', 'knolle', adern('2b1438', 'b98ad0', 1.3, 0.35, 0.3), 6.2, 0, 0, 2.7, 0.4, '7d3fa0 6b2f92 9550ac']
    ],
    quarz: [
      ['amethyst', 'Amethyst', 'Amethyst', 'alt', 0, 7, 1.55, 0.013, 2.65, 1, '9a5fd0 a978d8 7e3fb8'],
      ['bergkristall', 'Bergkristall', 'Rock crystal', 'alt', 0, 7, 1.55, 0.013, 2.65, 1, 'f6f9fc faf7f0 eef2f5'],
      ['gold', 'Gold', 'Gold', 'alt', 0, 2.5, 0, 0, 19.3, 0.3, 'ffcf70'],
      ['citrin', 'Citrin', 'Citrine', 'quarz', 0, 7, 1.55, 0.013, 2.65, 0.9, 'f7bf3c f0a02a fbd873'],
      ['rauchquarz', 'Rauchquarz', 'Smoky quartz', 'quarz', 0, 7, 1.55, 0.013, 2.65, 0.9, 'a5825f 8a6a4c c0a486'],
      ['rosenquarz', 'Rosenquarz', 'Rose quartz', 'brocken', trueb('ffe9ec', 1.1, 0.85), 7, 0, 0, 2.65, 0.9, 'f3b3c0 f6c3cb ec9fb2'],
      ['ametrin', 'Ametrin', 'Ametrine', 'quarz', 0, 7, 1.55, 0.013, 2.65, 0.5, '9a58cc 8a49c2 a66ad4', { zwei: 'f6b838' }],
      ['prasiolith', 'Prasiolith', 'Prasiolite', 'quarz', 0, 7, 1.55, 0.013, 2.65, 0.6, 'b9d8a8 a8cc98 c9e0b4'],
      ['aventurin', 'Aventurin', 'Aventurine', 'kiesel', schiller('c9f0c0', '2f7a4a', 2), 7, 0, 0, 2.65, 0.9, '4f9f6a 3f8f63 6aae72'],
      ['rutilquarz', 'Rutilquarz', 'Rutilated quartz', 'quarz', 0, 7, 1.55, 0.013, 2.65, 0.5, 'f7f3ea faf4e6 f0ece2', { innen: 'rutil' }]
    ],
    kimberlit: [
      ['diamant', 'Diamant', 'Diamond', 'oktaeder', 0, 10, 2.417, 0.044, 3.52, 0.8, 'fbfdff ffe88a a9cdf5'],
      ['pyrop', 'Pyrop', 'Pyrope garnet', 'korn', 0, 7.3, 1.74, 0.022, 3.7, 1, 'c4101c b10a18 d0201a'],
      ['rhodolith', 'Rhodolith', 'Rhodolite garnet', 'dodekaeder', 0, 7.3, 1.76, 0.026, 3.84, 0.8, 'cf3f7a bf2f74 d9558a'],
      ['chromdiopsid', 'Chromdiopsid', 'Chrome diopside', 'prisma4', 0, 6, 1.68, 0.017, 3.3, 0.8, '1f9a3c 178a34 2fa84a'],
      ['peridot', 'Peridot', 'Peridot', 'kurz', 0, 6.7, 1.67, 0.02, 3.34, 1, 'a8cc2e 96c02a bcd648'],
      ['zirkon', 'Zirkon', 'Zircon', 'saeule4', 0, 7.5, 1.95, 0.039, 4.65, 0.7, '8fd6ee f0b060 f4f4f0'],
      ['demantoid', 'Demantoid', 'Demantoid garnet', 'dodekaeder', 0, 6.7, 1.88, 0.057, 3.85, 0.3, '6fc83a 58b83c 8fd04a'],
      ['moissanit', 'Moissanit', 'Moissanite', 'tafel6', 0, 9.3, 2.65, 0.104, 3.22, 0.25, 'eff6ee dff0e4 f5f5ea'],
      ['enstatit', 'Enstatit', 'Enstatite', 'prisma4', 0, 5.7, 1.66, 0.015, 3.25, 0.6, '9a8a3a 7f8f42 a87a3c'],
      ['sinhalit', 'Sinhalit', 'Sinhalite', 'kurz', 0, 6.5, 1.69, 0.018, 3.48, 0.3, 'c99a3e b98a34 d6ae5a']
    ],
    pegmatit: [
      ['aquamarin', 'Aquamarin', 'Aquamarine', 'saeule6', 0, 7.7, 1.58, 0.014, 2.72, 1, '9fdcec 86cfe6 b6e6ea'],
      ['goldberyll', 'Goldberyll', 'Heliodor', 'saeule6', 0, 7.7, 1.58, 0.014, 2.72, 0.7, 'f5d93c f0c92a f7e36a'],
      ['morganit', 'Morganit', 'Morganite', 'tafel6', 0, 7.7, 1.59, 0.014, 2.75, 0.6, 'f8c3b6 f5b0ac fad2c4'],
      ['goshenit', 'Goshenit', 'Goshenite', 'saeule6', 0, 7.7, 1.58, 0.014, 2.7, 0.7, 'f8fafc f4f8fb faf9f5'],
      ['kunzit', 'Kunzit', 'Kunzite', 'klinge', 0, 6.8, 1.67, 0.017, 3.18, 0.7, 'eeb4e0 e6a0dc f3c6e4'],
      ['hiddenit', 'Hiddenit', 'Hiddenite', 'klinge', 0, 6.8, 1.67, 0.017, 3.18, 0.4, 'a8e08a 8fd87c bce69a'],
      ['spessartin', 'Spessartin', 'Spessartine garnet', 'korn', 0, 7.2, 1.8, 0.027, 4.15, 0.7, 'f57a14 ee6410 f99230'],
      ['mondstein', 'Mondstein', 'Moonstone', 'spat', schiller('8fb8ff', 'eef4ff', 1), 6.2, 0, 0, 2.57, 0.8, 'e8ebf0 f1ece2 dfe4ec'],
      ['amazonit', 'Amazonit', 'Amazonite', 'spat', adern('dff2ea', '3f9f92', 1.1, 0.5, 0.2), 6.2, 0, 0, 2.57, 0.9, '5cc4b2 4cb8b0 72ceb4'],
      ['danburit', 'Danburit', 'Danburite', 'topas', 0, 7, 1.63, 0.017, 3, 0.5, 'fbf6ea f8ecc8 faf4f2'],
      ['petalit', 'Petalit', 'Petalite', 'kurz', 0, 6.3, 1.505, 0.014, 2.4, 0.4, 'f8e4e6 f6d3da f2f3f3']
    ],
    greisen: [
      ['topas', 'Topas', 'Topaz', 'topas', 0, 8, 1.62, 0.014, 3.54, 0.9, 'f6b64c 8fcff0 f3a6a0'],
      ['verdelith', 'Grüner Turmalin', 'Green tourmaline', 'turmalin', 0, 7.3, 1.63, 0.017, 3.06, 0.9, '3f9f4c 2f8f4a 58a83e'],
      ['rubellit', 'Rubellit', 'Rubellite', 'turmalin', 0, 7.3, 1.63, 0.017, 3.06, 0.7, 'e0305f d4246a e84a5c'],
      ['indigolith', 'Indigolith', 'Indicolite', 'turmalin', 0, 7.3, 1.63, 0.017, 3.06, 0.5, '2f7fae 256a9e 3a93a8'],
      ['paraiba', 'Paraiba-Turmalin', 'Paraiba tourmaline', 'turmalin', 0, 7.3, 1.63, 0.017, 3.06, 0.2, '20d6d0 18c4dc 34dfb8'],
      ['wassermelone', 'Wassermelonenturmalin', 'Watermelon tourmaline', 'turmalin', 0, 7.3, 1.63, 0.017, 3.06, 0.4, '58b060 4aa65c 6cb858', { zwei: 'f06a8e' }],
      ['schoerl', 'Schörl', 'Schorl', 'turmalin', M(5), 7.3, 0, 0, 3.2, 1, '23222a 1d1f24 2a2526'],
      ['apatit', 'Apatit', 'Apatite', 'saeule6', 0, 5, 1.64, 0.013, 3.2, 0.8, '35b8d0 f0d84a 4fc48f'],
      ['brasilianit', 'Brasilianit', 'Brazilianite', 'kurz', 0, 5.5, 1.61, 0.014, 2.99, 0.4, 'dfe06a d3da58 e8e686'],
      ['phenakit', 'Phenakit', 'Phenakite', 'rhomboeder', 0, 7.7, 1.66, 0.015, 2.96, 0.35, 'fafbfa f8f3e6 faf0f0'],
      ['fluorit', 'Fluorit', 'Fluorite', 'wuerfel', 0, 4, 1.434, 0.007, 3.18, 1, '9a6ad8 62c79a 7fb4ee']
    ],
    glimmer: [
      ['smaragd', 'Smaragd', 'Emerald', 'saeule6', 0, 7.7, 1.58, 0.014, 2.72, 0.5, '18a860 10985a 2fb46a'],
      ['alexandrit', 'Alexandrit', 'Alexandrite', 'tafel6', 0, 8.5, 1.75, 0.015, 3.73, 0.2, '3f9f78 4a9a8a 5aa468', { mal: 'c2304e' }],
      ['chrysoberyll', 'Chrysoberyll-Katzenauge', 'Cat’s eye chrysoberyl', 'kiesel', stern(2), 8.5, 0, 0, 3.73, 0.4, 'c9b84a bca63e d6c866'],
      ['andalusit', 'Andalusit', 'Andalusite', 'prisma4', 0, 7.3, 1.64, 0.016, 3.17, 0.7, 'a8904a b27a4c 8f9a58', { zwei: 'c8683c' }],
      ['kyanit', 'Kyanit', 'Kyanite', 'klinge', 0, 6, 1.72, 0.02, 3.62, 0.9, '3f78d6 2f66cc 5a92dc'],
      ['iolith', 'Iolith', 'Iolite', 'kurz', 0, 7.2, 1.55, 0.017, 2.61, 0.8, '5a5fc8 4c50ba 6f74d0', { zwei: 'c9b98a' }],
      ['tansanit', 'Tansanit', 'Tanzanite', 'topas', 0, 6.5, 1.7, 0.03, 3.35, 0.35, '5a4fd8 4a45cc 6f5fe0', { zwei: '8f3fc0' }],
      ['tsavorit', 'Tsavorit', 'Tsavorite garnet', 'korn', 0, 7.2, 1.74, 0.028, 3.61, 0.35, '22b04a 18a444 3cba58'],
      ['staurolith', 'Staurolith', 'Staurolite', 'kreuz', M(5), 7.2, 0, 0, 3.7, 0.8, '6f3f28 5c3424 7f4c30'],
      ['euklas', 'Euklas', 'Euclase', 'topas', 0, 7.5, 1.66, 0.016, 3.1, 0.3, '7fd0dc 5fb8d8 bce8dc'],
      ['prehnit', 'Prehnit', 'Prehnite', 'traube', trueb('f0f8d0', 0.7, 0.9), 6.2, 0, 0, 2.9, 0.8, 'c0dc8c b2d47c cfe2a0'],
      ['zultanit', 'Zultanit', 'Zultanite', 'klinge', 0, 6.7, 1.72, 0.02, 3.39, 0.3, 'c8c48a bdbd84 d2c894', { mal: 'e2a08a' }]
    ],
    marmor: [
      ['rubin', 'Rubin', 'Ruby', 'tafel6', 0, 9, 1.77, 0.018, 4, 0.45, 'e0143c d00f3a ea2a48'],
      ['saphir', 'Saphir', 'Sapphire', 'tonne', 0, 9, 1.77, 0.018, 4, 0.5, '2448d8 1b3ac4 f0c83c'],
      ['padparadscha', 'Padparadscha', 'Padparadscha sapphire', 'tonne', 0, 9, 1.77, 0.018, 4, 0.15, 'f98f78 f77f6c fba287'],
      ['sternsaphir', 'Sternsaphir', 'Star sapphire', 'tonne', stern(6), 9, 0, 0, 4, 0.25, '5a74b8 4a62ac 6f86c0'],
      ['sternrubin', 'Sternrubin', 'Star ruby', 'tonne', stern(6), 9, 0, 0, 4, 0.2, 'c03a5c b02e52 cc4c6c'],
      ['spinell', 'Spinell', 'Spinel', 'oktaeder', 0, 8, 1.72, 0.02, 3.6, 0.6, 'ee2f4c f06a90 5f7ad8'],
      ['lapislazuli', 'Lapislazuli', 'Lapis lazuli', 'brocken', adern('cfd8ea', 'e8c25a', 1, 0.2, 0.35, 1), 5.5, 0, 0, 2.8, 1, '2a4fc0 2343ae 345cc8'],
      ['hessonit', 'Hessonit', 'Hessonite garnet', 'korn', 0, 7.2, 1.74, 0.027, 3.61, 0.7, 'e8861c dd7416 f09a34'],
      ['skapolith', 'Skapolith', 'Scapolite', 'saeule4', 0, 6, 1.56, 0.017, 2.65, 0.6, 'e8d070 c4a6dc efdf98'],
      ['titanit', 'Titanit', 'Sphene', 'keil', 0, 5.3, 1.95, 0.051, 3.53, 0.4, 'b8c83a d0a83a 9ac040'],
      ['jadeit', 'Jadeit', 'Jadeite', 'brocken', trueb('d8f0dc', 1.3, 0.7), 6.8, 0, 0, 3.33, 0.5, '3fae6a 62b884 b39ccc'],
      ['charoit', 'Charoit', 'Charoite', 'brocken', adern('d9c2ee', '2a1636', 0.7, 0.9, 0.3), 5.5, 0, 0, 2.6, 0.6, '9860c4 8a50b8 a874cc']
    ],
    lava: [
      ['achat', 'Achat', 'Agate', 'mandel', baender('f4e9dc', '6f8fa8', 1.5, 1, 0, 0.35), 7, 0, 0, 2.6, 1, 'c9764a 8fa8bc b85a5c'],
      ['edelopal', 'Edelopal', 'Precious opal', 'knolle', opal(1, 1, 0, 1), 6, 0, 0, 2.1, 0.35, 'e9eef2 1c2026 dfe8ee'],
      ['feueropal', 'Feueropal', 'Fire opal', 'brocken', opal(1.6, 0.35, 0, 0.35), 6, 0, 0, 2.1, 0.5, 'f4661c ee4c14 f98a2c'],
      ['obsidian', 'Obsidian', 'Obsidian', 'brocken', schiller('b08a4a', '5a4a8a', 0, 0.3), 5.5, 0, 0, 2.4, 1, '1a191d 20201f 1c1a22'],
      ['labradorit', 'Labradorit', 'Labradorite', 'spat', schiller('2f8fff', 'f0b030', 0), 6.2, 0, 0, 2.7, 0.8, '565c62 4c5258 60625e'],
      ['sonnenstein', 'Sonnenstein', 'Sunstone', 'spat', schiller('ffd9a0', 'c84f1c', 2), 6.3, 0, 0, 2.65, 0.7, 'e8935c e07f4a efa878'],
      ['onyx', 'Onyx', 'Onyx', 'mandel', baender('f2efe8', '0c0b0d', 0.8, 0.12, 2), 7, 0, 0, 2.6, 0.9, '17161a 141317 1c1a1c'],
      ['karneol', 'Karneol', 'Carnelian', 'kiesel', trueb('f9b070', 1, 0.9), 7, 0, 0, 2.6, 1, 'd8501c c94018 e4682a'],
      ['chalcedon', 'Chalcedon', 'Blue chalcedony', 'traube', trueb('e6eefa', 0.9, 0.8, 'f4f8ff', 0.3), 7, 0, 0, 2.6, 0.9, 'a4b8dc 94a8d2 b8c6e0'],
      ['jaspis', 'Jaspis', 'Jasper', 'kiesel', adern('e0b060', '5a1a14', 0.6, 0.55, 0.5), 7, 0, 0, 2.7, 1, 'a83c28 b8742c 7a4a3a'],
      ['bixbit', 'Roter Beryll', 'Red beryl', 'saeule6', 0, 7.7, 1.58, 0.014, 2.7, 0.15, 'dc1c3c d01438 e4304a'],
      ['benitoit', 'Benitoit', 'Benitoite', 'tafel3', 0, 6.4, 1.77, 0.046, 3.65, 0.15, '3f62e8 3554dc 567cf0']
    ],
    kohle: [
      ['bernstein', 'Bernstein', 'Amber', 'knolle', trueb('ffd76a', 1.2, 1, 'fff0b0', 0.3), 2.3, 0, 0, 1.07, 1, 'ee9a1c e4820f f5b638'],
      ['gagat', 'Gagat', 'Jet', 'brocken', M(5), 3, 0, 0, 1.3, 1, '1b1a1c 201d1c 18181b'],
      ['ammolith', 'Ammolith', 'Ammolite', 'platte', opal(0.7, 1.5, 0, 0.45), 4, 0, 0, 2.8, 0.3, '6a3020 5a4a20 3f3a2a'],
      ['fossilholz', 'Versteinertes Holz', 'Petrified wood', 'stamm', baender('e2b078', '4a2416', 1.5, 0.35, 1), 7, 0, 0, 2.6, 1, 'a4602f 8a5a3c b8783e'],
      ['coelestin', 'Coelestin', 'Celestine', 'stufe', 0, 3.3, 1.62, 0.014, 3.97, 0.8, 'b4d4ee a2c8ea c8e0f0'],
      ['chrysopras', 'Chrysopras', 'Chrysoprase', 'knolle', trueb('d4f2c4', 1, 0.85), 7, 0, 0, 2.6, 0.6, '6ecb7a 5cc070 86d48a'],
      ['heliotrop', 'Heliotrop', 'Bloodstone', 'kiesel', adern('2f6a4c', 'c01c1c', 1.3, 0.3, 0.42), 7, 0, 0, 2.6, 0.8, '1f4f38 28563c 1a4636'],
      ['sodalith', 'Sodalith', 'Sodalite', 'brocken', adern('f0eef2', '1a2050', 0.8, 0.5, 0.3), 5.7, 0, 0, 2.3, 0.9, '3a50b0 3246a2 4660bc'],
      ['serpentin', 'Serpentin', 'Serpentine', 'brocken', trueb('cfe0a0', 1.3, 0.55, '2a3a1a', 0.5), 4, 0, 0, 2.6, 0.9, '8fae4c 7fa24a a2b864'],
      ['nephrit', 'Nephrit', 'Nephrite jade', 'kiesel', trueb('a8cc98', 1.1, 0.5), 6.2, 0, 0, 2.95, 0.7, '4f8f52 3f7f4c dcd8c0'],
      ['howlith', 'Howlith', 'Howlite', 'knolle', adern('5a5a60', 'ffffff', 1.1, 0.55, 0.05), 3.5, 0, 0, 2.6, 0.9, 'f0efec f4f2ee eceae8']
    ]
  };

  // Wuchs: [längste Seite in mm, Bauhöhe in mm]
  const WUCHS = {
    knolle: [27, 15], kiesel: [27, 13], brocken: [27, 15], traube: [27, 14], spat: [27, 14], platte: [29, 8], stamm: [30, 14], mandel: [29, 13], stufe: [28, 15],
    oktaeder: [22, 17], dodekaeder: [21, 17], korn: [21, 17], tetraeder: [23, 15], wuerfel: [22, 17], rhomboeder: [23, 16], keil: [25, 12],
    saeule6: [32, 13], tafel6: [25, 12], tafel3: [23, 11], tonne: [27, 15], turmalin: [33, 11.5], saeule4: [27, 13], prisma4: [28, 13], topas: [28, 15], kurz: [24, 15], klinge: [32, 9.5], quarz: [32, 14], kreuz: [28, 13]
  };
  const hex = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

  /* EDEL[art]: name, floez, wuchs, muster, mohs, n, feuer, dichte, farben[3], zwei, mal, innen, klar = lässt sich facettieren, metall = nicht schleifbar */
  const EDEL = {}, ARTEN = {};
  for (const floez in L) {
    ADERN[floez].arten = L[floez].map((e) => e[0]);
    for (const [art, de, en, wuchs, muster, mohs, n, feuer, dichte, selten, farben, dazu] of L[floez]) {
      const f = farben.split(' '), metall = art === 'kupfer' || art === 'gold';
      EDEL[art] = Object.assign({ art, name: [de, en], floez, wuchs, muster: muster || null, mohs, n, feuer, dichte, selten, farben: [0, 1, 2].map((i) => hex(f[i] || f[0])), klar: !muster && !metall, metall }, dazu && { zwei: dazu.zwei && hex(dazu.zwei), mal: dazu.mal && hex(dazu.mal), innen: dazu.innen });
      if (muster) { muster.fb = hex(muster.b); muster.fc = hex(muster.c); }
      if (wuchs === 'alt') continue;                   // Masse und Belastbarkeit stehen in regeln.js
      const S = Math.round(Math.min(9, Math.max(6, 6 + (mohs - 4) * 0.55)) * 10) / 10;
      ARTEN[art] = { S, R: Math.round(62 - (S - 6) * 4.4), groesse: WUCHS[wuchs][0], hoehe: WUCHS[wuchs][1], selten };
    }
  }
  Object.assign(D, { ADERN, EDEL, KATALOG_ARTEN: ARTEN, hexFarbe: hex });

  // ---------- Muscheln und Schnecken vom Strand ----------
  /* Name, Belastungsgrenze S, Robustheit R, Länge, Höhe, Hinweis, Häufigkeit. Die Modelle stehen in meer.js. */
  const MU = (de, en, S, R, groesse, hoehe, hinweis, selten) => ({ name: [de, en], S, R, groesse, hoehe, hinweis, selten: selten || 1 });
  D.MEER = {
    jakob: MU('Jakobsmuschel', 'Great scallop', 6.4, 60, 36, 9, 'gerippt'), venus: MU('Venusmuschel', 'Venus clam', 7.4, 55, 28, 8, 'gerippt'), teppich: MU('Teppichmuschel', 'Carpet shell', 7, 56, 29, 7, 'glatt'), tell: MU('Tellmuschel', 'Tellin', 6, 62, 29, 4, 'glatt'), messer: MU('Schwertmuschel', 'Razor clam', 6, 62, 44, 3, 'glatt', 0.8), engel: MU('Engelsflügel', 'Angel wing', 6, 62, 38, 8, 'gerippt', 0.35),
    wendeltreppe: MU('Wendeltreppe', 'Wentletrap', 6.1, 62, 33, 19, 'gewunden', 0.4), mondschnecke: MU('Mondschnecke', 'Moon snail', 8, 52, 25, 19, 'gewunden'), tonnenschnecke: MU('Tonnenschnecke', 'Tun shell', 6.6, 58, 26, 26, 'gewunden', 0.6),
    mies: MU('Miesmuschel', 'Blue mussel', 7, 56, 33, 9, 'glatt'), auster: MU('Auster', 'Oyster', 8.6, 50, 33, 8, 'gerippt', 0.9), napf: MU('Napfschnecke', 'Limpet', 8.4, 50, 26, 8, 'gerippt'), schluessel: MU('Schlüssellochschnecke', 'Keyhole limpet', 7.6, 54, 25, 7, 'gerippt', 0.6), seeohr: MU('Seeohr', 'Abalone', 7.8, 54, 34, 9, 'gerippt', 0.5), strandschnecke: MU('Strandschnecke', 'Periwinkle', 8.6, 50, 20, 17, 'gewunden'), kreisel: MU('Kreiselschnecke', 'Top snail', 7.2, 56, 23, 19, 'gewunden', 0.9), wellhorn: MU('Wellhornschnecke', 'Common whelk', 7.4, 55, 35, 21, 'gewunden'), spindel: MU('Spindelschnecke', 'Spindle shell', 6.2, 62, 42, 12, 'gewunden', 0.5), triton: MU('Tritonshorn', 'Triton\u2019s trumpet', 7.2, 56, 39, 20, 'gewunden', 0.35),
    nautilus: MU('Nautilus', 'Nautilus', 6.2, 60, 35, 20, 'gewunden', 0.3), kegel: MU('Kegelschnecke', 'Cone snail', 8.8, 50, 29, 20, 'glatt', 0.8), olive: MU('Olivenschnecke', 'Olive shell', 8.8, 50, 30, 16, 'glatt'), murex: MU('Stachelschnecke', 'Murex', 6.4, 60, 37, 21, 'gewunden', 0.45), fechter: MU('Fechterschnecke', 'Fighting conch', 8, 52, 33, 25, 'gewunden', 0.7), harfe: MU('Harfenschnecke', 'Harp shell', 6.8, 58, 27, 25, 'gerippt', 0.5), helm: MU('Helmschnecke', 'Helmet shell', 8.4, 50, 28, 26, 'gewunden', 0.5), sonnenuhr: MU('Sonnenuhrschnecke', 'Sundial shell', 7.4, 55, 28, 15, 'gewunden', 0.6), posthorn: MU('Posthörnchen', 'Ram\u2019s horn shell', 6, 62, 24, 6, 'gewunden', 0.7), spondylus: MU('Stachelauster', 'Thorny oyster', 6.8, 58, 35, 14, 'gerippt', 0.4), riesen: MU('Riesenmuschel', 'Giant clam', 8.8, 50, 38, 18, 'gerippt', 0.35)
  };
  // Drei Buchten. sand: trocken, nass, Körner hell und dunkel (linear), wasser: flach und tief
  D.BUCHTEN = {
    sand: { name: ['Sandbucht', 'Sandy cove'], arten: ['kamm', 'herz', 'jakob', 'venus', 'teppich', 'tell', 'messer', 'engel', 'turm', 'wendeltreppe', 'mondschnecke', 'tonnenschnecke'], sand: [[0.50, 0.35, 0.19], [0.215, 0.138, 0.07], [0.78, 0.63, 0.42], [0.12, 0.07, 0.04]], wasser: [[0.16, 0.36, 0.34], [0.02, 0.1, 0.14]] },
    fels: { name: ['Felsbucht', 'Rocky cove'], arten: ['mies', 'auster', 'napf', 'schluessel', 'seeohr', 'strandschnecke', 'kreisel', 'turban', 'wellhorn', 'spindel', 'triton'], sand: [[0.205, 0.175, 0.15], [0.07, 0.058, 0.05], [0.56, 0.5, 0.43], [0.024, 0.021, 0.022]], wasser: [[0.06, 0.2, 0.22], [0.01, 0.045, 0.07]] },
    lagune: { name: ['Lagune', 'Lagoon'], arten: ['nautilus', 'kauri', 'kegel', 'olive', 'murex', 'fechter', 'harfe', 'helm', 'sonnenuhr', 'posthorn', 'spondylus', 'riesen'], sand: [[0.74, 0.65, 0.52], [0.42, 0.34, 0.25], [0.9, 0.82, 0.72], [0.55, 0.3, 0.24]], wasser: [[0.2, 0.62, 0.6], [0.01, 0.2, 0.3]] }
  };
})(globalThis.Digle = globalThis.Digle || {});
