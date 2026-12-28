/* Digle – Werkzeuge, Tisch und Vitrine als gerechnete Netze.
   Der vierte Farbwert ist der Werkstoff: 0 Holz, 1 Stahl, 2 Borsten, 3 Lack, 4 Filz, 5 Gummi,
   6 Edelmetall, 7 Stahl mit Diamantkorn, 8 gedrehtes Messing, 9 Kittlack, 10 Polierleder. */
(function (D) {
  'use strict';
  const { netz, punkt, raster, normalen, rausch } = D.netzbau;
  const { cos, sin, abs, sign, pow, PI } = Math;
  const HOLZ = 0, STAHL = 1, BORSTE = 2, LACK = 3, FILZ = 4, GUMMI = 5, BLANK = 6, KORN = 7, GEDREHT = 8, KITT = 9, LEDER = 10;

  function fertig(n, stoff) {
    const m = n.pos.length / 3, far = new Uint8Array(m * 4);
    for (let i = 0; i < m; i++) {
      for (let a = 0; a < 3; a++) far[i * 4 + a] = Math.max(0, Math.min(255, Math.round(n.far[i * 3 + a] * 255)));
      far[i * 4 + 3] = stoff[i];
    }
    return { pos: new Float32Array(n.pos), nor: new Float32Array(normalen(n)), far, idx: new Uint32Array(n.idx) };
  }

  /* Körper aus Querschnitten entlang der Achse. Schnitt: [y, hx, hz, Eckigkeit, Farbe, Werkstoff].
     Ein Schnitt mit true am Ende beginnt eine neue, scharfe Kante. lage(p) dreht das Ergebnis. */
  function zug(n, stoff, schnitte, seg, lage) {
    const teile = [[]];
    schnitte.forEach((s, i) => {
      teile[teile.length - 1].push(s);
      if (s[6] && i < schnitte.length - 1) teile.push([s]);
    });
    for (const t of teile) {
      if (t.length < 2) continue;
      const w = t[1][5];
      raster(n, t.length - 1, seg, (u, v) => {
        const s = t[Math.round(u * (t.length - 1))], a = v * 2 * PI, c = cos(a), d = sin(a), e = 2 / s[3];
        const p = [s[1] * sign(c) * pow(abs(c), e), s[0] + (s[7] ? s[7](a) : 0), s[2] * sign(d) * pow(abs(d), e)];
        return [lage ? lage(p) : p, t[1][4]];
      }, false);
      while (stoff.length < n.pos.length / 3) stoff.push(w);
    }
  }

  // Breitmeissel: Schneide im Ursprung, 19 mm breit entlang x, Schaft entlang +y
  function meissel() {
    const n = netz(), st = [], stahl = [0.6, 0.59, 0.57], lack = [0.55, 0.09, 0.06];
    zug(n, st, [
      [0, 0, 0, 2.6, stahl, STAHL], [0, 9.5, 0.3, 2.6, stahl, STAHL, true], [6, 9.5, 1.7, 2.6, stahl, STAHL, true], [22, 9, 3.8, 3, stahl, STAHL],
      [34, 6.6, 6, 4, stahl, STAHL, true], [36, 7, 6.8, 5, lack, LACK], [68, 7, 6.9, 5, lack, LACK, true],
      [69, 6.2, 6.2, 5, stahl, STAHL], [79, 6.2, 6.2, 4, stahl, STAHL], [83, 7.9, 7.9, 2.4, stahl, STAHL], [85.6, 7.2, 7.2, 2, stahl, STAHL, true], [86, 0, 0, 2, stahl, STAHL]
    ], 40);
    return fertig(n, st);
  }
  // Schaber: flaches Blatt mit der Kante im Ursprung, Holzgriff entlang +y
  function schaber() {
    const n = netz(), st = [], stahl = [0.66, 0.65, 0.62], messing = [0.72, 0.54, 0.28], holz = [0.52, 0.3, 0.14];
    zug(n, st, [
      [0, 0, 0, 3, stahl, STAHL], [0, 10, 0.25, 3, stahl, STAHL, true], [3, 10.4, 0.7, 3, stahl, STAHL, true], [17, 8.6, 0.9, 3, stahl, STAHL], [27, 3.2, 1.6, 2.6, stahl, STAHL], [40, 2, 1.8, 2.2, stahl, STAHL, true],
      [40, 4.4, 4.4, 2, messing, STAHL, true], [41, 4.7, 4.7, 2, messing, STAHL], [49, 5, 5, 2, messing, STAHL, true],
      [49.4, 5.2, 5, 2, holz, HOLZ], [60, 6.6, 5.8, 2, holz, HOLZ], [80, 6.8, 6, 2, holz, HOLZ], [100, 5.4, 5, 2, holz, HOLZ], [114, 6.4, 5.8, 2, holz, HOLZ], [120, 4.6, 4.2, 2, holz, HOLZ], [122, 0, 0, 2, holz, HOLZ]
    ], 36);
    return fertig(n, st);
  }
  // Präpariernadel: Spitze im Ursprung, Griff entlang +y
  function nadel() {
    const n = netz(), st = [], stahl = [0.68, 0.68, 0.66], messing = [0.74, 0.56, 0.3], lack = [0.62, 0.36, 0.07];
    zug(n, st, [
      [0, 0, 0, 2, stahl, STAHL], [0.2, 0.25, 0.25, 2, stahl, STAHL], [12, 0.8, 0.8, 2, stahl, STAHL], [34, 1.3, 1.3, 2, stahl, STAHL, true],
      [34, 3, 3, 2, messing, STAHL, true], [36, 3.5, 3.5, 2, messing, STAHL], [46, 3.9, 3.9, 2, messing, STAHL, true],
      [46.4, 3.7, 3.7, 6, lack, LACK], [60, 4.4, 4.4, 6, lack, LACK], [92, 4, 4, 6, lack, LACK], [108, 3, 3, 4, lack, LACK], [111, 2, 2, 2, lack, LACK], [112, 0, 0, 2, lack, LACK]
    ], 30);
    return fertig(n, st);
  }
  // Blasebalg: Düse im Ursprung, Gummiball entlang +y
  function balg() {
    const n = netz(), st = [], gummi = [0.42, 0.13, 0.09], duese = [0.72, 0.54, 0.28];
    zug(n, st, [
      [3, 0, 0, 2, duese, STAHL], [0, 1.3, 1.3, 2, duese, STAHL, true], [0, 2, 2, 2, duese, STAHL, true], [16, 2.6, 2.6, 2, duese, STAHL], [27, 4.2, 4.2, 2, duese, STAHL], [31, 6.4, 6.4, 2, duese, STAHL, true],
      [31, 5.6, 5.6, 2, gummi, GUMMI], [36, 7.4, 7.4, 2, gummi, GUMMI], [44, 13, 13, 2, gummi, GUMMI], [54, 17, 17, 2, gummi, GUMMI], [66, 18.4, 18.4, 2, gummi, GUMMI], [78, 16.6, 16.6, 2, gummi, GUMMI], [87, 11, 11, 2, gummi, GUMMI], [91, 5.4, 5.4, 2, gummi, GUMMI], [93, 3.4, 3.4, 2, gummi, GUMMI], [97, 3, 3, 2, gummi, GUMMI], [98, 0, 0, 2, gummi, GUMMI]
    ], 40);
    return fertig(n, st);
  }
  // Schlagfläche im Ursprung, Schlagrichtung −y, Stiel entlang +x
  function hammer() {
    const n = netz(), st = [], stahl = [0.42, 0.42, 0.43], blank = [0.66, 0.65, 0.63], holz = [0.62, 0.4, 0.2];
    zug(n, st, [
      [0, 0, 0, 2, blank, STAHL], [0, 7.4, 7.4, 2, blank, STAHL, true], [1.2, 8.4, 8.4, 2, blank, STAHL], [7, 8.4, 8.4, 2, stahl, STAHL, true],
      [10, 6.6, 6.6, 2.4, stahl, STAHL], [14, 7.4, 7.4, 5, stahl, STAHL], [30, 7.4, 7.4, 5, stahl, STAHL], [34, 6.6, 6.8, 5, stahl, STAHL],
      [47, 1.7, 6.6, 5, stahl, STAHL, true], [48, 0.9, 6, 4, blank, STAHL, true], [48, 0, 0, 4, blank, STAHL]
    ], 40);
    const q = (p) => [p[1], 22 + p[0], p[2]];
    zug(n, st, [
      [-9.5, 0, 0, 2.4, holz, HOLZ], [-9.5, 4.2, 2.9, 2.4, holz, HOLZ, true], [9, 4.4, 3, 2.4, holz, HOLZ], [30, 4.2, 3, 2.3, holz, HOLZ],
      [62, 4.4, 3.4, 2.2, holz, HOLZ], [100, 6.2, 4.6, 2.2, holz, HOLZ], [128, 5.8, 4.4, 2.2, holz, HOLZ], [138, 4.4, 3.4, 2.1, holz, HOLZ], [140, 0, 0, 2, holz, HOLZ]
    ], 28, (p) => q([p[0], p[1], -p[2]]));
    return fertig(n, st);
  }
  // Geologenpickel: Spitze im Ursprung, Schlagrichtung −y, Stiel entlang +x auf Höhe 46
  function pickel() {
    const n = netz(), st = [], stahl = [0.36, 0.36, 0.38], blank = [0.68, 0.67, 0.64], rot = [0.6, 0.1, 0.06], gummi = [0.16, 0.17, 0.19], K = 7;
    const bogen = (p) => { const u = Math.min(1, (p[1] - 46) / 46); return [p[0] - K + K * (p[1] < 46 ? u * u : 0), p[1], p[2]]; };
    zug(n, st, [
      [0, 0, 0, 2.4, blank, STAHL], [0.15, 0.4, 0.4, 2.4, blank, STAHL], [9, 2, 2, 3, blank, STAHL, true], [9.2, 2.1, 2.1, 4, stahl, STAHL], [24, 3.7, 3.9, 5, stahl, STAHL], [37, 5.6, 6, 5, stahl, STAHL], [46, 7.4, 7.2, 5, stahl, STAHL], [55, 6, 6.2, 5, stahl, STAHL],
      [60, 5.4, 5.6, 5, stahl, STAHL], [63, 6.8, 6.8, 5, stahl, STAHL, true], [72, 6.8, 6.8, 5, stahl, STAHL], [73, 6.2, 6.2, 5, blank, STAHL, true], [73, 0, 0, 5, blank, STAHL]
    ], 36, bogen);
    zug(n, st, [
      [-15, 0, 0, 2.4, rot, LACK], [-15, 4.2, 3.4, 2.4, rot, LACK, true], [2, 4.6, 3.6, 2.4, rot, LACK], [20, 4, 3.2, 2.4, rot, LACK], [66, 4.2, 3.4, 2.4, rot, LACK, true],
      [66, 5.6, 4.6, 2.4, gummi, GUMMI, true], [68, 6.2, 5, 2.4, gummi, GUMMI], [84, 5.6, 4.6, 2.4, gummi, GUMMI], [100, 6.4, 5.2, 2.4, gummi, GUMMI], [118, 5.8, 4.8, 2.4, gummi, GUMMI], [136, 6.8, 5.4, 2.4, gummi, GUMMI], [141, 5.6, 4.6, 2.4, gummi, GUMMI, true], [142, 0, 0, 2.4, gummi, GUMMI]
    ], 30, (p) => [p[1], 46 + p[0], -p[2]]);
    return fertig(n, st);
  }
  // ---------- Strand ----------
  // Handschaufel: Spitze im Ursprung, gewölbtes Blatt, Stiel entlang +y
  function schaufel() {
    const n = netz(), st = [], stahl = [0.62, 0.63, 0.64], lack = [0.14, 0.44, 0.5], holz = [0.6, 0.4, 0.22], messing = [0.72, 0.54, 0.28], bogen = (p) => [p[0], p[1], p[2] + (p[1] < 52 ? 0.032 * p[0] * p[0] * (1 - p[1] / 70) - 3.2 * sin(PI * Math.min(1, p[1] / 52)) : 0)];
    zug(n, st, [
      [0, 0, 0, 2, stahl, STAHL], [0.4, 3, 0.25, 2.4, stahl, STAHL], [4, 7.4, 0.5, 2.6, stahl, STAHL], [11, 10.6, 0.7, 2.8, stahl, STAHL, true], [11, 10.6, 0.75, 2.8, lack, LACK], [24, 12.2, 0.8, 3, lack, LACK], [38, 11.6, 0.9, 3, lack, LACK], [46, 7.4, 1.6, 2.6, lack, LACK], [52, 3.4, 2.6, 2.2, lack, LACK], [64, 2.9, 2.9, 2, lack, LACK, true],
      [64, 4.6, 4.6, 2, messing, STAHL, true], [66, 5, 5, 2, messing, STAHL], [73, 5.2, 5.2, 2, messing, STAHL, true],
      [73.4, 5.2, 5, 2, holz, HOLZ], [86, 6.4, 6, 2, holz, HOLZ], [104, 5.6, 5.3, 2, holz, HOLZ], [122, 6.6, 6.2, 2, holz, HOLZ], [130, 5, 4.8, 2, holz, HOLZ], [132, 0, 0, 2, holz, HOLZ]
    ], 40, bogen);
    return fertig(n, st);
  }
  // Suchstab: dünner Stahl, Spitze im Ursprung, Quergriff oben
  function stab() {
    const n = netz(), st = [], stahl = [0.7, 0.7, 0.69], holz = [0.5, 0.29, 0.14], messing = [0.74, 0.56, 0.3];
    zug(n, st, [[0, 0, 0, 2, stahl, STAHL], [5, 1.1, 1.1, 2, stahl, STAHL], [7, 1.5, 1.5, 2, stahl, STAHL], [112, 1.5, 1.5, 2, stahl, STAHL, true], [112, 3, 3, 2, messing, STAHL, true], [122, 3.4, 3.4, 2, messing, STAHL, true], [122, 0, 0, 2, messing, STAHL]], 24);
    zug(n, st, [[-24, 0, 0, 2, holz, HOLZ], [-23.4, 3, 3, 2, holz, HOLZ], [-20, 4.6, 4.6, 2, holz, HOLZ], [0, 5.2, 5.2, 2, holz, HOLZ], [20, 4.6, 4.6, 2, holz, HOLZ], [23.4, 3, 3, 2, holz, HOLZ], [24, 0, 0, 2, holz, HOLZ]], 28, (p) => [p[1], 124 - p[0], p[2]]);
    return fertig(n, st);
  }
  // Handharke: fünf gebogene Zinken, Spitzen auf y = 0 entlang x, Stiel entlang +y
  function harke() {
    const n = netz(), st = [], stahl = [0.5, 0.5, 0.52], holz = [0.66, 0.44, 0.24], messing = [0.72, 0.54, 0.28];
    for (let i = -2; i <= 2; i++) zug(n, st, [[0, 0, 0, 2, stahl, STAHL], [1.4, 0.7, 0.7, 2, stahl, STAHL], [7, 1.1, 1.1, 2, stahl, STAHL], [13, 1.2, 1.2, 2, stahl, STAHL], [19, 1.3, 1.3, 2, stahl, STAHL], [27, 1.3, 1.3, 2, stahl, STAHL]], 12, (p) => { const t = p[1] / 27; return [p[0] + i * 5 * (1 - 0.72 * t * t), p[1], p[2] - 6 * (1 - t) * (1 - t)]; });
    zug(n, st, [[24, 0, 0, 3, stahl, STAHL], [24, 4.6, 1.8, 3, stahl, STAHL, true], [31, 4.2, 2.2, 3, stahl, STAHL], [36, 2, 2, 2, stahl, STAHL], [48, 2, 2, 2, stahl, STAHL, true], [48, 4.2, 4.2, 2, messing, STAHL, true], [55, 4.8, 4.8, 2, messing, STAHL, true], [55.4, 4.8, 4.6, 2, holz, HOLZ], [70, 6, 5.6, 2, holz, HOLZ], [92, 5.2, 4.9, 2, holz, HOLZ], [116, 6.2, 5.8, 2, holz, HOLZ], [122, 4.6, 4.4, 2, holz, HOLZ], [124, 0, 0, 2, holz, HOLZ]], 30);
    return fertig(n, st);
  }
  // Kelle: spitzes, flaches Blatt für die Arbeit direkt an der Schale
  function kelle() {
    const n = netz(), st = [], stahl = [0.7, 0.7, 0.68], holz = [0.46, 0.25, 0.12], messing = [0.74, 0.56, 0.3];
    zug(n, st, [[0, 0, 0, 2, stahl, STAHL], [0.4, 0.6, 0.15, 2, stahl, STAHL], [14, 5.6, 0.45, 3, stahl, STAHL], [24, 6.4, 0.6, 3, stahl, STAHL], [31, 4, 0.9, 2.6, stahl, STAHL], [36, 1.5, 1.4, 2, stahl, STAHL], [48, 1.5, 1.5, 2, stahl, STAHL, true], [48, 3.4, 3.4, 2, messing, STAHL, true], [54, 3.9, 3.9, 2, messing, STAHL, true], [54.4, 3.9, 3.8, 2, holz, HOLZ], [68, 5, 4.7, 2, holz, HOLZ], [90, 4.4, 4.2, 2, holz, HOLZ], [104, 5.2, 4.9, 2, holz, HOLZ], [109, 3.8, 3.6, 2, holz, HOLZ], [111, 0, 0, 2, holz, HOLZ]], 30);
    return fertig(n, st);
  }
  // Borstenspitze im Ursprung, Stiel entlang +y
  function pinsel() {
    const n = netz(), st = [], b1 = [0.78, 0.62, 0.4], b2 = [0.5, 0.34, 0.18], blech = [0.72, 0.62, 0.42], lack = [0.07, 0.2, 0.24];
    const zack = (h) => (a) => h * (rausch(cos(a) * 9 + 20, sin(a) * 9 + 20, h) - 0.5);
    zug(n, st, [
      [2.2, 0, 0, 2, b1, BORSTE], [0.5, 5, 2.2, 2.2, b1, BORSTE, false, zack(3.4)], [5, 7, 3.6, 2.2, b1, BORSTE, false, zack(1.5)], [14, 7.4, 4.4, 2.3, b1, BORSTE],
      [24, 6.4, 4.2, 2.3, b2, BORSTE, true], [24, 6.9, 4.6, 2.3, blech, STAHL, true], [26, 7, 4.7, 2.3, blech, STAHL], [27, 6.7, 4.5, 2.3, blech, STAHL], [38, 5.4, 4.3, 2.1, blech, STAHL, true],
      [38.2, 5, 4, 2, lack, LACK], [48, 5.4, 4.5, 2, lack, LACK], [62, 6, 5, 2, lack, LACK], [84, 4, 3.6, 2, lack, LACK], [112, 3, 2.8, 2, lack, LACK], [128, 3.6, 3.4, 2, lack, LACK], [132, 2.2, 2, 2, lack, LACK], [133, 0, 0, 2, lack, LACK]
    ], 44);
    return fertig(n, st);
  }

  // ---------- Schleifmaschine ----------
  // Scheibe, Achse y, Oberseite in y = 0, Radius 40. weich = Polierscheibe aus Leder
  function scheibe(weich) {
    const n = netz(), st = [], messing = [0.78, 0.6, 0.34], f = weich ? [0.62, 0.44, 0.28] : [0.56, 0.57, 0.6], w = weich ? LEDER : KORN;
    zug(n, st, [
      [-6, 0, 0, 2, messing, GEDREHT], [-6, 13, 13, 2, messing, GEDREHT, true], [-5, 13.8, 13.8, 2, messing, GEDREHT, true], [-5, 33, 33, 2, messing, GEDREHT, true], [-6, 33.8, 33.8, 2, messing, GEDREHT, true], [-6, 38.6, 38.6, 2, messing, GEDREHT, true], [-5.5, 39.3, 39.3, 2, messing, GEDREHT, true], [-2.4, 40, 40, 2, messing, GEDREHT, true], [-2.4, 40.4, 40.4, 2, f, w], [-0.5, 40.4, 40.4, 2, f, w], [0, 39.8, 39.8, 2, f, w, true], [0, 30, 30, 2, f, w], [0, 20, 20, 2, f, w], [0, 10, 10, 2, f, w, true],
      [0, 9, 9, 2, messing, GEDREHT, true], [1.6, 8.4, 8.4, 2, messing, GEDREHT, true], [1.6, 4.4, 4.4, 6, messing, GEDREHT, true], [4.4, 4.2, 4.2, 6, messing, GEDREHT, true], [4.4, 0, 0, 6, messing, GEDREHT]
    ], 120);
    return fertig(n, st);
  }
  // Kittstock: hält den Stein von unten, Kelch in y = 0
  function kitt() {
    const n = netz(), st = [], messing = [0.78, 0.6, 0.34], stahl = [0.62, 0.62, 0.63], wachs = [0.2, 0.09, 0.06], holz = [0.34, 0.2, 0.11];
    zug(n, st, [
      [-46, 0, 0, 2, holz, HOLZ], [-46, 21, 21, 2, holz, HOLZ, true], [-43, 21.5, 21.5, 2, holz, HOLZ], [-40, 20, 20, 2, holz, HOLZ, true], [-40, 7, 7, 2, messing, GEDREHT, true], [-34, 6.4, 6.4, 2, messing, GEDREHT], [-32, 3.6, 3.6, 2, messing, GEDREHT, true],
      [-32, 2.7, 2.7, 2, stahl, GEDREHT, true], [-9.4, 2.7, 2.7, 2, stahl, GEDREHT, true], [-9.4, 3.3, 3.3, 2, messing, GEDREHT, true], [-8.8, 3.6, 3.6, 2, messing, GEDREHT, true], [-7.4, 3.6, 3.6, 2, messing, GEDREHT, true], [-7.1, 3.3, 3.3, 2, messing, GEDREHT, true], [-6.6, 3.3, 3.3, 2, messing, GEDREHT, true], [-6.4, 3.8, 3.8, 2, messing, GEDREHT, true], [-2.9, 4.6, 4.6, 2, messing, GEDREHT, true], [-2.4, 4.4, 4.4, 2, messing, GEDREHT, true], [-2.4, 4.3, 4.3, 2, wachs, KITT], [-1.7, 4.25, 4.25, 2, wachs, KITT], [-0.6, 3.7, 3.7, 2, wachs, KITT], [0.4, 2.5, 2.5, 2, wachs, KITT], [0.9, 0, 0, 2, wachs, KITT]
    ], 48);
    // Teilrad mit 48 Zähnen: rastet jede Facette am richtigen Platz ein
    zug(n, st, [[-13.6, 2.7, 2.7, 2, messing, GEDREHT], [-13.6, 9.2, 9.2, 2, messing, GEDREHT, true], [-13.3, 9.6, 9.6, 2, messing, GEDREHT, true], [-12.1, 9.6, 9.6, 2, messing, GEDREHT, true], [-11.8, 9.2, 9.2, 2, messing, GEDREHT, true], [-11.8, 6.4, 6.4, 2, messing, GEDREHT, true], [-11.4, 6, 6, 2, messing, GEDREHT, true], [-11.4, 2.7, 2.7, 2, messing, GEDREHT]], 192,
      (p) => { const r = Math.hypot(p[0], p[2]); if (r < 8) return p; const k = 1 + 0.075 * Math.max(-1, Math.min(1, 1.8 * cos(Math.atan2(p[2], p[0]) * 48))) - 0.05; return [p[0] * k, p[1], p[2] * k]; });
    return fertig(n, st);
  }

  // Lack zwischen Kelch und schrägem Stein, Radius 1
  function lacktropfen() { const n = netz(), st = [], w = [0.2, 0.09, 0.06], l = []; for (let i = 0; i <= 12; i++) { const a = -PI / 2 + PI * i / 12; l.push([sin(a), cos(a), cos(a), 2, w, KITT]); } zug(n, st, l, 28); return fertig(n, st); }

  // Samtkissen in der Vitrine, liegt auf y = 0
  function kissen() {
    const n = netz(), st = [], sg = (x, p) => sign(x) * Math.pow(Math.abs(x), p);
    raster(n, 20, 44, (u, v) => { const a = u * PI, w = v * 2 * PI, r = Math.pow(Math.max(sin(a), 0), 0.5), kante = 1 - 0.1 * Math.pow(Math.abs(sin(2 * w)), 2); return [[17 * r * sg(cos(w), 0.62) * kante, 5.4 + 5.2 * sg(cos(a), 0.8) - 1.6 * Math.max(0, cos(a)) * (1 - r), 13 * r * sg(sin(w), 0.62) * kante], [0.2, 0.024, 0.05]]; }, true);
    while (st.length < n.pos.length / 3) st.push(FILZ); return fertig(n, st);
  }

  // Kleiner Gipssplitter, kantig
  function splitter() {
    const n = netz(), z = D.zufall('splitter'), ecken = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((p) => p.map((x) => x * (0.65 + z() * 0.5) + (z() - 0.5) * 0.3));
    for (const [a, b, c] of [[2, 4, 0], [2, 0, 5], [2, 5, 1], [2, 1, 4], [3, 0, 4], [3, 5, 0], [3, 1, 5], [3, 4, 1]]) {
      n.teile++;
      const i = punkt(n, ecken[a], [1, 1, 1]); punkt(n, ecken[b], [1, 1, 1]); punkt(n, ecken[c], [1, 1, 1]);
      n.idx.push(i, i + 1, i + 2);
    }
    return fertig(n, new Array(n.pos.length / 3).fill(0));
  }

  function tisch() {
    const g = 1500;
    return { pos: new Float32Array([-g, 0, -g, -g, 0, g, g, 0, g, g, 0, -g]), nor: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), far: new Uint8Array(16).fill(255), idx: new Uint32Array([0, 1, 2, 0, 2, 3]) };
  }

  // Schrank mit Fächern: spalten × zeilen, je Fach b × h × t mm, Vorderkante bei z = 0
  const FACH = { b: 54, h: 50, t: 46, d: 4 };
  function schrank(spalten, zeilen) {
    const n = netz(), st = [], holz = [0.36, 0.2, 0.1], filz = [0.035, 0.11, 0.1], { b, h, t, d } = FACH;
    const B = spalten * (b + d) + d, H = zeilen * (h + d) + d;
    const kasten = (x0, y0, z0, x1, y1, z1, farbe, w) => {
      const f = (o, u, v) => { raster(n, 1, 1, (a, c) => [[0, 1, 2].map((k) => o[k] + u[k] * a + v[k] * c), farbe], false); };
      const X = x1 - x0, Y = y1 - y0, Z = z1 - z0;
      f([x0, y0, z1], [X, 0, 0], [0, Y, 0]); f([x1, y0, z0], [-X, 0, 0], [0, Y, 0]);
      f([x1, y0, z1], [0, 0, -Z], [0, Y, 0]); f([x0, y0, z0], [0, 0, Z], [0, Y, 0]);
      f([x0, y1, z1], [X, 0, 0], [0, 0, -Z]); f([x0, y0, z0], [X, 0, 0], [0, 0, Z]);
      while (st.length < n.pos.length / 3) st.push(w);
    };
    kasten(-B / 2, 0, -t - 5, B / 2, H, -t, filz, FILZ);
    for (let i = 0; i <= spalten; i++) kasten(-B / 2 + i * (b + d), 0, -t, -B / 2 + i * (b + d) + d, H, 0, holz, HOLZ);
    for (let j = 0; j <= zeilen; j++) {
      kasten(-B / 2, j * (h + d), -t, B / 2, j * (h + d) + d, 0.4, holz, HOLZ);
      if (j < zeilen) for (let i = 0; i < spalten; i++) { const x = -B / 2 + d + i * (b + d); kasten(x + 3, j * (h + d) + d, -t + 3, x + b - 3, j * (h + d) + d + 1.2, -4, filz, FILZ); }
    }
    // Rahmen und Wand dahinter
    kasten(-B / 2 - 9, -9, -t - 5, -B / 2, H + 9, 3, holz, HOLZ); kasten(B / 2, -9, -t - 5, B / 2 + 9, H + 9, 3, holz, HOLZ);
    kasten(-B / 2 - 9, H, -t - 5, B / 2 + 9, H + 9, 3, holz, HOLZ); kasten(-B / 2 - 9, -9, -t - 5, B / 2 + 9, 0, 3, holz, HOLZ);
    kasten(-900, -700, -t - 12, 900, 900, -t - 5, [0.13, 0.12, 0.11], FILZ);
    const m = fertig(n, st);
    m.B = B; m.H = H;
    m.fach = (i) => { const s = i % spalten, z = zeilen - 1 - Math.floor(i / spalten); return [-B / 2 + d + s * (b + d) + b / 2, z * (h + d) + d + 1.2, -t / 2 + 2]; };
    return m;
  }

  D.formbau = { zug, fertig, BLANK };
  const lager = {};
  const einmal = (name, f) => () => lager[name] || (lager[name] = f());
  D.formen = {
    meissel: einmal('meissel', meissel), hammer: einmal('hammer', hammer), pickel: einmal('pickel', pickel), pinsel: einmal('pinsel', pinsel),
    schaufel: einmal('schaufel', schaufel), stab: einmal('stab', stab), harke: einmal('harke', harke), kelle: einmal('kelle', kelle),
    schaber: einmal('schaber', schaber), nadel: einmal('nadel', nadel), balg: einmal('balg', balg),
    scheibe: einmal('scheibe', () => scheibe(false)), polierscheibe: einmal('polierscheibe', () => scheibe(true)), kitt: einmal('kitt', kitt), lacktropfen: einmal('lacktropfen', lacktropfen), kissen: einmal('kissen', kissen),
    splitter: einmal('splitter', splitter), tisch: einmal('tisch', tisch),
    schrank: (s, z) => einmal('schrank' + s + z, () => schrank(s, z))(), MEISSEL_LANG: 86, FACH
  };
})(globalThis.Digle = globalThis.Digle || {});
