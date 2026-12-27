/* Digle – dreissig weitere Muscheln und Schnecken als gerechnete 3D-Modelle. Schnecken wachsen als Röhre auf einer
   Kegelspirale, Muscheln vom Wirbel aus: Jede Wachstumslinie ist derselbe Umriss, nur grösser. */
(function (D) {
  'use strict';
  const { sin, cos, sqrt, PI, abs, pow, exp, min, max, sign, floor } = Math, { netz, punkt, raster, rausch, klappe } = D.netzbau;
  const klemm = (x, a, b) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t, misch = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const weich = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, lies = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]];
  const hoch = (x, e) => sign(x) * pow(abs(x), e), bruch = (x) => x - floor(x), F = (h) => [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16) / 255);
  // Rauschen rund um den Rand, ohne Sprung an der Naht
  const um = (w, k, z) => rausch(cos(w) * k + 9, sin(w) * k + 9, z);
  const WEISS = [0.97, 0.94, 0.88], welle = (x) => 0.5 + 0.5 * cos(x);
  // Farben je Art: drei Spielarten, jede mit Grund, Hell und Zeichnung
  const FARBEN = {
    nautilus: ['f3e6d2 fbf5ea a8481f', 'f0dcc4 faf0e2 8a3416', 'efe4da fbf7f2 b86038'], wellhorn: ['c9ad84 ece0c4 7c5a3a', 'b9a894 e6ddd0 6a5a50', 'd0a070 f0dcb8 8c5226'], wendeltreppe: ['e9dfd2 fcf9f3 c9b7a2', 'dcc3ab faf1e6 a98367', 'd8d4d4 f8f7f6 a9a3a6'],
    strandschnecke: ['4d4a44 8d8573 2b2927', '8a5a2c d09a58 4c2c12', '97a05a d2d59a 5c622e'], mondschnecke: ['cdb193 f0e2cc 8c5e3c', 'b9a9a0 e9e0d8 6d5a52', 'dcb88c f7e8cc a06a34'], kreisel: ['e3b9a4 f7e6d8 b23c30', 'd9b98a f6e8c8 a0602a', 'cdb0c4 f2e4ee 8a4270'],
    napf: ['a89878 dccfae 5e5240', '8d8f86 c9cabd 45484a', 'b88a5c e6c99c 6a4122'], schluessel: ['c7a79c f0dfd6 7e4a4a', 'b7ab92 e8e0ca 5f5340', 'a99fb2 e2dce8 574a66'], seeohr: ['8c4630 c98a68 4c6a5a', '5c6e58 a4b494 7c3c30', '7a5240 b89a80 3c5c6c'],
    kegel: ['e8d6b4 faf2de 6e2e14', 'f0e4d0 fdf8ee 3c2820', 'e0a860 f8e4b8 8a4414'], olive: ['c9a878 f2e2c0 5c3a22', 'a8946e e4d8b4 3e3a26', 'd2b0a0 f6e6dc 7c4436'], murex: ['d8b690 f6e8d0 9c5a34', 'c49c80 f0dccc 6c3a28', 'e2cdb8 fbf4ea b27a60'],
    triton: ['d8a878 f6e6cc 7a3c1c', 'c49068 f0dcc0 5c2c18', 'e0c09c faf0dc 96582c'], fechter: ['d8a688 f8e6d4 a8583c', 'c89a78 f2dec6 7c4a30', 'e2b8a0 fcefe4 c06c54'], harfe: ['d09a78 f6e0cc 8c3c2c', 'c0907c f0dcd4 74343c', 'dcae80 faead0 a05428'],
    tonnenschnecke: ['cfa678 f4e4c6 96602f', 'c2ac90 f0e6d6 7c6448', 'd8b48c faecd2 a86c38'], spindel: ['dcc4a0 f8eed8 a87a4c', 'cfb8a8 f4eae2 8c6858', 'e2cca8 fcf4e0 b88850'], helm: ['d8a07c f6dcc4 8c4028', 'cf9a6c f4dcb6 7a4020', 'e0b498 faeade a4543c'],
    posthorn: ['ece4d6 fcfaf4 c9b9a2', 'e4dccf faf7f0 b9a890', 'eee2d4 fdfaf6 d0b8a0'], sonnenuhr: ['d6b48c f6e8ce 8a5630', 'ccb094 f2e6d4 6e4a34', 'dcba9a faeedc 9c5c3c'],
    jakob: ['d88868 f4cdb4 a84832', 'dca878 f8e2bc a4602c', 'c9a0a4 f2dcdc 84485a'], mies: ['25304a 5a6c8c 121826', '2b2a3c 6c6884 151420', '3a3428 8a7a54 1c1812'], auster: ['a89c8c dcd4c4 5e564c', '9a9890 d2d2ca 4e5050', 'b4a088 e4d6be 6e5a44'],
    venus: ['dcc4a4 f6eada b08c64', 'd4b8b0 f4e6e2 a07870', 'cfc4a8 f2ecd8 948660'], teppich: ['d6bc90 f4e6c4 7c5434', 'c4b49c eee4d0 5c4e40', 'dcb49c f8e6d8 944c38'], tell: ['f0b0a8 fce4de d8706c', 'f4cc98 fdf0d8 dc9850', 'e0b4cc f8e6f0 b8709c'],
    messer: ['8c8458 d4c898 4c4428', '9c7c54 dcc49c 583c20', '7c8468 c8ccb0 40462c'], riesen: ['e4d8c0 faf6ea b8a684', 'dcd4c8 f8f5f0 a89c8c', 'e8d4b0 fcf4de c4a26c'], spondylus: ['d8543c f6b49c 9c2c20', 'dc8440 f8d4a0 a4501c', 'b05c84 f0c0d4 743054'], engel: ['efe8dc fdfbf6 d4c6b0', 'ecdcd4 fcf6f2 d0b0a4', 'e8e6dc fbfaf5 c8c4b0']
  };
  const topf = {}, farben = (art, i) => { const k = art + i; if (!topf[k]) { const [a, b, c] = FARBEN[art][i].split(' ').map(F); topf[k] = { a, b, c }; } return topf[k]; };

  // ---------- Schnecken ----------
  /* Querschnitt der letzten Windung: breit nach aussen, innen zur Achse, oben zur Spitze, unten zur Mündung.
     kegelig 1 = gerade Flanke nach unten, kanal = schmaler Ausguss. dorn(s, t) = zusätzliche Länge nach aussen. */
  function haus(o) {
    const n = netz(), total = o.windungen * 2 * PI, b = Math.log(o.wachstum) / (2 * PI), innen = o.innen === undefined ? o.breit : o.innen, tiefe = o.mund === undefined ? 0.5 : o.mund;
    const quer = (s, t) => {
      const c = cos(s), si = sin(s), l = pow(weich(total - (o.lippeAb || 0.6), total, t), 2), aus = 1 + (o.lippe || 0) * l * weich(-0.2, 0.6, c); let x = hoch(c, o.ex || 1) * (c > 0 ? o.breit : innen) * aus;
      const y = (si > 0 ? o.oben * pow(si, o.ey || 1) * (1 + (o.lippeOben || 0) * l) : -o.unten * mix(pow(-si, o.eu || 1), 1 - abs(c), o.kegelig || 0));
      if (si < 0 && o.kanal) x *= 1 - o.kanal * weich(0.1, 0.8, -si) * (1 - 0.4 * weich(0.8, 1, -si));
      return [x, y];
    };
    const ort = (th, s, skala, zurueck) => {
      const t = th - (zurueck || 0), e = exp(b * (t - total)), k = skala === undefined ? 1 : skala, [x, y] = quer(s, t), r = 1 + (o.relief ? o.relief(s, t, total) : 0), d = o.dorn && k === 1 ? o.dorn(s, t, total) : 0, sb = o.schwung ? o.schwung * (-y / o.unten) * weich(0, 1, -sin(s)) : 0;
      const R = o.rc + (x * r + d * cos(s)) * k, Y = -o.h + (y * r + d * sin(s)) * k; return [e * (R * cos(t) - sb * sin(t) * 0.3), e * Y, e * (R * sin(t) + sb * cos(t) * 0.3)];
    };
    const nv = o.nv || 64, nu = Math.round(o.windungen * (o.fein || 60));
    const g = raster(n, nu, nv, (u, v) => { const th = u * total, s = v * 2 * PI; return [ort(th, s), o.farbe(s, th, total)]; }, true);
    raster(n, 8, nv, (u, v) => { const s = v * 2 * PI; return [ort(total, s, 1 - u, tiefe * sin(u * PI / 2)), misch(o.rachen || WEISS, o.dunkel || [0.3, 0.17, 0.11], weich(0.15, 1, u))]; }, true);
    n.teile++; const m = punkt(n, ort(0, 0, 0.001), o.farbe(0, 0, total)); for (let j = 0; j < nv; j++) n.idx.push(m, g[0][j + 1], g[0][j]);
    const rand = []; for (let j = 0; j < nv; j += 2) rand.push(lies(n.pos, g[nu][j])); rand.push(lies(n.pos, m));
    return { n, huelle: { pos: n.pos.slice(), idx: n.idx.slice() }, rand };
  }
  // Winkelabstand auf dem Querschnitt, 0 = Schulter bei w
  const bei = (s, w, breit) => { let d = s - w; d -= Math.round(d / (2 * PI)) * 2 * PI; return exp(-(d * d) / (breit * breit)); };
  const zacken = (t, n, schaerfe) => pow(welle(t * n), schaerfe);

  const SCHNECKEN = {
    nautilus: (P) => haus({ windungen: 2.3, wachstum: 3.1, rc: 0.56, h: 0, breit: 0.46, innen: 0.5, oben: 0.43, unten: 0.43, mund: 0.75, fein: 110, nv: 56, rachen: [0.98, 0.95, 0.9], dunkel: [0.75, 0.62, 0.5], relief: (s, t) => 0.004 * sin(t * 40),
      farbe: (s, t, T) => { const w = cos(s), alt = weich(T - 0.7, T - 2.6, t), st = welle(t * 11 + 1.6 * sin(abs(sin(s)) * 2.4) + 0.8 * rausch(t * 3, sin(s) * 2, 4)); return misch(misch(P.b, P.a, 0.4 * rausch(t * 2, s, 1)), P.c, weich(0.5, 0.68, st) * alt * weich(-0.75, 0, w) * 0.95); } }),
    wellhorn: (P) => haus({ windungen: 6.6, wachstum: 1.72, rc: 0.5, h: 1.72, breit: 0.56, oben: 0.62, unten: 0.98, kanal: 0.25, lippe: 0.12, fein: 70, relief: (s, t) => 0.05 * cos(t * 11 + sin(s)) * weich(-0.8, 0.5, sin(s)) + 0.012 * cos(s * 26),
      farbe: (s, t) => misch(misch(P.a, P.b, 0.35 + 0.4 * welle(s * 13)), P.c, 0.55 * weich(0.5, 0.72, rausch(t * 1.6, s * 1.4, 2))) }),
    wendeltreppe: (P) => haus({ windungen: 7.5, wachstum: 1.52, rc: 0.5, h: 2.5, breit: 0.44, oben: 0.44, unten: 0.44, lippe: 0.12, fein: 130, nv: 48, dorn: (s, t) => 0.13 * pow(welle(t * 11), 14), farbe: (s, t) => misch(P.a, P.b, 0.25 + 0.75 * pow(welle(t * 11), 6)) }),
    strandschnecke: (P) => haus({ windungen: 5, wachstum: 1.95, rc: 0.5, h: 1.05, breit: 0.62, innen: 0.5, oben: 0.6, unten: 0.72, rachen: [0.62, 0.5, 0.4], dunkel: [0.12, 0.07, 0.05], relief: (s, t) => 0.014 * cos(s * 18) + 0.01 * sin(t * 23), farbe: (s, t) => misch(misch(P.a, P.b, weich(0.55, 0.85, welle(s * 7)) * 0.75), P.c, 0.6 * weich(0.45, 0.7, rausch(t * 2.5, s * 3, 5))) }),
    mondschnecke: (P) => haus({ windungen: 4.4, wachstum: 2.6, rc: 0.5, h: 0.72, breit: 0.64, innen: 0.46, oben: 0.62, unten: 0.7, relief: (s, t) => 0.003 * sin(t * 50), farbe: (s, t) => { const b = weich(0.72, 0.9, welle(s * 5 + 0.6)); return misch(misch(P.b, P.a, 0.65 * welle(s - 1.2)), P.c, 0.7 * b * weich(0.35, 0.6, rausch(t * 5, s * 2, 3))); } }),
    kreisel: (P) => haus({ windungen: 7, wachstum: 1.52, rc: 0.5, h: 1.42, breit: 0.56, innen: 0.44, oben: 0.66, unten: 0.24, ey: 1.5, relief: (s, t) => 0.022 * cos(s * 15) + 0.018 * weich(0, 0.4, sin(s)) * cos(t * 26) * welle(s * 15), farbe: (s, t) => misch(misch(P.b, P.a, 0.5 * welle(s * 15)), P.c, 0.92 * weich(0.52, 0.62, welle(t * 9 + 0.8 * sin(s * 3)) * 0.75 + 0.25 * rausch(t * 4, s * 3, 7))) }),
    kegel: (P) => haus({ windungen: 8, wachstum: 1.34, rc: 0.34, h: 0.62, breit: 0.6, innen: 0.32, oben: 0.3, unten: 1.75, ex: 0.7, kegelig: 0.72, mund: 0.35, fein: 90, nv: 96, rachen: [0.97, 0.92, 0.9], relief: () => 0,
      farbe: (s, t) => { const y = -sin(s) * 7, q = t * 5.5, z = abs(bruch(q + 0.22 * sin(y * 2.1)) - 0.5) + 0.22 * abs(bruch(y * 0.9 + floor(q) * 0.5) - 0.5), netzig = weich(0.30, 0.22, z), band = weich(0.55, 0.75, welle(s * 2.2 + 1.9)); return misch(misch(P.b, P.a, band * 0.75), P.c, max(netzig, band * weich(0.42, 0.6, rausch(t * 4, y, 2)) * 0.8) * 0.92); } }),
    olive: (P) => haus({ windungen: 6, wachstum: 1.4, rc: 0.3, h: 0.98, breit: 0.46, innen: 0.28, oben: 0.62, unten: 1.45, ex: 0.85, eu: 0.9, mund: 0.35, fein: 90, nv: 90, relief: () => 0, farbe: (s, t) => { const y = sin(s) * 6, z = abs(bruch(t * 2.6 + 0.35 * abs(bruch(y * 0.8) - 0.5) * 2) - 0.5) * 2; return misch(misch(P.b, P.a, 0.35 + 0.4 * rausch(t * 2, y * 0.5, 1)), P.c, 0.85 * weich(0.32, 0.12, z + 0.35 * (rausch(t * 6, y * 1.3, 8) - 0.3)) + 0.4 * weich(0.7, 0.85, welle(s * 2 + 2.3))); } }),
    murex: (P) => haus({ windungen: 5.6, wachstum: 1.8, rc: 0.44, h: 1.12, breit: 0.5, innen: 0.42, oben: 0.52, unten: 2.0, kanal: 0.8, fein: 144, nv: 96, lippe: 0.1, rachen: [0.96, 0.82, 0.74], relief: (s, t) => 0.05 * pow(welle(t * 3), 3) + 0.014 * cos(s * 22), dorn: (s, t) => { const w = pow(welle(t * 3), 26); return w * (0.62 * bei(s, 0.75, 0.1) + 0.5 * bei(s, 0.25, 0.09) + 0.42 * bei(s, -0.25, 0.09) + 0.3 * bei(s, -0.72, 0.07) + 0.24 * bei(s, -1.02, 0.05)); },
      farbe: (s, t) => misch(misch(P.a, P.b, 0.4 + 0.4 * pow(welle(t * 3), 4)), P.c, 0.55 * weich(0.75, 0.95, welle(s * 9))) }),
    triton: (P) => haus({ windungen: 8, wachstum: 1.56, rc: 0.46, h: 2.05, breit: 0.5, oben: 0.66, unten: 1.0, kanal: 0.3, lippe: 0.22, fein: 72, nv: 72, rachen: [0.95, 0.66, 0.44], relief: (s, t) => 0.03 * cos(s * 14) + 0.05 * pow(welle(t * 1.5), 12), farbe: (s, t) => { const i = floor((s + 0.2) * 14 / (2 * PI)), z = bruch(t * 2.2 + i * 0.37); return misch(misch(P.b, P.a, 0.55 * welle(s * 14)), P.c, 0.9 * weich(0.5, 0.62, z) * weich(1, 0.86, z) * weich(0.2, 0.5, welle(s * 14))); } }),
    fechter: (P) => haus({ windungen: 6.4, wachstum: 1.66, rc: 0.44, h: 1.12, breit: 0.56, innen: 0.42, oben: 0.5, unten: 1.42, kegelig: 0.45, kanal: 0.15, lippe: 0.72, lippeAb: 1.5, lippeOben: 0.9, fein: 108, nv: 84, rachen: [0.98, 0.58, 0.46], dunkel: [0.7, 0.28, 0.22], relief: (s) => 0.012 * cos(s * 24), dorn: (s, t, T) => 0.3 * zacken(t, 9, 5) * bei(s, 0.62, 0.3) * weich(T, T - 0.9, t), farbe: (s, t) => misch(misch(P.b, P.a, 0.3 + 0.5 * rausch(t * 2, s * 2, 6)), P.c, 0.5 * weich(0.5, 0.75, rausch(t * 5, s * 1.1, 9))) }),
    harfe: (P) => haus({ windungen: 5.2, wachstum: 1.95, rc: 0.44, h: 0.86, breit: 0.62, innen: 0.42, oben: 0.5, unten: 1.22, ex: 0.9, lippe: 0.1, fein: 130, nv: 72, relief: () => 0, dorn: (s, t) => 0.05 * pow(welle(t * 13), 9) * (1 + 1.6 * bei(s, 0.85, 0.22)), farbe: (s, t) => { const r = pow(welle(t * 13), 5), z = welle(s * 8 + 2.2 * abs(bruch(t * 13 / (2 * PI)) - 0.5)); return misch(misch(P.a, P.c, 0.75 * weich(0.5, 0.75, z)), P.b, min(1, r * 1.3 + 0.35 * weich(0.8, 0.95, welle(s * 4)))); } }),
    tonnenschnecke: (P) => haus({ windungen: 4.8, wachstum: 2.15, rc: 0.46, h: 0.78, breit: 0.68, innen: 0.42, oben: 0.62, unten: 1.02, lippe: 0.08, fein: 60, nv: 120, relief: (s) => 0.035 * pow(welle(s * 19), 0.7), farbe: (s, t) => misch(misch(P.a, P.b, 0.8 * welle(s * 19)), P.c, 0.6 * weich(0.45, 0.6, rausch(t * 3.4, s * 0.9, 3)) * (1 - 0.6 * welle(s * 19))) }),
    spindel: (P) => haus({ windungen: 9.5, wachstum: 1.4, rc: 0.4, h: 2.5, breit: 0.42, innen: 0.38, oben: 0.5, unten: 2.35, kanal: 0.82, fein: 72, nv: 84, relief: (s, t) => 0.075 * cos(t * 10) * bei(s, 0.1, 0.9) + 0.018 * cos(s * 20), farbe: (s, t) => misch(misch(P.a, P.b, 0.6), P.c, 0.75 * weich(0.45, 0.8, 0.5 - 0.5 * cos(t * 10)) * bei(s, 0.1, 0.7) + 0.2 * welle(s * 20)) }),
    helm: (P) => haus({ windungen: 5.4, wachstum: 1.62, rc: 0.4, h: 0.72, breit: 0.68, innen: 0.38, oben: 0.36, unten: 1.45, ex: 0.75, kegelig: 0.4, lippe: 0.26, lippeAb: 0.9, fein: 108, nv: 84, rachen: [0.98, 0.72, 0.52], dunkel: [0.55, 0.22, 0.12], relief: (s) => 0.006 * cos(s * 30), dorn: (s, t, T) => (0.17 * bei(s, 0.55, 0.26) + 0.08 * bei(s, -0.2, 0.16) + 0.06 * bei(s, -0.6, 0.13)) * zacken(t, 11, 3) * weich(T, T - 0.7, t), farbe: (s, t) => misch(misch(P.b, P.a, 0.5 + 0.3 * rausch(t * 3, s * 3, 1)), P.c, 0.75 * weich(0.62, 0.8, welle(t * 6 + 1.5 * sin(s * 4)) * 0.6 + 0.4 * rausch(t * 4, s * 3, 4))) }),
    posthorn: (P) => haus({ windungen: 3.1, wachstum: 1.92, rc: 0.86, h: 0, breit: 0.2, oben: 0.2, unten: 0.2, fein: 120, nv: 32, relief: (s, t) => -0.09 * pow(welle(t * 9), 10), rachen: [0.95, 0.9, 0.82], dunkel: [0.6, 0.5, 0.4], farbe: (s, t) => misch(misch(P.b, P.a, 0.4 * rausch(t * 3, s, 2)), P.c, 0.75 * pow(welle(t * 9), 8)) }),
    sonnenuhr: (P) => haus({ windungen: 7, wachstum: 1.46, rc: 0.64, h: 0.92, breit: 0.42, innen: 0.4, oben: 0.36, unten: 0.2, ex: 0.7, ey: 1.2, fein: 110, nv: 72, relief: (s, t) => 0.05 * cos(s * 8) + 0.035 * welle(s * 8) * cos(t * 30), farbe: (s, t) => misch(misch(P.b, P.a, 0.6 * (1 - welle(s * 8))), P.c, 0.9 * weich(0.55, 0.7, welle(s * 4 + 0.9)) * weich(0.35, 0.6, welle(t * 15))) })
  };

  // ---------- Muscheln: Umriss K(w) um die Mitte, gewachsen vom Wirbel U aus ----------
  function oval(o) {
    const U = o.wirbel, f = (u, v) => {
      const w = -PI + (u % 1) * 2 * PI, K = o.umriss(w), t = v, h = pow(max(0, 1 - pow(t, o.a || 2.2)), o.b || 0.7), q = [U[0] + (K[0] - U[0]) * t, U[1] + (K[1] - U[1]) * t], r = (o.relief ? o.relief(w, t, q) : 0) * weich(0, 0.2, t);
      return [[q[0] + (o.neig ? o.neig[0] * pow(h, 3) : 0), o.H * h + r, q[1] + (o.neig ? o.neig[1] : -0.12) * pow(h, 3)], o.farbe(w, t, q)];
    };
    return klappe(o.nu || 220, o.nv || 80, f, o.dicke || 0.05, o.innen || [0.97, 0.93, 0.87], true);
  }
  const ei = (A, B, e) => (w) => [A * hoch(sin(w), e || 1), B * hoch(cos(w), e || 1)];
  // Fächer mit dem Wirbel an der Spitze, wie die Kammmuschel. ohr: Plättchen am Schloss
  function faecher(o) {
    const pm = o.pm, f = (u, v) => {
      const x = u * 2 - 1, p = x * pm, t = 0.02 + 0.98 * v, r = o.R(p, x) * t, q = pow(max(0, 1 - pow(abs(x), o.rund || 2.6)), 0.55), y = o.H * pow(sin(PI * pow(t, o.lage || 0.6)), 0.75) * q, k = o.relief(x, t, q);
      return [[r * (1 + (k[1] || 0)) * sin(p + (o.schief || 0) * t), y + k[0] * (0.2 + 0.8 * q) * weich(0.02, 0.25, v), r * (1 + (k[1] || 0)) * cos(p + (o.schief || 0) * t)], o.farbe(x, t)];
    };
    const k = klappe(o.nu || 220, o.nv || 72, f, o.dicke || 0.05, o.innen || [0.97, 0.91, 0.86], false), anhang = (von, ab) => { const basis = k.huelle.pos.length / 3; for (let i = von * 3; i < k.n.pos.length; i++) k.huelle.pos.push(k.n.pos[i]); for (let i = ab; i < k.n.idx.length; i++) k.huelle.idx.push(k.n.idx[i] - von + basis); };
    if (o.ohr) for (const s of [-1, 1]) {
      const von = k.n.pos.length / 3, ab = k.n.idx.length, A = (t) => [s * sin(pm) * t * o.ohr[0], 0.03 + 0.05 * t, cos(pm) * t * o.ohr[0]], B = (t) => [s * (o.ohr[1] + 0.02 * sin(t * PI)), 0.015, -0.03 + t * o.ohr[2]];
      const auf = (u, v, d) => { const p = misch(A(v), B(v), u); p[1] += 0.015 * cos(v * 26) + 0.05 * sin(PI * u) * (1 - v) - d; return p; };
      const ob = raster(k.n, 12, 16, (u, v) => [auf(u, v, 0), o.farbe(s * 0.9, 0.5 + 0.2 * cos(v * 26))], s > 0), un = raster(k.n, 12, 16, (u, v) => [auf(u, v, 0.06), WEISS], s < 0), rund = [];
      for (let i = 0; i <= 12; i++) rund.push([ob[i][0], un[i][0]]); for (let j = 1; j <= 16; j++) rund.push([ob[12][j], un[12][j]]); for (let i = 11; i >= 0; i--) rund.push([ob[i][16], un[i][16]]); for (let j = 15; j >= 0; j--) rund.push([ob[0][j], un[0][j]]);
      raster(k.n, rund.length - 1, 1, (u, v) => { const e = rund[Math.round(u * (rund.length - 1))]; return [lies(k.n.pos, v < 0.5 ? e[0] : e[1]), WEISS]; }, s < 0); anhang(von, ab); k.rand.push(B(0.05), B(0.5));
    }
    // Stacheln als kleine gebogene Kegel: [x, t, Länge, Dicke]
    for (const [x, t, l, d] of o.stacheln || []) {
      const von = k.n.pos.length / 3, ab = k.n.idx.length, p = f((x + 1) / 2, (t - 0.02) / 0.98)[0], a = f((x + 1) / 2, min(1, (t + 0.05 - 0.02) / 0.98))[0], v = [a[0] - p[0], a[1] - p[1], a[2] - p[2]], m = Math.hypot(...v) || 1, r = [v[0] / m * 0.75, 0.66 + v[1] / m * 0.3, v[2] / m * 0.75], q = [r[2], 0, -r[0]], c = [r[1] * q[2] - r[2] * q[1], r[2] * q[0] - r[0] * q[2], r[0] * q[1] - r[1] * q[0]];
      const g = raster(k.n, 5, 8, (u, w) => { const e = w * 2 * PI, h = d * pow(1 - u, 0.8) + 0.001, z = u * l, b = u * u * l * 0.25; return [[0, 1, 2].map((i) => p[i] - r[i] * d * 0.6 + r[i] * z + (i === 1 ? b : 0) + (q[i] * cos(e) + c[i] * sin(e)) * h), misch(o.farbe(x, t), WEISS, 0.25 + 0.5 * u)]; }, true);
      k.n.teile++; for (const [ring, um] of [[0, false], [5, true]]) { const mi = [0, 0, 0]; for (let j = 0; j < 8; j++) for (let i = 0; i < 3; i++) mi[i] += k.n.pos[g[ring][j] * 3 + i] / 8; const z = punkt(k.n, mi, WEISS); for (let j = 0; j < 8; j++) k.n.idx.push(z, ...(um ? [g[ring][j], g[ring][j + 1]] : [g[ring][j + 1], g[ring][j]])); }
      anhang(von, ab);
    }
    return k;
  }
  // Napfschnecke mit oder ohne Loch in der Spitze
  function napf(P, o) {
    const loch = o.loch || 0, f = (u, v) => {
      const w = -PI + (u % 1) * 2 * PI, t = loch + (1 - loch) * v, r = pow(welle(w * o.rippen), 0.8), K = [0.8 * sin(w) * (1 + 0.035 * (r - 0.5) * 2 * t), cos(w) * (1 + 0.035 * (r - 0.5) * 2 * t)], U = o.spitze, q = [U[0] + (K[0] - U[0]) * t, U[1] + (K[1] - U[1]) * t];
      return [[q[0], o.H * pow(1 - pow(t, o.a), o.b) + 0.035 * r * t + 0.012 * sin(t * 34 + 2 * um(w, 2, t * 3)) * t, q[1]], misch(misch(P.a, P.b, r * 0.75), P.c, (o.loch ? 0.85 * weich(0.55, 0.75, welle(w * o.rippen / 4)) : 0.7 * weich(0.5, 0.7, welle(t * 21 + 2.4 * um(w, 2, 5)))) * weich(0.05, 0.3, t))];
    };
    const k = klappe(240, 60, f, 0.05, o.innen, true); if (!loch) return k;
    // Lochrand schliessen, die Hülle bekommt dort einen Deckel
    const N = 240; raster(k.n, N, 1, (u, v) => { const i = Math.round(u * N); return [lies(k.n.pos, v < 0.5 ? k.gi[i][0] : k.g[i][0]), P.b]; }, true);
    const m = [0, 0, 0]; for (let i = 0; i < N; i++) for (let a = 0; a < 3; a++) m[a] += k.huelle.pos[k.g[i][0] * 3 + a] / N; const z = k.huelle.pos.length / 3; k.huelle.pos.push(...m); for (let i = 0; i < N; i++) k.huelle.idx.push(z, k.g[i][0], k.g[i + 1][0]); return k;
  }

  const rippen = (x, n) => welle(x * PI * n);
  const MUSCHELN = {
    napf: (P) => napf(P, { rippen: 26, H: 0.62, a: 1.25, b: 0.95, spitze: [0, -0.22], innen: [0.78, 0.74, 0.66] }), schluessel: (P) => napf(P, { rippen: 32, H: 0.56, a: 1.7, b: 0.85, spitze: [0, -0.06], loch: 0.13, innen: [0.86, 0.9, 0.86] }),
    // Seeohr: flaches Ohr mit Gewinde am Rand und einer Reihe Atemlöcher
    seeohr(P) {
      const U = [-0.42, -0.52], spirale = (q) => { const x = q[0] - U[0], z = q[1] - U[1], r = Math.hypot(x, z) + 1e-4; return [r, bruch((Math.atan2(x, z) / (2 * PI)) - Math.log(r / 1.55) / Math.log(7))]; };
      return oval({ umriss: (w) => { const k = ei(0.74, 1)(w); return [k[0] * (1 + 0.1 * cos(w)), k[1]]; }, wirbel: U, H: 0.42, a: 1.7, b: 0.8, neig: [0, 0], nu: 240, nv: 96, innen: [0.78, 0.9, 0.88], dicke: 0.045,
        relief: (w, t, q) => { const [r, s] = spirale(q), l = lochreihe(q); return 0.05 * weich(0.32, 0.02, abs(s - 0.5) * 2 - 0.3) * weich(0.04, 0.2, r) + 0.02 * sin(t * 46 + 3 * rausch(q[0] * 3, q[1] * 3, 2)) * t + 0.05 * l[0] - 0.075 * l[1]; },
        farbe: (w, t, q) => misch(misch(misch(P.a, P.b, 0.75 * welle(t * 19 + 3 * rausch(q[0] * 3, q[1] * 3, 1))), P.c, 0.65 * weich(0.5, 0.7, um(w, 3, t * 8))), [0.07, 0.05, 0.05], 0.95 * lochreihe(q)[1]) });
    },
    jakob: (P) => faecher({ pm: 1.12, H: 0.4, R: (p) => 0.95 * cos(p) + sqrt(1 - 0.9025 * sin(p) * sin(p)), ohr: [0.7, 0.72, 0.42], relief: (x, t) => { const r = pow(rippen(x, 13), 0.55); return [0.085 * t * r + 0.006 * cos(x * PI * 78) * t + 0.005 * sin(t * 70), 0.018 * (r - 0.5) * weich(0.8, 1, t)]; },
      farbe: (x, t) => misch(misch(P.a, P.b, 0.8 * (1 - pow(rippen(x, 13), 0.6))), P.c, 0.6 * weich(0.5, 0.72, welle(t * 17 + rausch(x * 4, t * 3, 2)) * 0.7 + 0.3 * rausch(x * 9, t * 9, 3)) + 0.25 * weich(0.3, 0, t)) }),
    mies: (P) => faecher({ pm: 0.56, H: 0.5, lage: 0.55, rund: 2.2, schief: -0.2, R: (p, x) => 2.05 * (1 - 0.34 * pow(abs(x), 2.6)) * (1 - 0.08 * x), innen: [0.82, 0.86, 0.92], dicke: 0.045, relief: (x, t) => [0.007 * sin(t * 80 + 2 * rausch(x * 2, t * 4, 1))],
      farbe: (x, t) => misch(misch(P.a, P.c, 0.6 * welle(t * 24 + 3 * rausch(x * 2, t * 5, 1))), P.b, 0.8 * weich(0.35, 0.08, t) + 0.35 * weich(0.6, 0.8, rausch(x * 5, t * 12, 4))) }),
    auster: (P) => oval({ umriss: (w) => { const k = 1 + 0.16 * (rausch(cos(w) * 1.6 + 5, sin(w) * 1.6 + 5, 2) - 0.5) * 2 + 0.05 * sin(w * 9); return [0.74 * sin(w) * k, cos(w) * k * (1 - 0.12 * cos(w))]; }, wirbel: [0.08, -0.72], H: 0.4, a: 1.5, b: 0.65, neig: [0, 0.1], nu: 240, nv: 110, dicke: 0.07, innen: [0.93, 0.92, 0.9],
      relief: (w, t, q) => { const s = t * 9 + 1.6 * rausch(q[0] * 3 + 3, q[1] * 3 + 3, 1); return 0.10 * (bruch(s) - 0.35) * weich(0, 0.25, bruch(s)) + 0.09 * (rausch(q[0] * 5 + 8, q[1] * 5 + 8, 6) - 0.5) + 0.03 * cos(w * 14 + 4 * um(w, 1, t * 2)) * t; },
      farbe: (w, t, q) => { const s = t * 9 + 1.6 * rausch(q[0] * 3 + 3, q[1] * 3 + 3, 1); return misch(misch(P.a, P.b, weich(0.45, 0.95, bruch(s))), P.c, 0.6 * weich(0.3, 0.05, bruch(s)) + 0.35 * weich(0.55, 0.75, rausch(q[0] * 6, q[1] * 6, 2))); } }),
    venus: (P) => oval({ umriss: (w) => ei(0.98, 0.82)(w).map((x, i) => (i ? x : x * (1 + 0.06 * sin(w)))), wirbel: [-0.2, -0.56], H: 0.56, neig: [-0.1, -0.12], nv: 150, relief: (w, t) => 0.055 * pow(bruch(t * 15), 1.6) * weich(0.05, 0.3, t), farbe: (w, t, q) => misch(misch(P.a, P.b, bruch(t * 15)), P.c, 0.55 * weich(0.5, 0.75, um(w, 3, 5)) * weich(0.1, 0.5, t)) }),
    teppich: (P) => oval({ umriss: (w) => ei(1, 0.66, 0.92)(w), wirbel: [-0.36, -0.42], H: 0.42, neig: [-0.08, -0.08], nv: 110, relief: (w, t) => 0.010 * sin(t * 92) + 0.006 * cos(w * 60) * t, farbe: (w, t, q) => { const z = abs(bruch(q[0] * 3.2 + 7 + 0.5 * abs(bruch(t * 6 + 0.3 * rausch(q[0] * 3, 1, 1)) - 0.5)) - 0.5) * 2; return misch(misch(P.b, P.a, 0.35 + 0.35 * welle(t * 17)), P.c, 0.85 * weich(0.42, 0.2, z) * weich(0.38, 0.52, rausch(q[0] * 4 + 9, q[1] * 4 + 9, 3)) * weich(0.05, 0.25, t)); } }),
    tell: (P) => oval({ umriss: (w) => { const k = ei(1, 0.52)(w), s = weich(0.2, 1, k[0]); return [k[0], k[1] * (1 - 0.42 * s) + 0.06 * s]; }, wirbel: [0.1, -0.36], H: 0.24, neig: [0, -0.04], nv: 90, dicke: 0.03, innen: misch(P.a, WEISS, 0.5), relief: (w, t) => 0.005 * sin(t * 75), farbe: (w, t) => misch(misch(P.a, P.b, 0.65 * weich(0.4, 0.8, welle(w * 11 + 0.8)) * weich(0.1, 0.4, t)), P.c, 0.55 * welle(t * 16) * weich(0.15, 0.5, t) + 0.3 * weich(0.3, 0, t)) }),
    messer: (P) => oval({ umriss: (w) => { const k = ei(1, 0.145, 0.5)(w); return [k[0], k[1] + 0.05 * (1 - k[0] * k[0])]; }, wirbel: [-0.86, -0.04], H: 0.13, a: 5, b: 0.6, neig: [0, 0], nu: 280, nv: 120, dicke: 0.025, innen: [0.94, 0.92, 0.94], relief: (w, t) => 0.004 * sin(t * 130), farbe: (w, t, q) => misch(misch(P.a, P.b, 0.55 * welle(t * 38 + 2 * rausch(t * 9, 1, 1)) + 0.35 * weich(-0.05, 0.12, q[1] - 0.14 * q[0])), P.c, 0.55 * weich(0.75, 0.95, welle(t * 21)) + 0.4 * weich(0.86, 1, t)) }),
    riesen: (P) => faecher({ pm: 1.2, H: 0.82, rund: 3, R: (p) => 0.86 * cos(p) + sqrt(1 - 0.74 * sin(p) * sin(p)), nu: 260, nv: 110, dicke: 0.08, relief: (x, t) => { const r = rippen(x, 5), s = bruch(t * 7); return [0.24 * t * pow(r, 0.8) + 0.07 * pow(s, 2) * t * r + 0.012 * cos(x * PI * 40) * t, 0.12 * (r - 0.5) * weich(0.45, 1, t)]; }, farbe: (x, t) => misch(misch(P.a, P.b, 0.4 * rippen(x, 5) + 0.6 * bruch(t * 7)), P.c, 0.5 * weich(0.25, 0, bruch(t * 7)) + 0.35 * weich(0.55, 0.75, rausch(x * 5, t * 6, 3))) }),
    spondylus(P) { const z = D.zufall('stacheln'), st = []; for (let i = -4; i <= 4; i++) for (let j = 0; j < 6; j++) { const x = i * 2 / 9 + (z() - 0.5) * 0.03, t = 0.3 + j * 0.125 + (i & 1 ? 0.05 : 0) + (z() - 0.5) * 0.03; if (t < 0.97 && abs(x) < 0.93) st.push([x, t, (0.14 + 0.2 * z()) * (0.5 + t * 0.7), 0.036]); }
      return faecher({ pm: 1.16, H: 0.62, R: (p) => 0.86 * cos(p) + sqrt(1 - 0.74 * sin(p) * sin(p)), ohr: [0.5, 0.46, 0.26], stacheln: st, relief: (x, t) => [0.035 * t * rippen(x, 9) + 0.012 * t * rippen(x, 45) + 0.006 * sin(t * 60)], farbe: (x, t) => misch(misch(P.a, P.b, 0.5 * rippen(x, 9) * weich(0.2, 0.6, t)), P.c, 0.5 * welle(t * 15) + 0.2 * rausch(x * 6, t * 7, 2)) }); },
    engel: (P) => faecher({ pm: 0.98, H: 0.4, rund: 2.4, schief: 0.5, R: (p, x) => (1.3 - 0.72 * x) * (1 - 0.3 * pow(abs(x), 5)) * (1 + 0.25 * weich(0.1, -0.7, x)), nu: 260, nv: 120, dicke: 0.03, innen: [0.98, 0.96, 0.92], relief: (x, t) => { const r = pow(rippen(x, 27), 1.4), s = pow(welle(t * 74), 2); return [t * r * (0.035 + 0.045 * s), 0.012 * r * weich(0.85, 1, t)]; }, farbe: (x, t) => misch(misch(P.a, P.b, 0.4 + 0.6 * rippen(x, 27)), P.c, 0.5 * (1 - rippen(x, 27)) * weich(0.1, 0.5, t)) })
  };
  // Atemlöcher des Seeohrs entlang der Kante: [Wulst, Loch]
  function lochreihe(q) { let a = 0, b = 0; for (let i = 0; i < 6; i++) { const w = 0.35 + i * 0.27, x = -0.42 + 0.98 * sin(w) * (0.62 + 0.055 * i), z = -0.60 + 0.98 * (1 - cos(w)) * (0.7 + 0.05 * i), d = Math.hypot(q[0] - x, q[1] - z), r = 0.034 + 0.005 * i; a = max(a, exp(-pow(d / (r * 2.2), 2))); b = max(b, weich(r * 1.15, r * 0.55, d)); } return [a, b]; }

  // Ruhelage je Schnecke (Drehung um x, dann z): Schlanke liegen auf der Seite, flache auf der Fläche
  const seite = [PI / 2, 0];
  Object.assign(D.LAGE, { nautilus: [0, 0], wellhorn: seite, wendeltreppe: seite, strandschnecke: [-0.95, 0.15], mondschnecke: [-0.6, 0.1], kreisel: [0, 0], kegel: seite, olive: seite, murex: seite, triton: seite, fechter: seite, harfe: seite, tonnenschnecke: [1.35, 0.1], spindel: seite, helm: [1.4, 0], posthorn: [0, 0], sonnenuhr: [0, 0] });
  for (const [l] of [[SCHNECKEN], [MUSCHELN]]) for (const k in l) D.BAU[k] = (farbe) => l[k](farben(k, farbe));
  Object.assign(D.GLANZ_MEER = {}, { nautilus: 0.22, wellhorn: 0.62, wendeltreppe: 0.3, strandschnecke: 0.42, mondschnecke: 0.2, kreisel: 0.3, napf: 0.62, schluessel: 0.6, seeohr: 0.5, kegel: 0.18, olive: 0.13, murex: 0.5, triton: 0.3, fechter: 0.42, harfe: 0.22, tonnenschnecke: 0.36, spindel: 0.46, helm: 0.32, posthorn: 0.4, sonnenuhr: 0.34, jakob: 0.46, mies: 0.26, auster: 0.75, venus: 0.4, teppich: 0.32, tell: 0.2, messer: 0.3, riesen: 0.6, spondylus: 0.45, engel: 0.55 });
})(globalThis.Digle = globalThis.Digle || {});
