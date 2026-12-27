/* Digle – der Berg: ein Hang mit zerklüfteter Felsstufe hoch über dem Tal. Höhenformel, Gelände als Netz,
   Farben der Gesteine. Masse in mm, y = 0 ist der ebene Boden vor der Stufe. */
(function (D) {
  'use strict';
  const { netz, punkt, raster, normalen, rausch } = D.netzbau;
  const { min, max, abs, sin, cos, sqrt, PI, pow } = Math;
  const weich = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  const HX = D.BLOCK.nx / 2, HZ = D.BLOCK.nz / 2, VARIANTEN = 5;

  /* Der Hang: eine einzige Höhenformel für das ganze Gelände und für den Fels, den man abbaut. Deshalb gibt es keine
     Blockkante. hoehe(x, z) in mm. Vorn liegt ebener Boden, dann steigt eine zerklüftete Stufe auf und läuft hinten
     und seitlich in den Berg weiter. Jede Variante hat andere Klüfte und Absätze. */
  const lager = [];
  function hang(v) {
    if (lager[v]) return lager[v];
    const z = D.zufall('hang:' + v), T = Float32Array.from({ length: 5120 }, z);
    // Kantiges Rauschen: Platten mit eigener Höhe und Neigung, wie Fels, der an Klüften bricht
    const kantig = (x, y) => {
      const X = Math.floor(x), Y = Math.floor(y); let d1 = 9, d2 = 9, h1 = 0, h2 = 0;
      for (let j = Y - 1; j <= Y + 1; j++) for (let i = X - 1; i <= X + 1; i++) {
        const k = ((i & 31) + 32 * (j & 31)) * 5, a = x - i - 0.1 - 0.8 * T[k], b = y - j - 0.1 - 0.8 * T[k + 1], d = a * a + b * b;
        if (d >= d2) continue; const h = (T[k + 2] - 0.5) * 2 + (a * (T[k + 3] - 0.5) + b * (T[k + 4] - 0.5)) * 1.6;
        if (d < d1) { d2 = d1; h2 = h1; d1 = d; h1 = h; } else { d2 = d; h2 = h; }
      }
      return (h1 + h2) / 2 + (h1 - h2) / 2 * weich(0, 0.16, sqrt(d2) - sqrt(d1));
    };
    const r = (x, y, m, k) => rausch(x / m + k + v * 13.7, 3.3 + k, y / m + 40) - 0.5;
    const risse = [0, 1, 2, 3, 4].map((i) => [-104 + i * 48 + z() * 30, 5 + z() * 9, 1.5 + z() * 2.2]);
    // Vordere Kante der Felsstufe. Rechts draussen weicht sie zurück, links geht sie in die Flanke über.
    const vorn = (x) => {
      let k = 26 + 4.6 * kantig(x / 19 + 3.1, 8.4) + 2 * kantig(x / 7.5, 21.3) + 12 * r(x, 0, 52, 2);
      for (const [o, t, b] of risse) k -= t * Math.exp(-(((x - o) / b) ** 2));
      return min(37, max(9, k)) - 0.9 * max(0, x - 118) + 0.45 * max(0, -118 - x);
    };
    const oben = (x, q) => min(36.4, 30.5 + 3 * kantig(x / 27, q / 23) + 1.1 * kantig(x / 8.5 + 7, q / 7.5) + 7 * r(x, q, 50, 1) + 1.6 * r(x, q, 5, 4));
    const hoehe = (x, q) => {
      const rand = weich(1, 1.4, max(abs(x) / 116, q > 0 ? q / 126 : 0));
      const boden = -0.9 * rausch(x / 8 + 9, 1.1, q / 8 + 9) + rand * (9 * r(x, q, 46, 3) + 4 * r(x, q, 17, 8) + 1);
      let h = boden; const k = vorn(x) - q, breit = 5 + 6 * rausch(x / 14 + 3, 7.7, v + 2);
      if (k > -breit) {
        const s = weich(-breit * 0.5, breit * 0.5, k), schutt = 2.6 * weich(-9, 0, k) * (1 - s) * rausch(x / 5, 2.2, q / 5);
        h = boden + schutt + (oben(x, q) - boden) * s;
      }
      const links = -120 + 26 * r(0, q, 60, 5) - x;
      if (links > 0) h += 58 * weich(0, 120, links) + weich(0, 40, links) * (16 * r(x, q, 38, 1) + 7 * r(x, q, 14, 6));
      const kante = -84 + 22 * (rausch(x / 48 + 5, 1.7, 2.2) - 0.5) + 7 * (rausch(x / 13, 8.1, 4) - 0.5), tief = kante - q;
      if (tief > 0) h -= min(330, tief * 2.1 + 14 * (rausch(x / 16, 6, q / 16) - 0.5) * weich(0, 14, tief));
      if (x > 190) h -= (x - 190) * 0.55; if (q > 180) h -= (q - 180) * 0.4;
      if (abs(x) > 390) h -= (abs(x) - 390) * 2;
      return h;
    };
    // Dieselbe Höhe als Karte mit 4 mm Maschen, für Splitter und Zeiger
    let karte = null; const N = 251, M = 191, X0 = -500, Z0 = -260, W = 4;
    const schnell = (x, q) => {
      if (!karte) { karte = new Float32Array(N * M); for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) karte[i + N * j] = hoehe(X0 + i * W, Z0 + j * W); }
      const a = min(N - 1.001, max(0, (x - X0) / W)), b = min(M - 1.001, max(0, (q - Z0) / W)), i = a | 0, j = b | 0, u = a - i, w = b - j, k = i + N * j;
      return (karte[k] * (1 - u) + karte[k + 1] * u) * (1 - w) + (karte[k + N] * (1 - u) + karte[k + N + 1] * u) * w;
    };
    // Höhen im Abbauraster, je Zelle eine, mit einer Reihe Rand
    let raster0 = null; const rasterHoehen = () => { if (!raster0) { const b = 2 * HX + 2, t = 2 * HZ + 2; raster0 = new Float32Array(b * t); for (let q = 0; q < t; q++) for (let x = 0; x < b; x++) raster0[x + b * q] = hoehe(x - 0.5 - HX, q - 0.5 - HZ); } return raster0; };
    return lager[v] = { hoehe, schnell, vorn, rasterHoehen };
  }
  const variante = (saat) => D.streuwert('form:' + saat) % VARIANTEN;

  // Wo trifft ein Blick auf das Gelände? land = Hang oder Küste
  function trifft(land, o, d) {
    const h = land.schnell; let vor = 0;
    for (let t = 40; t < 1400; t += 3) {
      const y = o[1] + d[1] * t; if (y > 120 && d[1] < 0) { t = max(t, (120 - o[1]) / d[1] - 3); vor = t; continue; }
      if (y < h(o[0] + d[0] * t, o[2] + d[2] * t)) {
        let a = vor, b = t; for (let i = 0; i < 7; i++) { const m = (a + b) / 2; if (o[1] + d[1] * m < h(o[0] + d[0] * m, o[2] + d[2] * m)) b = m; else a = m; }
        return [o[0] + d[0] * b, o[1] + d[1] * b, o[2] + d[2] * b];
      }
      vor = t;
    }
    return null;
  }

  const netzLager = [];
  function gelaende(v) {
    if (netzLager[v]) return netzLager[v];
    const n = netz(), z = D.zufall('gelaende'), fels = [0.5, 0.5, 0.5, 0], X0 = -460, X1 = 440, Z0 = -230, Z1 = 430, grund = hang(v).hoehe;
    const innen = (x, q, m) => abs(x) < HX - m && abs(q) < HZ - m;
    // Zur Mitte hin dichter. Unter dem abbaubaren Fels liegt nur noch der Boden.
    const dicht = (t, a, b) => { const m = -a / (b - a), u = t < m ? 1 - t / m : (t - m) / (1 - m), k = 0.42 * u + 0.58 * u * u; return t < m ? a * k : b * k; };
    raster(n, 215, 175, (u, w) => { const x = dicht(u, X0, X1), q = dicht(w, Z0, Z1), h = grund(x, q); return [[x, innen(x, q, 0.4) ? min(h, -0.8) : h, q], fels]; }, true);
    // Saum über der Fuge zwischen Gelände und abbaubarem Fels, innen unregelmässig ausgefranst
    const um = 4 * (HX + HZ), saum = [[3.4, -1.4], [2.2, 0.1], [1, 0.32], [0, 0.4], [-0.45, 0.38], [-0.8, 0.2], [-1, -0.7]];
    raster(n, 280, saum.length - 1, (u, w) => {
      const [a, lift] = saum[Math.round(w * (saum.length - 1))], s = (u % 1) * um, franse = 1.5 + 2.4 * rausch(s / 6, 4.4, v) + 0.8 * rausch(s / 1.9, 9.1, v), o = a < 0 ? a * franse : a, hx = HX + o, hz = HZ + o;
      let x, q; if (s < 2 * HX) { x = -1 + s / HX; q = -1; } else if (s < 2 * HX + 2 * HZ) { x = 1; q = -1 + (s - 2 * HX) / HZ; } else if (s < 4 * HX + 2 * HZ) { x = 1 - (s - 2 * HX - 2 * HZ) / HX; q = 1; } else { x = -1; q = 1 - (s - 4 * HX - 2 * HZ) / HZ; }
      x *= hx; q *= hz; return [[x, grund(x, q) + lift, q], fels];
    }, true);
    // Lose Steine, die meisten am Fuss der Stufe
    for (let i = 0; i < 150; i++) {
      const nah = i < 60, x = nah ? -110 + z() * 215 : (z() * 2 - 1) * 210, q = nah ? hang(v).vorn(x) + 6 + z() * z() * 34 : -70 + z() * 250;
      const y0 = grund(x, q), steil = abs(grund(x + 1.5, q) - y0) + abs(grund(x, q + 1.5) - y0);
      if (innen(x, q, -4) || q < -76 || steil > 1.6) continue;
      const g = nah ? 0.8 + z() * z() * 3.4 : 1.2 + z() * z() * 9, h = [1, 0.5 + z() * 0.3, 0.6 + z() * 0.4], k = z() * 50, y = y0 + g * h[1] * 0.35, a = z() * 6.283;
      raster(n, 7, 9, (u, t) => {
        const b = u * PI, c = t * 2 * PI, d = [sin(b) * cos(c), cos(b), sin(b) * sin(c)], e = g * (0.72 + 0.6 * rausch(d[0] * 1.7 + k, d[1] * 1.7 + 5, d[2] * 1.7 + 5)), p = [d[0] * h[0] * e, d[1] * h[1] * e, d[2] * h[2] * e];
        return [[x + p[0] * cos(a) - p[2] * sin(a), y + p[1], q + p[0] * sin(a) + p[2] * cos(a)], fels];
      }, true);
    }
    // Grasbüschel und Edelweiss an der Kante und unter der Flanke
    const halm = (x, y, q, w, l, neig, breit, f0, f1) => {
      n.teile++; const sx = -sin(w) * breit, sz = cos(w) * breit; let vor = null;
      for (let i = 0; i <= 5; i++) {
        const t = i / 5, b = neig * t * t, p = [x + cos(w) * l * b, y + l * t * (1 - 0.35 * neig * t), q + sin(w) * l * b], k = (1 - t * t) * 0.5, c = f0.map((a, j) => a + (f1[j] - a) * t).concat(1);
        const e = [punkt(n, [p[0] - sx * k, p[1], p[2] - sz * k], c), punkt(n, [p[0] + sx * k, p[1], p[2] + sz * k], c)];
        if (vor) n.idx.push(vor[0], vor[1], e[1], vor[0], e[1], e[0]); vor = e;
      }
    };
    const orte = [[-112, -64], [-128, -48], [-96, -76], [-20, -80], [22, -76], [64, -79], [118, -72], [-36, -58], [88, -40], [-92, 6], [142, -66], [-134, 30], [-126, 74], [-142, 112], [160, 96], [168, 20], [-150, -20]];
    for (const [ox, oz] of orte) for (let i = 0; i < 26; i++) {
      const x = ox + (z() + z() - 1) * 11, q = oz + (z() + z() - 1) * 8, d = 0.75 + z() * 0.5, trocken = z() < 0.3;
      halm(x, grund(x, q) - 1.5, q, z() * 6.283, 13 + z() * 24, 0.25 + z() * 0.8, 1 + z() * 0.9, trocken ? [0.42 * d, 0.36 * d, 0.2 * d] : [0.2 * d, 0.3 * d, 0.1 * d], trocken ? [0.78 * d, 0.68 * d, 0.42 * d] : [0.45 * d, 0.6 * d, 0.22 * d]);
    }
    for (const [ox, oz, l] of [[-104, -66, 30], [-117, -58, 24], [34, -72, 26], [-128, 66, 27]]) {
      const y0 = grund(ox, oz), kopf = [ox + 2, y0 + l, oz + 3];
      n.teile++; for (const s of [0, 2.1, 4.2]) halm(ox + cos(s) * 0.3, y0 - 1, oz + sin(s) * 0.3, s, l + 1, 0.06, 1.2, [0.45, 0.52, 0.38], [0.68, 0.72, 0.6]);
      for (let k = 0; k < 9; k++) { // Hüllblätter
        const w = k / 9 * 6.283, lang = k % 2 ? 6.5 : 8.6, breit = 1.7; n.teile++;
        const P = (t, s, h) => [kopf[0] + cos(w) * lang * t - sin(w) * breit * s, kopf[1] + h, kopf[2] + sin(w) * lang * t + cos(w) * breit * s], c = [0.93, 0.93, 0.87, 1];
        const i = [punkt(n, P(0.08, 0, 0.4), c), punkt(n, P(0.5, 1, 1.1), c), punkt(n, P(1, 0, 0.1), c), punkt(n, P(0.5, -1, 1.1), c)]; n.idx.push(i[0], i[2], i[1], i[0], i[3], i[2]);
      }
      for (let k = 0; k < 6; k++) { const w = k / 5 * 6.283, r = k ? 1.7 : 0; raster(n, 4, 7, (u, v) => { const a = u * PI, b = v * 2 * PI; return [[kopf[0] + cos(w) * r + 1.05 * sin(a) * cos(b), kopf[1] + 1.1 + 0.9 * cos(a), kopf[2] + sin(w) * r + 1.05 * sin(a) * sin(b)], [0.86, 0.76, 0.3, 1]]; }, true); }
    }
    const m = n.pos.length / 3, far = new Uint8Array(m * 4);
    for (let i = 0; i < m; i++) { for (let a = 0; a < 3; a++) far[i * 4 + a] = min(255, max(0, Math.round(n.far[i * 3 + a] * 255))); far[i * 4 + 3] = n.alpha[i] * 255; }
    return netzLager[v] = { pos: new Float32Array(n.pos), nor: new Float32Array(normalen(n)), far, idx: new Uint32Array(n.idx) };
  }

  // Farben je Ader aus dem Katalog
  const FELS = {}; for (const k in D.ADERN) { const a = D.ADERN[k]; FELS[k] = { farben: a.farben, rau: a.glatt, staub: a.staub, splitter: a.splitter }; }
  D.berg = { hang, variante, trifft, gelaende, FELS };
})(globalThis.Digle = globalThis.Digle || {});
