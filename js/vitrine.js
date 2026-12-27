/* Digle – die Vitrine: je Art ein Fach mit dem besten Stück. Antippen holt es heran,
   Ziehen dreht es. Alle Kratzer sind die echten aus dem Block. */
(function (D) {
  'use strict';
  const { V3: V, Quat: Q } = D, klemm = (x, a, b) => Math.min(b, Math.max(a, x));
  const sanft = (t) => { const u = klemm(t, 0, 1); return u * u * (3 - 2 * u); };

  class Vitrine {
    constructor(bild, sagt) { this.bild = bild; this.sagt = sagt; this.zeit = 0; this.art = null; this.stueck = 0; this.nah = 0; this.dreh = [0, 0, 0, 1]; this.schwung = [0, 0]; this.zeiger = [0, 0]; this.bewegt = 0; }
    oeffne(art, id) {
      this.listen = D.ARTLISTE.map((a) => D.Stand.beste(a)); this.zeit = 0; this.nah = 0; this.art = null; this.bewegt = 0;
      if (art) { this.waehle(D.ARTLISTE.indexOf(art), id); this.nah = 1; }
    }
    waehle(i, id) {
      if (i < 0 || !this.listen[i].length) return;
      this.art = i; this.stueck = Math.max(0, id ? this.listen[i].findIndex((f) => f.id === id) : 0);
      this.dreh = Q.achse([1, 0, 0], 0.35); this.schwung = [0.5, 0]; this.bewegt = 0; this.sagt('stueck', this.fund());
    }
    blaettere(d) { const n = this.listen[this.art].length; this.stueck = (this.stueck + d + n) % n; this.dreh = Q.achse([1, 0, 0], 0.35); this.schwung = [2.2 * d, 0]; this.bewegt = 0; this.sagt('stueck', this.fund()); }
    zurueck() { this.art = null; this.bewegt = 0; this.sagt('stueck', null); }
    fund() { return this.art === null ? null : this.listen[this.art][this.stueck]; }
    ziehe(dx, dy) { this.bewegt = 0; this.wende(dx * 5, dy * 5); this.schwung = [dx * 60, dy * 60]; }
    wende(a, b) { this.dreh = Q.norm(Q.mal(Q.mal(Q.achse([0, 1, 0], a), Q.achse([1, 0, 0], b)), this.dreh)); }

    schrank(w, h) { const s = w / h > 1.05; return D.formen.schrank(s ? 5 : 2, s ? 1 : 3); }
    // Welches Fach liegt unter dem Zeiger?
    fach(x, y) {
      if (!this.K || this.art !== null) return -1;
      const k = this.K, d = V.norm(V.plus(V.plus(k.f, k.rechts, x * k.t * k.seite), k.oben, y * k.t)), t = (-14 - k.auge[2]) / d[2], p = V.plus(k.auge, d, t), F = D.formen.FACH;
      return D.ARTLISTE.findIndex((_, i) => { const o = this.m.fach(i); return Math.abs(p[0] - o[0]) < F.b / 2 && p[1] > o[1] - 2 && p[1] < o[1] + F.h; });
    }
    schritt(dt, w, h) {
      this.zeit += dt; this.bewegt += dt; this.m = this.schrank(w, h);
      const ziel = this.art === null ? 0 : 1; if (Math.abs(ziel - this.nah) > 0.002) this.bewegt = 0;
      this.nah += (ziel - this.nah) * (1 - Math.exp(-dt * 7));
      if (this.art !== null) {
        const ab = Math.exp(-dt * 2.4); this.schwung = this.schwung.map((x) => x * ab);
        if (Math.abs(this.schwung[0]) + Math.abs(this.schwung[1]) > 0.02) { this.wende(this.schwung[0] * dt, this.schwung[1] * dt); this.bewegt = 0; }
      }
      const seite = w / h, fov = 0.5, t = Math.tan(fov / 2), hoch = this.m.H, breit = this.m.B, luft = seite > 1.05 ? 1.32 : 1.45;
      const ab = Math.max((hoch + 24) * luft / (2 * t), (breit + 26) * 1.08 / (2 * t * seite)), s = Math.min(1, seite * 1.2);
      const mitte = [0, hoch / 2 - (seite > 1.05 ? 5 : 8), -14], schau = V.norm([0, 0.16, 1]), n = sanft(this.nah);
      const auge = V.plus(mitte, schau, ab), f = V.mal(schau, -1), rechts = [1, 0, 0], oben = V.kreuz(rechts, f);
      this.K = { auge, f, rechts, oben, fov, t, seite, ab, n, vor: V.plus(V.plus(auge, f, 112 / s), oben, 7 / s) };
    }
    szene() {
      const k = this.K, m = this.m, dinge = [{ netz: m, art: 'quer', M: D.M4.eins() }], n = k.n;
      D.ARTLISTE.forEach((art, i) => {
        const l = this.listen[i]; if (!l.length) return;
        const da = this.art === i, f = l[da ? this.stueck : 0], mu = D.muschel(art, f.farbe), o = m.fach(i), h = mu.halb;
        // Leicht nach vorn gekippt, damit man die Oberseite sieht
        const neig = art === 'kamm' || art === 'herz' || art === 'kauri' ? 0.85 : 0.3, y = Math.abs(Math.cos(neig)) * h[1] + Math.abs(Math.sin(neig)) * h[2];
        const ruhe = { o: [o[0], o[1] + y + 0.3, o[2]], q: Q.mal(Q.achse([1, 0, 0], neig), Q.achse([0, 1, 0], art === 'turm' ? 1.15 : 0.25)) };
        const a = da ? n : 0, vor = Q.mal(this.dreh, Q.mal(Q.achse([1, 0, 0], 0.95), Q.achse([0, 1, 0], art === 'turm' ? 0.9 : 0.15)));
        dinge.push({ netz: mu, art: 'muschel', M: Q.lage(Q.misch(ruhe.q, vor, a), V.misch(ruhe.o, k.vor, a), 1), schaeden: f.schaeden, glanz: D.GLANZ[art], film: 0, schein: this.zeigt === i ? 0.6 : 0 });
      });
      const L = [-m.B * 0.22 - 60, m.H + 130, 250];
      return {
        auge: k.auge, ziel: V.plus(k.auge, k.f), fov: k.fov, fokus: k.ab * (1 - n) + 112 / Math.min(1, k.seite * 1.2) * n, blende: 1.6 + 1.7 * n, zeit: this.zeit,
        lampe: V.misch(L, V.plus(V.plus(k.vor, k.rechts, -150), k.oben, 190), n), lampeZiel: V.misch([0, m.H * 0.42, -14], k.vor, n), lampeFarbe: [3.1, 2.6, 2.0], radius: Math.max(m.B, m.H) * 0.62 + 20, fenster: 0.5,
        block: false, tisch: false, dinge, dunkel: 0
      };
    }
  }
  D.Vitrine = Vitrine;
})(globalThis.Digle = globalThis.Digle || {});
