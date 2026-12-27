/* Digle – die Vitrinen: Muscheln, Mineralien (ein Kasten je Ader) und geschliffene Steine. Je Art ein Fach mit dem
   besten Stück. Antippen holt es heran, Ziehen dreht es. Alle Kratzer sind die echten vom Ausgraben. */
(function (D) {
  'use strict';
  const { V3: V, Quat: Q } = D, klemm = (x, a, b) => Math.min(b, Math.max(a, x)), PLATZ = 12;
  const sanft = (t) => { const u = klemm(t, 0, 1); return u * u * (3 - 2 * u); };
  // Kästen je Abteilung. Die Zeichenreihen der Karten zeigen dieselben Gruppen.
  const KASTEN = { muscheln: () => D.BUCHTLISTE.map((k) => D.BUCHTEN[k].arten), steine: () => D.FLOEZLISTE.map((k) => D.FLOEZE[k].arten) };
  D.gruppeVon = (art) => { const l = KASTEN[D.weltVon(art) === 'berg' ? 'steine' : 'muscheln'](); return l.find((g) => g.includes(art)) || l[0]; };
  // Etwas um seine Mitte statt um die Rundiste drehen
  const drehV = (q, v) => { const m = Q.lage(q, [0, 0, 0]); return [m[0] * v[0] + m[4] * v[1] + m[8] * v[2], m[1] * v[0] + m[5] * v[1] + m[9] * v[2], m[2] * v[0] + m[6] * v[1] + m[10] * v[2]]; };

  class Vitrine {
    constructor(bild, sagt) { this.bild = bild; this.sagt = sagt; this.zeit = 0; this.wahl = null; this.stueck = 0; this.nah = 0; this.dreh = [0, 0, 0, 1]; this.schwung = [0, 0]; this.bewegt = 0; this.sicht = 'muscheln'; this.seite = 0; this.faecher = []; this.unten = 150; }
    // was: 'muscheln', 'steine' oder 'schmuck'. fund: dieses Stück gleich heranholen
    oeffne(was, seite, fund) {
      this.sicht = was; this.zeit = 0; this.nah = 0; this.wahl = null; this.bewegt = 0; const S = D.Stand;
      if (was === 'schmuck') { const l = S.geschliffen(); this.seiten = Math.max(1, Math.ceil(l.length / PLATZ)); if (fund) seite = Math.floor(l.findIndex((f) => f.id === fund.id) / PLATZ); this.seite = klemm(seite || 0, 0, this.seiten - 1); this.faecher = l.slice(this.seite * PLATZ, (this.seite + 1) * PLATZ).map((f) => ({ art: f.art, l: [f] })); }
      else {
        const k = KASTEN[was](); this.seiten = k.length; if (fund) seite = k.findIndex((g) => g.includes(fund.art));
        // Ohne Vorgabe zuerst der Kasten mit dem neuesten Fund
        if (seite === undefined) { const da = S.d.funde.filter((f) => (D.weltVon(f.art) === 'berg') === (was === 'steine')), n = da[da.length - 1]; seite = n ? k.findIndex((g) => g.includes(n.art)) : 0; }
        this.seite = klemm(seite, 0, k.length - 1); this.faecher = k[this.seite].map((art) => ({ art, l: S.beste(art).sort((a, b) => !!a.schliff - !!b.schliff) }));
      }
      if (fund) { const i = this.faecher.findIndex((f) => f.l.some((x) => x.id === fund.id)); if (i >= 0) { this.waehle(i, fund.id); this.nah = 1; } }
    }
    blaetterSeite(d) { this.oeffne(this.sicht, (this.seite + d + this.seiten) % this.seiten); }
    waehle(i, id) {
      if (i < 0 || !this.faecher[i] || !this.faecher[i].l.length) return;
      this.wahl = i; this.stueck = Math.max(0, id ? this.faecher[i].l.findIndex((f) => f.id === id) : 0);
      this.dreh = Q.achse([1, 0, 0], 0.35); this.schwung = [0.5, 0]; this.bewegt = 0; this.sagt('stueck', this.fund());
    }
    blaettere(d) { const n = this.faecher[this.wahl].l.length; this.stueck = (this.stueck + d + n) % n; this.dreh = Q.achse([1, 0, 0], 0.35); this.schwung = [2.2 * d, 0]; this.bewegt = 0; this.sagt('stueck', this.fund()); }
    zurueck() { this.wahl = null; this.bewegt = 0; this.sagt('stueck', null); }
    fund() { return this.wahl === null ? null : this.faecher[this.wahl].l[this.stueck]; }
    ziehe(dx, dy) { this.bewegt = 0; this.wende(dx * 5, dy * 5); this.schwung = [dx * 60, dy * 60]; }
    wende(a, b) { this.dreh = Q.norm(Q.mal(Q.mal(Q.achse([0, 1, 0], a), Q.achse([1, 0, 0], b)), this.dreh)); }

    // Aufteilung der Fächer, bei der die Stücke am grössten erscheinen
    schrank(seite, frei) {
      const n = this.sicht === 'schmuck' ? PLATZ : this.faecher.length; let b = null;
      for (let s = 2; s <= 6; s++) { const z = Math.ceil(n / s), B = s * 58 + 30, H = z * 54 + 28, m = Math.min(frei / H, seite / B) - (s * z - n) * 1e-5; if (!b || m > b.m) b = { s, z, m }; }
      return D.formen.schrank(b.s, b.z);
    }
    // Welches Fach liegt unter dem Zeiger?
    fach(x, y) {
      if (!this.K || this.wahl !== null) return -1;
      const k = this.K, d = V.norm(V.plus(V.plus(k.f, k.rechts, x * k.t * k.seite), k.oben, y * k.t)), t = (-14 - k.auge[2]) / d[2], p = V.plus(k.auge, d, t), F = D.formen.FACH;
      return this.faecher.findIndex((_, i) => { const o = this.m.fach(i); return Math.abs(p[0] - o[0]) < F.b / 2 && p[1] > o[1] - 2 && p[1] < o[1] + F.h; });
    }
    schritt(dt, w, h) {
      this.zeit += dt; this.bewegt += dt;
      const seite = w / h, fov = 0.5, t = Math.tan(fov / 2), oben0 = 66 / innerHeight, frei = Math.max(0.3, 1 - oben0 - klemm(this.unten / innerHeight, 0, 0.6)); this.m = this.schrank(seite, frei);
      const ziel = this.wahl === null ? 0 : 1; if (Math.abs(ziel - this.nah) > 0.002) this.bewegt = 0;
      this.nah += (ziel - this.nah) * (1 - Math.exp(-dt * 7));
      if (this.wahl !== null) {
        const ab = Math.exp(-dt * 2.4); this.schwung = this.schwung.map((x) => x * ab);
        if (Math.abs(this.schwung[0]) + Math.abs(this.schwung[1]) > 0.02) { this.wende(this.schwung[0] * dt, this.schwung[1] * dt); this.bewegt = 0; }
      }
      const H = this.m.H + 26, ab = Math.max(H / (2 * t * frei), (this.m.B + 28) / (2 * t * seite)), hoeher = ab * t * (1 - 2 * (oben0 + frei / 2));
      const schau = V.norm([0, 0.16, 1]), n = sanft(this.nah), auge = V.plus([0, this.m.H / 2 - hoeher, -14], schau, ab), f = V.mal(schau, -1), rechts = [1, 0, 0], oben = V.kreuz(rechts, f);
      // Abstand für die Nahansicht nach der Grösse des Stücks
      const g = this.fund(), b = g ? D.schmuck.bedarf(g) : null, gross = b ? Math.max(b.oben + b.unten, b.halb * 2, 9) : 30, soll = Math.max(gross / (2 * t * 0.5), gross * 1.1 / (2 * t * seite)); this.nahAb = this.nahAb && this.nah > 0.05 ? this.nahAb + (soll - this.nahAb) * (1 - Math.exp(-dt * 8)) : soll;
      this.K = { auge, f, rechts, oben, fov, t, seite, ab, n, vor: V.plus(V.plus(auge, f, this.nahAb), oben, this.nahAb * 0.075) };
    }
    szene() {
      const k = this.K, m = this.m, dinge = [{ netz: m, art: 'quer', M: D.M4.eins() }], n = k.n, F = D.formen;
      this.faecher.forEach((fa, i) => {
        if (!fa.l.length) return; const da = this.wahl === i, f = fa.l[da ? this.stueck : 0], o = m.fach(i), b = D.schmuck.bedarf(f), a = da ? n : 0, c = (b.oben - b.unten) / 2; let ruhe, zeig = f;
        if (f.schliff) {
          // Auf dem Samtkissen. Lose Steine stehen etwas grösser im Fach, sonst sähe man die Facetten nicht.
          dinge.push({ netz: F.kissen(), art: 'ding', M: Q.lage([0, 0, 0, 1], o) }); const ring = f.fassung && f.fassung.art === 'ring', gs = f.schliff.s, s = f.fassung ? gs : klemm(gs * 1.6, 8, 12.5);
          if (s !== gs) zeig = Object.assign({}, f, { schliff: Object.assign({}, f.schliff, { s: gs + (s - gs) * (1 - a) }) }); if (a > 0 && a < 1 && s !== gs) zeig.schliff.s = a > 0.5 ? gs : s;
          const q = D.schmuck.haltung(f, ring ? 1.3 : 0.95), h = ring ? 23 : 12 + s * 0.45; ruhe = { q, o: V.plus([o[0], o[1] + h, o[2] + (ring ? 5 : 3)], drehV(q, [0, c, 0])) };
        } else {
          // Leicht nach vorn gekippt, damit man die Oberseite sieht
          const h = D.muschel(f.art, f.farbe).halb, neig = D.LAGE_SCHAU[f.art] || (D.STOFF[f.art] ? [0.62, 0.25] : [0.3, 0.25]), y = Math.abs(Math.cos(neig[0])) * h[1] + Math.abs(Math.sin(neig[0])) * h[2];
          ruhe = { o: [o[0], o[1] + y + 0.3, o[2]], q: Q.mal(Q.achse([1, 0, 0], neig[0]), Q.achse([0, 1, 0], neig[1])) };
        }
        const vor = Q.mal(this.dreh, f.schliff ? D.schmuck.haltung(f, 0.8) : Q.mal(Q.achse([1, 0, 0], 0.95), Q.achse([0, 1, 0], (D.LAGE_SCHAU[f.art] || [0, 0.15])[1] * 0.8))), q = Q.misch(ruhe.q, vor, a), p = V.misch(ruhe.o, k.vor, a);
        dinge.push(...D.schmuck.zeige(zeig, q, V.minus(p, drehV(q, [0, f.schliff ? c : 0, 0])), 1, { schein: this.zeigt === i && !da ? 0.6 : 0 }));
      });
      const L = [-m.B * 0.16 - 50, m.H * 0.75 + 95, 330], hell = 1.35 + 0.25 * n;
      return {
        auge: k.auge, ziel: V.plus(k.auge, k.f), fov: k.fov, fokus: k.ab * (1 - n) + this.nahAb * n, blende: 1.6 * (1 - n) + 0.028 * this.nahAb * n, zeit: this.zeit, mehr: n > 0.5 ? 4 : 2,
        lampe: V.misch(L, V.plus(V.plus(k.vor, k.rechts, -150), k.oben, 190), n), lampeZiel: V.misch([0, m.H * 0.42, -14], k.vor, n), lampeFarbe: [3.1 * hell, 2.6 * hell, 2.0 * hell], strahl: 0.45 + 0.5 * n, radius: Math.max(m.B, m.H) * 0.62 + 20, fenster: 0.5,
        block: false, tisch: false, dinge, dunkel: 0
      };
    }
  }
  D.Vitrine = Vitrine;
})(globalThis.Digle = globalThis.Digle || {});
