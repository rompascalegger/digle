/* Digle – Schliffe: Körper aus Ebenen, die Schliffformen mit genauen Treffpunkten, Einpassen in den Rohstein,
   Gewicht und Lichtrückgabe. Reine Rechnung, läuft auch in Node.
   Ein Stein liegt mit der Rundiste in y = 0, die Tafel zeigt nach +y, halbe Länge 1. Ebene = [nx, ny, nz, d], innen n·p ≤ d. */
(function (D) {
  'use strict';
  const { sin, cos, tan, sqrt, abs, min, max, PI, hypot, pow, exp } = Math, GRAD = PI / 180;
  const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], plus = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], punkt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a) => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  // Ebene durch drei Punkte, die Normale zeigt vom Ursprung weg
  function durch(a, b, c) { let n = norm(kreuz(minus(b, a), minus(c, a))), d = punkt(n, a); if (d < 0) { n = n.map((x) => -x); d = -d; } return [n[0], n[1], n[2], d]; }

  /* Schneidet einen grossen Würfel nacheinander mit allen Ebenen. Ergebnis: Flächen { nr, ecken } gegen den Uhrzeigersinn
     von aussen gesehen. Ebenen, die nichts abschneiden, haben keine Fläche. */
  function vielflach(ebenen, gross) {
    const G = gross || 100, E = 1e-7 * G, W = (x, y, z) => [x * G, y * G, z * G];
    let F = [
      { nr: -1, ecken: [W(1, -1, -1), W(1, 1, -1), W(1, 1, 1), W(1, -1, 1)] }, { nr: -1, ecken: [W(-1, -1, -1), W(-1, -1, 1), W(-1, 1, 1), W(-1, 1, -1)] },
      { nr: -1, ecken: [W(-1, 1, -1), W(-1, 1, 1), W(1, 1, 1), W(1, 1, -1)] }, { nr: -1, ecken: [W(-1, -1, -1), W(1, -1, -1), W(1, -1, 1), W(-1, -1, 1)] },
      { nr: -1, ecken: [W(-1, -1, 1), W(1, -1, 1), W(1, 1, 1), W(-1, 1, 1)] }, { nr: -1, ecken: [W(-1, -1, -1), W(-1, 1, -1), W(1, 1, -1), W(1, -1, -1)] }
    ];
    for (let k = 0; k < ebenen.length; k++) {
      const e = ebenen[k], neu = [], naht = []; let weg = false;
      for (const f of F) {
        const p = f.ecken, q = [], m = p.length; let a = p[m - 1], da = punkt(e, a) - e[3];
        for (let i = 0; i < m; i++) {
          const b = p[i], db = punkt(e, b) - e[3];
          if ((da > E && db < -E) || (da < -E && db > E)) { const s = plus(a, minus(b, a), da / (da - db)); q.push(s); naht.push(s); }
          if (db <= E) { q.push(b); if (db >= -E) naht.push(b); } else weg = true;
          a = b; da = db;
        }
        if (q.length > 2) neu.push({ nr: f.nr, ecken: q });
      }
      if (!weg) continue;
      // Deckel aus den Schnittpunkten, um die Mitte sortiert
      const c = [0, 0, 0]; for (const p of naht) for (let i = 0; i < 3; i++) c[i] += p[i] / naht.length;
      const x = norm(abs(e[1]) < 0.9 ? kreuz(e, [0, 1, 0]) : kreuz(e, [1, 0, 0])), y = kreuz(e, x);
      const s = naht.map((p) => { const d = minus(p, c); return [Math.atan2(punkt(d, y), punkt(d, x)), p]; }).sort((a, b) => a[0] - b[0]), ecken = [];
      for (const [, p] of s) { const v = ecken[ecken.length - 1]; if (!v || hypot(p[0] - v[0], p[1] - v[1], p[2] - v[2]) > E * 20) ecken.push(p); }
      if (ecken.length > 2 && hypot(...minus(ecken[0], ecken[ecken.length - 1])) <= E * 20) ecken.pop();
      if (ecken.length > 2) neu.push({ nr: k, ecken });
      F = neu;
    }
    return F;
  }
  function volumen(F) { let v = 0; for (const f of F) for (let i = 1; i < f.ecken.length - 1; i++) v += punkt(f.ecken[0], kreuz(f.ecken[i], f.ecken[i + 1])); return v / 6; }

  // ---------- Umrisse: Kurve u in [0, 1) → [x, z] ----------
  const hoch = (x, p) => Math.sign(x) * pow(abs(x), p);
  const KURVE = {
    rund: (u) => [cos(u * 2 * PI), sin(u * 2 * PI)],
    oval: (u) => [cos(u * 2 * PI), 0.74 * sin(u * 2 * PI)],
    kissen: (u) => { const a = u * 2 * PI; return [hoch(cos(a), 0.62), 0.9 * hoch(sin(a), 0.62)]; },
    marquise: (u) => { const a = u * 2 * PI, x = cos(a), z = sqrt(max(0, 1.36 * 1.36 - x * x)) - 0.922; return [x, z * 1.12 * Math.sign(sin(a) || 0)]; },
    tropfen: (u) => { const a = u * 2 * PI, c = cos(a); return [c, 0.66 * sin(a) * pow(0.5 - 0.5 * c, 0.42) * 1.2]; },
    trillant: (u) => { const a = u * 2 * PI, d = ((u * 3) % 1 - 0.5) * 2 * PI / 3, r = sqrt(1.75 - 0.25 * sin(d) ** 2) - 0.5 * cos(d); return [r * cos(a), r * sin(a)]; }
  };

  /* Brillantartige Schliffe: n Hauptfacetten oben und unten, die sich in einem Punkt träfen, dazu Stern- und Rundistfacetten.
     pav, kro = Winkel der Hauptfacetten an der schmalen Seite in Grad, tafel = Tafelanteil */
  function brillantform(kurve, n, o) {
    let breit = 0; for (let i = 0; i < 64; i++) breit = max(breit, kurve(i / 64)[1]);
    const g = 0.022, E = [], stufe = [], rein = (e, s) => { E.push(e); stufe.push(s); };
    const tang = (u) => { const a = kurve((u + 0.002) % 1), b = kurve((u + 0.998) % 1); return norm([a[0] - b[0], 0, a[1] - b[1]]); };
    const teil = (oben, hoehe, tiefe, HAUPT, RAND) => {
      const v = oben ? 1 : -1, A = [0, v * (hoehe + g), 0], P = (u, y) => { const k = kurve(((u % n) + n) % n / n); return [k[0], v * y, k[1]]; };
      const T = Array.from({ length: n }, (_, i) => tang(i / n)); let hub = new Array(n).fill(0.012), H, R, Mi;
      for (let r = 0; r < 5; r++) {
        H = T.map((t, i) => { const G = P(i, g + hub[i]); return durch(A, G, plus(G, t, 0.5)); });
        Mi = H.map((e, i) => { const b = H[(i + 1) % n], q = kreuz(e, b), k = (v * (g + tiefe) - A[1]) / (q[1] || 1e-9); return plus(A, q, k); });
        R = []; for (let i = 0; i < n; i++) for (const s of [0, 1]) {
          const a = P(i + s * 0.5, g), b = P(i + 0.5 + s * 0.5, g), q = P(i + 0.25 + s * 0.5, g); R.push(durch(Mi[i], q, plus(q, minus(b, a), 1)));
        }
        // Wo die Rundistfacetten die Rundiste an der Hauptfacette schneiden, sitzt deren Spitze
        for (let i = 0; i < n; i++) { const k = kurve(i / n), l = [R[2 * i], R[(2 * i + 2 * n - 1) % (2 * n)]].map((e) => (e[3] - e[0] * k[0] - e[2] * k[1]) / e[1] * v); hub[i] = max(0.002, min(l[0], l[1]) - g); }
      }
      H.forEach((e) => rein(e, HAUPT)); R.forEach((e) => rein(e, RAND)); return { H, Mi, A };
    };
    const kH = tan(o.kro * GRAD) * breit, pH = tan(o.pav * GRAD) * breit, tafelH = kH * (1 - o.tafel);
    teil(false, pH, pH * 0.76, 'unten', 'untenRand');
    for (let i = 0, m = n * 4; i < m; i++) { const u = (i + 0.5) / m, k = kurve(u), t = tang(u), q = [t[2], 0, -t[0]], s = q[0] * k[0] + q[2] * k[1] < 0 ? -1 : 1; rein([q[0] * s, 0, q[2] * s, s * (q[0] * k[0] + q[2] * k[1])], 'rand'); }
    const K = teil(true, kH, tafelH * 0.5, 'oben', 'obenRand'), yT = g + tafelH, V = K.H.map((e, i) => { const k = kurve(i / n), l = tafelH / kH; return [k[0] * (1 - l), yT, k[1] * (1 - l)]; });
    for (let i = 0; i < n; i++) rein(durch(V[i], V[(i + 1) % n], K.Mi[i]), 'stern');
    rein([0, 1, 0, yT], 'tafel');
    return { E, stufe };
  }
  /* Treppenschliffe: Seiten [Winkel, Abstand], oben und unten je drei Stufen */
  function treppe(seiten, o) {
    const g = 0.03, E = [], stufe = [], b = min(...seiten.map((s) => s[1])), S = seiten.map(([w, h]) => [cos(w), sin(w), h]);
    const teil = (v, winkel, tief, namen) => {
      let e = 0, y = g; winkel.forEach((w, j) => {
        const a = w * GRAD, dy = tief[j]; for (const [c, s, h] of S) E.push([c * sin(a), v * cos(a), s * sin(a), sin(a) * (h - e) + cos(a) * y]), stufe.push(namen[j]);
        y += dy; e += dy / tan(a);
      }); return [e, y];
    };
    const pT = tan(o.pav * GRAD) * b; teil(-1, [o.pav + 13, o.pav + 2, o.pav - 8], [pT * 0.36, pT * 0.36, 9], ['unten1', 'unten2', 'unten3']);
    for (const [c, s, h] of S) E.push([c, 0, s, h]), stufe.push('rand');
    const kT = tan(o.kro * GRAD) * b * (1 - o.tafel) / 3, [, y] = teil(1, [o.kro + 9, o.kro, o.kro - 9], [kT, kT, kT], ['oben1', 'oben2', 'oben3']);
    E.push([0, 1, 0, y]); stufe.push('tafel'); return { E, stufe };
  }
  const achteck = (l, b, ecke) => { const w = PI / 4, d = (l + b - ecke) * Math.SQRT1_2; return [[0, l], [w, d], [2 * w, b], [3 * w, d], [4 * w, l], [5 * w, d], [6 * w, b], [7 * w, d]]; };
  // Prinzess: unten Fächer aus Dreiecken, die in den Ecken zusammenlaufen
  function prinzess(o) {
    const g = 0.03, q = 0.86, E = [], stufe = [], P = tan(o.pav * GRAD) * q, grat = [[1, 0], [0.7, 0.42], [0.36, 0.74], [0, 1]], namen = ['unten1', 'unten2', 'unten3'];
    for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) for (const s of k ? [-1, 1] : [1]) {
      const w = i * PI / 2, D3 = (r, t, y) => [cos(w) * r - sin(w) * t, y, sin(w) * r + cos(w) * t], R = (j) => D3(grat[j][0] * q, 0, -g - grat[j][1] * P);
      E.push(durch(D3(q, s * q, -g), R(k), R(k + 1))); stufe.push(namen[k]);
    }
    const seiten = [0, 1, 2, 3].map((i) => [i * PI / 2, q]); for (const [w, h] of seiten) { E.push([cos(w), 0, sin(w), h]); stufe.push('rand'); }
    const kH = tan(o.kro * GRAD) * q * (1 - o.tafel), wi = [o.kro + 6, o.kro - 7]; let e = 0, y = g;
    wi.forEach((w0, j) => { const a = w0 * GRAD; for (const [w, h] of seiten) { E.push([cos(w) * sin(a), cos(a), sin(w) * sin(a), sin(a) * (h - e) + cos(a) * y]); stufe.push('oben' + (j + 1)); } y += kH / 2; e += kH / 2 / tan(a); });
    // Ecken der Krone gebrochen, das bringt das Funkeln am Rand
    for (let i = 0; i < 4; i++) { const w = i * PI / 2 + PI / 4, a = (o.kro + 3) * GRAD; E.push([cos(w) * sin(a), cos(a), sin(w) * sin(a), sin(a) * q * 1.37 + cos(a) * g]); stufe.push('stern'); }
    E.push([0, 1, 0, y]); stufe.push('tafel'); return { E, stufe };
  }
  // Rosenschliff: flacher Boden, 24 Dreiecke
  function rose(o) {
    const E = [], stufe = [], h = tan(o.kro * GRAD) * 0.92, mitte = [], unten = [], S = [0, h, 0], u = -0.03;
    for (let i = 0; i < 6; i++) { const w = i * PI / 3; mitte.push([cos(w) * 0.6, h * 0.66, sin(w) * 0.6]); }
    for (let i = 0; i < 12; i++) { const w = i * PI / 6; unten.push([cos(w), 0.02, sin(w)]); }
    for (let i = 0; i < 12; i++) { const w = (i + 0.5) * PI / 6; E.push([cos(w), 0, sin(w), cos(PI / 12)]); stufe.push('rand'); }
    for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; E.push(durch(mitte[i], unten[2 * i], unten[2 * i + 1]), durch(mitte[j], unten[(2 * i + 2) % 12], unten[2 * i + 1])); stufe.push('obenRand', 'obenRand'); }
    for (let i = 0; i < 6; i++) { E.push(durch(mitte[i], mitte[(i + 1) % 6], unten[2 * i + 1])); stufe.push('oben'); }
    for (let i = 0; i < 6; i++) { E.push(durch(S, mitte[i], mitte[(i + 1) % 6])); stufe.push('stern'); }
    E.push([0, -1, 0, -u]); stufe.push('boden'); return { E, stufe };
  }

  /* Alle Schliffe. pav und kro: [kleinster, grösster Winkel], fehlt pav, ist der Boden flach. */
  const SCHLIFFE = {
    brillant: { name: ['Brillant', 'Round brilliant'], tafel: 0.56, pav: [36, 48], kro: [24, 42], bau: (o) => brillantform(KURVE.rund, 8, o) },
    oval: { name: ['Oval', 'Oval'], tafel: 0.57, pav: [37, 50], kro: [24, 42], bau: (o) => brillantform(KURVE.oval, 8, o) },
    kissen: { name: ['Kissen', 'Cushion'], tafel: 0.56, pav: [36, 49], kro: [24, 42], bau: (o) => brillantform(KURVE.kissen, 8, o) },
    marquise: { name: ['Navette', 'Marquise'], tafel: 0.56, pav: [37, 52], kro: [24, 42], bau: (o) => brillantform(KURVE.marquise, 8, o) },
    tropfen: { name: ['Tropfen', 'Pear'], tafel: 0.56, pav: [37, 50], kro: [24, 42], bau: (o) => brillantform(KURVE.tropfen, 8, o) },
    trillant: { name: ['Trillant', 'Trillion'], tafel: 0.58, pav: [34, 47], kro: [22, 40], bau: (o) => brillantform(KURVE.trillant, 6, o) },
    smaragd: { name: ['Smaragdschliff', 'Emerald cut'], tafel: 0.6, pav: [36, 50], kro: [24, 42], bau: (o) => treppe(achteck(1, 0.72, 0.28), o) },
    asscher: { name: ['Asscher', 'Asscher'], tafel: 0.55, pav: [36, 50], kro: [24, 42], bau: (o) => treppe(achteck(0.92, 0.92, 0.42), o) },
    prinzess: { name: ['Prinzess', 'Princess'], tafel: 0.7, pav: [38, 54], kro: [22, 40], bau: (o) => prinzess(o) },
    rose: { name: ['Rose', 'Rose cut'], tafel: 0, kro: [26, 46], bau: (o) => rose(o) }
  };
  // Glatte Formen für undurchsichtige und trübe Steine: Radius in Richtung d
  const wulst = (a, b, c, p, unten) => (d) => { const y = d[1] < 0 ? unten : b; return pow(pow(abs(d[0]) / a, p) + pow(abs(d[1]) / y, p) + pow(abs(d[2]) / c, p), -1 / p); };
  const GLATTE = {
    cabrund: { name: ['Cabochon rund', 'Round cabochon'], radius: wulst(1, 0.66, 1, 2.2, 0.16) },
    caboval: { name: ['Cabochon oval', 'Oval cabochon'], radius: wulst(1, 0.56, 0.74, 2.2, 0.14) },
    cabtropfen: { name: ['Tropfen', 'Teardrop'], radius: (d) => { const w = Math.atan2(d[2], d[0]), k = KURVE.tropfen, l = hypot(d[0], d[2]); let r = 1; if (l > 1e-6) { let a = 0, b = PI; const z = abs(w); for (let i = 0; i < 22; i++) { const m = (a + b) / 2, q = k(m / (2 * PI)); if (Math.atan2(q[1], q[0]) < z) a = m; else b = m; } const q = k(a / (2 * PI)); r = hypot(q[0], q[1]); } const y = d[1] < 0 ? 0.14 : 0.5; return pow(pow(l / r, 2.2) + pow(abs(d[1]) / y, 2.2), -1 / 2.2); } },
    kugel: { name: ['Kugel', 'Sphere'], radius: () => 1 },
    scheibe: { name: ['Scheibe', 'Slab'], radius: wulst(1, 0.17, 0.8, 5, 0.17) }
  };

  /* Netz eines Vielflachs mit scharfen Kanten, dazu die Ebenen für den Lichtweg. Ebenen ohne Fläche fallen weg. */
  function netzAus(F, E) {
    let v = 0, d = 0; for (const f of F) { v += f.ecken.length; d += f.ecken.length - 2; }
    const pos = new Float32Array(v * 3), nor = new Float32Array(v * 3), far = new Uint8Array(v * 4).fill(255), idx = new Uint32Array(d * 3), eb = new Float32Array(F.length * 4), mitten = new Float32Array(F.length * 4), nr = []; let p = 0, i = 0;
    F.forEach((f, k) => {
      const e = E[f.nr]; eb.set(e, k * 4); nr.push(f.nr);
      // Schwerpunkt und Fläche je Facette, für die Lichtflecken
      let fl = 0, mx = 0, my = 0, mz = 0; const o = f.ecken[0]; for (let j = 1; j < f.ecken.length - 1; j++) { const a = f.ecken[j], b = f.ecken[j + 1], u = [a[0] - o[0], a[1] - o[1], a[2] - o[2]], v = [b[0] - o[0], b[1] - o[1], b[2] - o[2]], w = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; fl += w; mx += w * (o[0] + a[0] + b[0]) / 3; my += w * (o[1] + a[1] + b[1]) / 3; mz += w * (o[2] + a[2] + b[2]) / 3; }
      mitten.set(fl > 0 ? [mx / fl, my / fl, mz / fl, fl] : [o[0], o[1], o[2], 0], k * 4);
      f.ecken.forEach((q, j) => { pos.set(q, (p + j) * 3); nor.set([e[0], e[1], e[2]], (p + j) * 3); });
      for (let j = 1; j < f.ecken.length - 1; j++) { idx[i++] = p; idx[i++] = p + j; idx[i++] = p + j + 1; } p += f.ecken.length;
    });
    return { pos, nor, far, idx, ebenen: eb, mitten, nr };
  }

  const entwuerfe = new Map();
  /* Ein Schliff mit Winkeln: { E, stufe, stufen (Reihenfolge der Arbeitsgänge), ecken, vol, tiefe } */
  function entwurf(name, w) {
    const s = SCHLIFFE[name], pav = s.pav ? w.pav : 0, k = name + pav.toFixed(1) + '/' + w.kro.toFixed(1); let e = entwuerfe.get(k); if (e) return e;
    e = s.bau({ pav, kro: w.kro, tafel: s.tafel }); e.name = name; const F = vielflach(e.E, 4); e.ecken = []; const da = new Set();
    for (const f of F) for (const p of f.ecken) { const q = p.map((x) => Math.round(x * 1e4)).join(); if (!da.has(q)) { da.add(q); e.ecken.push(p); } }
    e.flaechen = F; e.vol = volumen(F); e.stufen = [...new Set(e.stufe)]; if (entwuerfe.size > 160) entwuerfe.clear(); entwuerfe.set(k, e); return e;
  }

  // ---------- Einpassen ----------
  const dreh = (R, p) => [R[0] * p[0] + R[3] * p[1] + R[6] * p[2], R[1] * p[0] + R[4] * p[1] + R[7] * p[2], R[2] * p[0] + R[5] * p[1] + R[8] * p[2]];
  /* Grösster Massstab s und Ort c, bei dem der gedrehte Entwurf ganz im Rohstein steckt: lineare Aufgabe in vier
     Unbekannten, gelöst mit einem inneren Punktverfahren. R = Drehmatrix, Spalten hintereinander. */
  function einpassen(roh, ecken, R) {
    const Q = ecken.map((p) => dreh(R, p)), H = roh.map((e) => { let m = -1e9; for (const q of Q) m = max(m, punkt(e, q)); return m; });
    const x = [0, 0, 0, 1e-3]; let mu = 1;
    for (let r = 0; r < 60; r++) {
      const A = [0, 1, 2, 3].map(() => [0, 0, 0, 0, 0]); A[3][4] = -1;     // Gradient von −s − mu·Σ log(Abstand)
      for (let i = 0; i < roh.length; i++) {
        const a = [roh[i][0], roh[i][1], roh[i][2], H[i]], t = 1 / (roh[i][3] - a[0] * x[0] - a[1] * x[1] - a[2] * x[2] - a[3] * x[3]);
        for (let j = 0; j < 4; j++) { A[j][4] += mu * a[j] * t; for (let k = 0; k < 4; k++) A[j][k] += mu * a[j] * a[k] * t * t; }
      }
      for (let j = 0; j < 4; j++) A[j][j] += 1e-12;
      const d = loese4(A).map((v) => -v); let l = 1;
      for (let i = 0; i < roh.length; i++) { const v = roh[i][0] * d[0] + roh[i][1] * d[1] + roh[i][2] * d[2] + H[i] * d[3]; if (v > 0) l = min(l, 0.9 * (roh[i][3] - roh[i][0] * x[0] - roh[i][1] * x[1] - roh[i][2] * x[2] - H[i] * x[3]) / v); }
      for (let j = 0; j < 4; j++) x[j] += d[j] * l;
      mu *= 0.62; if (mu < 1e-7) break;
    }
    return { s: x[3], c: [x[0], x[1], x[2]] };
  }
  function loese4(A) {
    for (let i = 0; i < 4; i++) {
      let p = i; for (let j = i + 1; j < 4; j++) if (abs(A[j][i]) > abs(A[p][i])) p = j; [A[i], A[p]] = [A[p], A[i]];
      const t = A[i][i] || 1e-12; for (let k = i; k < 5; k++) A[i][k] /= t;
      for (let j = 0; j < 4; j++) if (j !== i) { const q = A[j][i]; for (let k = i; k < 5; k++) A[j][k] -= q * A[i][k]; }
    }
    return A.map((z) => z[4]);
  }
  // Ebenen eines Entwurfs in den Rohstein gelegt
  const gelegt = (E, R, s, c) => E.map((e) => { const n = dreh(R, e); return [n[0], n[1], n[2], e[3] * s + punkt(n, c)]; });
  const karat = (vol, dichte) => vol / 1000 * dichte * 5;

  // ---------- Licht ----------
  /* Wie viel Licht von oben kommt durch die Krone zurück zum Auge? Strahlen rückwärts vom Auge in den Stein,
     Brechung, Totalreflexion, bis sie austreten. Rückgabe 0 bis 1. */
  function lichtwert(E, n) {
    let summe = 0, zahl = 0; const blicke = [[0, 0], [0.2, 0], [-0.1, 0.17], [-0.1, -0.17]], N = 15, m = E.length;
    for (const [bx, bz] of blicke) {
      const d0 = norm([bx, -1, bz]);
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const o = [(i + 0.5) / N * 2 - 1 - d0[0] * 3, 3 * -d0[1], (j + 0.5) / N * 2 - 1 - d0[2] * 3]; let ein = -1e9, aus = 1e9, nr = -1;
        for (let k = 0; k < m; k++) { const e = E[k], a = punkt(e, d0), b = e[3] - punkt(e, o); if (a < -1e-9) { const t = b / a; if (t > ein) { ein = t; nr = k; } } else if (a > 1e-9) aus = min(aus, b / a); else if (b < 0) aus = -1; }
        if (ein >= aus || nr < 0) continue; zahl++;
        let p = plus(o, d0, ein), e = E[nr], c1 = -punkt(e, d0), q = 1 / n, k0 = 1 - q * q * (1 - c1 * c1), d = norm([0, 1, 2].map((a) => d0[a] * q + e[a] * (q * c1 - sqrt(k0)))), kraft = 1 - pow((n - 1) / (n + 1), 2);
        for (let r = 0; r < 9 && kraft > 0.02; r++) {
          let t = 1e9, w = -1; for (let k = 0; k < m; k++) { const a = punkt(E[k], d); if (a > 1e-7) { const s = (E[k][3] - punkt(E[k], p)) / a; if (s < t) { t = s; w = k; } } }
          if (w < 0) break; p = plus(p, d, max(0, t)); e = E[w]; const c = punkt(e, d), s2 = n * n * (1 - c * c);
          if (s2 < 1) {
            const ct = sqrt(1 - s2), rs = (n * c - ct) / (n * c + ct), rp = (c - n * ct) / (c + n * ct), F = (rs * rs + rp * rp) / 2, a = [0, 1, 2].map((i2) => d[i2] * n + e[i2] * (ct - n * c));
            // Der Kopf des Betrachters verdeckt das Licht genau von oben, von unten kommt keines
            const kopf = -punkt(a, d0); if (a[1] > 0) summe += kraft * (1 - F) * (kopf > 0.97 ? 0.25 : 0.6 + 0.4 * a[1]); kraft *= F;
          }
          d = norm(plus(d, e, -2 * c));
        }
      }
    }
    return zahl ? summe / zahl : 0;
  }
  // Eine hohe Krone wirft mehr Farben: Das zählt bei der Brillanz ein wenig mit.
  const schoen = (name, w, n) => lichtwert(entwurf(name, w).E, n) * (0.86 + 0.14 * exp(-(((w.kro - 34) / 7) ** 2)));
  const beste = new Map();
  // Beste Winkel für diesen Schliff und diese Lichtbrechung
  function bestwinkel(name, n) {
    const k = name + n.toFixed(2); let b = beste.get(k); if (b) return b; const s = SCHLIFFE[name]; b = { wert: 0 };
    const probiere = (pav, kro) => { const w = schoen(name, { pav, kro }, n); if (w > b.wert) b = { wert: w, pav, kro }; };
    for (let j = 0; j < 4; j++) { const kro = s.kro[0] + (s.kro[1] - s.kro[0]) * (j + 0.5) / 4; if (!s.pav) { probiere(0, kro); continue; } for (let i = 0; i < 8; i++) probiere(s.pav[0] + (s.pav[1] - s.pav[0]) * (i + 0.5) / 8, kro); }
    if (s.pav) { const v = b; for (const d of [-0.8, -0.4, 0.4, 0.8]) probiere(min(s.pav[1], max(s.pav[0], v.pav + d)), v.kro); }
    beste.set(k, b); return b;
  }
  // Brillanz 0 bis 1, gemessen am Besten, was dieser Schliff mit diesem Stein hergibt
  const brillanz = (name, w, n) => min(1, schoen(name, w, n) / bestwinkel(name, n).wert);

  /* Werte für den Lichtweg: Lichtbrechung, Feuer und Absorption je mm. gross = halbe Länge des Steins in mm.
     Die Farbe hängt so nur wenig von der Grösse ab. */
  function steinwerte(art, farbe, gross) {
    const e = D.EDEL[art], weg = 2.1 * gross, abs1 = (c) => c.map((x) => -Math.log(min(0.985, max(0.004, pow(x, 2.2)))) / weg), c = e.farben[farbe] || e.farben[0];
    return { n: e.n || 1.55, feuer: (e.feuer || 0.01) * 2.6, abs: abs1(c), abs2: abs1(e.zwei || e.mal || c), zweiArt: e.mal ? 2 : e.zwei ? (art === 'wassermelone' ? 3 : 1) : 0, nadeln: e.innen === 'rutil', mass: gross };
  }

  D.schliff = { SCHLIFFE, GLATTE, KURVE, durch, vielflach, volumen, entwurf, einpassen, gelegt, netzAus, steinwerte, karat, lichtwert, bestwinkel, brillanz, dreh };
})(globalThis.Digle = globalThis.Digle || {});
