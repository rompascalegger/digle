/* Digle – der Block als Zellraster: Abtrag, Erschütterung, Staub, lose Stücke, Funde.
   1 Zelle = 1 mm. Je Zelle 2 Byte: dichte (0–255, Oberfläche bei 128) und
   mat (0 fest … 200 gelockert, 255 loser Staub). Ohne Anzeige, läuft in Node. */
(function (D) {
  'use strict';
  const { BLOCK, WERTE, ARTEN } = D;
  const { nx, ny, nz } = BLOCK, N = nx * ny * nz, NXY = nx * ny;
  const STAUB = 255, LOCKER = 200, FEST = 128;
  const klemm = (x, a, b) => Math.min(b, Math.max(a, x));
  const id = (x, y, z) => x + nx * (y + ny * z);

  // ---------- Rauschen für Bruchflächen ----------
  function rauschfeld(saat) {
    const z = D.zufall(saat), T = new Float32Array(4096);
    for (let i = 0; i < 4096; i++) T[i] = z() * 2 - 1;
    const g = (x, y, zz) => T[(x & 15) | ((y & 15) << 4) | ((zz & 15) << 8)];
    return (x, y, zz) => {
      const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(zz);
      let u = x - X, v = y - Y, w = zz - Z;
      u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
      const a = g(X, Y, Z) * (1 - u) + g(X + 1, Y, Z) * u, b = g(X, Y + 1, Z) * (1 - u) + g(X + 1, Y + 1, Z) * u;
      const c = g(X, Y, Z + 1) * (1 - u) + g(X + 1, Y, Z + 1) * u, d = g(X, Y + 1, Z + 1) * (1 - u) + g(X + 1, Y + 1, Z + 1) * u;
      return (a * (1 - v) + b * v) * (1 - w) + (c * (1 - v) + d * v) * w;
    };
  }

  // ---------- Schriftzug auf der Vorderseite ----------
  const ZEICHEN = [
    [[[0, 0], [0, 1], [0.32, 1], [0.6, 0.82], [0.7, 0.5], [0.6, 0.18], [0.32, 0], [0, 0]]],
    [[[0, 0], [0, 1]]],
    [[[0.68, 0.82], [0.52, 0.96], [0.33, 1], [0.1, 0.82], [0, 0.5], [0.1, 0.18], [0.33, 0], [0.55, 0.04], [0.7, 0.2], [0.7, 0.44], [0.42, 0.44]]],
    [[[0, 1], [0, 0], [0.5, 0]]],
    [[[0.52, 1], [0, 1], [0, 0], [0.52, 0]], [[0, 0.52], [0.42, 0.52]]]
  ];
  const BREIT = [0.7, 0, 0.7, 0.5, 0.52];
  let schriftfeld = null;
  function schrift() {
    if (schriftfeld) return schriftfeld;
    const h = 16, luft = 0.42, breite = (BREIT.reduce((a, b) => a + b) + luft * 4) * h, strecken = [];
    let x = -breite / 2;
    ZEICHEN.forEach((zeichen, i) => {
      for (const zug of zeichen) for (let k = 1; k < zug.length; k++)
        strecken.push([x + zug[k - 1][0] * h, 12 + zug[k - 1][1] * h, x + zug[k][0] * h, 12 + zug[k][1] * h]);
      x += (BREIT[i] + luft) * h;
    });
    schriftfeld = new Float32Array(NXY);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const px = i + 0.5 - nx / 2, py = j + 0.5; let d = 1e9;
      for (const [ax, ay, bx, by] of strecken) {
        const vx = bx - ax, vy = by - ay, t = klemm(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy), 0, 1);
        d = Math.min(d, Math.hypot(px - ax - vx * t, py - ay - vy * t));
      }
      schriftfeld[i + nx * j] = d;
    }
    return schriftfeld;
  }

  // ---------- Abstandsfeld: genaue Abstände von einer Maske (Felzenszwalb) ----------
  function abstandsfeld(maske) {
    const f = new Float32Array(N), GROSS = 1e9;
    for (let i = 0; i < N; i++) f[i] = maske[i] ? 0 : GROSS;
    const m = Math.max(nx, ny, nz), v = new Int32Array(m), g = new Float32Array(m + 1), l = new Float32Array(m);
    const zeile = (o, s, n) => {
      let k = 0, etwas = false;
      for (let q = 0; q < n; q++) { l[q] = f[o + q * s]; if (l[q] < GROSS) etwas = true; }
      if (!etwas) return;
      v[0] = 0; g[0] = -Infinity; g[1] = Infinity;
      for (let q = 1; q < n; q++) {
        let s2 = ((l[q] + q * q) - (l[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
        while (s2 <= g[k]) { k--; s2 = ((l[q] + q * q) - (l[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
        v[++k] = q; g[k] = s2; g[k + 1] = Infinity;
      }
      k = 0;
      for (let q = 0; q < n; q++) { while (g[k + 1] < q) k++; f[o + q * s] = (q - v[k]) * (q - v[k]) + l[v[k]]; }
    };
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) zeile(id(0, y, z), 1, nx);
    for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) zeile(id(x, 0, z), nx, ny);
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) zeile(id(x, y, 0), NXY, nz);
    return f;                                          // quadrierte Abstände
  }

  // ---------- Fund: Lage im Block ----------
  function drehmatrix(f) {
    const [cy, sy, cx, sx, cz, sz] = [Math.cos(f.drehung), Math.sin(f.drehung), Math.cos(f.neigungX), Math.sin(f.neigungX), Math.cos(f.neigungZ), Math.sin(f.neigungZ)];
    // Ry · Rx · Rz, spaltenweise
    return [
      cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz,
      -cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz,
      sy * cx, -sx, cy * cx
    ];
  }
  const dreh = (R, x, y, z) => [R[0] * x + R[3] * y + R[6] * z, R[1] * x + R[4] * y + R[7] * z, R[2] * x + R[5] * y + R[8] * z];
  const dreht = (R, x, y, z) => [R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z, R[6] * x + R[7] * y + R[8] * z];

  // Welche Zellen liegen in der Hülle? Umlaufzahl entlang senkrechter Strahlen.
  function fuelle(pos, idx, maske) {
    const saeulen = new Map();
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      // leicht verschoben, damit kein Strahl genau eine Kante trifft
      const ax = pos[a] + nx / 2 - 0.50013, az = pos[a + 2] + nz / 2 - 0.50027, bx = pos[b] + nx / 2 - 0.50013, bz = pos[b + 2] + nz / 2 - 0.50027;
      const cx = pos[c] + nx / 2 - 0.50013, cz = pos[c + 2] + nz / 2 - 0.50027;
      const fl = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
      if (Math.abs(fl) < 1e-12) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), x1 = Math.min(nx - 1, Math.floor(Math.max(ax, bx, cx)));
      const z0 = Math.max(0, Math.ceil(Math.min(az, bz, cz))), z1 = Math.min(nz - 1, Math.floor(Math.max(az, bz, cz)));
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const u = ((x - ax) * (cz - az) - (z - az) * (cx - ax)) / fl, v = ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / fl;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const y = pos[a + 1] + (pos[b + 1] - pos[a + 1]) * u + (pos[c + 1] - pos[a + 1]) * v, k = x + nx * z;
        let s = saeulen.get(k); if (!s) saeulen.set(k, s = []);
        s.push([y, fl > 0 ? 1 : -1]);
      }
    }
    for (const [k, s] of saeulen) {
      s.sort((a, b) => a[0] - b[0]);
      const x = k % nx, z = (k - x) / nx; let um = 0;
      for (let i = 0; i < s.length - 1; i++) {
        um += s[i][1];
        if (!um) continue;
        for (let y = Math.max(0, Math.ceil(s[i][0] - 0.5)); y <= Math.min(ny - 1, Math.floor(s[i + 1][0] - 0.5)); y++) maske[id(x, y, z)] = 1;
      }
    }
  }

  class Block {
    /* alt: gespeicherter Stand { dichte, mat, funde } */
    constructor(saat, funde, alt) {
      this.saat = saat; this.nx = nx; this.ny = ny; this.nz = nz;
      this.dichte = new Uint8Array(N); this.mat = new Uint8Array(N);
      this.fern = new Uint8Array(N).fill(255);         // Abstand zum nächsten Fund in 1/8 mm
      this.fundzelle = new Uint8Array(N);              // Nummer des Funds + 1
      this.z = D.zufall('schlag:' + saat);
      this.rausch = rauschfeld('bruch:' + saat);
      this.bruch = new Int8Array(N);
      this.grundform();
      this.funde = funde.map((f) => this.setzeFund(f));
      if (alt) {
        this.dichte.set(alt.dichte); this.mat.set(alt.mat);
        this.funde.forEach((f, i) => {
          const a = alt.funde[i];
          f.zustand = a.zustand; f.schaeden = a.schaeden; f.foto = a.foto;
          if (a.geborgen) { f.geborgen = true; this.leereFundzellen(f); }
        });
      }
      this.funde.forEach((f) => { f.frei = this.messeFrei(f); });
    }

    // Gegossener Block: runde Kanten, leicht schräge Seiten, Schriftzug vorne
    grundform() {
      const S = schrift(), r = 3.5, R = this.rausch, hy = ny - 0.8;
      for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) {
        const py = y + 0.5, schr = py / ny * 1.6, hx = nx / 2 - 0.8 - schr, hz = nz / 2 - 0.8 - schr;
        for (let x = 0; x < nx; x++) {
          const i = id(x, y, z), px = x + 0.5 - nx / 2, pz = z + 0.5 - nz / 2;
          const qx = Math.abs(px) - hx + r, qy = py - hy + r, qz = Math.abs(pz) - hz + r;
          let d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
          if (d > -3) d += 0.22 * R(px / 9, py / 9, pz / 9);
          if (pz > hz - 4) d = Math.max(d, -Math.max(S[x + nx * y] - 1.55, hz - 1.5 - pz));
          this.dichte[i] = klemm(Math.round(FEST - d * 127), 0, 255);
          this.bruch[i] = klemm(85 * R(px / 6.3 + 40, py / 5.1, pz / 6.3) + 42 * R(px / 2.3, py / 2.1 + 9, pz / 2.3), -127, 127);
        }
      }
    }

    setzeFund(f) {
      const m0 = D.muschel(f.art, f.farbe), R = drehmatrix(f), h = m0.huelle, a = ARTEN[f.art];
      let lo = 1e9, hi = -1e9;
      const pos = new Float32Array(h.pos.length);
      for (let i = 0; i < pos.length; i += 3) {
        const p = dreh(R, h.pos[i], h.pos[i + 1], h.pos[i + 2]);
        pos[i] = p[0]; pos[i + 1] = p[1]; pos[i + 2] = p[2];
        lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]);
      }
      const ort = [f.x, Math.max(3 - lo, ny - 0.8 - f.tiefe - hi), f.z];
      for (let i = 0; i < pos.length; i++) pos[i] += ort[i % 3];

      const maske = new Uint8Array(N); fuelle(pos, h.idx, maske);
      const d2 = abstandsfeld(maske), nah = new Float32Array(N);
      for (let i = 0; i < N; i++) nah[i] = maske[i] ? -3 : Math.sqrt(d2[i]);
      // Nahe der Oberfläche auf Bruchteile genau, über die Punkte der Hülle
      const genau = new Map();
      for (let i = 0; i < pos.length; i += 3) {
        const X = Math.floor(pos[i] + nx / 2), Y = Math.floor(pos[i + 1]), Z = Math.floor(pos[i + 2] + nz / 2);
        for (let c = Math.max(0, Z - 1); c <= Math.min(nz - 1, Z + 1); c++) for (let b = Math.max(0, Y - 1); b <= Math.min(ny - 1, Y + 1); b++) for (let x = Math.max(0, X - 1); x <= Math.min(nx - 1, X + 1); x++) {
          const q = id(x, b, c), e = (x + 0.5 - nx / 2 - pos[i]) ** 2 + (b + 0.5 - pos[i + 1]) ** 2 + (c + 0.5 - nz / 2 - pos[i + 2]) ** 2;
          const alt = genau.get(q); if (alt === undefined || e < alt) genau.set(q, e);
        }
      }
      for (const [q, e] of genau) { const d = Math.sqrt(e); if (maske[q]) nah[q] = -d; else if (d < nah[q]) nah[q] = d; }

      for (let i = 0; i < N; i++) {
        const d = nah[i];
        if (d < 0 && !this.fundzelle[i]) this.fundzelle[i] = f.nr + 1;
        this.fern[i] = Math.min(this.fern[i], klemm(d * 8, 0, 255));
        // Der Gips reicht ganz leicht in den Fund hinein, damit kein Spalt entsteht.
        if (d < 1) this.dichte[i] = Math.min(this.dichte[i], klemm(Math.round(FEST + (d + 0.35) * 127), 0, 255));
      }
      // Messpunkte, die man von oben oder seitlich erreicht: [Tastpunkt x3, Gewicht, Nummer].
      // Flache Seiten zählen weniger: Unter den Rand kommt man kaum.
      const m = m0.mess, tast = [];
      for (let i = 0; i < m.length; i += 6) {
        const n = dreh(R, m[i + 3], m[i + 4], m[i + 5]); if (n[1] < -0.05) continue;
        const p = dreh(R, m[i], m[i + 1], m[i + 2]), t = [0, 1, 2].map((k) => p[k] + ort[k] + n[k] * 1.3), q = this.zelle(t);
        if (q < 0 || nah[q] < 0.5) continue;           // liegt in einer inneren Windung
        tast.push(t[0], t[1], t[2], 0.25 + 0.75 * klemm(n[1] * 1.6, 0, 1), i);
      }
      return Object.assign({}, f, {
        tast, S: a.S, robust: a.R, muschel: m0, R, ort, abstandFeld: nah,
        zustand: 1, schaeden: [], geborgen: false, frei: 0
      });
    }

    leereFundzellen(f) { for (let i = 0; i < N; i++) if (this.fundzelle[i] === f.nr + 1) this.fundzelle[i] = 0; }

    // ---------- Abfragen ----------
    zelle(p) {
      const x = Math.floor(p[0] + nx / 2), y = Math.floor(p[1]), z = Math.floor(p[2] + nz / 2);
      return x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz ? -1 : id(x, y, z);
    }
    abstand(f, p) {
      const i = this.zelle([klemm(p[0], -nx / 2, nx / 2 - 0.01), klemm(p[1], 0, ny - 0.01), klemm(p[2], -nz / 2, nz / 2 - 0.01)]);
      return Math.max(0, f.abstandFeld[i]);
    }
    // Dichte an einem Punkt, zwischen den Zellen gemittelt
    probe(px, py, pz) {
      const x = px + nx / 2 - 0.5, y = py - 0.5, z = pz + nz / 2 - 0.5;
      const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = x - X, v = y - Y, w = z - Z;
      let s = 0;
      for (let c = 0; c < 2; c++) for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) {
        const i = X + a, j = Math.max(0, Y + b), k = Z + c;
        if (i < 0 || i >= nx || j >= ny || k < 0 || k >= nz) continue;
        s += this.dichte[id(i, j, k)] * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w);
      }
      return s;
    }
    fest(px, py, pz) {
      const i = this.zelle([px, py, pz]);
      return (i >= 0 && this.fundzelle[i] > 0) || this.probe(px, py, pz) >= FEST;
    }
    // Geglättete Richtung nach aussen
    richtung(p, r) {
      const f = (x, y, z) => { const i = this.zelle([x, y, z]); return i >= 0 && this.fundzelle[i] ? 255 : this.probe(x, y, z); };
      let g = [0, 0, 0];
      for (const s of [r, r * 0.5]) {
        g[0] += f(p[0] - s, p[1], p[2]) - f(p[0] + s, p[1], p[2]);
        g[1] += f(p[0], p[1] - s, p[2]) - f(p[0], p[1] + s, p[2]);
        g[2] += f(p[0], p[1], p[2] - s) - f(p[0], p[1], p[2] + s);
      }
      const l = Math.hypot(...g);
      return l < 1 ? [0, 1, 0] : g.map((x) => x / l);
    }
    // Sichtstrahl auf Material oder Fund. Ergebnis { p, n, fund } oder null.
    strahl(o, d) {
      let t0 = 0, t1 = 1e9;
      const lo = [-nx / 2, 0, -nz / 2], hi = [nx / 2, ny, nz / 2];
      for (let a = 0; a < 3; a++) {
        if (Math.abs(d[a]) < 1e-9) { if (o[a] < lo[a] || o[a] > hi[a]) return null; continue; }
        const u = (lo[a] - o[a]) / d[a], v = (hi[a] - o[a]) / d[a];
        t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
      }
      if (t0 > t1) return null;
      for (let t = t0; t <= t1; t += 0.5) {
        if (!this.fest(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t)) continue;
        let a = t - 0.5, b = t;
        for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (this.fest(o[0] + d[0] * m, o[1] + d[1] * m, o[2] + d[2] * m)) b = m; else a = m; }
        const p = [o[0] + d[0] * b, o[1] + d[1] * b, o[2] + d[2] * b];
        const q = this.zelle([p[0] + d[0] * 0.3, p[1] + d[1] * 0.3, p[2] + d[2] * 0.3]);
        return { p, n: this.richtung(p, 3), fund: q >= 0 ? this.fundzelle[q] - 1 : -1 };
      }
      return null;
    }
    // Oberste feste Stelle einer Säule, 0 = Tisch
    hoehe(px, pz) {
      const x = Math.floor(px + nx / 2), z = Math.floor(pz + nz / 2);
      if (x < 0 || z < 0 || x >= nx || z >= nz) return 0;
      for (let y = ny - 1; y >= 0; y--) { const i = id(x, y, z); if (this.dichte[i] >= FEST || this.fundzelle[i]) return y + 1; }
      return 0;
    }
    // Klang: 1 = Fund direkt darunter, 0 = weit weg
    naehe(p) {
      let d = 1e9;
      for (const f of this.funde) if (!f.geborgen) d = Math.min(d, this.abstand(f, p));
      return { d, dumpf: d > 60 ? 0 : Math.exp(-Math.max(0, d - 2) / 8) };
    }

    // ---------- Meissel ----------
    /* p Spitze, n Oberfläche nach aussen, r Schlagrichtung ins Material, kraft 0–1,
       schneide = Richtung der Klinge quer zu r (ohne sie wirkt der Schlag punktförmig).
       Löst genau V = k·E/H mal Zuschlag, erschüttert die Funde und wirbelt Staub auf. */
    schlag(p, n, r, kraft, schneide) {
      const { E, lambda, mehr } = D.schlagwerte(kraft), L = lambda * WERTE.gips.leitung, halb = schneide ? WERTE.meissel.klinge : 0, s = schneide || [0, 0, 0];
      const V = D.volumen(E, WERTE.gips, 0) * 1000 * mehr, weite = Math.min(24, Math.ceil(1.15 * Math.cbrt(V) + 4 + halb * 0.6));
      const X = Math.floor(p[0] + nx / 2), Y = Math.floor(p[1]), Z = Math.floor(p[2] + nz / 2);
      const x0 = Math.max(0, X - weite), x1 = Math.min(nx - 1, X + weite), y0 = Math.max(0, Y - weite), y1 = Math.min(ny - 1, Y + weite), z0 = Math.max(0, Z - weite), z1 = Math.min(nz - 1, Z + weite);
      const kosten = this.kosten || (this.kosten = new Float32Array(49 * 49 * 49));
      const FAECHER = 640, topf = new Float64Array(FAECHER), jeMm = FAECHER / 40, K = WERTE.kruste;
      let q = 0;
      for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++, q++) {
        const i = id(x, y, z), d = this.dichte[i];
        if (!d) { kosten[q] = 99; continue; }
        const vx = x + 0.5 - nx / 2 - p[0], vy = y + 0.5 - p[1], vz = z + 0.5 - nz / 2 - p[2];
        const laengs = vx * r[0] + vy * r[1] + vz * r[2], breit = vx * s[0] + vy * s[1] + vz * s[2], ueber = Math.max(0, Math.abs(breit) - halb);
        const quer = Math.sqrt(Math.max(0, vx * vx + vy * vy + vz * vz - laengs * laengs - breit * breit) + ueber * ueber);
        const oben = vx * n[0] + vy * n[1] + vz * n[2];
        const la = laengs > 0 ? laengs / 1.35 : laengs / 0.75;
        let c = Math.sqrt(quer * quer + la * la) * (1 + 0.42 * this.bruch[i] / 127);
        if (oben > 0) c *= 0.75;                       // was übersteht, bricht leichter
        const nah = this.fern[i] / 8;
        if (nah < K) c += (K - nah) * 9;               // Kruste am Fund bleibt für den Pinsel
        if (this.mat[i] === STAUB) c *= 0.6; else if (this.mat[i]) c *= 1 - 0.2 * this.mat[i] / LOCKER;
        kosten[q] = c;
        topf[Math.min(FAECHER - 1, Math.floor(c * jeMm))] += d / 255;
      }
      let summe = 0, f = 0;
      while (f < FAECHER - 1 && summe + topf[f] < V) summe += topf[f++];
      const grenze = Math.min((f + (topf[f] ? (V - summe) / topf[f] : 0)) / jeMm, weite * 0.8);

      let weg = 0; q = 0;
      for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++, q++) {
        const c = kosten[q]; if (c > grenze + 4) continue;
        const i = id(x, y, z), alt = this.dichte[i];
        const neu = Math.min(alt, klemm(Math.round(FEST + (c - grenze) * 127), 0, 255));
        weg += alt - neu; this.dichte[i] = neu;
        if (!neu) this.mat[i] = 0;
        else if (this.mat[i] !== STAUB && this.fern[i] / 8 > 0.3) {
          const l = (1 - (c - grenze) / 4) * LOCKER * (0.55 + 0.45 * this.bruch[i] / 127);
          if (l > this.mat[i]) this.mat[i] = Math.min(LOCKER, l);
        }
      }
      weg /= 255;

      // Es zählt die Stelle der Schneide, die dem Fund am nächsten ist.
      const treffer = [], stellen = (halb ? [0, -0.8, 0.8] : [0]).map((k) => [0, 1, 2].map((a) => p[a] + r[a] * 1.5 + s[a] * k * halb));
      for (const fund of this.funde) {
        if (fund.geborgen) continue;
        let d = 1e9, ort = p; for (const q of stellen) { const e = this.abstand(fund, q); if (e < d) { d = e; ort = q; } }
        const dz = D.schaden(E, d, L, fund.S, fund.robust);
        if (dz > 0.001) treffer.push(this.beschaedige(fund, dz, { wkz: kraft > 0.7 ? 'voll' : 'leicht', d, ort, r }));
      }
      const lose = this.loesen();
      const k = this.staubfall(p, weg * 0.09, 13);
      return {
        weg, E, treffer, brocken: lose.brocken, ...this.naehe(p),
        kasten: vereint(vereint([x0, y0, z0, x1, y1, z1], k), lose.kasten)
      };
    }

    // ---------- Schaden ----------
    beschaedige(f, dz, u) {
      const vorher = f.zustand;
      f.zustand = Math.max(WERTE.zustandMin, f.zustand - dz);
      const m = f.muschel.mess, l = dreht(f.R, u.ort[0] - f.ort[0], u.ort[1] - f.ort[1], u.ort[2] - f.ort[2]);
      let best = 1e9, wo = 0;
      for (let i = 0; i < m.length; i += 6) {
        const e = (m[i] - l[0]) ** 2 + (m[i + 1] - l[1]) ** 2 + (m[i + 2] - l[2]) ** 2;
        if (e < best) { best = e; wo = i; }
      }
      const r = u.r ? dreht(f.R, u.r[0], u.r[1], u.r[2]) : [0.3, -0.5, 0.8];
      const rund = (a) => a.map((x) => Math.round(x * 100) / 100);
      const eintrag = {
        t: u.wkz === 'zug' ? 'riss' : u.d < 1.3 ? 'kratzer' : 'riss',
        p: rund([m[wo], m[wo + 1], m[wo + 2]]), n: rund([m[wo + 3], m[wo + 4], m[wo + 5]]), r: rund(r),
        s: Math.round(dz * 1000) / 1000, wkz: u.wkz, d: Math.round(u.d * 10) / 10
      };
      this.merke(f, eintrag);
      // Zuerst gibt es nur Kratzer und Risse. Ab 25 % Verlust bricht alle 13 % am Rand etwas ab, wo er dem Schlag am nächsten ist.
      const stufe = (z) => Math.max(0, Math.floor((1 - z - 0.12) / 0.13));
      if (stufe(f.zustand) > stufe(vorher)) {
        const ra = f.muschel.rand; let b = 1e9, w = 0;
        for (let i = 0; i < ra.length; i += 3) {
          let e = (ra[i] - eintrag.p[0]) ** 2 + (ra[i + 1] - eintrag.p[1]) ** 2 + (ra[i + 2] - eintrag.p[2]) ** 2;
          for (const s of f.schaeden) if (s.t === 'abbruch' && Math.hypot(s.p[0] - ra[i], s.p[1] - ra[i + 1], s.p[2] - ra[i + 2]) < 3.5) e += 400;
          if (e < b) { b = e; w = i; }
        }
        this.merke(f, { t: 'abbruch', p: rund([ra[w], ra[w + 1], ra[w + 2]]), n: eintrag.n, r: eintrag.r, s: Math.round(Math.min(0.5, 0.12 + dz) * 1000) / 1000, wkz: u.wkz, d: eintrag.d });
      }
      return { nr: f.nr, dz, eintrag, zerbrochen: f.zustand <= 0.3 && vorher > 0.3 };
    }
    merke(f, e) {
      const s = f.schaeden, gleich = s.find((a) => a.t === e.t && a.t !== 'abbruch' && Math.hypot(a.p[0] - e.p[0], a.p[1] - e.p[1], a.p[2] - e.p[2]) < 2.5);
      if (gleich) { gleich.s = Math.round((gleich.s + e.s) * 1000) / 1000; if (e.s > gleich.max) { gleich.wkz = e.wkz; gleich.d = e.d; gleich.max = e.s; } return; }
      e.max = e.s;
      if (s.length < 14) { s.push(e); return; }
      let k = 0; for (let i = 1; i < s.length; i++) if (s[i].s < s[k].s) k = i;
      if (s[k].s < e.s) s[k] = e;
    }

    // ---------- Schonende Werkzeuge ----------
    /* Schaber, Nadel und Pinsel tragen Schicht um Schicht ab, was offen liegt. art: Eintrag in WERTE.sanft,
       tempo in mm/s, n = Oberfläche nach aussen. Ein Fund nimmt dabei nie Schaden. */
    trage(p, dt, tempo, art, n) {
      const w = WERTE.sanft[art], R = w.r, X = Math.floor(p[0] + nx / 2), Y = Math.floor(p[1]), Z = Math.floor(p[2] + nz / 2), o = n || [0, 1, 0];
      const x0 = Math.max(0, X - R), x1 = Math.min(nx - 1, X + R), y0 = Math.max(0, Y - R), y1 = Math.min(ny - 1, Y + R), z0 = Math.max(0, Z - R), z1 = Math.min(nz - 1, Z + R);
      const zug = dt * (w.ruhe + (1 - w.ruhe) * klemm(tempo / 60, 0, 1)) * 255, weg = this.wegliste || (this.wegliste = []);
      weg.length = 0;
      let staub = 0, menge = 0;
      for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = id(x, y, z), d = this.dichte[i]; if (!d) continue;
        const vx = x + 0.5 - nx / 2 - p[0], vy = y + 0.5 - p[1], vz = z + 0.5 - nz / 2 - p[2], e = (vx * vx + vy * vy + vz * vz) / (R * R);
        if (e > 1) continue;
        const m = this.mat[i], nah = this.fern[i] / 8;
        let rate = w.staub;
        if (m !== STAUB) {
          if (nah < w.rest) continue;
          rate = w.fest + (w.locker - w.fest) * m / LOCKER;
          if (nah < 2.2) rate += w.nah * klemm((2.4 - nah) / 1.4, 0, 1);
          if (w.eben) rate *= klemm(0.55 + (vx * o[0] + vy * o[1] + vz * o[2]) / 3.5, 0.1, 1.7);
        }
        if (!this.offen(x, y, z)) continue;
        weg.push(i, rate * zug * (1 - e * 0.8));
      }
      for (let k = 0; k < weg.length; k += 2) {
        const i = weg[k], alt = this.dichte[i], bruchteil = weg[k + 1] + (this.rest || 0);
        const ab = Math.floor(bruchteil); this.rest = bruchteil - ab;
        const neu = Math.max(0, alt - ab);
        this.dichte[i] = neu < 34 && neu < alt ? 0 : neu;
        if (this.mat[i] === STAUB) staub += alt - this.dichte[i];
        menge += alt - this.dichte[i];
        if (!this.dichte[i]) this.mat[i] = 0;
      }
      if (!menge) return null;
      return { menge: menge / 255, staub: staub / 255, kasten: [x0, y0, z0, x1, y1, z1] };
    }
    // Liegt an der Zelle mindestens eine Seite frei?
    offen(x, y, z) {
      const luft = (a, b, c) => a < 0 || c < 0 || a >= nx || c >= nz || b >= ny || (b >= 0 && this.dichte[id(a, b, c)] < 96 && !this.fundzelle[id(a, b, c)]);
      return luft(x, y + 1, z) || luft(x + 1, y, z) || luft(x - 1, y, z) || luft(x, y, z + 1) || luft(x, y, z - 1) || luft(x, y - 1, z);
    }
    /* Ein Stoss aus dem Blasebalg: Staub fliegt ganz weg, Gelockertes und die mürbe Schicht am Fund zum Teil. */
    blase(p) {
      const R = WERTE.balg.r, X = Math.floor(p[0] + nx / 2), Y = Math.floor(p[1]), Z = Math.floor(p[2] + nz / 2);
      const x0 = Math.max(0, X - R), x1 = Math.min(nx - 1, X + R), y0 = Math.max(0, Y - R), y1 = Math.min(ny - 1, Y + R), z0 = Math.max(0, Z - R), z1 = Math.min(nz - 1, Z + R), weg = [];
      let menge = 0, staub = 0;
      for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = id(x, y, z), d = this.dichte[i], m = this.mat[i]; if (!d || !m) continue;
        const e = ((x + 0.5 - nx / 2 - p[0]) ** 2 + (y + 0.5 - p[1]) ** 2 + (z + 0.5 - nz / 2 - p[2]) ** 2) / (R * R); if (e > 1) continue;
        if (m === STAUB) weg.push(i, 255 * 1.6 * (1 - e * 0.75));
        else if (m > LOCKER * 0.3 && this.offen(x, y, z)) weg.push(i, 255 * (0.6 * m / LOCKER + (this.fern[i] < 18 ? 0.35 : 0)) * (1 - e));
      }
      for (let k = 0; k < weg.length; k += 2) {
        const i = weg[k], alt = this.dichte[i], neu = Math.max(0, Math.round(alt - weg[k + 1]));
        this.dichte[i] = neu < 34 ? 0 : neu; menge += alt - this.dichte[i]; if (this.mat[i] === STAUB) staub += alt - this.dichte[i];
        if (!this.dichte[i]) this.mat[i] = 0;
      }
      return menge ? { menge: menge / 255, staub: staub / 255, kasten: [x0, y0, z0, x1, y1, z1] } : null;
    }

    // ---------- Staub, der liegen bleibt ----------
    staubfall(p, menge, streu) {
      let k = null, rest = menge * 255;
      const z = this.z, gauss = () => (z() + z() + z() - 1.5) * 1.15;
      for (let v = 0; v < 260 && rest > 0; v++) {
        let x = Math.floor(p[0] + gauss() * streu + nx / 2), t = Math.floor(p[2] + gauss() * streu + nz / 2);
        if (x < 1 || t < 1 || x >= nx - 1 || t >= nz - 1) { rest -= 40; continue; }
        // Rutscht in die tiefste Nachbarsäule
        let h = this.saeule(x, t);
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const g = this.saeule(x + a, t + b); if (g < h - 1) { h = g; x += a; t += b; break; } }
        if (h <= 0 || h >= ny) { rest -= 40; continue; }
        const i = id(x, h, t), platz = 255 - this.dichte[i], gib = Math.min(platz, 70 + z() * 60, rest);
        if (this.fundzelle[i]) { rest -= 40; continue; }
        this.dichte[i] += gib; this.mat[i] = STAUB; rest -= gib;
        k = vereint(k, [x, h, t, x, h, t]);
      }
      return k;
    }
    // Erste Zelle über der Oberfläche, die noch Staub aufnehmen kann
    saeule(x, z) {
      for (let y = ny - 1; y >= 0; y--) { const i = id(x, y, z); if (this.dichte[i] > 235 || this.fundzelle[i]) return y + 1; }
      return 0;
    }

    // ---------- Lose Stücke ----------
    /* Alles, was weder am Boden hängt noch auf einem Fund liegt, löst sich.
       Grosse Stücke kommen als eigene kleine Raster zurück und fallen. */
    loesen() {
      const an = this.besucht || (this.besucht = new Uint8Array(N)), stapel = this.stapel || (this.stapel = new Int32Array(N));
      an.fill(0);
      const { dichte, fundzelle } = this, zu = (i) => dichte[i] >= FEST || fundzelle[i] > 0;
      const flut = (n) => {
        while (n) {
          const i = stapel[--n], x = i % nx, r = (i - x) / nx, y = r % ny, z = (r - y) / ny;
          if (x > 0 && !an[i - 1] && zu(i - 1)) { an[i - 1] = 1; stapel[n++] = i - 1; }
          if (x < nx - 1 && !an[i + 1] && zu(i + 1)) { an[i + 1] = 1; stapel[n++] = i + 1; }
          if (y > 0 && !an[i - nx] && zu(i - nx)) { an[i - nx] = 1; stapel[n++] = i - nx; }
          if (y < ny - 1 && !an[i + nx] && zu(i + nx)) { an[i + nx] = 1; stapel[n++] = i + nx; }
          if (z > 0 && !an[i - NXY] && zu(i - NXY)) { an[i - NXY] = 1; stapel[n++] = i - NXY; }
          if (z < nz - 1 && !an[i + NXY] && zu(i + NXY)) { an[i + NXY] = 1; stapel[n++] = i + NXY; }
        }
      };
      let n = 0;
      for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { const i = id(x, 0, z); if (zu(i)) { an[i] = 1; stapel[n++] = i; } }
      // Unberührte Funde bleiben, wo sie sind, auch wenn unter ihnen nichts mehr ist.
      for (let i = 0; i < N; i++) if (fundzelle[i] && !an[i]) { an[i] = 1; stapel[n++] = i; }
      flut(n);

      const brocken = []; let kasten = null;
      for (let s = 0; s < N; s++) {
        if (an[s] || dichte[s] < FEST) continue;
        // Zusammenhängendes loses Stück einsammeln
        const liste = [s]; an[s] = 1;
        let lo = [nx, ny, nz], hi = [0, 0, 0];
        for (let k = 0; k < liste.length; k++) {
          const i = liste[k], x = i % nx, r = (i - x) / nx, y = r % ny, z = (r - y) / ny;
          lo = [Math.min(lo[0], x), Math.min(lo[1], y), Math.min(lo[2], z)]; hi = [Math.max(hi[0], x), Math.max(hi[1], y), Math.max(hi[2], z)];
          for (const [j, ok] of [[i - 1, x > 0], [i + 1, x < nx - 1], [i - nx, y > 0], [i + nx, y < ny - 1], [i - NXY, z > 0], [i + NXY, z < nz - 1]])
            if (ok && !an[j] && dichte[j] >= FEST) { an[j] = 1; liste.push(j); }
        }
        const gross = liste.length >= 60;
        const v = gross ? { nx: hi[0] - lo[0] + 3, ny: hi[1] - lo[1] + 3, nz: hi[2] - lo[2] + 3 } : null;
        if (v) { const g = v.nx * v.ny * v.nz; v.dichte = new Uint8Array(g); v.mat = new Uint8Array(g); v.fern = new Uint8Array(g).fill(255); }
        for (const i of liste) {
          const x = i % nx, r = (i - x) / nx, y = r % ny, z = (r - y) / ny;
          if (v) v.dichte[(x - lo[0] + 1) + v.nx * ((y - lo[1] + 1) + v.ny * (z - lo[2] + 1))] = dichte[i];
          dichte[i] = 0; this.mat[i] = 0;
        }
        kasten = vereint(kasten, [...lo, ...hi]);
        brocken.push({
          raster: v, zellen: liste.length,
          mitte: [(lo[0] + hi[0] + 1) / 2 - nx / 2, (lo[1] + hi[1] + 1) / 2, (lo[2] + hi[2] + 1) / 2 - nz / 2],
          mass: [hi[0] - lo[0] + 1, hi[1] - lo[1] + 1, hi[2] - lo[2] + 1]
        });
      }
      return { brocken, kasten };
    }

    // ---------- Bergen ----------
    // Anteil der von oben und seitlich erreichbaren Oberfläche, an der nichts mehr haftet
    messeFrei(f) {
      if (f.geborgen) return 1;
      const t = f.tast; let frei = 0, alle = 0;
      for (let i = 0; i < t.length; i += 5) {
        alle += t[i + 3];
        if (this.probe(t[i], t[i + 1], t[i + 2]) < 100) frei += t[i + 3];
      }
      return alle ? frei / alle : 1;
    }
    bergen(f) {
      const frei = f.frei = this.messeFrei(f), fehlt = Math.max(0, WERTE.bergenSicher - frei);
      let treffer = null;
      if (fehlt > 0) {
        // Bricht dort, wo es noch festsitzt
        const t = f.tast; let ort = f.ort;
        for (let i = 0; i < t.length; i += 5) if (this.probe(t[i], t[i + 1], t[i + 2]) >= 100) { ort = [t[i], t[i + 1], t[i + 2]]; break; }
        treffer = this.beschaedige(f, fehlt * WERTE.bruchFaktor, { wkz: 'zug', d: 0, ort });
      }
      f.geborgen = true; this.leereFundzellen(f);
      const lose = this.loesen();
      return { frei, treffer, brocken: lose.brocken, kasten: lose.kasten };
    }
    beruehrt(f, k) {
      const r = ARTEN[f.art].groesse / 2 + 3;
      return k && f.ort[0] + r + nx / 2 >= k[0] && f.ort[0] - r + nx / 2 <= k[3] && f.ort[1] + r >= k[1] && f.ort[1] - r <= k[4] && f.ort[2] + r + nz / 2 >= k[2] && f.ort[2] - r + nz / 2 <= k[5];
    }
    sichern() {
      return {
        dichte: this.dichte.slice(), mat: this.mat.slice(),
        funde: this.funde.map((f) => ({ zustand: f.zustand, schaeden: f.schaeden, geborgen: f.geborgen, foto: f.foto }))
      };
    }
  }

  function vereint(a, b) {
    if (!a) return b; if (!b) return a;
    return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2]), Math.max(a[3], b[3]), Math.max(a[4], b[4]), Math.max(a[5], b[5])];
  }

  Object.assign(D, { Block, vereint, drehe3: dreh, drehe3t: dreht, STAUB, LOCKER });
})(globalThis.Digle = globalThis.Digle || {});
