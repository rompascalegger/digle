/* Digle – Fassungen (Ring und Anhänger) aus dem Metall, das beim Abbauen anfällt, dazu alles, was man braucht,
   um einen Fund zu zeigen: roh, geschliffen oder gefasst. Masse in mm, der Stein liegt mit der Rundiste in y = 0. */
(function (D) {
  'use strict';
  const { netz, raster } = D.netzbau, G = D.schliff, { fertig } = D.formbau;
  const { sin, cos, PI, min, max, abs, hypot } = Math, METALL = 6, GRAD = PI / 180;
  const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], plus = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a) => { const l = hypot(...a) || 1; return a.map((x) => x / l); };

  /* Schlauch entlang der Punkte P. r = Radius oder je Punkt einer, hoch = Richtung quer zur Kurve, flach staucht quer dazu. zu = geschlossen */
  function rohr(n, st, P, r, farbe, hoch, zu, flach, seg) {
    const R = (i) => (typeof r === 'function' ? r(i) : r); let l = P.map((p, i) => [p, R(i)]), k = l.length;
    if (!zu) { const a = norm(minus(P[0], P[1])), b = norm(minus(P[k - 1], P[k - 2])); l = [[plus(P[0], a, R(0) * 0.85), 0.02], [plus(P[0], a, R(0) * 0.55), R(0) * 0.8]].concat(l, [[plus(P[k - 1], b, R(k - 1) * 0.55), R(k - 1) * 0.8], [plus(P[k - 1], b, R(k - 1) * 0.85), 0.02]]); k = l.length; }
    const f = flach || 1, s = seg || 12;
    raster(n, zu ? k : k - 1, s, (u, v) => {
      const m = Math.round(u * (zu ? k : k - 1)), i = zu ? m % k : m, a = l[zu ? (i + k - 1) % k : max(0, i - 1)][0], b = l[zu ? (i + 1) % k : min(k - 1, i + 1)][0], t = norm(minus(b, a));
      const x = norm(kreuz(hoch, t)), y = kreuz(t, x), w = v * 2 * PI, q = l[i][1]; return [plus(plus(l[i][0], x, cos(w) * q * f), y, sin(w) * q), farbe];
    }, true);
    while (st.length < n.pos.length / 3) st.push(METALL);
  }
  const kreis = (zahl, f) => Array.from({ length: zahl }, (_, i) => f(i / zahl * 2 * PI));

  // Halter je Schliff: Winkel der Krappen in Grad
  const KRAPPEN = { brillant: [30, 90, 150, 210, 270, 330], oval: [38, 142, 218, 322], kissen: [45, 135, 225, 315], marquise: [0, 55, 125, 180, 235, 305], tropfen: [0, 78, 150, 210, 282], trillant: [0, 120, 240], smaragd: [36, 144, 216, 324], asscher: [45, 135, 225, 315], prinzess: [45, 135, 225, 315], rose: [30, 90, 150, 210, 270, 330] };
  /* Masse eines geschliffenen Steins: Umriss r(Winkel), Tiefe unter der Rundiste, Höhe der Oberfläche */
  function masse(g) {
    const s = g.s;
    if (G.GLATTE[g.form]) {
      const r = G.GLATTE[g.form].radius, kugel = g.form === 'kugel', y0 = kugel ? -0.5 : 0;
      return { glatt: true, y0: y0 * s, r: (a) => (kugel ? 0.866 : r([cos(a), 0, sin(a)])) * s, tief: r([0, -1, 0]) * s, hoch: r([0, 1, 0]) * s };
    }
    const e = G.entwurf(g.form, g); let tief = 0, hoch = 0; for (const p of e.ecken) { tief = max(tief, -p[1]); hoch = max(hoch, p[1]); }
    return {
      y0: 0, tief: tief * s, hoch: hoch * s, r: (a) => { let m = 9; for (const q of e.E) { const c = q[0] * cos(a) + q[2] * sin(a); if (c > 1e-6) m = min(m, q[3] / c); } return m * s; },
      oben: (x, z) => { let y = 1e9; for (const q of e.E) if (q[1] > 0.05) y = min(y, (q[3] * s - q[0] * x - q[2] * z) / q[1]); return y; }
    };
  }
  function fassung(g, art, metall) {
    const n = netz(), st = [], c = D.hexFarbe(D.ADERN[metall].farbe), m = masse(g), hoch = [0, 1, 0], k = max(0.8, min(1.25, g.s / 7));
    if (m.glatt) {                                     // Zarge: ein Metallrand rundum
      const P = (a, r, y) => [cos(a) * (m.r(a) + r), m.y0 + y, sin(a) * (m.r(a) + r)], t = m.tief + m.y0;
      const profil = [[-0.6, -t * 0.92 - 0.3], [0.35 * k, -t * 0.8 - 0.3], [0.75 * k, -0.2], [0.72 * k, 0.75 * k], [0.45 * k, 1.05 * k], [-0.1, 0.95 * k], [-0.3, 0.3]];
      for (let i = 0; i < profil.length - 1; i++) raster(n, 96, 1, (u, v) => { const q = profil[i + Math.round(v)]; return [P(u * 2 * PI, q[0], q[1]), c]; }, true);
      while (st.length < n.pos.length / 3) st.push(METALL);
      rohr(n, st, kreis(96, (a) => P(a, 0.55 * k, -0.25)), 0.32 * k, c, hoch, true);
    } else {
      const rand = (f, y) => kreis(72, (a) => { const r = m.r(a) * f; return [cos(a) * r, y, sin(a) * r]; }), h = max(m.tief * 0.3, 0.9), h2 = max(m.tief * 0.72, 1.8), fuss = art === 'ring' ? [[0.1, -max(m.tief, 2) - 0.7], [0.3, -(h2 + max(m.tief, 2)) / 2 - 0.35]] : [];
      rohr(n, st, rand(0.86, -h), 0.36 * k, c, hoch, true); rohr(n, st, rand(0.5, -h2), 0.36 * k, c, hoch, true);
      for (const w of KRAPPEN[g.form]) {
        const a = w * GRAD, r = m.r(a), q = (f, y, d) => [cos(a) * (r * f + (d || 0)), y, sin(a) * (r * f + (d || 0))], y = (f) => m.oben(cos(a) * r * f, sin(a) * r * f);
        rohr(n, st, [...fuss.map((e) => q(e[0], e[1])), q(0.5, -h2 - 0.2), q(0.72, -(h + h2) / 2), q(0.9, -h), q(1, -0.3, 0.42 * k), q(1, 0.5, 0.42 * k), q(0.96, y(0.96) + 0.3 * k), q(0.87, y(0.87) + 0.26 * k)], () => 0.42 * k, c, [-sin(a), 0, cos(a)]);
      }
    }
    if (art === 'ring') {
      const R = 9.1, d = max(m.tief, m.glatt ? 1 : 2) + 0.5, o = -d - R; let p = [];
      p = kreis(120, (a) => [0, o + cos(a) * (R + 0.75), sin(a) * (R + 0.75)]);
      rohr(n, st, p, (i) => { const a = i / 120 * 2 * PI, oben = Math.pow(max(0, cos(a)), 3); return 0.78 + 0.22 * oben; }, c, [1, 0, 0], true, 1);
      rohr(n, st, p.map((q) => [0.75, q[1], q[2]]), 0.6, c, [1, 0, 0], true); rohr(n, st, p.map((q) => [-0.75, q[1], q[2]]), 0.6, c, [1, 0, 0], true);
    } else {
      // Anhänger: Öse an der Spitze (+x), daran die Kette
      const x = m.r(0) + (m.glatt ? 0.9 : 0.6) * k, y = m.glatt ? -0.4 : -0.5;
      rohr(n, st, kreis(28, (a) => [x + 1.25 + cos(a) * 1.25, y, sin(a) * 1.05]), 0.3, c, hoch, true);
      rohr(n, st, kreis(36, (a) => [x + 4.1 + cos(a) * 2.5, y + sin(a) * 1.35, 0]), (i) => 0.42 + 0.22 * max(0, cos(i / 36 * 2 * PI)), c, [0, 0, 1], true);
      for (const s of [-1, 1]) for (let i = 0; i < 17; i++) {
        const t = i * 1.55 + 0.6, w = 0.62, px = x + 5.9 + t * cos(w) - t * t * 0.006, pz = s * t * sin(w), py = y - t * 0.03, r = [cos(w), 0, s * sin(w)], q = [-s * sin(w), 0, cos(w)];
        rohr(n, st, kreis(12, (a) => { const e = plus([px, py, pz], r, cos(a) * 1.05); return i % 2 ? plus(e, q, sin(a) * 0.6) : plus(e, hoch, sin(a) * 0.6); }), 0.21, c, i % 2 ? hoch : q, true, 1, 7);
      }
    }
    return fertig(n, st);
  }

  // ---------- Fund zeigen ----------
  const lager = new Map();
  const merke = (k, f) => { let n = lager.get(k); if (!n) { if (lager.size > 240) lager.clear(); lager.set(k, n = f()); } return n; };
  function schliffnetz(f) {
    const g = f.schliff; return merke([f.art, f.farbe, g.form, g.pav, g.kro, g.s].join(), () => {
      if (G.GLATTE[g.form]) return D.glatt(f.art, f.farbe, g.form, g.s);
      const e = G.entwurf(g.form, g), E = e.E.map((q) => [q[0], q[1], q[2], q[3] * g.s]); return G.netzAus(G.vielflach(E, 200), E);
    });
  }
  // Einschlüsse aus den Schäden vom Ausgraben: höchstens fünf, im Stein verteilt. gross = halbe Länge
  function einschluesse(f, gross) {
    const z = D.zufall('einschluss:' + f.art + (f.id || 0)); return (f.schaeden || []).filter((s) => s.t !== 'abbruch' && s.s > 0.015).sort((a, b) => b.s - a.s).slice(0, 5).map((s) => { const a = z() * 6.283, r = (0.15 + z() * 0.5) * gross; return [cos(a) * r, (z() * 0.45 - 0.3) * gross * 0.7, sin(a) * r * 0.7, 0.35 + min(1.6, s.s * 9)]; });
  }
  /* Dinge für das Bild: M aus Q.lage(q, o, s). f = Eintrag aus der Sammlung */
  function zeige(f, q, o, s, extra) {
    const st = D.STOFF[f.art], e = D.EDEL[f.art], g = f.schliff, M = D.Quat.lage(q, o, s || 1), x = extra || {};
    if (!g) { const n = D.muschel(f.art, f.farbe); return [Object.assign({ netz: n, art: 'muschel', stoff: st ? st.id : 0, muster: e && e.muster, M, schaeden: f.schaeden || [], glanz: D.GLANZ[f.art], film: 0 }, x)]; }
    const l = []; if (G.GLATTE[g.form]) l.push(Object.assign({ netz: schliffnetz(f), art: 'muschel', stoff: st.id, blank: true, muster: e.muster, M, schaeden: [], glanz: 0.08, film: 0 }, x));
    else l.push(Object.assign({ netz: schliffnetz(f), art: 'edel', stein: G.steinwerte(f.art, f.farbe, g.s), ein: einschluesse(f, g.s), M }, x));
    if (f.fassung) l.push({ netz: merke('fassung' + [g.form, g.pav, g.kro, g.s, f.fassung.art, f.fassung.metall].join(), () => fassung(g, f.fassung.art, f.fassung.metall)), art: 'ding', rau: D.ADERN[f.fassung.metall].rau, M });
    return l;
  }
  // Raumbedarf: halbe Höhe unter und über der Rundiste, grösster Halbmesser
  function bedarf(f) {
    if (!f.schliff) { const h = D.muschel(f.art, f.farbe).halb; return { unten: h[1], oben: h[1], halb: max(h[0], h[2]) }; }
    const m = masse(f.schliff), r = f.fassung; return { unten: r && r.art === 'ring' ? m.tief + 20.5 : m.tief + 0.4, oben: m.hoch + 0.3, halb: r && r.art === 'anhaenger' ? f.schliff.s * 1.7 : max(f.schliff.s, r ? 10.5 : 0) };
  }
  // Wie man das Stück am besten zeigt: Stein mit der Tafel zum Betrachter, Anhänger hängend, Ring stehend
  function haltung(f, neig) {
    const w = neig === undefined ? 0.78 : neig, a = f.fassung && f.fassung.art; if (a === 'ring') return D.Quat.achse([1, 0, 0], w * 0.45); if (a !== 'anhaenger') return D.Quat.achse([1, 0, 0], w);
    const e = PI / 2 - w; return D.Quat.achsen([0, cos(e * 0.4), -sin(e * 0.4)], [0, sin(e * 0.4), cos(e * 0.4)], [1, 0, 0]);
  }
  D.schmuck = { haltung, fassung, masse, zeige, schliffnetz, einschluesse, bedarf };
})(globalThis.Digle = globalThis.Digle || {});
