/* Digle – Lichtflecken: Lampenstrahlen laufen durch einen geschliffenen Stein und treffen, in Farben zerlegt, auf den Tisch.
   Gerechnet wird mit einem Strahl je Facette. Rot und Blau brechen etwas anders als Grün, der Abstand dazwischen gibt das Farbband. */
(function (D) {
  'use strict';
  const { V3: V } = D, MAX = 260, SPRUENGE = 6;
  const brich = (d, e, c, n) => { const k = 1 - n * n * (1 - c * c); if (k <= 0) return null; const s = Math.sqrt(k) - n * c; return [d[0] * n + e[0] * s, d[1] * n + e[1] * s, d[2] * n + e[2] * s]; };
  const spiegle = (d, e) => { const k = 2 * V.punkt(d, e); return [d[0] - e[0] * k, d[1] - e[1] * k, d[2] - e[2] * k]; };
  // Zwei schwächere Lampen neben der Hauptlampe, als Richtung des Lichts
  const NEBEN = [V.norm([0.52, -0.80, 0.30]), V.norm([-0.30, -0.86, -0.42])];

  /* d: ein Ding der Art 'edel', lampe: Ort, staerke 0 bis 2, raus: Float32Array(MAX * 8).
     Je Fleck: Mitte x z, halbe Länge x z, halbe Breite, Helligkeit, Anteil der Farbaufspaltung, Versatz */
  function flecken(d, lampe, staerke, raus) {
    if (!d || !d.netz.mitten) return null;
    const M = d.M, E = d.netz.ebenen, K = E.length / 4, C = d.netz.mitten, st = d.stein, O = [M[12], M[13], M[14]], nn = st.n, sp = Math.max(0.012, st.feuer) * 0.75, nr = nn - sp, nb = nn + sp;
    const innen = (v) => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[4] * v[0] + M[5] * v[1] + M[6] * v[2], M[8] * v[0] + M[9] * v[1] + M[10] * v[2]];
    const aussen = (v) => [M[0] * v[0] + M[4] * v[1] + M[8] * v[2], M[1] * v[0] + M[5] * v[1] + M[9] * v[2], M[2] * v[0] + M[6] * v[1] + M[10] * v[2]];
    let n = 0; const lichter = [[V.norm(V.minus(O, lampe)), 1], [NEBEN[0], 0.55], [NEBEN[1], 0.45]];
    for (const [L, kraft] of lichter) {
      const l = innen(L);
      for (let f = 0; f < K && n < MAX; f++) {
        const e0 = [-E[f * 4], -E[f * 4 + 1], -E[f * 4 + 2]], c0 = V.punkt(l, e0), flaeche = C[f * 4 + 3]; if (c0 < 0.08 || flaeche < 0.04) continue;
        let p = [C[f * 4], C[f * 4 + 1], C[f * 4 + 2]], a = brich(l, e0, c0, 1 / nn), r = brich(l, e0, c0, 1 / nr), b = brich(l, e0, c0, 1 / nb), wucht = kraft * flaeche * c0 * 1.6;
        for (let s = 0; s < SPRUENGE && n < MAX; s++) {
          let t = 1e9, j = 0; for (let i = 0; i < K; i++) { const w = E[i * 4] * a[0] + E[i * 4 + 1] * a[1] + E[i * 4 + 2] * a[2]; if (w > 1e-5) { const x = (E[i * 4 + 3] - E[i * 4] * p[0] - E[i * 4 + 1] * p[1] - E[i * 4 + 2] * p[2]) / w; if (x < t) { t = x; j = i; } } }
          p = V.plus(p, a, Math.max(0, t)); const e = [E[j * 4], E[j * 4 + 1], E[j * 4 + 2]], c = V.punkt(a, e), g = brich(a, e, c, nn); let bleibt = 1;
          if (g) {
            const ct = V.punkt(g, e), rs = (nn * c - ct) / (nn * c + ct), rp = (c - nn * ct) / (c + nn * ct); bleibt = Math.min(1, (rs * rs + rp * rp) / 2);
            const G = aussen(g); if (G[1] < -0.16) {
              const P = V.plus(O, aussen(p)), rr = brich(r, e, V.punkt(r, e), nr) || g, bb = brich(b, e, V.punkt(b, e), nb) || g, R = aussen(rr), B = aussen(bb);
              const auf = (w) => { const y = Math.min(-0.12, w[1]), k = -P[1] / y; return [P[0] + w[0] * k, P[2] + w[2] * k]; }, m = auf(G), q = auf(R), v = auf(B);
              let ux = (v[0] - q[0]) / 2, uz = (v[1] - q[1]) / 2, dl = Math.hypot(ux, uz); const gross = 0.55 * Math.sqrt(flaeche), schief = Math.min(3, -1 / G[1]);
              if (dl < 0.05) { dl = 0.05; const h = Math.hypot(G[0], G[2]) || 1; ux = G[0] / h * dl; uz = G[2] / h * dl; } dl = Math.min(dl, 26);
              const h = Math.hypot(ux, uz), lang = dl + gross * (0.6 + 0.4 * schief), hell = staerke * wucht * (1 - bleibt) / (lang * gross * 3.2);
              if (hell > 0.008) { raus.set([m[0], m[1], ux / h * lang, uz / h * lang, gross * 0.9, Math.min(3.2, hell * 2.4), dl / lang, (f * 0.37 + s * 0.21) % 1], n * 8); n++; }
            }
          }
          wucht *= bleibt; if (wucht < 0.03 * kraft) break; a = spiegle(a, e); r = spiegle(r, e); b = spiegle(b, e);
        }
      }
    }
    const weg = st.mass * 1.5, c = st.abs.map((x) => Math.exp(-x * weg)), m = Math.max(...c); return { n, d: raus, ton: c.map((x) => x / m) };
  }
  D.funkeln = { flecken, MAX };
})(globalThis.Digle = globalThis.Digle || {});
