/* Digle – der Strand: ein Sandhang, der vom Trockenen ins Wasser läuft. Höhenformel, Gelände, Wasser und Farben je Bucht.
   Masse in mm. Wie am Berg gilt eine einzige Formel für das Gelände und für den Sand, den man abträgt. */
(function (D) {
  'use strict';
  const { netz, punkt, raster, normalen, rausch } = D.netzbau;
  const { min, max, abs, sin, cos, sqrt, PI, pow, hypot } = Math;
  const weich = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const HX = D.BLOCK.nx / 2, HZ = D.BLOCK.nz / 2, VARIANTEN = 3, MEER = 22;       // MEER = Höhe des Wasserspiegels
  const RIPPEL = { sand: 1.15, fels: 0.3, lagune: 0.75 };

  const lager = {};
  function kueste(bucht, v) {
    const name = bucht + v; if (lager[name]) return lager[name];
    const s = D.streuwert('kueste:' + name) % 97, r = (x, y, m, k) => rausch(x / m + k + s, 3.3 + k, y / m + 40) - 0.5, z = D.zufall('kueste:' + name);
    const ufer = (x) => -40 + 22 * r(x, 0, 70, 2) + 7 * r(x, 0, 21, 5);
    const hoehe = (x, q) => {
      const k = ufer(x) - q, ab = 0.2 * (sqrt(k * k + 90) + k), nass = weich(MEER + 1, MEER + 7, 33 - ab);
      const p = q / 1.45 + x * 0.10 + 9 * r(x, q, 46, 3) + 3 * r(x, q, 15, 6), welle = pow(0.5 + 0.5 * sin(p), 1.5) - 0.4;
      return min(38, 33 + 5 * r(x, q, 62, 1) + 1.7 * r(x, q, 15, 4) * nass + RIPPEL[bucht] * welle * nass * weich(0.2, 0.55, rausch(x / 58 + s, 7, q / 58))) - ab + 0.00045 * pow(max(0, q - 50), 2) + 0.0004 * pow(max(0, abs(x) - 90), 2) * weich(-90, -30, q);
    };
    let karte = null; const N = 251, M = 191, X0 = -500, Z0 = -260, W = 4;
    const schnell = (x, q) => {
      if (!karte) { karte = new Float32Array(N * M); for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) karte[i + N * j] = hoehe(X0 + i * W, Z0 + j * W); }
      const a = min(N - 1.001, max(0, (x - X0) / W)), b = min(M - 1.001, max(0, (q - Z0) / W)), i = a | 0, j = b | 0, u = a - i, w = b - j, k = i + N * j;
      return (karte[k] * (1 - u) + karte[k + 1] * u) * (1 - w) + (karte[k + N] * (1 - u) + karte[k + N + 1] * u) * w;
    };
    let raster0 = null; const rasterHoehen = () => { if (!raster0) { const b = 2 * HX + 2, t = 2 * HZ + 2; raster0 = new Float32Array(b * t); for (let q = 0; q < t; q++) for (let x = 0; x < b; x++) raster0[x + b * q] = hoehe(x - 0.5 - HX, q - 0.5 - HZ); } return raster0; };
    // Grosse Steine: [x, z, Radius, Höhe der Mitte]. In der Felsbucht viele, sonst einzelne
    const steine = []; const reihe = bucht === 'fels' ? [[-104, -62, 27], [-138, -30, 34], [116, -70, 30], [150, -34, 30], [-60, -118, 24], [52, -128, 30], [10, -168, 34], [-150, 40, 26], [176, 30, 32], [-112, -112, 36], [146, -128, 40]] : bucht === 'lagune' ? [[128, -104, 22], [-126, -120, 26], [168, -58, 18]] : [[-142, -96, 17], [150, -112, 20]];
    for (const [x, q, g] of reihe) { const a = x + (z() - 0.5) * 14, b = q + (z() - 0.5) * 12, r = g * (0.85 + z() * 0.3); steine.push([a, b, r, max(hoehe(a, b) + r * 0.12, MEER + 3 - r * 0.36)]); }   // Mitte so hoch, dass jeder aus dem Wasser schaut
    return lager[name] = { bucht, v, hoehe, schnell, rasterHoehen, steine, meer: MEER, ufer };
  }
  const variante = (saat) => D.streuwert('kueste:' + saat) % VARIANTEN;

  const netzLager = {};
  /* Vierter Farbwert: 0 Sand, 0,5 Stein, 1 eigene Farbe */
  function gelaende(k) {
    const name = k.bucht + k.v; if (netzLager[name]) return netzLager[name];
    const n = netz(), z = D.zufall('strandgut:' + name), grund = k.hoehe, sand = [0.5, 0.5, 0.5, 0], X0 = -460, X1 = 460, Z0 = -250, Z1 = 430, fels = k.bucht === 'fels', lagune = k.bucht === 'lagune';
    const innen = (x, q, m) => abs(x) < HX - m && abs(q) < HZ - m;
    const dicht = (t, a, b) => { const m = -a / (b - a), u = t < m ? 1 - t / m : (t - m) / (1 - m), e = 0.38 * u + 0.62 * u * u; return t < m ? a * e : b * e; };
    const fang = (p, h, nah) => (abs(abs(p) - h) < nah ? Math.sign(p) * h : p);       // eine Gitterlinie genau auf den Rand legen
    raster(n, 270, 220, (u, w) => { const x = fang(dicht(u, X0, X1), HX, 1.25), q = fang(dicht(w, Z0, Z1), HZ, 1.1), h = grund(x, q); return [[x, innen(x, q, 0.4) ? -0.8 : innen(x, q, -1.4) ? h - 0.3 : h, q], sand]; }, true);
    // Saum über der Fuge zum abtragbaren Sand
    const um = 4 * (HX + HZ), saum = [[3.6, -0.5], [2.2, 0.05], [0.8, 0.14], [-0.6, 0.16], [-1.6, 0.1], [-2.6, -0.6]], saumAb = n.pos.length / 3;
    raster(n, 420, saum.length - 1, (u, w) => {
      const [a, lift] = saum[Math.round(w * (saum.length - 1))], s = (u % 1) * um, o = a < 0 ? a * (0.8 + 1.1 * rausch(s / 6, 4.4, k.v)) : a, hx = HX + o, hz = HZ + o;
      let x, q; if (s < 2 * HX) { x = -1 + s / HX; q = -1; } else if (s < 2 * HX + 2 * HZ) { x = 1; q = -1 + (s - 2 * HX) / HZ; } else if (s < 4 * HX + 2 * HZ) { x = 1 - (s - 2 * HX - 2 * HZ) / HX; q = 1; } else { x = -1; q = 1 - (s - 4 * HX - 2 * HZ) / HZ; }
      x *= hx; q *= hz; return [[x, grund(x, q) + lift, q], sand];
    }, true);
    const saumBis = n.pos.length / 3;
    // Klumpen mit unregelmässiger Form. c: Farbe mit Werkstoff
    const klumpen = (x, y, q, g, form, c, fein, rauh) => {
      const s = z() * 50, a = z() * 6.283, [nu, nv] = fein;
      raster(n, nu, nv, (u, t) => {
        const b = u * PI, w = (t % 1) * 2 * PI, d = [sin(b) * cos(w), cos(b), sin(b) * sin(w)]; let e = 0.72 + 0.56 * rausch(d[0] * 1.5 + s, d[1] * 1.5 + 5, d[2] * 1.5 + 5); if (rauh) e += rauh * (0.42 * abs(rausch(d[0] * 3.4 + s, d[1] * 3.4, d[2] * 3.4 + 9) - 0.5) + 0.2 * (rausch(d[0] * 9 + s, d[1] * 9 + 3, d[2] * 9) - 0.5));
        const p = [d[0] * form[0] * e * g, d[1] * form[1] * e * g, d[2] * form[2] * e * g]; return [[x + p[0] * cos(a) - p[2] * sin(a), y + p[1], q + p[0] * sin(a) + p[2] * cos(a)], c];
      }, true);
    };
    for (const [x, q, g, y] of k.steine) klumpen(x, y, q, g, [1, 0.62 + z() * 0.25, 0.85], [0.35 + z() * 0.4, 0.5, 0.5, 0.5], [40, 56], 1);
    // Kiesel, die meisten im Spülsaum
    for (let i = 0; i < (fels ? 260 : 90); i++) {
      const saumlinie = z() < 0.6, x = (z() * 2 - 1) * 230, q = saumlinie ? k.ufer(x) - 12 - z() * 34 : -60 + z() * 250; if (innen(x, q, -5)) continue;
      const g = (fels ? 1.2 : 0.7) + z() * z() * z() * (fels ? 9 : 4.5); klumpen(x, grund(x, q) + g * 0.18, q, g, [1, 0.45 + z() * 0.3, 0.6 + z() * 0.4], [z(), 0.5, 0.5, 0.5], g > 4 ? [12, 16] : [7, 9]);
    }
    // Schalenbruch und Korallengrus
    const bruch = lagune ? [[0.95, 0.86, 0.8], [0.93, 0.62, 0.55], [0.97, 0.95, 0.9], [0.85, 0.45, 0.42]] : [[0.93, 0.88, 0.78], [0.86, 0.68, 0.52], [0.6, 0.56, 0.56], [0.95, 0.93, 0.88]];
    for (let i = 0; i < (lagune ? 300 : 170); i++) {
      const x = (z() * 2 - 1) * 190, q = z() < 0.55 ? k.ufer(x) - 4 - z() * 26 : -45 + z() * 210; if (innen(x, q, -4)) continue;
      const g = 0.5 + z() * z() * 1.7; klumpen(x, grund(x, q) + g * 0.12, q, g, [1.2, 0.3 + z() * 0.2, 0.5 + z() * 0.4], bruch[Math.floor(z() * 4)].concat(1), [5, 7]);
    }
    const rohr = (pfad, r, c, nv) => raster(n, pfad.length - 1, nv, (u, t) => { const i = Math.round(u * (pfad.length - 1)), p = pfad[i], a = pfad[max(0, i - 1)], b = pfad[min(pfad.length - 1, i + 1)], d = D.V3.norm(D.V3.minus(b, a)), s = D.V3.norm(D.V3.kreuz(abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)), o = D.V3.kreuz(d, s), w = (t % 1) * 2 * PI, e = r(u, w); return [D.V3.plus(D.V3.plus(p, s, cos(w) * e), o, sin(w) * e), c(u, w)]; }, true);
    // Seestern: fünf Arme, in der Mitte gewölbt
    const seestern = (x, q, g, f) => {
      const y = grund(x, q), dreh = z() * 6.283; n.teile++;
      const obenauf = (u, t) => { const w = (t % 1) * 2 * PI, arm = pow(0.5 + 0.5 * cos(5 * w), 1.7), R = g * (0.3 + 0.7 * arm), h = g * 0.2 * sqrt(max(0, 1 - pow(u, 1.8))) * (0.55 + 0.45 * arm) + 0.03 * g * cos(u * 26) * cos(w * 30) * (1 - u), b = w + dreh + 0.12 * u * u, X = x + cos(b) * R * u, Q = q + sin(b) * R * u; return [[X, max(y - 0.6, grund(X, Q) - 0.5) + h + 0.4, Q], f.map((c, i) => c * (0.86 + 0.3 * rausch(u * 14 + i * 0, w * 5, 3)) + 0.12 * pow(max(0, cos(u * 26) * cos(w * 30)), 2)).concat(1)]; };
      raster(n, 26, 110, obenauf, true);
    };
    if (lagune) { seestern(-92, -22, 23, [0.88, 0.36, 0.12]); seestern(112, 8, 17, [0.24, 0.42, 0.74]); } else seestern(fels ? 92 : -98, fels ? -30 : -34, 20, fels ? [0.62, 0.22, 0.34] : [0.9, 0.45, 0.16]);
    if (lagune) for (const [x, q, g, f] of [[-128, -58, 1, [0.93, 0.5, 0.45]], [98, -62, 0.9, [0.95, 0.9, 0.84]], [138, 34, 0.8, [0.9, 0.42, 0.4]], [-118, 60, 0.7, [0.95, 0.9, 0.84]]]) {
      // Korallenast: verzweigt sich dreimal
      const ast = (p, d, l, r, tief) => { const pf = [0, 1, 2, 3, 4, 5].map((i) => D.V3.plus(p, d.map((e, j) => e + (j === 1 ? 0.10 : 0) * i / 5), l * i / 5)); rohr(pf, (u, w) => r * (1.02 - 0.3 * u) * (u > 0.99 && !tief ? 0.02 : 1) * (0.92 + 0.16 * rausch(u * 9 + p[0], w * 2, 4)), (u) => f.map((c) => c * (0.82 + 0.25 * u)).concat(1), 9); if (tief) for (const s of [-1, 1, 0.2]) { const w = s * (0.55 + z() * 0.3), e = [d[0] * cos(w) - d[2] * sin(w), d[1] * 0.8 + (z() - 0.3) * 0.5, d[0] * sin(w) + d[2] * cos(w)]; ast(pf[5], D.V3.norm(e), l * (0.6 + z() * 0.25), r * 0.72, tief - 1); } };
      const w = z() * 6.283; ast([x, grund(x, q) + 1, q], D.V3.norm([cos(w), 0.5, sin(w)]), 13 * g, 2.5 * g, 2);
    }
    // Treibholz
    if (!lagune) for (const [x, q, l, w, r] of fels ? [[118, 62, 74, 1.9, 4.4]] : [[-150, 34, 96, 1.25, 6], [116, -52, 58, 0.5, 3.6]]) {
      const pf = Array.from({ length: 26 }, (_, i) => { const t = i / 25 - 0.5, X = x + cos(w) * l * t + 7 * sin(t * 5), Q = q + sin(w) * l * t + 5 * sin(t * 7 + 1); return [X, grund(X, Q) + r * 0.45 + 2.6 * sin(t * 6 + 1), Q]; });
      rohr(pf, (u, a) => r * (0.55 + 0.6 * sin(PI * min(1, u * 1.15 + 0.08))) * (0.84 + 0.2 * rausch(cos(a) * 3 + 5, sin(a) * 3 + 5, u * 7)) * (u < 0.01 || u > 0.99 ? 0.05 : 1), (u, a) => { const d = 0.5 + 0.55 * rausch(cos(a) * 7 + 9, sin(a) * 7 + 9, u * 3); return [0.62 * d + 0.12, 0.54 * d + 0.1, 0.45 * d + 0.08, 1]; }, 18);
    }
    // Strandhafer
    const halm = (x, y, q, w, l, neig, breit, f0, f1) => {
      n.teile++; const sx = -sin(w) * breit, sz = cos(w) * breit; let vor = null;
      for (let i = 0; i <= 6; i++) { const t = i / 6, b = neig * t * t, p = [x + cos(w) * l * b, y + l * t * (1 - 0.35 * neig * t), q + sin(w) * l * b], e = (1 - t * t) * 0.5, c = f0.map((a, j) => a + (f1[j] - a) * t).concat(1), m = [punkt(n, [p[0] - sx * e, p[1], p[2] - sz * e], c), punkt(n, [p[0] + sx * e, p[1], p[2] + sz * e], c)]; if (vor) n.idx.push(vor[0], vor[1], m[1], vor[0], m[1], m[0]); vor = m; }
    };
    if (k.bucht === 'sand') for (const [ox, oz] of [[-118, 12], [-132, -8], [-146, 62], [134, 30], [150, 4], [128, 92], [-122, 104]]) for (let i = 0; i < 34; i++) { const x = ox + (z() + z() - 1) * 11, q = oz + (z() + z() - 1) * 9, d = 0.8 + z() * 0.45; halm(x, grund(x, q) - 1.5, q, z() * 6.283, 22 + z() * 34, 0.25 + z() * 0.7, 0.9 + z() * 0.8, [0.42 * d, 0.44 * d, 0.24 * d], [0.72 * d, 0.7 * d, 0.42 * d]); }

    const m = n.pos.length / 3, far = new Uint8Array(m * 4);
    for (let i = 0; i < m; i++) { for (let a = 0; a < 3; a++) far[i * 4 + a] = min(255, max(0, Math.round(n.far[i * 3 + a] * 255))); far[i * 4 + 3] = Math.round(n.alpha[i] * 255); }
    // Saum und Gelände am Rand bekommen die Neigung des Sandes, sonst sähe man sie als Rahmen
    const nor = new Float32Array(normalen(n)); for (let i = 0; i < saumBis; i++) { const x = n.pos[i * 3], q = n.pos[i * 3 + 2]; if (i < saumAb && (innen(x, q, 0.4) || !innen(x, q, -9))) continue; const a = grund(x - 0.8, q) - grund(x + 0.8, q), b = grund(x, q - 0.8) - grund(x, q + 0.8), l = hypot(a, 1.6, b); nor[i * 3] = a / l; nor[i * 3 + 1] = 1.6 / l; nor[i * 3 + 2] = b / l; }
    return netzLager[name] = { pos: new Float32Array(n.pos), nor, far, idx: new Uint32Array(n.idx) };
  }

  /* Wasserfläche. Statt einer Normale trägt jeder Punkt [Abstand zum nächsten Stein, Tiefe, 0]. Am Ufer liegt sie als Film auf dem Sand. */
  const wasserLager = {};
  function wasser(k) {
    const name = k.bucht + k.v; if (wasserLager[name]) return wasserLager[name];
    const n = netz();
    raster(n, 220, 130, (u, w) => {
      const t = u * 2 - 1, x = t * 250 + 1300 * t * pow(abs(t), 4), q = -34 - 170 * w - 1350 * pow(w, 5), h = q < -250 || abs(x) > 460 ? k.hoehe(max(-460, min(460, x)), max(-250, q)) - 40 : k.hoehe(x, q); let nah = 60;
      for (const [a, b, r] of k.steine) nah = min(nah, hypot(x - a, q - b) - r * 0.88);
      return [[x, h > MEER - 0.35 ? h + 0.35 : MEER, q], [0, 0, 0], nah, MEER - h];
    }, true);
    const m = n.pos.length / 3, nor = new Float32Array(m * 3); let i = 0;
    for (let a = 0; a < m; a++) { const x = n.pos[a * 3], q = n.pos[a * 3 + 2]; let nah = 60; for (const [sx, sq, r] of k.steine) nah = min(nah, hypot(x - sx, q - sq) - r * 0.88); const fern = q < -250 || abs(x) > 460; nor[i++] = nah; nor[i++] = min(160, MEER - (fern ? k.hoehe(max(-460, min(460, x)), max(-250, q)) - 40 : k.hoehe(x, q))); nor[i++] = 0; }
    return wasserLager[name] = { pos: new Float32Array(n.pos), nor, far: new Uint8Array(m * 4), idx: new Uint32Array(n.idx) };
  }

  // Farben je Bucht: trocken, nass, helle und dunkle Körner, Stein hell und dunkel, Bewuchs, Feuchtes am Fund
  const STEIN = { sand: [[0.36, 0.31, 0.25], [0.15, 0.12, 0.1], [0.05, 0.075, 0.02]], fels: [[0.19, 0.175, 0.165], [0.055, 0.052, 0.055], [0.045, 0.07, 0.018]], lagune: [[0.52, 0.45, 0.38], [0.26, 0.21, 0.17], [0.09, 0.1, 0.05]] }, SAND = {};
  for (const b in D.BUCHTEN) { const [t, f, h, d] = D.BUCHTEN[b].sand, s = STEIN[b]; SAND[b] = { farben: [t, f, h, d, s[0], s[1], s[2], f.map((x) => x * 0.8)], staub: t.map((x) => min(1, x * 1.12)), splitter: [f, t], wasser: D.BUCHTEN[b].wasser }; }
  D.strand = { kueste, variante, gelaende, wasser, SAND, MEER };
})(globalThis.Digle = globalThis.Digle || {});
