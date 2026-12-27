/* Digle – die ersten fünf Muschelarten als gerechnete 3D-Modelle. Dreissig weitere stehen in meer.js.
   Jedes Modell liefert: Netz zum Zeichnen, geschlossene Hülle fürs Volumen,
   Messpunkte auf der Oberfläche und Randpunkte, an denen zuerst etwas abbricht. */
(function (D) {
  'use strict';
  const { sin, cos, sqrt, PI, abs, pow, exp, min, max } = Math;

  const klemm = (x, a, b) => min(b, max(a, x));
  const misch = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const weich = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // Kleines Wertrauschen für Farbmuster
  function wuerfel(x, y, z) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647 - 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function rausch(x, y, z) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    const f = (t) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z);
    const l = (a, b, t) => a + (b - a) * t;
    return l(l(l(wuerfel(X, Y, Z), wuerfel(X + 1, Y, Z), u), l(wuerfel(X, Y + 1, Z), wuerfel(X + 1, Y + 1, Z), u), v),
      l(l(wuerfel(X, Y, Z + 1), wuerfel(X + 1, Y, Z + 1), u), l(wuerfel(X, Y + 1, Z + 1), wuerfel(X + 1, Y + 1, Z + 1), u), v), w);
  }

  // ---------- Netzbau ----------
  function netz() { return { pos: [], far: [], alpha: [], idx: [], teil: [], teile: 0 }; }
  function punkt(n, p, c) {
    n.pos.push(p[0], p[1], p[2]);
    n.far.push(c[0], c[1], c[2]); n.alpha.push(c[3] === undefined ? 1 : c[3]);
    n.teil.push(n.teile);
    return n.pos.length / 3 - 1;
  }
  // Raster (nu+1)×(nv+1); f(u,v) → [Punkt, Farbe]. Gibt die Punktnummern zurück.
  function raster(n, nu, nv, f, gedreht) {
    n.teile++;
    const g = [];
    for (let i = 0; i <= nu; i++) {
      const z = [];
      for (let j = 0; j <= nv; j++) { const e = f(i / nu, j / nv); z.push(punkt(n, e[0], e[1])); }
      g.push(z);
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = g[i][j], b = g[i + 1][j], c = g[i + 1][j + 1], d = g[i][j + 1];
      if (gedreht) n.idx.push(a, c, b, a, d, c); else n.idx.push(a, b, c, a, c, d);
    }
    return g;
  }
  // Glatte Normalen; Punkte gleicher Lage im selben Teil werden zusammengezogen (Nähte).
  function normalen(n) {
    const m = n.pos.length / 3, nor = new Float64Array(m * 3), p = n.pos;
    for (let i = 0; i < n.idx.length; i += 3) {
      const a = n.idx[i] * 3, b = n.idx[i + 1] * 3, c = n.idx[i + 2] * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
      const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const q of [a, b, c]) { nor[q] += x; nor[q + 1] += y; nor[q + 2] += z; }
    }
    const topf = new Map();
    for (let i = 0; i < m; i++) {
      const k = n.teil[i] + ':' + Math.round(p[i * 3] * 2e4) + ':' + Math.round(p[i * 3 + 1] * 2e4) + ':' + Math.round(p[i * 3 + 2] * 2e4);
      const t = topf.get(k); if (t) t.push(i); else topf.set(k, [i]);
    }
    for (const t of topf.values()) {
      let x = 0, y = 0, z = 0;
      for (const i of t) { x += nor[i * 3]; y += nor[i * 3 + 1]; z += nor[i * 3 + 2]; }
      const l = Math.hypot(x, y, z) || 1;
      for (const i of t) { nor[i * 3] = x / l; nor[i * 3 + 1] = y / l; nor[i * 3 + 2] = z / l; }
    }
    return nor;
  }
  const lies = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]];

  /* Eine Schalenhälfte: Aussenseite f, Innenseite um die Dicke versetzt, Rand dazwischen.
     rundum = true, wenn u einmal ganz um den Wirbel läuft. */
  function klappe(nu, nv, f, dicke, innenfarbe, rundum) {
    const n = netz();
    const g = raster(n, nu, nv, f, true);
    const nor = normalen(n);
    if (nor[g[nu >> 1][nv >> 1] * 3 + 1] < 0) throw new Error('Klappe zeigt nach unten');
    const huelle = { pos: n.pos.slice(), idx: n.idx.slice() };

    // Innenseite
    const innen = (u, v) => {
      const i = g[Math.round(u * nu)][Math.round(v * nv)], p = lies(n.pos, i), q = lies(nor, i);
      const d = dicke * (0.55 + 0.45 * v);
      const s = 0.9 + 0.1 * rausch(p[0] * 6, p[1] * 6, p[2] * 6);
      return [[p[0] - q[0] * d, p[1] - q[1] * d, p[2] - q[2] * d], innenfarbe.map((c) => c * s)];
    };
    const gi = raster(n, nu, nv, innen, false);

    // Rand als eigener Teil, damit die Kante scharf bleibt
    const kante = [];
    for (let i = 0; i <= nu; i++) kante.push([g[i][nv], gi[i][nv]]);
    if (!rundum) {
      for (let j = nv - 1; j >= 0; j--) kante.push([g[nu][j], gi[nu][j]]);
      for (let i = nu - 1; i >= 0; i--) kante.push([g[i][0], gi[i][0]]);
      for (let j = 1; j <= nv; j++) kante.push([g[0][j], gi[0][j]]);
    }
    raster(n, kante.length - 1, 1, (u, v) => {
      const k = kante[Math.round(u * (kante.length - 1))];
      return [lies(n.pos, v < 0.5 ? k[0] : k[1]), misch(lies(n.far, k[0]), [0.93, 0.88, 0.8], 0.55)];
    }, true);

    // Hülle unten schliessen: Fächer vom Rand zur Mitte
    const mitte = [0, 0, 0], ring = kante.map((k) => k[0]);
    for (const i of ring) for (let a = 0; a < 3; a++) mitte[a] += n.pos[i * 3 + a] / ring.length;
    const m = huelle.pos.length / 3; huelle.pos.push(...mitte);
    for (let i = 0; i < ring.length - 1; i++) huelle.idx.push(ring[i + 1], ring[i], m);
    const rand = [];
    for (let i = 0; i < nu; i += 3) rand.push(lies(n.pos, g[i][nv]));
    return { n, huelle, rand, g, gi };
  }

  // ---------- 1 Kammmuschel ----------
  function kamm(farbe) {
    const P = [
      { a: [0.93, 0.62, 0.5], b: [0.98, 0.87, 0.76], c: [0.72, 0.3, 0.26] },
      { a: [0.88, 0.58, 0.26], b: [0.97, 0.85, 0.62], c: [0.55, 0.26, 0.12] },
      { a: [0.66, 0.47, 0.62], b: [0.93, 0.85, 0.88], c: [0.36, 0.2, 0.38] }
    ][farbe];
    const pm = 1.06, rippen = 17, H = 0.62;
    const R = (p) => 0.95 * cos(p) + sqrt(1 - 0.9025 * sin(p) * sin(p));
    const f = (u, v) => {
      const p = (u * 2 - 1) * pm, t = 0.02 + 0.98 * v;
      const welle = cos((u * 2 - 1) * PI * rippen);
      const scharf = pow(0.5 + 0.5 * welle, 0.7);
      const r = R(p) * t * (1 + 0.022 * welle * weich(0.7, 1, v));
      const q = pow(max(0, 1 - pow(abs(p / pm), 2.6)), 0.55);
      const h = H * pow(sin(PI * pow(t, 0.6)), 0.75) * q;
      const zuwachs = 0.006 * sin(t * 60 + 1.5 * sin(t * 13));
      const y = h + (0.075 * t * scharf + zuwachs) * (0.25 + 0.75 * q) * weich(0.02, 0.25, v);
      let c = misch(P.a, P.b, scharf * 0.75);
      const band = weich(0.45, 0.62, rausch(t * 9, 1.5, farbe * 7) * 0.75 + 0.25 * rausch(p * 6, t * 14, 3));
      c = misch(c, P.c, band * 0.5 * (1 - 0.35 * scharf));
      return [[r * sin(p), y, r * cos(p)], misch(c, P.b, weich(0.16, 0, t) * 0.7)];
    };
    const k = klappe(204, 64, f, 0.05, [0.96, 0.9, 0.86], false);

    // Zwei Ohren am Schloss, als dünne geschlossene Plättchen
    for (const s of [-1, 1]) {
      const A = (t) => [s * sin(pm) * t * 0.68, 0.03 + 0.05 * t, cos(pm) * t * 0.68];
      const B = (t) => [s * (0.64 + 0.03 * sin(t * PI)), 0.015, -0.03 + t * 0.37];
      const oben = (u, v) => {
        const p = misch(A(v), B(v), u);
        p[1] += 0.02 * cos(v * 26) + 0.05 * sin(PI * u) * (1 - v);
        return [p, misch(P.a, P.b, 0.35 + 0.3 * cos(v * 26))];
      };
      const unten = (u, v) => { const e = oben(u, v); return [[e[0][0], e[0][1] - 0.06, e[0][2]], [0.95, 0.89, 0.84]]; };
      const vorher = k.n.pos.length / 3, ab = k.n.idx.length;
      const o = raster(k.n, 14, 18, oben, s > 0), un = raster(k.n, 14, 18, unten, s < 0);
      const rund = [];
      for (let i = 0; i <= 14; i++) rund.push([o[i][0], un[i][0]]);
      for (let j = 1; j <= 18; j++) rund.push([o[14][j], un[14][j]]);
      for (let i = 13; i >= 0; i--) rund.push([o[i][18], un[i][18]]);
      for (let j = 17; j >= 0; j--) rund.push([o[0][j], un[0][j]]);
      raster(k.n, rund.length - 1, 1, (u, v) => {
        const e = rund[Math.round(u * (rund.length - 1))];
        return [lies(k.n.pos, v < 0.5 ? e[0] : e[1]), P.b];
      }, s < 0);
      const basis = k.huelle.pos.length / 3;
      for (let i = vorher * 3; i < k.n.pos.length; i++) k.huelle.pos.push(k.n.pos[i]);
      for (let i = ab; i < k.n.idx.length; i++) k.huelle.idx.push(k.n.idx[i] - vorher + basis);
      k.rand.push(B(0.05), B(0.5));
    }
    return k;
  }

  // ---------- 2 Herzmuschel ----------
  function herz(farbe) {
    const P = [
      { a: [0.86, 0.72, 0.5], b: [0.97, 0.91, 0.78], c: [0.6, 0.4, 0.22] },
      { a: [0.78, 0.74, 0.7], b: [0.96, 0.95, 0.92], c: [0.4, 0.42, 0.46] },
      { a: [0.86, 0.55, 0.36], b: [0.98, 0.84, 0.68], c: [0.55, 0.22, 0.14] }
    ][farbe];
    const c0 = 0.66, rippen = 25, H = 0.92;
    const f = (u, v) => {
      const p = -PI + u * 2 * PI;                       // 0 zeigt vom Schloss weg nach vorn
      const t = v;
      const R = c0 * cos(p) + sqrt(1 - c0 * c0 * sin(p) * sin(p));
      const vorn = weich(2.5, 1.7, abs(p));
      const welle = 0.5 + 0.5 * cos(p * rippen);
      const r = R * t * (1 + 0.018 * (welle - 0.5) * vorn * weich(0.75, 1, t));
      const h = H * pow(max(0, 1 - pow(t, 2.3)), 0.72);
      const y = h + 0.052 * pow(welle, 0.6) * vorn * t * (0.35 + 0.65 * (1 - pow(t, 6))) + 0.004 * sin(t * 70);
      const x = r * sin(p) * 1.08, z = r * cos(p) - 0.13 * pow(h / H, 3);
      let c = misch(P.a, P.b, pow(welle, 0.8) * vorn * 0.8);
      const ring = pow(0.5 + 0.5 * sin(t * t * 24 + 1.2 * rausch(p * 2, t * 4, 9)), 3);
      c = misch(c, P.c, ring * 0.42);
      return [[x, y, z], misch(c, P.b, weich(0.2, 0, t) * 0.6)];
    };
    return klappe(250, 60, f, 0.06, [0.97, 0.94, 0.88], true);
  }

  // ---------- 3 und 4 Schnecken: eine Röhre auf einer Kegelspirale ----------
  function schnecke(o) {
    const n = netz(), total = o.windungen * 2 * PI, b = Math.log(o.wachstum) / (2 * PI);
    const ort = (th, s, skala, zurueck) => {
      const t = th - (zurueck || 0), e = exp(b * (t - total));
      const lippe = 1 + o.lippe * pow(weich(total - 0.55, total, t), 2);
      const profil = o.k * lippe * (skala === undefined ? 1 : skala) * (1 + o.relief(s, t));
      const r = o.rc + profil * cos(s) * o.breit, y = -o.h + profil * sin(s);
      return [e * r * cos(t), e * y, e * r * sin(t)];
    };
    const nu = Math.round(o.windungen * 46), nv = 52;
    const g = raster(n, nu, nv, (u, v) => {
      const th = u * total, s = v * 2 * PI;
      return [ort(th, s), o.farbe(s, th, total)];
    }, true);
    // Mündung: nach innen gewölbt und dunkel
    raster(n, 7, nv, (u, v) => {
      const s = v * 2 * PI, tief = 0.5 * sin(u * PI / 2);
      return [ort(total, s, 1 - u, tief), misch(o.innen, [0.16, 0.1, 0.07], weich(0.1, 0.85, u))];
    }, true);
    // Spitze schliessen
    n.teile++;
    const m = punkt(n, ort(0, 0, 0.001), o.farbe(0, 0, total));
    for (let j = 0; j < nv; j++) n.idx.push(m, g[0][j + 1], g[0][j]);
    const rand = [];
    for (let j = 0; j < nv; j += 2) rand.push(lies(n.pos, g[nu][j]));
    rand.push(lies(n.pos, m));
    return { n, huelle: { pos: n.pos.slice(), idx: n.idx.slice() }, rand };
  }
  function turban(farbe) {
    const P = [
      { a: [0.56, 0.62, 0.42], b: [0.93, 0.89, 0.72], c: [0.3, 0.27, 0.16] },
      { a: [0.76, 0.45, 0.25], b: [0.96, 0.84, 0.64], c: [0.4, 0.17, 0.1] },
      { a: [0.5, 0.56, 0.62], b: [0.92, 0.92, 0.88], c: [0.23, 0.25, 0.33] }
    ][farbe];
    return schnecke({
      windungen: 4.6, wachstum: 2.05, rc: 0.62, k: 0.66, h: 1.32, breit: 1, lippe: 0.1,
      innen: [0.95, 0.93, 0.86],
      relief: (s, t) => 0.028 * cos(s * 11) + 0.008 * sin(t * 34),
      farbe: (s, t) => {
        const r = 0.5 + 0.5 * cos(s * 11);
        const fleck = weich(0.5, 0.62, rausch(t * 3.1, s * 1.1, farbe * 5 + 2));
        return misch(misch(P.a, P.b, r * 0.6), P.c, fleck * 0.72);
      }
    });
  }
  function turm(farbe) {
    const P = [
      { a: [0.82, 0.66, 0.46], b: [0.97, 0.9, 0.76], c: [0.5, 0.3, 0.17] },
      { a: [0.7, 0.62, 0.58], b: [0.95, 0.92, 0.88], c: [0.36, 0.28, 0.29] },
      { a: [0.85, 0.5, 0.38], b: [0.98, 0.86, 0.74], c: [0.5, 0.18, 0.15] }
    ][farbe];
    return schnecke({
      windungen: 10, wachstum: 1.3, rc: 0.44, k: 0.52, h: 5.1, breit: 0.95, lippe: 0.08,
      innen: [0.93, 0.87, 0.78],
      relief: (s, t) => 0.045 * cos(s * 7) + 0.01 * sin(t * 26),
      farbe: (s, t) => {
        const band = weich(0.25, 0.75, 0.5 + 0.5 * cos(s * 2 + 0.7));
        const flamme = weich(0.52, 0.66, rausch(t * 2.4, s * 0.8, farbe + 11));
        return misch(misch(P.a, P.b, band), P.c, flamme * 0.6);
      }
    });
  }

  // ---------- 5 Kaurischnecke ----------
  function kauri(farbe) {
    const P = [
      { a: [0.8, 0.55, 0.32], b: [0.97, 0.9, 0.78], c: [0.3, 0.14, 0.08] },
      { a: [0.9, 0.82, 0.62], b: [0.99, 0.96, 0.88], c: [0.62, 0.36, 0.14] },
      { a: [0.55, 0.52, 0.56], b: [0.94, 0.92, 0.92], c: [0.2, 0.15, 0.2] }
    ][farbe];
    const n = netz();
    // Pole liegen auf der Längsachse z, w läuft um diese Achse (0 = oben)
    const ort = (u, v) => {
      const a = u * PI, w = v * 2 * PI;
      const dick = pow(sin(a), 0.86) * (1 + 0.1 * cos(a));
      let x = dick * sin(w) * 0.68, y = dick * cos(w) * 0.62, z = -cos(a);
      if (y < 0) y *= 0.42;
      const unter = weich(-0.35, -0.9, cos(w));
      const spalt = exp(-pow((x - 0.05 * sin(a * 2)) / 0.075, 2)) * unter * weich(0, 0.35, sin(a));
      const zahn = 0.5 + 0.5 * cos(z * 44);
      y += spalt * 0.17 + unter * 0.02 * zahn * exp(-pow(x / 0.2, 2));
      return [[x, y, z], unter, spalt, zahn];
    };
    raster(n, 120, 120, (u, v) => {
      const [p, unter, spalt, zahn] = ort(u, v);
      const s = rausch(p[0] * 7 + 20, p[1] * 7 + 20, p[2] * 7 + farbe * 9);
      const t = rausch(p[0] * 15 + 7, p[1] * 15, p[2] * 15 + 3);
      let c = misch(P.b, P.a, weich(-0.1, 0.55, p[1] + 0.25 * (s - 0.5)));
      c = misch(c, P.c, max(weich(0.6, 0.68, s), 0.8 * weich(0.72, 0.78, t)) * weich(-0.05, 0.25, p[1]));
      c = misch(c, [0.98, 0.93, 0.86], unter * 0.8);
      c = misch(c, [0.25, 0.13, 0.09], spalt * (0.5 + 0.5 * (1 - zahn)));
      return [p, c];
    }, false);
    const rand = [];
    for (let i = 0; i < 40; i++) {
      const w = i / 40 * 2 * PI;
      rand.push([0.62 * sin(w), 0.02, -0.92 * cos(w)]);
    }
    return { n, huelle: { pos: n.pos.slice(), idx: n.idx.slice() }, rand };
  }

  // ---------- Fertigstellen: auf Mass bringen, Normalen, Messpunkte ----------
  // Grundlage: wie das Stück von sich aus liegt (Drehung um x, dann um z)
  const LAGE = D.LAGE = { kamm: [0, 0], herz: [0, 0], turban: [-0.95, 0.15], turm: [PI / 2, 0], kauri: [0, 0] };

  function fertig(roh, art) {
    const groesse = D.ARTEN[art].groesse;
    const [rx, rz] = LAGE[art] || [0, 0], cx = cos(rx), sx = sin(rx), cz = cos(rz), sz = sin(rz);
    const dreh = (a) => {
      for (let i = 0; i < a.length; i += 3) {
        const y = a[i + 1] * cx - a[i + 2] * sx, z = a[i + 1] * sx + a[i + 2] * cx, x = a[i];
        a[i] = x * cz - y * sz; a[i + 1] = x * sz + y * cz; a[i + 2] = z;
      }
    };
    const rand = [].concat(...roh.rand);
    dreh(roh.n.pos); dreh(roh.huelle.pos); dreh(rand);
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], p = roh.n.pos;
    for (let i = 0; i < p.length; i++) { lo[i % 3] = min(lo[i % 3], p[i]); hi[i % 3] = max(hi[i % 3], p[i]); }
    const s = groesse / max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
    const mass = (a) => { const r = new Float32Array(a.length); for (let i = 0; i < a.length; i++) r[i] = (a[i] - (lo[i % 3] + hi[i % 3]) / 2) * s; return r; };
    const nor = normalen(roh.n);
    const pos = mass(p), huelle = { pos: mass(roh.huelle.pos), idx: new Uint32Array(roh.huelle.idx) };
    const far = new Uint8Array(pos.length / 3 * 4);
    for (let i = 0; i < pos.length / 3; i++) {
      for (let a = 0; a < 3; a++) far[i * 4 + a] = klemm(Math.round(roh.n.far[i * 3 + a] * 255), 0, 255);
      far[i * 4 + 3] = klemm(Math.round(roh.n.alpha[i] * 255), 0, 255);
    }
    // Ebenen des Hauptkristalls in Millimetern, für den Blick durch den Stein
    const ebenen = roh.ebenen && new Float32Array([].concat(...roh.ebenen.map((e) => [e[0], e[1], e[2], (e[3] - e[0] * (lo[0] + hi[0]) / 2 - e[1] * (lo[1] + hi[1]) / 2 - e[2] * (lo[2] + hi[2]) / 2) * s])));
    return {
      art, ebenen, pos, nor: new Float32Array(nor), far, idx: new Uint32Array(roh.n.idx), huelle, rand: mass(rand),
      mess: messpunkte(huelle, 700), halb: [(hi[0] - lo[0]) * s / 2, (hi[1] - lo[1]) * s / 2, (hi[2] - lo[2]) * s / 2]
    };
  }

  // Gleichmässig nach Fläche verteilte Punkte mit Normale, immer dieselben
  function messpunkte(h, anzahl) {
    const p = h.pos, z = D.zufall('messpunkte'), fl = new Float64Array(h.idx.length / 3), nn = [];
    let summe = 0;
    for (let t = 0; t < fl.length; t++) {
      const [a, b, c] = [h.idx[t * 3] * 3, h.idx[t * 3 + 1] * 3, h.idx[t * 3 + 2] * 3];
      const u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n);
      summe += l; fl[t] = summe; nn.push(l ? n.map((x) => x / l) : [0, 1, 0]);
    }
    const aus = new Float32Array(anzahl * 6);
    for (let i = 0, t = 0; i < anzahl; i++) {
      const ziel = (i + z()) / anzahl * summe;
      while (t < fl.length - 1 && fl[t] < ziel) t++;
      let u = z(), v = z(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const [a, b, c] = [h.idx[t * 3] * 3, h.idx[t * 3 + 1] * 3, h.idx[t * 3 + 2] * 3];
      for (let k = 0; k < 3; k++) {
        aus[i * 6 + k] = p[a + k] + (p[b + k] - p[a + k]) * u + (p[c + k] - p[a + k]) * v;
        aus[i * 6 + 3 + k] = nn[t][k];
      }
    }
    return aus;
  }

  D.netzbau = { netz, punkt, raster, normalen, rausch, klappe };
  const BAU = D.BAU = { kamm, herz, turban, turm, kauri }, lager = {};   // steine.js trägt die Mineralien nach
  D.muschel = function (art, farbe) {
    const k = art + farbe;
    return lager[k] || (lager[k] = fertig(BAU[art](farbe), art));
  };
})(globalThis.Digle = globalThis.Digle || {});
