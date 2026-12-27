/* Digle – Werkzeuge, Tisch und Vitrine als gerechnete Netze.
   Der vierte Farbwert ist der Werkstoff: 0 Holz, 1 Stahl, 2 Borsten, 3 Lack, 4 Filz, 5 Gummi. */
(function (D) {
  'use strict';
  const { netz, punkt, raster, normalen, rausch } = D.netzbau;
  const { cos, sin, abs, sign, pow, PI } = Math;
  const HOLZ = 0, STAHL = 1, BORSTE = 2, LACK = 3, FILZ = 4, GUMMI = 5;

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

  // Breitmeissel: Schneide im Ursprung, 17 mm breit entlang x, Schaft entlang +y
  function meissel() {
    const n = netz(), st = [], stahl = [0.6, 0.59, 0.57], lack = [0.55, 0.09, 0.06];
    zug(n, st, [
      [0, 0, 0, 2.6, stahl, STAHL], [0, 8.5, 0.3, 2.6, stahl, STAHL, true], [6, 8.5, 1.6, 2.6, stahl, STAHL, true], [26, 8, 4, 3, stahl, STAHL],
      [38, 6.2, 5.7, 4, stahl, STAHL, true], [40, 6.6, 6.4, 5, lack, LACK], [82, 6.6, 6.5, 5, lack, LACK, true],
      [83, 6, 6, 5, stahl, STAHL], [97, 6, 6, 4, stahl, STAHL], [101, 7.5, 7.5, 2.4, stahl, STAHL], [103.6, 6.9, 6.9, 2, stahl, STAHL, true], [104, 0, 0, 2, stahl, STAHL]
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

  const lager = {};
  const einmal = (name, f) => () => lager[name] || (lager[name] = f());
  D.formen = {
    meissel: einmal('meissel', meissel), hammer: einmal('hammer', hammer), pinsel: einmal('pinsel', pinsel),
    schaber: einmal('schaber', schaber), nadel: einmal('nadel', nadel), balg: einmal('balg', balg),
    splitter: einmal('splitter', splitter), tisch: einmal('tisch', tisch),
    schrank: (s, z) => einmal('schrank' + s + z, () => schrank(s, z))(), MEISSEL_LANG: 104, FACH
  };
})(globalThis.Digle = globalThis.Digle || {});
