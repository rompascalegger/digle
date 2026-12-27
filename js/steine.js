/* Digle – die neun Mineralien vom Berg als gerechnete Körper. Gleiche Bauart wie die Muscheln:
   geschlossene Hülle, Messpunkte, Randpunkte. Bänder, Seidenglanz und Metall entstehen im Shader (STOFF),
   der vierte Farbwert trägt dafür einen Messwert mit, je Mineral einen anderen. */
(function (D) {
  'use strict';
  const { netz, punkt, raster, rausch } = D.netzbau;
  const { sin, cos, sqrt, PI, abs, pow, min, max, hypot } = Math;
  const klemm = (x, a, b) => min(b, max(a, x)), weich = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const misch = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const norm = (a) => { const l = hypot(...a) || 1; return a.map((x) => x / l); }, kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const plus = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], punktP = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  // Körper, dessen Oberfläche man vom Ursprung aus überall sieht. f(Richtung) → [Abstand, Farbe mit Messwert]
  function sternkoerper(n, nu, nv, f, mitte) {
    const o = mitte || [0, 0, 0];
    raster(n, nu, nv, (u, v) => {
      const a = u * PI, w = v * 2 * PI, d = [sin(a) * cos(w), cos(a), sin(a) * sin(w)], e = f(d);
      return [plus(o, d, e[0]), e[1]];
    }, true);
  }
  // Ebene Fläche aus Eckpunkten, gegen den Uhrzeigersinn von aussen gesehen, mit eigener scharfer Normale
  function flaeche(n, ecken, farben) {
    n.teile++; const i = ecken.map((p, k) => punkt(n, p, farben[k] || farben[0]));
    for (let k = 1; k < i.length - 1; k++) n.idx.push(i[0], i[k], i[k + 1]);
  }
  // Achsenkreuz zu einer Richtung y
  function kreuzachsen(y, dreh) {
    const x0 = norm(kreuz(y, abs(y[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), z0 = kreuz(x0, y), c = cos(dreh), s = sin(dreh);
    const x = plus([x0[0] * c, x0[1] * c, x0[2] * c], z0, s); return [x, kreuz(x, y)];
  }
  /* Prisma mit Spitze: k Seiten, Radius r (z-Richtung mal flach), Länge l, davon s Spitze. Flächen ungleich gross wie gewachsen.
     far(h) liefert die Farbe zur Höhe h von 0 bis 1. */
  function kristall(n, o, y, dreh, k, r, flach, l, s, z, far) {
    const [x, q] = kreuzachsen(y, dreh), unten = [], oben = [], ort = (a, b, h) => plus(plus(plus(o, x, a), q, b), y, h);
    const kipp = z() * 6.283, schief = 0.55 * s;
    for (let i = 0; i < k; i++) {
      const w = i / k * 2 * PI, a = cos(w) * r, b = sin(w) * r * flach, h = l - s + schief * cos(w - kipp) * 0.7;
      unten.push([a, b, 0]); oben.push([a, b, h]);
    }
    const sp = ort(cos(kipp) * r * 0.22, sin(kipp) * r * 0.22 * flach, l), U = unten.map((p) => ort(...p)), O = oben.map((p) => ort(...p)), fO = oben.map((p) => far(p[2] / l));
    for (let i = 0; i < k; i++) {
      const j = (i + 1) % k;
      flaeche(n, [U[j], U[i], O[i], O[j]], [far(0), far(0), fO[i], fO[j]]);
      flaeche(n, [O[j], O[i], sp], [fO[j], fO[i], far(1)]);
    }
    flaeche(n, U, U.map(() => far(0)));
    return sp;
  }
  const drehung = (z) => { const y = norm([z() - 0.5, z() - 0.5, z() - 0.5]), [x, q] = kreuzachsen(y, z() * 6.283); return (p) => plus(plus([x[0] * p[0], x[1] * p[0], x[2] * p[0]], y, p[1]), q, p[2]); };
  const ganz = (n, rand) => ({ n, huelle: { pos: n.pos.slice(), idx: n.idx.slice() }, rand });
  // Randpunkte: die am weitesten vorstehenden Stellen
  function vorstehend(n, zahl) {
    const l = []; for (let i = 0; i < n.pos.length; i += 3) l.push([hypot(n.pos[i], n.pos[i + 1], n.pos[i + 2]), i]);
    l.sort((a, b) => b[0] - a[0]); const aus = [];
    for (const [, i] of l) { const p = [n.pos[i], n.pos[i + 1], n.pos[i + 2]]; if (aus.every((q) => hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) > 0.22)) { aus.push(p); if (aus.length >= zahl) break; } }
    return aus;
  }

  // ---------- Malachit: Knollen mit einer angebrochenen, ebenen Fläche. Messwert = Abstand von der Knollenmitte, daraus werden die Ringe. ----------
  function malachit(farbe) {
    const z = D.zufall('malachit' + farbe), n = netz(), K = [[0, 0.02, 0, 0.6]];
    for (let i = 0; i < 9; i++) { const w = i / 9 * 6.283 + z() * 0.4, r = 0.34 + z() * 0.24; K.push([cos(w) * (0.52 + z() * 0.2), -0.08 + z() * 0.24, sin(w) * (0.4 + z() * 0.13), r]); }
    const schnitt = 0.34, kipp = norm([0.12, 1, -0.08]);
    const f = (d) => {
      let t = 0, s = 0;
      for (const [a, b, c, r] of K) { const m = a * d[0] + b * d[1] + c * d[2], q = r * r - (a * a + b * b + c * c - m * m); if (q <= 0) continue; const e = m + sqrt(q); if (e > 0) { s += pow(e, 14); } }
      t = pow(s, 1 / 14); const eben = punktP(d, kipp) > 0.05 ? schnitt / punktP(d, kipp) : 9; let unten = d[1] < -0.05 ? 0.42 / -d[1] : 9;
      t = min(t, unten); const flach = min(t, eben) + 0.004 * (rausch(d[0] * 9 + 5, d[1] * 9 + 5, d[2] * 9) - 0.5), p = [d[0] * flach, d[1] * flach, d[2] * flach];
      let m = 9; for (const [a, b, c, r] of K) m = min(m, hypot(p[0] - a, p[1] - b, p[2] - c) / r);
      return [flach, [[0.045, 0.36, 0.2], [0.035, 0.31, 0.22], [0.085, 0.37, 0.15]][farbe].concat(klemm(m * 0.8, 0, 1))];
    };
    sternkoerper(n, 130, 170, f);
    return ganz(n, vorstehend(n, 26));
  }

  // ---------- Tigerauge: glatter Kiesel. Der Faserglanz entsteht im Shader. ----------
  function tigerauge(farbe) {
    const n = netz(), c = [[0.66, 0.36, 0.08], [0.58, 0.28, 0.07], [0.34, 0.36, 0.36]][farbe], z = D.zufall('tiger' + farbe), v = z() * 9;
    sternkoerper(n, 90, 120, (d) => {
      const p = 2.35, r = pow(pow(abs(d[0]), p) + pow(abs(d[1]) / 0.43, p) + pow(abs(d[2]) / 0.66, p), -1 / p);
      return [r * (1 + 0.05 * (rausch(d[0] * 1.6 + v, d[1] * 1.6 + 4, d[2] * 1.6) - 0.5) * 2), c];
    });
    const rand = []; for (let i = 0; i < 24; i++) { const w = i / 24 * 6.283; rand.push([cos(w) * 0.96, 0.03, sin(w) * 0.63]); }
    return ganz(n, rand);
  }

  // ---------- Kupfer und Gold: gewachsenes Metall. Messwert = Tiefe in den Mulden, dort sitzt Patina. ----------
  function klumpen(o) {
    const n = netz(), z = D.zufall(o.name + o.farbe), v = z() * 20, A = [];
    for (let i = 0; i < o.aeste; i++) { const w = i / o.aeste * 6.283 + (z() - 0.5) * 0.8; A.push([norm([cos(w), (z() - 0.35) * 0.7, sin(w)]), o.ast * (0.55 + z() * 0.7), 9 + z() * 12]); }
    sternkoerper(n, 130, 170, (d) => {
      // Rauschen am Ort auf dem flachen Körper, nicht nach Richtung, sonst entstünden oben Strahlen
      const e = 1 / sqrt(d[0] * d[0] + d[1] * d[1] / (o.flach * o.flach) + d[2] * d[2] / (o.schmal * o.schmal)), x = d[0] * e, y = d[1] * e, q3 = d[2] * e;
      const g = rausch(x * 2.2 + v, y * 2.2 + 9, q3 * 2.2 + 3), m = rausch(x * 5 + v, y * 5, q3 * 5 + 5), k = rausch(x * 12 + v, y * 12 + 2, q3 * 12);
      let a = 0; for (const [q, s, h] of A) a += s * pow(max(0, punktP(d, q)), h);
      const mulde = 1 - abs(m - 0.5) * 2, r = 0.52 + 0.3 * g + a - (o.furche || 0.16) * mulde * mulde + 0.05 * (k - 0.5);
      return [r * e, o.c.concat(klemm(mulde * 0.8 + 0.4 * (k - 0.5), 0, 1))];
    });
    return ganz(n, vorstehend(n, 22));
  }
  const kupfer = (farbe) => klumpen({ name: 'kupfer', farbe, aeste: 7, ast: 0.55, flach: 0.46, schmal: 0.72, c: [[0.93, 0.5, 0.32], [0.9, 0.44, 0.27], [0.86, 0.5, 0.36]][farbe] });
  const gold = (farbe) => klumpen({ name: 'gold', farbe, aeste: 2, ast: 0.16, furche: 0.07, flach: 0.48, schmal: 0.76, c: [[1, 0.77, 0.3], [1, 0.72, 0.25], [0.98, 0.8, 0.4]][farbe] });

  // ---------- Pyrit: durchwachsene Würfel ----------
  function pyrit(farbe) {
    const z = D.zufall('pyrit' + farbe), n = netz(), c = [[0.86, 0.74, 0.46], [0.82, 0.72, 0.5], [0.88, 0.72, 0.4]][farbe].concat(1), E = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
    const wuerfel = (o, r, h) => {
      const P = []; for (let i = 0; i < 8; i++) P.push(plus(o, r([(i & 1 ? 1 : -1) * h, (i & 2 ? 1 : -1) * h * 0.94, (i & 4 ? 1 : -1) * h * 0.97]), 1));
      for (const f of E) flaeche(n, f.map((k) => P[k]).reverse(), [c]);
    };
    const sacht = (p) => { const a = 0.35, x = p[0] * cos(a) - p[1] * sin(a), y = p[0] * sin(a) + p[1] * cos(a); return [x, y * cos(0.3) - p[2] * sin(0.3), y * sin(0.3) + p[2] * cos(0.3)]; };
    wuerfel([0, 0, 0], sacht, 0.44);
    for (let i = 0; i < 7; i++) { const w = i / 7 * 6.283 + z() * 0.5, r = 0.42 + z() * 0.26; wuerfel([cos(w) * r, (z() - 0.55) * 0.4, sin(w) * r * 0.85], drehung(z), 0.17 + z() * 0.17); }
    return ganz(n, vorstehend(n, 24));
  }

  // ---------- Granat: Rhombendodekaeder auf etwas Glimmerschiefer ----------
  const RHOMBEN = (() => {
    const l = [], achsen = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
      const a = achsen[i], b = achsen[j]; if (punktP(a, b)) continue;
      const m = plus(a, b, 1), q = kreuz(a, b), e = [a.map((x) => x * 2), plus(m, q, 1), b.map((x) => x * 2), plus(m, q, -1)];
      const nr = kreuz(plus(e[1], e[0], -1), plus(e[2], e[0], -1)); l.push(punktP(nr, m) > 0 ? e : e.reverse());
    }
    return l;
  })();
  function granat(farbe) {
    const z = D.zufall('granat' + farbe), n = netz(), c = [[0.36, 0.022, 0.026], [0.31, 0.014, 0.05], [0.42, 0.06, 0.018]][farbe];
    const einer = (o, r, h) => { for (const f of RHOMBEN) flaeche(n, f.map((p) => plus(o, r([p[0] * h / 2, p[1] * h / 2, p[2] * h / 2]), 1)), [c.concat(0.55)]); };
    schiefer(n, z, [0.86, 0.3, 0.66], [0.42, 0.41, 0.39], -0.3);
    einer([-0.1, 0.12, 0.02], drehung(z), 0.52);
    for (let i = 0; i < 5; i++) { const w = i / 5 * 6.283 + 0.6 + z() * 0.5, r = 0.5 + z() * 0.14; einer([cos(w) * r, -0.06 + z() * 0.12, sin(w) * r * 0.8], drehung(z), 0.19 + z() * 0.13); }
    return ganz(n, vorstehend(n, 20));
  }
  // Muttergestein: ein flacher, rauer Sockel. Messwert 0 heisst für den Shader: gewöhnlicher Stein.
  function schiefer(n, z, h, c, y) {
    const v = z() * 30;
    sternkoerper(n, 46, 64, (d) => {
      const p = 3, r = pow(pow(abs(d[0]) / h[0], p) + pow(abs(d[1]) / h[1], p) + pow(abs(d[2]) / h[2], p), -1 / p), a = d[0] * r, b = d[1] * r, e = d[2] * r, g = rausch(a * 3 + v, b * 3, e * 3) - 0.5, k = rausch(a * 9 + v, b * 9 + 3, e * 9) - 0.5;
      return [r * (1 + 0.34 * g + 0.14 * k), c.map((x) => x * (0.82 + 0.5 * (k + 0.5))).concat(0)];
    }, [0, y, 0]);
  }

  // ---------- Amethyst: Druse, viele kurze Spitzen auf einem Sockel. Messwert = Höhe im Kristall, unten blass. ----------
  function amethyst(farbe) {
    const z = D.zufall('amethyst' + farbe), n = netz(), [hell, tief] = [[[0.86, 0.8, 0.92], [0.42, 0.17, 0.66]], [[0.88, 0.84, 0.93], [0.5, 0.26, 0.72]], [[0.82, 0.74, 0.86], [0.34, 0.1, 0.5]]][farbe];
    const far = (h) => misch(hell, tief, weich(0.15, 0.85, h)).concat(0.15 + 0.85 * h);
    schiefer(n, z, [0.98, 0.26, 0.74], [0.5, 0.47, 0.45], -0.34);
    const orte = []; for (let v = 0; v < 900 && orte.length < 26; v++) { const x = (z() * 2 - 1) * 0.86, q = (z() * 2 - 1) * 0.6, r = hypot(x / 0.92, q / 0.66); if (r < 1 && orte.every((o) => hypot(o[0] - x, o[1] - q) > 0.2)) orte.push([x, q, r]); }
    for (const [x, q, r] of orte) {
      const l = (0.78 - 0.4 * r) * (0.7 + z() * 0.5), dick = 0.125 + 0.07 * (1 - r) + z() * 0.04;
      kristall(n, [x, -0.28, q], norm([x * 0.75 + (z() - 0.5) * 0.3, 1, q * 0.85 + (z() - 0.5) * 0.3]), z() * 6.283, 6, dick, 1, l, dick * (1.25 + z() * 0.4), z, far);
    }
    return ganz(n, vorstehend(n, 26));
  }
  // ---------- Bergkristall: wenige lange, klare Spitzen aus einem gemeinsamen Fuss ----------
  function bergkristall(farbe) {
    const z = D.zufall('kristall' + farbe), n = netz(), t = [[0.9, 0.94, 0.97], [0.95, 0.93, 0.88], [0.8, 0.78, 0.76]][farbe], far = (h) => misch([0.93, 0.92, 0.9], t, weich(0, 0.4, h)).concat(0.12 + 0.88 * h);
    schiefer(n, z, [0.3, 0.24, 0.36], [0.6, 0.57, 0.52], -0.02);
    // Der grösste liegt entlang x, die übrigen fächern sich darum auf
    const L = [[[1, 0.1, 0.03], 1.62, 0.235], [[0.86, 0.3, 0.52], 1.12, 0.17], [[0.8, 0.22, -0.6], 1.0, 0.16], [[0.7, 0.75, -0.1], 0.72, 0.14], [[-0.65, 0.35, 0.6], 0.62, 0.13], [[-0.8, 0.2, -0.45], 0.7, 0.14], [[0.25, 0.4, 0.95], 0.7, 0.12], [[0.15, 0.3, -0.98], 0.62, 0.12]];
    for (const [y, l, r] of L) kristall(n, [-0.04 - y[0] * 0.08, -y[1] * 0.05, -y[2] * 0.08], norm([y[0], y[1] + (z() - 0.5) * 0.16, y[2] + (z() - 0.5) * 0.16]), z() * 6.283, 6, r, 1, l * (0.9 + z() * 0.18), r * (1.3 + z() * 0.5), z, far);
    // Mitte des Ganzen in den Ursprung, damit Schatten und Randpunkte stimmen
    for (let i = 0; i < n.pos.length; i += 3) n.pos[i] -= 0.45;
    return ganz(n, vorstehend(n, 24));
  }
  // ---------- Azurit: Rose aus flachen blauen Tafeln ----------
  function azurit(farbe) {
    const z = D.zufall('azurit' + farbe), n = netz(), [a, b] = [[[0.02, 0.055, 0.3], [0.06, 0.17, 0.52]], [[0.016, 0.038, 0.25], [0.045, 0.12, 0.45]], [[0.025, 0.09, 0.32], [0.08, 0.24, 0.52]]][farbe], far = (h) => misch(a, b, weich(0.35, 1, h)).concat(0.2 + 0.8 * h);
    sternkoerper(n, 30, 40, (d) => [0.42 + 0.08 * rausch(d[0] * 5 + 3, d[1] * 5, d[2] * 5), a.concat(0.2)]);
    const zahl = 46; for (let i = 0; i < zahl; i++) {
      const y = 1 - 2 * (i + 0.5) / zahl, w = i * 2.39996 + z() * 0.3, r = sqrt(1 - y * y), d = norm([cos(w) * r + (z() - 0.5) * 0.25, y * 0.8 + (z() - 0.5) * 0.25, sin(w) * r + (z() - 0.5) * 0.25]);
      const lang = (0.72 + z() * 0.3) * (d[1] < 0 ? 0.74 : 0.9);
      kristall(n, plus([0, 0, 0], d, 0.12), d, z() * 6.283, 6, 0.15 + z() * 0.07, 0.34, lang, 0.13 + z() * 0.08, z, far);
    }
    for (let i = 1; i < n.pos.length; i += 3) n.pos[i] *= 0.78;
    return ganz(n, vorstehend(n, 26));
  }

  // ---------- Alle übrigen Steine: Kristalle aus ihren Flächen, Knollen aus einer Radiusfunktion ----------
  const G = D.schliff, GRAD = PI / 180;
  // Fläche mit Normale nach Azimut und Höhe (Grad), c-Achse = y
  const F = (az, el, d) => { const a = az * GRAD, e = el * GRAD; return [cos(e) * cos(a), sin(e), cos(e) * sin(a), d]; };
  const ring = (k, el, d, ab) => Array.from({ length: k }, (_, i) => F(i * 360 / k + (ab || 0), el, typeof d === 'function' ? d(i) : d));
  const wuerfelig = (muster, d) => { const l = []; for (const m of muster) for (let i = 0; i < 8; i++) { const v = [m[0] * (i & 1 ? 1 : -1), m[1] * (i & 2 ? 1 : -1), m[2] * (i & 4 ? 1 : -1)]; if (!l.some((q) => punktP(q, norm(v)) > 0.9999)) l.push(norm(v)); } return l.map((v) => v.concat(typeof d === 'function' ? d() : d)); };
  /* Kristallformen: Flächen mit Abstand, leicht ungleich wie gewachsen. z = Zufall. liegt: Die lange Achse kommt nach x. */
  const FORM = {
    oktaeder: (z) => wuerfelig([[1, 1, 1]], () => 0.577 * (1 + z() * 0.13)).concat(wuerfelig([[1, 1, 0], [1, 0, 1], [0, 1, 1]], () => 0.725 + z() * 0.03)),
    dodekaeder: (z) => wuerfelig([[1, 1, 0], [1, 0, 1], [0, 1, 1]], () => 0.78 + z() * 0.1),
    korn: (z) => wuerfelig([[2, 1, 1], [1, 2, 1], [1, 1, 2]], () => 0.84 + z() * 0.07).concat(wuerfelig([[1, 1, 0], [1, 0, 1], [0, 1, 1]], () => 0.88 + z() * 0.06)),
    wuerfel: (z) => wuerfelig([[1, 0, 0], [0, 1, 0], [0, 0, 1]], () => 0.72 + z() * 0.07).concat(wuerfelig([[1, 1, 1]], () => 1.2 + z() * 0.06)),
    tetraeder: (z) => wuerfelig([[1, 1, 1]], 0).map((e) => [e[0], e[1], e[2], e[0] * e[1] * e[2] > 0 ? 0.52 + z() * 0.06 : 0.92 + z() * 0.1]).concat(wuerfelig([[1, 0, 0], [0, 1, 0], [0, 0, 1]], () => 0.86 + z() * 0.05)),
    rhomboeder: (z) => [0, 1].flatMap((i) => ring(3, i ? -38 : 38, () => 0.8 + z() * 0.1, i * 60)).concat(ring(6, 0, () => 0.98 + z() * 0.05)),
    saeule6: (z) => ring(6, 0, () => 0.92 + z() * 0.16).concat(ring(6, 42, () => 2.02 + z() * 0.1), [F(0, 90, 2.05), F(z() * 360, -72, 1.95)]),
    tafel6: (z) => ring(6, 0, () => 0.9 + z() * 0.14).concat(ring(6, 55, () => 0.93 + z() * 0.05, 30), ring(6, -55, () => 0.93 + z() * 0.05, 30), [F(0, 90, 0.44), F(0, -90, 0.44)]),
    tafel3: (z) => ring(3, 0, () => 0.72 + z() * 0.05).concat(ring(3, 0, () => 1.06 + z() * 0.08, 60), ring(3, 48, () => 0.76 + z() * 0.03), ring(3, -48, () => 0.76 + z() * 0.03), [F(0, 90, 0.4), F(0, -90, 0.4)]),
    tonne: (z) => ring(6, 11, () => 1 + z() * 0.06).concat(ring(6, -11, () => 1 + z() * 0.06), [F(0, 90, 1.65), F(0, -90, 1.55)], ring(3, 58, () => 1.6 + z() * 0.06, 30)),
    turmalin: (z) => ring(3, 0, () => 0.8 + z() * 0.05).concat(ring(6, 0, () => 0.96 + z() * 0.05, 30), ring(3, 0, () => 1 + z() * 0.05, 60), ring(6, 0, () => 0.89 + z() * 0.03, 16), ring(3, 32, () => 1.85 + z() * 0.14, 60), [F(0, 90, 2.5), F(z() * 360, -76, 2.3)]),
    saeule4: (z) => ring(4, 0, () => 0.84 + z() * 0.08).concat(ring(4, 0, () => 1.06 + z() * 0.05, 45), ring(4, 44, () => 1.42 + z() * 0.1), ring(4, -44, () => 1.42 + z() * 0.1)),
    prisma4: (z) => [47, -47, 133, -133].map((a) => F(a, 0, 0.82 + z() * 0.1)).concat([F(0, 0, 0.86), F(180, 0, 0.9), F(90, 0, 1), F(270, 0, 1.02), F(0, 58, 1.5 + z() * 0.1), F(180, 40, 1.72), F(180, -58, 1.5 + z() * 0.1), F(70, 48, 1.62), F(-70, -48, 1.62)]),
    topas: (z) => [33, -33, 147, -147].map((a) => F(a, 0, 0.8 + z() * 0.08)).concat([62, -62, 118, -118].map((a) => F(a, 0, 0.96 + z() * 0.05)), [60, -60, 120, -120].map((a) => F(a, 46, 1.52 + z() * 0.1)), [F(0, 44, 1.66), F(180, 44, 1.62), F(0, 90, 1.72), F(0, -90, 1.3)]),
    kurz: (z) => [58, -58, 122, -122].map((a) => F(a, 0, 0.88 + z() * 0.08)).concat([F(0, 0, 0.8), F(180, 0, 0.78), F(90, 0, 0.98), F(270, 0, 1), F(0, 40, 1.12), F(180, 40, 1.08), F(0, -42, 1.14), F(180, -40, 1.1), F(90, 50, 1.24), F(270, 50, 1.2), F(90, -50, 1.22), F(270, -50, 1.24)]),
    klinge: (z) => [F(0, 0, 0.58), F(180, 0, 0.56), F(90, 0, 1.02), F(270, 0, 1)].concat([35, -35, 145, -145].map((a) => F(a, 0, 0.88 + z() * 0.08)), [F(90, 62, 2 + z() * 0.2), F(270, 50, 2.1), F(z() * 360, -66, 2.05), F(0, 70, 2.15)]),
    keil: (z) => [F(0, 58, 0.42), F(180, 58, 0.44), F(0, -58, 0.42), F(180, -58, 0.44), F(90, 22, 0.76 + z() * 0.06), F(270, 22, 0.8), F(90, -22, 0.78), F(270, -22, 0.76), F(0, 0, 0.92), F(180, 0, 0.9)],
    quarz: (z) => ring(6, 0, () => 0.88 + z() * 0.2).concat(ring(6, 38, () => 1.9 + z() * 0.28), [F(z() * 360, -70, 2)]),
    kreuz: (z) => [60, -60, 120, -120].map((a) => F(a, 0, 0.6 + z() * 0.03)).concat([F(0, 0, 0.68), F(180, 0, 0.68), F(0, 90, 1.5), F(0, -90, 1.5)])
  };
  const LIEGT = { saeule6: 1, tonne: 1, turmalin: 1, saeule4: 1, prisma4: 1, topas: 1, kurz: 1, klinge: 1, quarz: 1, kreuz: 1 };
  // Ebenen drehen, verschieben, in y strecken
  const drehE = (E, f) => E.map((e) => f(e).concat(e[3])), schiebE = (E, o) => E.map((e) => [e[0], e[1], e[2], e[3] + punktP(e, o)]);
  const streckE = (E, s, sy) => E.map((e) => { const v = [e[0], e[1] / sy, e[2]], l = hypot(...v); return [v[0] / l, v[1] / l, v[2] / l, e[3] * s / l]; });
  const ausmass = (P) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of P) for (let a = 0; a < 3; a++) { lo[a] = min(lo[a], p[a]); hi[a] = max(hi[a], p[a]); } return { lo, hi, m: hi.map((x, a) => x - lo[a]) }; };
  const eckenVon = (E) => [].concat(...G.vielflach(E, 20).map((f) => f.ecken));

  /* Ebenen eines Kristalls dieser Art, schon richtig gelegt und auf Mass: x am längsten, Höhe nach Tabelle. ohne Beiwerk */
  function einzelkristall(e, farbe) {
    const w = e.wuchs === 'stufe' ? (e.art === 'coelestin' ? 'topas' : 'rhomboeder') : FORM[e.wuchs] ? e.wuchs : 'quarz', z = D.zufall('kristall:' + e.art + farbe); let E = FORM[w](z);
    if (LIEGT[w]) E = drehE(E, (p) => [p[1], -p[0], p[2]]);
    else if (w !== 'tafel6' && w !== 'tafel3' && w !== 'keil') {     // auf eine Fläche stellen
      let u = E[0]; for (const q of E) if (q[3] < u[3]) u = q; const y = [-u[0], -u[1], -u[2]], [x, q] = kreuzachsen(y, z() * 6.283); E = drehE(E, (p) => [punktP(p, x), punktP(p, y), punktP(p, q)]);
    }
    const a = ausmass(eckenVon(E)); E = schiebE(E, a.lo.map((l, i) => -(l + a.hi[i]) / 2));
    return { E, m: a.m };
  }
  const kristallfarbe = (e, farbe) => {
    const c = e.farben[farbe], hell = misch(c, [0.97, 0.97, 0.97], 0.35);
    return (p, h) => { let f = misch(hell, c, 0.45 + 0.55 * h); if (e.zwei) { const t = e.art === 'wassermelone' ? weich(0.3, 0.24, hypot(p[1], p[2])) * weich(0.72, 0.8, abs(p[0])) : e.art === 'ametrin' ? weich(0.05, -0.12, p[0]) : 0; f = misch(f, e.zwei, t); } return f.concat(e.muster ? 1 : 0.35 + 0.6 * h); };
  };
  function polyeder(n, E, far) { for (const f of G.vielflach(E, 20)) flaeche(n, f.ecken, f.ecken.map((p) => far(p))); }

  function kristallstueck(e, farbe) {
    const z = D.zufall('stueck:' + e.art + farbe), n = netz(), far = kristallfarbe(e, farbe), { E, m } = einzelkristall(e, farbe), s = 2 / max(m[0], m[2]);
    const H = streckE(E, s, 1), hoch = m[1] * s / 2, f = (p) => far(p, klemm(0.5 + p[1] / hoch * 0.5, 0, 1));
    if (e.wuchs === 'kreuz') { polyeder(n, H, f); polyeder(n, drehE(H, (p) => { const a = 1.05 + z() * 0.4; return [p[0] * cos(a) - p[2] * sin(a), p[1], p[0] * sin(a) + p[2] * cos(a)]; }), f); return ganz(n, vorstehend(n, 20)); }
    polyeder(n, H, f);
    // Kleinere Kristalle derselben Art, am Fuss angewachsen
    const bei = { oktaeder: 0, tafel3: 0, dodekaeder: 2, korn: 2, wuerfel: 4, quarz: 3, saeule6: 2, turmalin: 2, tafel6: 2 }[e.wuchs], zahl = bei === undefined ? 1 : e.art === 'spinell' || e.art === 'cuprit' ? 3 : bei;
    for (let i = 0; i < zahl; i++) {
      const w = i / zahl * 6.283 + z() * 1.5, k = 0.28 + z() * 0.24, r = drehung(z), lang = LIEGT[e.wuchs];
      const sacht = (p) => { const a = (z0 - 0.5) * 0.7; return [p[0] * cos(a) - p[2] * sin(a), p[1], p[0] * sin(a) + p[2] * cos(a)]; }, z0 = z();
      const o = lang ? [-0.35 + z() * 0.3, -hoch * (0.35 + z() * 0.2), (i % 2 ? 1 : -1) * (hoch * 0.75 + z() * 0.1)] : [cos(w) * 0.62, -hoch * 0.45, sin(w) * 0.62];
      polyeder(n, schiebE(streckE(drehE(E, lang ? sacht : r), s * k, 1), o), f);
    }
    return Object.assign(ganz(n, vorstehend(n, 22)), { ebenen: e.klar ? H : null });
  }
  // Stufe: viele kleine Kristalle auf Muttergestein
  function stufe(e, farbe) {
    const z = D.zufall('stueck:' + e.art + farbe), n = netz(), far = kristallfarbe(e, farbe), { E, m } = einzelkristall(e, farbe), s = 2 / max(...m), orte = [];
    schiefer(n, z, [0.98, 0.26, 0.76], e.art === 'dioptas' ? [0.62, 0.52, 0.42] : [0.66, 0.6, 0.52], -0.3);
    for (let v = 0; v < 700 && orte.length < 22; v++) { const x = (z() * 2 - 1) * 0.82, q = (z() * 2 - 1) * 0.6, r = hypot(x / 0.92, q / 0.68); if (r < 1 && orte.every((o) => hypot(o[0] - x, o[1] - q) > 0.24)) orte.push([x, q, r]); }
    for (const [x, q, r] of orte) polyeder(n, schiebE(streckE(drehE(E, drehung(z)), s * (0.17 + 0.17 * (1 - r) + z() * 0.07), 1), [x, -0.08 + (1 - r) * 0.12, q]), (p) => far(p, klemm(0.4 + p[1] * 1.6, 0, 1)));
    return ganz(n, vorstehend(n, 26));
  }

  /* Knollen, Kiesel, Brocken: Abstand der Oberfläche vom Ursprung. Rückgabe f(Richtung) → [Radius, Messwert].
     Messwert 1 = blanker Stein, 0 = Kruste. */
  function knollenform(e, farbe) {
    const z = D.zufall('knolle:' + e.art + farbe), v = z() * 40, w = e.wuchs, R = (d, k, a) => rausch(d[0] * k + v + (a || 0), d[1] * k + 7, d[2] * k + 3) - 0.5;
    const rund = (a, b, c, p) => (d) => pow(pow(abs(d[0]) / a, p) + pow(abs(d[1]) / b, p) + pow(abs(d[2]) / c, p), -1 / p), fenster = (d, n, h) => { const q = punktP(d, n); return q > 0.02 ? h / q : 99; };
    if (w === 'kiesel') { const f = rund(1, 0.47, 0.72, 2.3); return (d) => [f(d) * (1 + 0.16 * R(d, 1.5)), 1]; }
    if (w === 'traube') {
      const K = [[0, 0, 0, 0.5]]; for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 0.25 + 0.5 * sqrt(i / 13); K.push([cos(a) * r, (z() - 0.3) * 0.2, sin(a) * r * 0.76, 0.2 + z() * 0.13]); }
      return (d) => { let s = 0; for (const [a, b, c, r] of K) { const m = a * d[0] + b * d[1] + c * d[2], q = r * r - (a * a + b * b + c * c - m * m); if (q > 0) { const t = m + sqrt(q); if (t > 0) s += pow(t, 16); } } const t = pow(s, 1 / 16), u = d[1] < -0.04 ? 0.3 / -d[1] : 99; return [min(t, u), t < u ? 1 : 0]; };
    }
    if (w === 'mandel') { const f = rund(1, 0.6, 0.8, 2.4), n = norm([0.1, 1, 0.14]); return (d) => { const r = f(d) * (1 + 0.14 * R(d, 2) + 0.05 * R(d, 6)), t = fenster(d, n, 0.16); return [min(r, t), t < r ? 1 : 0]; }; }
    if (w === 'stamm') { const nl = norm([1, 0.12, 0.06]), nr = norm([-1, 0.05, 0.1]); return (d) => { const q = hypot(d[1] / 0.47, d[2] / 0.52), r = (1 + 0.13 * R([0, d[1] / q, d[2] / q], 3) + 0.05 * R(d, 9)) / max(q, 1e-3), t = min(fenster(d, nl, 0.95), fenster(d, nr, 0.9)); return [min(r, t), t < r ? 1 : 0.55 + 0.6 * R(d, 5)]; }; }
    if (w === 'platte') { const f = rund(1, 0.2, 0.74, 3.4); return (d) => [f(d) * (1 + 0.1 * R(d, 2)), d[1] > 0.02 ? 1 : 0]; }
    if (w === 'spat' || w === 'brocken') {
      const E = w === 'spat' ? [[1, 0.06, 0.04, 0.95], [-1, 0, 0.05, 0.92], [0.05, 1, 0.08, 0.46], [0, -1, 0, 0.46], [0.04, 0.1, 1, 0.68], [0, -0.07, -1, 0.66], [0.7, 0.62, 0.2, 0.86], [-0.6, 0.5, -0.6, 0.88]] : [];
      if (w === 'brocken') for (let i = 0; i < 17; i++) { const y = 1 - 2 * (i + 0.5) / 17, a = i * 2.39996 + z(), r = sqrt(1 - y * y), n = [cos(a) * r, y, sin(a) * r]; E.push([...n, hypot(n[0] * 0.95, n[1] * 0.42, n[2] * 0.7) * (0.82 + z() * 0.22)]); }
      const L = E.map((q) => [...norm(q), q[3]]), kruste = w === 'brocken' && e.art !== 'obsidian' && e.art !== 'gagat' ? L.map(() => z() < 0.35) : [];
      return (d) => { let r = 9, k = 0; L.forEach((q, i) => { const c = punktP(d, q); if (c > 0.05 && q[3] / c < r) { r = q[3] / c; k = i; } }); return [r * (1 + (e.art === 'obsidian' ? 0.05 : 0.025) * R(d, 4) + 0.012 * R(d, 13)), kruste[k] ? klemm(0.35 + R(d, 5), 0, 1) : 1]; };
    }
    const f = rund(1, 0.6, 0.8, 2.2), n = norm([0.14, 1, 0.1]);          // Knolle mit einem Bruchfenster oben
    return (d) => { const r = f(d) * (1 + 0.34 * R(d, 1.9) + 0.1 * R(d, 5)), t = fenster(d, n, 0.36); return [min(r, t), t < r ? 1 : klemm(0.38 + 1.7 * R(d, 2.6, 9), 0, 1)]; };
  }
  function knollenstueck(e, farbe) {
    const f = knollenform(e, farbe), n = netz(), c = e.farben[farbe]; sternkoerper(n, 110, 150, (d) => { const [r, t] = f(d); return [r, c.concat(t)]; });
    return ganz(n, vorstehend(n, 24));
  }

  const KNOLLIG = { knolle: 1, kiesel: 1, brocken: 1, traube: 1, spat: 1, platte: 1, stamm: 1, mandel: 1 };
  /* Der Rohstein für die Werkstatt, in mm um den Ursprung: ebenen für Kristalle, sonst radius(Richtung) → [mm, Messwert] */
  const rohLager = {};
  D.rohstein = function (art, farbe) {
    const k = art + farbe; if (rohLager[k]) return rohLager[k]; const e = D.EDEL[art], a = D.ARTEN[art], alt = e.wuchs === 'alt';
    if (e.klar || (!KNOLLIG[e.wuchs] && !alt)) {
      const w = alt ? Object.assign({}, e, { wuchs: art === 'granat' ? 'dodekaeder' : 'quarz' }) : e, { E, m } = einzelkristall(w, farbe), lang = alt || e.wuchs === 'stufe' ? 23 : a.groesse, s = lang / max(m[0], m[2]);
      const ebenen = streckE(E, s, 1), F2 = G.vielflach(ebenen, 200), am = ausmass([].concat(...F2.map((f) => f.ecken)));
      return rohLager[k] = { art, farbe, ebenen, flaechen: F2, vol: G.volumen(F2), halb: am.m.map((x) => x / 2), radius: (d) => { let r = 1e9; for (const q of ebenen) { const c = punktP(q, d); if (c > 1e-6) r = min(r, q[3] / c); } return [r, 1]; } };
    }
    const f = knollenform(alt ? Object.assign({}, e, { wuchs: art === 'malachit' || art === 'azurit' ? 'traube' : 'kiesel' }) : e, farbe), s = a.groesse / 2; let vol = 0; const N = 900;
    for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + 0.5) / N, w = i * 2.39996, r = sqrt(1 - y * y); vol += pow(f([cos(w) * r, y, sin(w) * r])[0] * s, 3); }
    return rohLager[k] = { art, farbe, vol: vol / N * 4 * PI / 3, halb: [s, a.hoehe / 2, s * 0.8], radius: (d) => { const [r, t] = f(d); return [r * s, t]; } };
  };

  /* Glatt geschliffener Stein (Cabochon, Kugel, Scheibe) mit halber Länge gross in mm. mass(Richtung) → Radius in mm, sonst die reine Form.
     fein = Netzdichte. Der Messwert ist bei Malachit der Abstand von der Knollenmitte, sonst 1 = blanker Stein. */
  D.glatt = function (art, farbe, name, gross, mass, fein) {
    const c = D.EDEL[art].farben[farbe] || D.EDEL[art].farben[0], r = D.schliff.GLATTE[name].radius, n = netz(), ring = art === 'malachit', nu = fein || 90;
    sternkoerper(n, nu, Math.round(nu * 1.5), (d) => { const m = mass ? mass(d) : [r(d) * gross, 1], q = m[0]; return [q, c.concat(ring ? klemm(hypot(d[0] * q - gross * 0.26, d[1] * q - gross * 0.3, d[2] * q + gross * 0.12) / gross / 1.5, 0, 1) : m[1])]; });
    const N = D.netzbau.normalen(n), v = n.pos.length / 3, far = new Uint8Array(v * 4); for (let i = 0; i < v; i++) { for (let a = 0; a < 3; a++) far[i * 4 + a] = klemm(Math.round(n.far[i * 3 + a] * 255), 0, 255); far[i * 4 + 3] = klemm(Math.round(n.alpha[i] * 255), 0, 255); }
    return { pos: new Float32Array(n.pos), nor: new Float32Array(N), far, idx: new Uint32Array(n.idx) };
  };

  Object.assign(D.BAU, { malachit, tigerauge, kupfer, gold, pyrit, granat, amethyst, bergkristall, azurit });
  /* Werkstoff im Shader: 1 gebändert, 2 Faserglanz, 3 Metall, 4 durchscheinend, 5 dicht und glasig, 6 bis 11 siehe katalog.js. glanz = Rauheit */
  D.STOFF = {
    malachit: { id: 1, glanz: 0.3 }, tigerauge: { id: 2, glanz: 0.2 }, kupfer: { id: 3, glanz: 0.38 }, gold: { id: 3, glanz: 0.3 }, pyrit: { id: 3, glanz: 0.2 },
    granat: { id: 4, glanz: 0.13 }, amethyst: { id: 4, glanz: 0.1 }, bergkristall: { id: 4, glanz: 0.07 }, azurit: { id: 5, glanz: 0.22 }
  };
  for (const art in D.EDEL) {
    const e = D.EDEL[art]; if (e.wuchs === 'alt') continue;
    const bau = e.wuchs === 'stufe' ? stufe : KNOLLIG[e.wuchs] ? knollenstueck : kristallstueck;
    D.BAU[art] = (farbe) => {
      const r = bau(e, farbe), a = ausmass([0, 1, 2].length && Array.from({ length: r.n.pos.length / 3 }, (_, i) => [r.n.pos[i * 3], r.n.pos[i * 3 + 1], r.n.pos[i * 3 + 2]])), lang = max(a.m[0], a.m[2]), k = D.ARTEN[art].hoehe / D.ARTEN[art].groesse * lang / a.m[1];
      for (const p of [r.n.pos, r.huelle.pos]) for (let i = 1; i < p.length; i += 3) p[i] *= k; for (const p of r.rand) p[1] *= k; r.stauchung = k; if (r.ebenen) r.ebenen = streckE(r.ebenen, 1, k); return r;
    };
    D.STOFF[art] = { id: e.muster ? e.muster.id : 4, glanz: e.muster ? (e.muster.id === 3 ? 0.3 : 0.34) : 0.12 };
  }
})(globalThis.Digle = globalThis.Digle || {});
