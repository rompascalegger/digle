/* Digle – Tisch und Berg: Kamera, Licht, Werkzeuge, Splitter, Staub, Bergen.
   Verbindet Block (Regeln), Bild und Ton. Meldet Ereignisse über this.sagt(name, daten). */
(function (D) {
  'use strict';
  const { V3: V, M4: M, WERTE } = D;
  const klemm = (x, a, b) => Math.min(b, Math.max(a, x)), z = Math.random;
  const sanft = (t) => { const u = klemm(t, 0, 1); return u * u * (3 - 2 * u); };

  // ---------- Quaternionen (x, y, z, w) ----------
  const Q = {
    achse: (a, w) => { const s = Math.sin(w / 2); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(w / 2)]; },
    mal: (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]],
    norm: (q) => { const l = Math.hypot(...q) || 1; return q.map((x) => x / l); },
    // aus drei Achsen (Spalten der Drehmatrix)
    achsen(x, y, w) {
      const t = x[0] + y[1] + w[2]; let q;
      if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(y[2] - w[1]) / s, (w[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
      else if (x[0] > y[1] && x[0] > w[2]) { const s = Math.sqrt(1 + x[0] - y[1] - w[2]) * 2; q = [s / 4, (y[0] + x[1]) / s, (w[0] + x[2]) / s, (y[2] - w[1]) / s]; }
      else if (y[1] > w[2]) { const s = Math.sqrt(1 + y[1] - x[0] - w[2]) * 2; q = [(y[0] + x[1]) / s, s / 4, (w[1] + y[2]) / s, (w[0] - x[2]) / s]; }
      else { const s = Math.sqrt(1 + w[2] - x[0] - y[1]) * 2; q = [(w[0] + x[2]) / s, (w[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]; }
      return Q.norm(q);
    },
    misch(a, b, t) { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1; return Q.norm(a.map((x, i) => x + (b[i] * s - x) * t)); },
    lage(q, o, s) {
      const [x, y, u, w] = q;
      return M.lage([1 - 2 * (y * y + u * u), 2 * (x * y + u * w), 2 * (x * u - y * w)], [2 * (x * y - u * w), 1 - 2 * (x * x + u * u), 2 * (y * u + x * w)], [2 * (x * u + y * w), 2 * (y * u - x * w), 1 - 2 * (x * x + y * y)], o, s);
    }
  };

  // Hier liegen die Werkzeuge, wenn man sie nicht braucht: [x-, y-, z-Achse, Ort, Länge entlang]
  const ABLAGE = {
    meissel: { y: V.norm([0.12, 0, -1]), hoch: 6.8, o: [85, 6.8, 44], von: 0, bis: 86, längs: 'y' },
    hammer: { x: V.norm([0.1, 0, 1]), hoch: 8.4, o: [101, 8.4, -44], von: -10, bis: 140, längs: 'x' },
    pickel: { x: V.norm([0.17, 0, 1]), hoch: 7.2, o: [124, 7.2, -40], von: -10, bis: 142, längs: 'x' },
    pinsel: { y: V.norm([-0.1, 0, 1]), hoch: 4.6, o: [-88, 4.7, -42], von: 0, bis: 133, längs: 'y' },
    schaber: { y: V.norm([1, 0, 0.05]), hoch: 5.9, o: [-66, 5.9, -92], von: 0, bis: 122, längs: 'y' },
    nadel: { y: V.norm([1, 0, -0.06]), hoch: 4.3, o: [-58, 4.3, -106], von: 0, bis: 112, längs: 'y' },
    balg: { y: V.norm([-0.5, 0, -1]), hoch: 18.5, o: [-78, 18.5, -62], von: 0, bis: 98, längs: 'y' }
  };
  // Draussen liegen die Werkzeuge auf unebenem Boden: Ort des Anfangs [x, z] und Richtung in der Ebene. Die Höhe folgt dem Gelände.
  const DRAUSSEN = {
    meissel: { w: [76, 50], r: [0.2, 1], hoch: 6.4, von: 0, bis: 86, längs: 'y' }, hammer: { w: [97, 44], r: [0.26, 1], hoch: 8, von: -10, bis: 140, längs: 'x' },
    pickel: { w: [122, 34], r: [0.3, 1], hoch: 7, von: -10, bis: 142, längs: 'x' },
    pinsel: { w: [-86, 46], r: [-0.18, 1], hoch: 4.3, von: 0, bis: 133, längs: 'y' }, nadel: { w: [-104, 40], r: [-0.26, 1], hoch: 4, von: 0, bis: 112, längs: 'y' },
    balg: { w: [186, 62], r: [0.16, 1], hoch: 18, von: 0, bis: 98, längs: 'y' },
    schaufel: { w: [80, 48], r: [0.2, 1], hoch: 6, von: 0, bis: 132, längs: 'y' }, stab: { w: [106, 36], r: [0.28, 1], hoch: 4.6, von: 0, bis: 124, längs: 'y' },
    harke: { w: [-82, 50], r: [-0.16, 1], hoch: 6, von: 0, bis: 124, längs: 'y' }, kelle: { w: [-106, 40], r: [-0.26, 1], hoch: 5, von: 0, bis: 111, längs: 'y' }
  };
  // Am Strand liegen links schon Harke und Kelle
  const DRAUSSEN_STRAND = { pinsel: { w: [132, 24], r: [0.34, 1], hoch: 4.3, von: 0, bis: 133, längs: 'y' } };
  function hingelegt(H, was, eigen) {
    const l = {};
    for (const n of was) {
      const a = (eigen && eigen[n]) || DRAUSSEN[n], k = Math.hypot(...a.r), P = (s) => { const x = a.w[0] + a.r[0] / k * s, q = a.w[1] + a.r[1] / k * s; return [x, H(x, q) + a.hoch, q]; };
      const v = P(a.von), b = P(a.bis), y = V.norm(V.minus(b, v)); let hoch = 0;
      for (let s = a.von; s <= a.bis; s += 4) { const p = P(s); hoch = Math.max(hoch, p[1] - v[1] - (b[1] - v[1]) * (s - a.von) / (a.bis - a.von)); }
      l[n] = { [a.längs]: y, o: V.plus([v[0], v[1] + hoch * 0.8, v[2]], y, -a.von), von: a.von, bis: a.bis, längs: a.längs };
    }
    return l;
  }
  const REIHE = [[-43, 74], [0, 78], [43, 74]];
  const GLANZ = { kamm: 0.46, herz: 0.5, turban: 0.36, turm: 0.42, kauri: 0.16 };
  for (const a in D.STOFF) GLANZ[a] = D.STOFF[a].glanz;
  Object.assign(GLANZ, D.GLANZ_MEER);
  // Vitrine: Neigung und Drehung, in der man am meisten sieht
  const LAGE_SCHAU = { kamm: [0.85, 0.25], herz: [0.85, 0.25], kauri: [0.85, 0.25], turm: [0.3, 1.15] };
  /* Was Tisch, Strand und Berg unterscheidet: Blick, Licht und wo die Werkzeuge liegen. weit = Abstand der Lichtquelle */
  const ORTE = {
    tisch: { kam: { az: 0.3, el: 0.86, zoom: 1, ziel: [0, 15, 6] }, el: 0.36, az: 1e9, ablage: ABLAGE, weit: 300, licht: [2.85, 2.12, 1.36], fenster: 0.27, radius: 152 },
    berg: { kam: { az: 0.34, el: 0.68, zoom: 1, ziel: [0, 15, 2] }, el: 0.24, az: 1.05, liegt: ['meissel', 'hammer', 'pickel', 'pinsel', 'nadel', 'balg'], weit: 900, licht: [2.75, 2.2, 1.5], fenster: 0.26, radius: 190 },
    strand: { kam: { az: 0.3, el: 0.72, zoom: 1, ziel: [0, 28, 0] }, el: 0.3, az: 0.95, liegt: ['schaufel', 'stab', 'harke', 'kelle', 'pinsel', 'balg'], eigen: DRAUSSEN_STRAND, weit: 900, licht: [2.75, 2.35, 1.75], fenster: 0.26, radius: 190 }
  };
  const SCHLAEGT = { meissel: true, pickel: true, schaufel: true };     // Werkzeuge, mit denen man ausholt
  // Werkzeuge je Ort, in der Reihenfolge der Leiste
  const WERKZEUGE = { tisch: ['meissel', 'pickel', 'hammer', 'schaber', 'nadel', 'balg', 'pinsel', 'hand'], berg: ['meissel', 'pickel', 'hammer', 'nadel', 'balg', 'pinsel', 'hand'], strand: ['schaufel', 'stab', 'harke', 'kelle', 'balg', 'pinsel', 'hand'] };
  const SPLITTER = 620, WOLKEN = 150, FUNKEN = 220;
  const ZAEHL_AB = 0.75, ZAEHL = 0.95;                  // Enthüllung: ab wann und wie lange der Zustand hochzählt

  class Spiel {
    constructor(bild, ton, sagt) {
      this.bild = bild; this.ton = ton; this.sagt = sagt; this.block = null; this.netzer = null;
      this.wahl = 'meissel'; this.winkel = 1.0; this.fest = null;                      // fest: feste Kraft statt Ausholen
      this.kam = { az: 0.3, el: 0.86, zoom: 1, ziel: [0, 15, 6] }; this.sollKam = Object.assign({}, this.kam);
      this.lampe = { az: -1.15, el: 0.5 }; this.sollLampe = Object.assign({}, this.lampe);
      this.zeiger = { x: 0.1, y: 0.05, da: false }; this.treffer = null; this.spitze = [30, 45, 20]; this.nor = [0, 1, 0]; this.tempo = [0, 0, 0];
      this.splitter = []; this.wolken = []; this.brocken = []; this.welle = null; this.beben = 0; this.zeit = 0;
      this.sD = new Float32Array(SPLITTER * 8); this.wD = new Float32Array((WOLKEN + 1) * 8); this.fD = new Float32Array(FUNKEN * 8); this.funken = []; this.glimmern = []; this.puls = 0;
      this.hub = 0.12; this.laden = null; this.hieb = null; this.tippt = null; this.fuehrt = false; this.balgt = null; this.stiel = null; this.zug = null; this.zeigt = null; this.ansicht = 'graben';
      this.ort = ORTE.tisch; this.fokus = 300; this.ruhig = 0; this.bewegt = 0; this.pinselUhr = 0;
    }

    // ---------- Block ----------
    beginne(auftrag, alt) {
      if (this.netzer) this.netzer.ende();
      const vorher = this.ort; this.auftrag = auftrag; this.berg = auftrag.art === 'berg'; this.strand = auftrag.art === 'strand'; this.welt = this.berg ? 'berg' : this.strand ? 'strand' : 'tisch'; this.ort = ORTE[this.welt];
      this.hang = this.berg ? D.berg.hang(D.berg.variante(auftrag.saat)) : this.strand ? D.strand.kueste(auftrag.bucht, D.strand.variante(auftrag.saat)) : null; if (this.hang) this.ort.ablage = hingelegt(this.hang.schnell, this.ort.liegt, this.ort.eigen);
      this.block = new D.Block(auftrag.saat, auftrag.inhalt, alt ? alt.raster : null, auftrag.floez, this.strand ? this.hang : null); this.waage = this.block.erz(); this.wiegt = 0;
      this.zaehler = alt ? alt.zaehler : { schlaege: 0, zeit: 0, klopf: 0 };
      this.bild.blockLeer(); this.bild.volumenNeu(this.block.dichte);
      // Bis das Netz des Blocks da ist, bleibt es dunkel. Sonst lägen die Funde auf langsamen Geräten kurz offen da.
      this.blockDa = false; this.dunkel = 1;
      this.netzer = new D.Netzer(this.block, (n) => { this.bild.blockNetze(n); this.blockDa = true; this.wach(); }); this.netzer.alles();
      this.splitter.length = 0; this.wolken.length = 0; for (const b of this.brocken) b.teile.forEach((t) => this.bild.teilWeg(t)); this.brocken.length = 0; this.funken.length = this.glimmern.length = 0;
      for (const f of this.block.funde) { f.entdeckt = f.frei > 0.012; f.locker = f.frei >= WERTE.bergenSicher; }
      this.laden = this.hieb = this.tippt = this.balgt = this.zug = this.zeigt = this.welle = null; this.fuehrt = false; this.ansicht = 'graben'; this.fertigGemeldet = false;
      let platz = 0; for (const f of this.block.funde) if (f.geborgen) { f.platz = platz++; f.ruht = true; f.film = 0; }
      this.platz = platz; this.sollKam = Object.assign({}, this.ort.kam); if (vorher !== this.ort) this.kam = Object.assign({}, this.ort.kam);
      if (platz === 3) this.abschluss();
    }
    werkzeuge() { return WERKZEUGE[this.welt || 'tisch']; }
    offen() { return this.block ? this.block.funde.filter((f) => !f.geborgen) : []; }
    sichern() { return { auftrag: this.auftrag, zaehler: this.zaehler, raster: this.block.sichern() }; }
    wach() { this.bewegt = 0; }
    nimm(w) { if (this.wahl === w) return; this.lass(true); this.wahl = w; this.stiel = null; this.wach(); this.sagt('werkzeug', w); }

    // ---------- Blick ----------
    kamera(w, h) {
      const k = this.kam, seite = w / h, fov = 0.52;
      const breite = this.ansicht === 'ergebnis' ? 150 : 172, tief = this.ansicht === 'ergebnis' ? 105 : 142;
      const t = Math.tan(fov / 2), ab = Math.max(tief / (2 * t), breite / (2 * t * seite)) / k.zoom / (1 + 0.05 * this.puls);
      const r = [Math.sin(k.az) * Math.cos(k.el), Math.sin(k.el), Math.cos(k.az) * Math.cos(k.el)];
      const s = this.beben, b = s > 0.01 ? [(z() - 0.5) * s, (z() - 0.5) * s, (z() - 0.5) * s] : [0, 0, 0];
      const auge = V.plus(V.plus(k.ziel, r, ab), b), f = V.mal(r, -1), rechts = V.norm(V.kreuz(f, [0, 1, 0]));
      return { auge, ziel: V.plus(auge, f), f, rechts, oben: V.kreuz(rechts, f), fov, t, seite, ab };
    }
    strahl(x, y) { const k = this.K; return V.norm(V.plus(V.plus(k.f, k.rechts, x * k.t * k.seite), k.oben, y * k.t)); }
    lampenOrt() { const a = this.kam.az + this.lampe.az, e = this.lampe.el; const w = this.ort.weit; return [Math.sin(a) * Math.cos(e) * w, 22 + Math.sin(e) * w, Math.cos(a) * Math.cos(e) * w]; }
    projiziere(p) { const m = this.bild.sicht; if (!m) return null; const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w]; }

    // ---------- Eingaben ----------
    zeige(x, y) { this.zeiger.x = x; this.zeiger.y = y; this.zeiger.da = true; this.wach(); }
    drehe(dx, dy) { const k = this.sollKam; k.az = klemm(k.az - dx * 2.6, -this.ort.az, this.ort.az); k.el = klemm(k.el + dy * 1.7, this.ort.el, 1.42); this.wach(); }
    zoome(f) { this.sollKam.zoom = klemm(this.sollKam.zoom * f, 0.75, 2.6); this.wach(); }
    neige(d) { this.winkel = klemm(this.winkel + d, 0.42, Math.PI / 2); this.wach(); this.sagt('winkel', this.winkel); }
    leuchte(az, el) { this.sollLampe = { az, el: klemm(el, 0.1, 1.4) }; this.wach(); }
    // Liegendes Werkzeug unter dem Zeiger?
    liegend() {
      if (!this.K || this.ansicht !== 'graben') return null;
      const o = this.K.auge, d = this.strahl(this.zeiger.x, this.zeiger.y); if (d[1] >= 0) return null;
      if (this.treffer && this.treffer.block) return null;
      for (const n in this.ort.ablage) {
        if (n === this.wahl || (n === 'hammer' && this.wahl === 'meissel')) continue;
        const a = this.ort.ablage[n];
        for (let l = a.von; l <= a.bis; l += 6) { const p = V.minus(V.plus(a.o, a[a.längs], l), o); if (V.lang(V.minus(p, V.mal(d, V.punkt(p, d)))) < 9) return n; }
      }
      return null;
    }
    // Druck auf die Fläche oder die Schlagtaste
    druecke() {
      this.ton.wecken(); this.wach();
      if (this.zeigt) { const q = this.zeigt; q.t = Math.max(q.t, q.stempel ? q.halt : ZAEHL_AB + ZAEHL); return; }
      if (this.ansicht !== 'graben' || !this.block) return;
      const l = this.liegend(); if (l) { this.nimm(l); return; }
      if (SCHLAEGT[this.wahl]) { if (this.fest !== null) this.schlage(Math.min(this.fest, this.wahl === 'pickel' ? Math.max(this.fest - 0.2, 0) : 1)); else this.laden = { t: 0 }; }
      else if (this.wahl === 'hammer' || this.wahl === 'stab') { if (!this.tippt) this.tippt = { t: 0, da: false }; }
      else if (this.wahl === 'balg') { if (this.balgt) this.balgt.los = false; else this.balgt = { t: 0, da: false, los: false }; }
      else if (WERTE.sanft[this.wahl]) this.fuehrt = true;
      else if (this.wahl === 'hand' && this.treffer && this.treffer.fund >= 0) this.zug = { f: this.block.funde[this.treffer.fund], t: 0, knarr: 0 };
    }
    lass(abbruch) {
      if (this.laden) { const a = this.kraft(); this.laden = null; if (!abbruch) this.schlage(a); }
      this.fuehrt = false; if (this.balgt) this.balgt.los = true; this.zug = null; this.wach();
    }
    kraft() { return this.laden ? klemm((this.laden.t - 0.13) / (WERTE.ausholen - 0.13), 0, 1) : 0; }
    schlage(kraft) {
      if (this.hieb && !this.hieb.da) return;
      this.hieb = { t: 0, da: false, kraft, von: Math.max(this.hub, 0.12 + kraft * 0.4) };
    }

    // ---------- Meissel ----------
    richtungen(n) {
      // Rechtshändig: Das Werkzeug lehnt nach rechts und lässt die Stelle frei.
      const k = this.K, w = V.plus(V.mal(k.rechts, -0.86), V.kreuz([0, 1, 0], k.rechts), 0.5), vor = V.minus(w, V.mal(n, V.punkt(w, n)));
      const t = V.lang(vor) > 0.12 ? V.norm(vor) : V.norm(V.minus(k.oben, V.mal(n, V.punkt(k.oben, n))));
      // Stösst der Schaft an eine Wand, richtet er sich auf, bis er frei steht.
      let r; for (let a = this.winkel; ; a += 0.09) {
        r = V.norm(V.minus(V.mal(t, Math.cos(a)), V.mal(n, Math.sin(a)))); if (a > 1.95) break;
        let frei = true; for (let l = 15; l < 86 && frei; l += 7) frei = !this.block.fest(this.spitze[0] - r[0] * l, this.spitze[1] - r[1] * l - 4.5, this.spitze[2] - r[2] * l);
        if (frei) break;
      }
      return { t, r };
    }
    treffe(kraft) {
      const h = this.treffer, b = this.block;
      if (!h || !h.block) { this.ton.schlag(kraft * 0.3, 0, false); return; }
      const r = this.achse, hacke = this.wahl === 'pickel', e = b.schlag(h.p, h.n, r, kraft, hacke ? null : V.norm(V.kreuz(this.richt.t, V.mal(r, -1))), this.wahl);
      this.zaehler.schlaege++; this.geaendert(e.kasten);
      const dz = e.treffer.reduce((s, t) => s + t.dz, 0);
      if (this.strand) this.ton.schaufeln(kraft, e.dumpf, h.fund >= 0); else this.ton.schlag(kraft, e.dumpf, h.fund >= 0, hacke); this.beben = (0.5 + kraft * 1.5) * (hacke ? 1.35 : this.strand ? 0.35 : 1);
      // Stahl auf hartem Fels schlägt Funken
      if (this.berg && kraft > 0.45 && e.erzTeil < 0.5) for (let i = 0; i < 2 + kraft * 9; i++) { const v = 90 + z() * 260; this.funke(h.p.slice(), V.plus(V.mal(V.norm([z() - 0.5, z() * 0.8, z() - 0.5]), v), h.n, 60), 0.35 + z() * 0.6, 0.12 + z() * 0.22); }
      this.welle = { p: h.p, t: 0, staerke: 0.3 + 0.3 * kraft, dumpf: e.dumpf, schaden: Math.min(1, dz * 9) };
      if (this.strand) this.spritze(h.p, V.norm(V.plus(V.plus(h.n, r, -0.5), [0, 0.5, 0])), 40 + Math.round(kraft * 90), 300 + kraft * 330, 0.36, e.erzTeil);
      else this.spritze(h.p, h.n, 6 + Math.round(kraft * (hacke ? 46 : 32)), 260 + kraft * 420, 0.55 + kraft * (hacke ? 0.85 : 0.6), e.erzTeil);
      for (let i = 0; i < 3 + kraft * 7; i++) this.wolke(h.p, h.n, 5 + kraft * 7, 0.24 + kraft * 0.2);
      for (const s of this.splitter) if (s.ruht && Math.hypot(s.p[0] - h.p[0], s.p[1] - h.p[1], s.p[2] - h.p[2]) < 14 + kraft * 12) { s.ruht = false; s.v = [(z() - 0.5) * 160, 90 + z() * 260 * kraft, (z() - 0.5) * 160]; }
      this.lose(e.brocken);
      if (e.treffer.length) {
        const frei = e.treffer.some((t) => b.funde[t.nr].frei > 0.06);
        this.ton.knacken(dz, !frei); this.sagt('schaden', { treffer: e.treffer, verdeckt: !frei });
      }
      this.sagt('geaendert');
    }
    geaendert(k) {
      if (!k) return; const b = this.block; if (this.berg && !this.wiegt) this.wiegt = 0.12;
      this.bild.volumenNeu(b.dichte, k); this.netzer.kasten(k);
      for (const f of b.funde) if (!f.geborgen && b.beruehrt(f, k)) {
        f.frei = b.messeFrei(f);
        if (!f.entdeckt && f.frei > 0.012) { f.entdeckt = true; this.glimmer(f, 26); this.puls = 1; this.ton.entdeckt(); this.sagt('entdeckt', f); }
        if (!f.locker && f.frei >= WERTE.bergenSicher) { f.locker = true; this.glimmer(f, 12); this.ton.locker(); }
      }
    }
    // Lichtband über den Fund und Funken an den freien Stellen
    glimmer(f, zahl) {
      this.glimmern.push({ f, t: 0 }); const t = f.tast, frei = [];
      for (let i = 0; i < t.length; i += 5) if (this.block.probe(t[i], t[i + 1], t[i + 2]) < 100) frei.push(i);
      for (let i = 0; i < zahl && frei.length; i++) { const k = frei[Math.floor(z() * frei.length)]; this.funke([t[k], t[k + 1] + 0.5, t[k + 2]], [(z() - 0.5) * 34, 22 + z() * 46, (z() - 0.5) * 34], 1.1 + z() * 2.2, 0.7 + z() * 1.1); }
    }
    funke(p, v, r, l) { if (this.funken.length >= FUNKEN) this.funken.shift(); this.funken.push({ p, v, r, l, t: -z() * 0.25, d: z() * 1.57 }); }
    klopfe() {
      const h = this.treffer; if (!h || !h.block) { this.ton.klopf(0, false); return; }
      const e = this.block.naehe(h.p); this.zaehler.klopf++;
      this.ton.klopf(e.dumpf, h.fund >= 0); this.welle = { p: h.p, t: 0, staerke: 1, dumpf: 0.35 + e.dumpf, schaden: 0 };
      for (const s of this.splitter) if (s.ruht && s.p[1] > 2 && Math.hypot(s.p[0] - h.p[0], s.p[2] - h.p[2]) < 22) { s.ruht = false; s.v = [0, 70 + z() * 60, 0]; }
      this.wolke(h.p, h.n, 3, 0.1);
    }

    // Stoss aus dem Blasebalg: fegt Staub, Loses und liegende Splitter weg
    puste() {
      this.ton.puste(); const h = this.treffer; if (!h) return; const k = this.K, p = h.p, b = this.block, e = h.block ? b.blase(p) : null;
      const weg = (q) => { const d = V.minus(q, p), l = Math.hypot(d[0], d[2]) || 1; return V.norm([d[0] / l - k.rechts[0] * 0.7, 0.35, d[2] / l - k.rechts[2] * 0.7]); };
      if (e) { this.geaendert(D.vereint(e.kasten, this.loese())); this.sagt('geaendert'); }
      for (const s of this.splitter) { const l = Math.hypot(s.p[0] - p[0], s.p[1] - p[1], s.p[2] - p[2]); if (l < 34) { s.ruht = false; s.v = V.mal(weg(s.p), (560 - l * 11) * (0.6 + z() * 0.7)); s.v[1] += 60 + z() * 120; } }
      for (const w of this.wolken) if (Math.hypot(w.p[0] - p[0], w.p[2] - p[2]) < 40) w.v = V.plus(w.v, weg(w.p), 190);
      for (let i = 0; i < 4 + Math.min(12, (e ? e.staub : 0) / 14); i++) { const w = z() * 6.283, l = 4 + z() * 13, q = [p[0] + Math.cos(w) * l, p[1] + 1, p[2] + Math.sin(w) * l]; this.wolke(q, [0, 0.4, 0], 6, e && e.staub > 8 ? 0.26 : 0.07); if (this.wolken.length) { const n = this.wolken[this.wolken.length - 1]; n.v = V.plus(n.v, weg(q), 150 + z() * 90); } }
    }
    // Was nirgends mehr hält, fällt. Liefert den geänderten Bereich.
    loese() { const r = this.block.loesen(); if (r.kasten) this.lose(r.brocken); return r.kasten; }

    // ---------- Splitter, Staub, Brocken ----------
    erzAn(p) { const h = this.block.hart, i = h ? this.block.zelle(p) : -1; return i >= 0 && h[i] < 100 ? 1 : 0; }
    // erz: Anteil der Splitter, die aus dem Flöz stammen
    spritze(p, n, zahl, v, gr, erz) {
      for (let i = 0; i < zahl; i++) {
        if (this.splitter.length >= SPLITTER) { const k = this.splitter.findIndex((s) => s.ruht); this.splitter.splice(k < 0 ? 0 : k, 1); }
        const r = V.norm([n[0] * 0.9 + (z() - 0.5) * 1.7, n[1] * 0.9 + z() * 0.7, n[2] * 0.9 + (z() - 0.5) * 1.7]), q = Q.norm([z() - 0.5, z() - 0.5, z() - 0.5, z() - 0.5]);
        this.splitter.push({ p: V.plus(p, r, 1.5 + z() * 3), v: V.mal(r, v * (0.25 + z() * 0.9)), q, a: V.norm([z() - 0.5, z() - 0.5, z() - 0.5]), w: (z() - 0.5) * 40, s: gr * (0.35 + z() * z() * 1.9) * (gr > 0.75 && z() < 0.12 ? 1.9 : 1), ruht: false, erz: z() < (erz || 0) });
      }
    }
    wolke(p, n, r, dicht) {
      if (this.wolken.length >= WOLKEN) this.wolken.shift();
      this.wolken.push({ p: V.plus(p, [(z() - 0.5) * r, (z() - 0.2) * r * 0.6, (z() - 0.5) * r]), v: [n[0] * 30 + (z() - 0.5) * 46, 14 + n[1] * 26 + z() * 20, n[2] * 30 + (z() - 0.5) * 46], r: r * (0.5 + z() * 0.6), a: dicht * (0.6 + z() * 0.6), d: z() * 6.28, k: z() * 9, t: 0, l: 0.7 + z() * 1.1 });
    }
    lose(liste) {
      for (const b of liste) {
        if (!b.raster || this.strand) { this.spritze(b.mitte, [0, 1, 0], Math.min(6, 1 + b.zellen / 12), 90, 0.8, b.erzTeil); continue; }
        const teile = D.brockenNetz(b.raster).map((n) => this.bild.teil(null, n)), aussen = V.norm([b.mitte[0] + (z() - 0.5) * 10, 0, b.mitte[2] + (z() - 0.5) * 10]);
        this.brocken.push({ teile, versatz: b.versatz, erzTeil: b.erzTeil, hoch: b.raster.ny / 2, zellen: b.zellen, r: Math.max(1.5, Math.min(...b.mass) / 2), p: b.mitte.slice(), q: [0, 0, 0, 1], v: [aussen[0] * 130, 90, aussen[2] * 130], a: V.norm([aussen[2], 0, -aussen[0]]), w: 2 + z() * 3, t: 0, ruht: false, laerm: 0 });
        this.ton.rieseln(8);
      }
    }
    zerfalle(b) {
      for (let i = 0; i < 4; i++) this.wolke(b.p, [0, 1, 0], 9, 0.3);
      this.spritze(b.p, [0, 1, 0], Math.min(38, 5 + b.zellen / 70), 210, 1.15, b.erzTeil); this.ton.poltern(0.8);
      b.teile.forEach((t) => this.bild.teilWeg(t)); this.brocken.splice(this.brocken.indexOf(b), 1);
    }
    // Höhe des Bodens. Im Raster selbst liegt der Fels, darunter ist 0.
    boden(x, z) { return this.hang && !(Math.abs(x) < 60 && Math.abs(z) < 45) ? this.hang.schnell(x, z) : 0; }
    // Trifft etwas auf den Hang, prallt es an Wänden ab und rutscht über steile Stellen weiter. true = bleibt liegen
    aufHang(s, n, hoch) {
      const b = this.boden(n[0], n[2]); if (b - n[1] > 7) { s.v[0] *= -0.3; s.v[2] *= -0.3; n[0] = s.p[0]; n[2] = s.p[2]; return false; }
      n[1] = b + hoch; const o = V.norm([this.boden(n[0] - 2, n[2]) - this.boden(n[0] + 2, n[2]), 4, this.boden(n[0], n[2] - 2) - this.boden(n[0], n[2] + 2)]);
      if (o[1] > 0.78) return true;
      const t = V.punkt(s.v, o); s.v = V.mal(V.plus(s.v, o, -1.1 * Math.min(0, t)), 0.8); s.w *= 0.8; return false;
    }
    physik(dt) {
      const b = this.block, g = 5200;
      for (const s of this.splitter) {
        if (s.ruht) continue; this.bewegt = 0;
        s.v[1] -= g * dt; const n = V.plus(s.p, s.v, dt); s.q = Q.norm(Q.mal(Q.achse(s.a, s.w * dt), s.q));
        const bo = this.boden(n[0], n[2]);
        if (n[1] < bo + s.s * 0.45) {
          if (this.hang && !this.aufHang(s, n, s.s * 0.45)) { s.p = n; continue; }
          n[1] = bo + s.s * 0.45; const l = Math.hypot(s.v[0], s.v[2]);
          if (s.v[1] < -500 && l > 60) { s.v = [s.v[0] * 0.45, -s.v[1] * 0.2, s.v[2] * 0.45]; s.w *= 0.5; } else { s.ruht = true; s.v = [0, 0, 0]; }
        } else if (n[1] < 42 && b.fest(n[0], n[1] - s.s * 0.3, n[2])) {
          const o = b.richtung(n, 2), t = V.punkt(s.v, o); s.v = V.mal(V.plus(s.v, o, -1.25 * Math.min(0, t)), 0.5); s.w *= 0.6;
          let k = 0; n[0] = s.p[0]; n[1] = s.p[1]; n[2] = s.p[2]; while (b.fest(n[0], n[1] - s.s * 0.3, n[2]) && k++ < 14) { n[0] += o[0] * 0.5; n[1] += 0.25 + o[1] * 0.4; n[2] += o[2] * 0.5; }
          if (V.lang(s.v) < 75 && o[1] > 0.35) { s.ruht = true; s.v = [0, 0, 0]; }
        }
        s.p = n;
      }
      // Ruhende Splitter prüfen, ob ihr Halt noch da ist
      for (let i = 0; i < 24 && this.splitter.length; i++) { const s = this.splitter[this.pruef = ((this.pruef || 0) + 1) % this.splitter.length]; if (s.ruht && s.p[1] > this.boden(s.p[0], s.p[2]) + s.s * 0.45 + 0.5 && s.p[1] > 1 && !b.fest(s.p[0], s.p[1] - s.s * 0.3 - 1.6, s.p[2])) s.ruht = false; }
      for (let i = this.splitter.length - 1; i >= 0; i--) if (Math.abs(this.splitter[i].p[0]) > 420 || Math.abs(this.splitter[i].p[2]) > 420 || this.splitter[i].p[1] < -170) this.splitter.splice(i, 1);
      for (let i = this.wolken.length - 1; i >= 0; i--) {
        const w = this.wolken[i]; w.t += dt; this.bewegt = 0; if (w.t > w.l) { this.wolken.splice(i, 1); continue; }
        const d = Math.exp(-2.6 * dt); w.v = [w.v[0] * d, w.v[1] * d - 9 * dt, w.v[2] * d]; w.p = V.plus(w.p, w.v, dt); w.r += dt * 11; w.d += dt * 0.3;
      }
      for (let i = this.funken.length - 1; i >= 0; i--) {
        const q = this.funken[i]; q.t += dt; this.bewegt = 0; if (q.t > q.l) { this.funken.splice(i, 1); continue; }
        if (q.t > 0) { const d = Math.exp(-1.7 * dt); q.v = [q.v[0] * d, q.v[1] * d - 14 * dt, q.v[2] * d]; q.p = V.plus(q.p, q.v, dt); }
      }
      for (let i = this.glimmern.length - 1; i >= 0; i--) { const q = this.glimmern[i]; q.t += dt; this.bewegt = 0; if (q.t > 0.9) this.glimmern.splice(i, 1); }
      this.puls *= Math.exp(-dt * 1.9);
      for (const c of this.brocken.slice()) {
        if (c.ruht) continue; this.bewegt = 0; c.t += dt; c.v[1] -= g * dt; const n = V.plus(c.p, c.v, dt); c.q = Q.norm(Q.mal(Q.achse(c.a, c.w * dt), c.q));
        if (n[1] < -170) { c.teile.forEach((t) => this.bild.teilWeg(t)); this.brocken.splice(this.brocken.indexOf(c), 1); this.ton.poltern(0.25); continue; }   // ins Tal gefallen
        const bo = this.boden(n[0], n[2]);
        if (n[1] < bo + c.r * 0.92) {
          if (this.hang && !this.aufHang(c, n, c.r * 0.92)) { c.p = n; if (c.t > 2.4) this.zerfalle(c); continue; }
          n[1] = bo + c.r * 0.92; if (-c.v[1] > 950 && c.zellen > 900) { c.p = n; this.zerfalle(c); continue; }
          if (-c.v[1] > 160) this.ton.poltern(Math.min(1, -c.v[1] / 900));
          c.v = [c.v[0] * 0.5, -c.v[1] * 0.18, c.v[2] * 0.5]; c.w *= 0.45; if (V.lang(c.v) < 45) c.ruht = true;
        } else if (n[1] < 48 && b.fest(n[0], n[1] - c.r * 0.7, n[2])) {
          const o = b.richtung(n, 3), aus = V.norm([n[0], 0, n[2]]); if (-c.v[1] > 200) this.ton.poltern(0.4);
          c.v = [c.v[0] * 0.7 + o[0] * 60 + aus[0] * 55, 85, c.v[2] * 0.7 + o[2] * 60 + aus[2] * 55]; n[1] = c.p[1] + 0.4; c.w *= 0.85;
          if (c.t > 1.6) { this.zerfalle(c); continue; }
        }
        c.p = n;
      }
      if (this.brocken.length > 14) this.zerfalle(this.brocken[0]);
    }

    // ---------- Bergen ----------
    birg(f) {
      const vorher = this.fundLage(f), r = this.block.bergen(f); this.zug = null; f.platz = this.platz++;
      this.geaendert(r.kasten); this.lose(r.brocken);
      if (r.treffer) { this.ton.knacken(r.treffer.dz, false); this.beben = 1.5; this.spritze(f.ort, [0, 1, 0], 14, 260, 0.6); }
      this.ton.geborgen(); for (let i = 0; i < 6; i++) this.wolke(f.ort, [0, 1, 0], 10, 0.25);
      f.film = 1; this.zeigt = { f, t: 0, halt: 4.6, gezaehlt: 0, stempel: false, glanz: 0, von: vorher.o, q: vorher.q, winkel: 0 };
      this.sagt('geborgen', { f, frei: r.frei, bruch: r.treffer });
    }
    fundLage(f) {
      const R = f.R, q = Q.achsen([R[0], R[1], R[2]], [R[3], R[4], R[5]], [R[6], R[7], R[8]]);
      if (this.zug && this.zug.f === f) {
        const a = klemm(f.frei / WERTE.bergenSicher, 0, 1), t = this.zug.t, los = Math.pow(a, 3), w = Math.sin(this.zeit * (a > 0.99 ? 13 : 46)) * (0.006 + 0.11 * los) * Math.min(1, t * 4);
        return { o: V.plus(f.ort, [0, los * t * 2.6, 0]), q: Q.mal(Q.achse(this.K.f, w), Q.mal(Q.achse(this.K.rechts, w * 0.6), q)) };
      }
      return { o: f.ort, q };
    }
    ablage(f) { const p = REIHE[f.platz], h = f.muschel.halb; return { o: [p[0], this.boden(p[0], p[1]) + h[1] + 0.2, p[1]], q: Q.achse([0, 1, 0], (f.platz - 1) * -0.18) }; }
    // Abstand beim Zeigen: Grosse Stücke rücken weiter weg, damit sie über der Karte Platz haben
    schauAb(f) { return 118 / Math.min(1, this.K.seite * 1.25) * Math.max(1, D.ARTEN[f.art].groesse / 27); }
    vorAuge(f) {
      const k = this.K, ab = this.schauAb(f), o = V.plus(V.plus(k.auge, k.f, ab), k.oben, ab * 0.08);
      return { o, q: Q.achsen(k.rechts, V.norm(V.plus(V.mal(k.f, -0.9), k.oben, 0.42)), V.norm(V.kreuz(k.rechts, V.norm(V.plus(V.mal(k.f, -0.9), k.oben, 0.42))))) };
    }
    abschluss() {
      this.ansicht = 'ergebnis'; this.sollKam = { az: 0, el: 0.92, zoom: 1, ziel: [0, this.boden(0, 84) + 2, this.K && this.K.seite < 0.8 ? 92 : 84] };
      if (!this.fertigGemeldet) { this.fertigGemeldet = true; this.sagt('fertig'); }
    }

    // ---------- Zeitschritt ----------
    // Hochzählen bis zum Zustand, dann der Schlusspunkt
    enthuelle(q, dt) {
      const p = klemm((q.t - ZAEHL_AB) / ZAEHL, 0, 1), wert = q.f.zustand * (1 - Math.pow(1 - p, 2.2));
      if (!q.stempel) {
        if (Math.floor(wert * 20) > Math.floor(q.gezaehlt * 20)) this.ton.zaehle(wert);
        q.gezaehlt = wert; this.sagt('zaehlt', wert);
        if (p >= 1) {
          q.stempel = true; const g = this.sagt('stempel', q.f) || {}, r = q.f.zustand >= 0.97 ? 3 : q.f.zustand >= 0.9 ? 2 : q.f.zustand >= 0.6 ? 1 : 0;
          q.fest = r >= 2 || g.neu ? 1 : r === 1 ? 0.35 : 0; this.ton.stempel(r, g.neu); this.beben = 0.6; this.glimmern.push({ f: q.f, t: 0 });
          const o = this.vorAuge(q.f).o, k = this.K;
          for (let i = 0; i < q.fest * (g.neu || r === 3 ? 90 : 55); i++) { const w = z() * 6.283, v = 20 + z() * 62; this.funke(o, V.plus(V.plus(V.mal(k.rechts, Math.cos(w) * v), k.oben, Math.sin(w) * v + 10), k.f, (z() - 0.7) * 18), 0.45 + z() * 0.95, 0.8 + z() * 1.4); }
        }
      }
      q.glanz += ((q.stempel && q.t < q.halt ? q.fest : 0) - q.glanz) * (1 - Math.exp(-dt * 5));
    }
    schritt(dt, w, h) {
      this.zeit += dt; if (this.dunkel > 0 && this.blockDa) { this.dunkel = Math.max(0, this.dunkel - dt / 0.5); this.bewegt = 0; } this.bewegt += dt;
      const f = 1 - Math.exp(-dt * 9), k = this.kam, s = this.sollKam, l = this.lampe;
      const wechsel = Math.abs(s.az - k.az) + Math.abs(s.el - k.el) + Math.abs(s.zoom - k.zoom) + V.lang(V.minus(s.ziel, k.ziel)) * 0.02 + Math.abs(this.sollLampe.az - l.az) + Math.abs(this.sollLampe.el - l.el);
      if (wechsel > 0.002) this.bewegt = 0;
      k.az += (s.az - k.az) * f; k.el += (s.el - k.el) * f; k.zoom += (s.zoom - k.zoom) * f; k.ziel = V.misch(k.ziel, s.ziel, f * 0.7);
      l.az += (this.sollLampe.az - l.az) * f; l.el += (this.sollLampe.el - l.el) * f;
      this.beben *= Math.exp(-dt * 16); this.K = this.kamera(w, h);
      if (!this.block) return;
      if (this.wiegt > 0 && (this.wiegt -= dt) <= 0) { this.wiegt = 0; this.waage = this.block.erz(); this.sagt('erz', this.waage); }
      this.physik(dt); if (this.welle) { this.welle.t += dt; this.bewegt = 0; if (this.welle.t > 1.6) this.welle = null; }

      // Zeiger auf Block oder Tisch
      const d = this.strahl(this.zeiger.x, this.zeiger.y); let t = this.ansicht === 'graben' && !this.zeigt ? this.block.strahl(this.K.auge, d) : null;
      if (t) t.block = true; else if (this.hang) { const p = D.berg.trifft(this.hang, this.K.auge, d); if (p) t = { p, n: [0, 1, 0], fund: -1, block: false }; } else if (d[1] < -0.02) t = { p: V.plus(this.K.auge, d, -this.K.auge[1] / d[1]), n: [0, 1, 0], fund: -1, block: false };
      this.treffer = t;
      if (t) {
        const g = 1 - Math.exp(-dt * 38), alt = this.spitze, ziel = t.p;
        this.spitze = V.lang(V.minus(ziel, alt)) > 60 ? ziel : V.misch(alt, ziel, g);
        // In Kratern zählt mehr die Lage des Blocks als die einzelne Wand
        const auf = klemm(t.n[1] * 1.4, 0, 0.7); this.nor = V.norm(V.misch(this.nor, V.norm(V.misch(t.n, [0, 1, 0], auf)), 1 - Math.exp(-dt * 16)));
        if (SCHLAEGT[this.wahl]) { this.richt = this.richtungen(this.nor); this.achse = this.achse ? V.norm(V.misch(this.achse, this.richt.r, 1 - Math.exp(-dt * 20))) : this.richt.r; }
        this.tempo = V.misch(this.tempo, V.mal(V.minus(this.spitze, alt), 1 / Math.max(dt, 0.004)), 0.35);
      }

      // Ausholen und Schlag
      if (this.laden) { const vor = this.kraft(); this.laden.t += dt; const gr = D.schonKraftVon(this.wahl); if (vor <= gr && this.kraft() > gr) this.ton.grenze(); this.bewegt = 0; this.hub = 0.12 + sanft(this.laden.t / WERTE.ausholen) * 0.85; }
      if (this.hieb) {
        const q = this.hieb; q.t += dt; this.bewegt = 0;
        if (!q.da) { this.hub = q.von * (1 - Math.pow(klemm(q.t / 0.045, 0, 1), 1.6)); if (q.t >= 0.045) { q.da = true; q.t = 0; this.hub = 0; this.treffe(q.kraft); } }
        else { if (!this.laden) this.hub = 0.12 * sanft(q.t / 0.16) + 0.1 * Math.sin(klemm(q.t / 0.16, 0, 1) * Math.PI) * q.kraft; if (q.t > 0.16) this.hieb = null; }
      } else if (!this.laden) this.hub += (0.12 - this.hub) * f;
      if (this.tippt) { const q = this.tippt; q.t += dt; this.bewegt = 0; if (!q.da && q.t >= 0.05) { q.da = true; this.klopfe(); } if (q.t > 0.24) this.tippt = null; }

      if (this.balgt) {
        const q = this.balgt; q.t += dt; this.bewegt = 0; if (!q.da && q.t >= 0.06) { q.da = true; this.puste(); }
        if (q.t > 0.36) { if (q.los) this.balgt = null; else { q.t = 0; q.da = false; } }
      }

      // Schaber, Nadel und Pinsel mit festem Takt
      const v = V.lang(this.tempo); let kehrt = 0, dumpf = 0; const werk = this.wahl;
      if (this.fuehrt && t) {
        this.bewegt = 0; const w = WERTE.sanft[werk]; kehrt = klemm(v / 130, w.ruhe * 0.4, 1); this.pinselUhr += dt; let kasten = null, menge = 0;
        while (this.pinselUhr > 1 / 45) {
          this.pinselUhr -= 1 / 45; if (!t.block) continue;
          const e = this.block.trage(this.spitze, 1 / 45, v, werk, this.nor); if (e) { kasten = D.vereint(kasten, e.kasten); menge += e.menge; }
        }
        if (t.block) dumpf = this.block.naehe(this.spitze).dumpf;
        if (kasten) {
          this.gekehrt = (this.gekehrt || 0) + menge;
          if (menge > 0.4 && z() < 0.35) this.wolke(this.spitze, this.nor, 4, 0.13);
          if (menge > 1.2 && z() < (werk === 'pinsel' ? 0.4 : 0.7)) this.spritze(this.spitze, this.nor, (werk === 'schaber' || werk === 'harke' ? 2 : 1) * (this.strand ? 3 : 1), werk === 'schaber' || werk === 'harke' ? 170 : 120, this.strand ? 0.3 : werk === 'schaber' ? 0.5 : 0.35, this.erzAn(this.spitze));
          const breit = werk === 'schaber' || werk === 'harke';
          if (this.gekehrt > (breit ? 160 : 60)) {
            // Was der Schaber löst, bleibt zum Teil als Staub liegen
            if (werk === 'schaber') kasten = D.vereint(kasten, this.block.staubfall(this.spitze, this.gekehrt * 0.06, 10));
            this.gekehrt = 0; kasten = D.vereint(kasten, D.vereint(this.loese(), this.block.rutsche(kasten))); this.sagt('geaendert');
          }
          this.geaendert(kasten);
        }
        if (werk === 'nadel') { this.stichUhr = (this.stichUhr || 0) - dt; if (this.stichUhr <= 0) { this.stichUhr = 0.055 + z() * 0.05; if (t.block) this.ton.stich(dumpf); } }
        else for (const s of this.splitter) if (Math.hypot(s.p[0] - this.spitze[0], s.p[1] - this.spitze[1], s.p[2] - this.spitze[2]) < 11 && v > 25) { s.ruht = false; s.v = [this.tempo[0] * 0.9 + (z() - 0.5) * 60, 70 + z() * 90, this.tempo[2] * 0.9 + (z() - 0.5) * 60]; }
      } else this.pinselUhr = 0;
      this.ton.pinsel(kehrt, werk, dumpf);

      if (this.zug) {
        const q = this.zug, a = q.f.frei / WERTE.bergenSicher; q.t += dt; q.knarr -= dt; this.bewegt = 0;
        if (q.knarr <= 0) { this.ton.knarren(a < 0.99); q.knarr = a < 0.99 ? 0.09 + z() * 0.09 : 0.24; if (a < 0.99) this.beben = 0.35; }
        if (q.t >= WERTE.bergenZug) this.birg(q.f);
      }
      if (this.zeigt) {
        const q = this.zeigt; q.t += dt; this.enthuelle(q, dt); q.winkel += dt * 0.75; this.bewegt = 0; q.f.film = Math.max(0, 1 - Math.max(0, q.t - 0.7) / 1.3);
        if (q.t > q.halt + 0.65) { q.f.ruht = true; q.f.film = 0; this.zeigt = null; this.ton.ablegen(); this.sagt('abgelegt', q.f); if (!this.offen().length) this.abschluss(); }
      }
      const nahFund = this.offen().some((x) => x.frei > 0.05); this.ton.takt(nahFund);
      const fz = this.zeigt && this.zeigt.t > 0.3 && this.zeigt.t < this.zeigt.halt ? this.schauAb(this.zeigt.f) : this.ansicht === 'ergebnis' ? this.K.ab : t && t.block ? V.punkt(V.minus(t.p, this.K.auge), this.K.f) : this.K.ab - 14;
      this.fokus += (fz - this.fokus) * (1 - Math.exp(-dt * 6));
    }

    // ---------- Was gezeichnet wird ----------
    werkzeugDinge(liste) {
      const F = D.formen, k = this.K, aktiv = this.ansicht === 'graben' && !this.zeigt && this.zeiger.da && this.treffer, n = this.nor, p = this.spitze;
      const liegt = (name) => {
        const a = this.ort.ablage[name], hoch = [0, 1, 0]; if (!a) return;
        if (a.längs === 'y') { const q = V.norm(V.kreuz(a.y, hoch)); liste.push({ netz: F[name](), art: 'ding', M: M.lage(q, a.y, V.kreuz(q, a.y), a.o) }); }
        else { const q = V.norm(V.kreuz(hoch, a.x)); liste.push({ netz: F[name](), art: 'quer', M: M.lage(a.x, q, V.kreuz(a.x, q), a.o) }); }
      };
      const hammerAn = (o, y, hub, ohne, netz, h, l) => {
        let x = V.plus(V.mal(k.rechts, 0.86), k.f, -0.5); x = V.norm(V.minus(x, V.mal(y, V.punkt(x, y)))); const q = V.kreuz(x, y);
        const H = h || 22, X = l || 128, dreh = V.plus(V.plus(o, y, H), x, X), x2 = V.dreh(x, q, -hub), y2 = V.dreh(y, q, -hub);
        liste.push({ netz: netz || F.hammer(), art: 'quer', M: M.lage(x2, y2, q, V.plus(V.plus(dreh, x2, -X), y2, -H)), ohneSchatten: ohne });
      };
      if (this.wahl === 'meissel' && aktiv) {
        const { t } = this.richt, y = V.mal(this.achse, -1), r = this.achse, x = this.breitseite(V.norm(V.kreuz(t, y)), y, 0.55), tief = this.hieb && this.hieb.da ? 0.6 : 0.2, o = V.plus(p, r, tief);
        liste.push({ netz: F.meissel(), art: 'ding', M: M.lage(x, y, V.kreuz(x, y), o) }); hammerAn(V.plus(o, y, F.MEISSEL_LANG), y, this.hub);
      } else { liegt('meissel'); if (this.wahl !== 'hammer' || !aktiv) liegt('hammer'); }
      if (this.wahl === 'pickel' && aktiv) hammerAn(V.plus(p, this.achse, this.hieb && this.hieb.da ? 2.5 : 0.2), V.mal(this.achse, -1), this.hub * 0.9, false, F.pickel(), 46, 122);
      else if (this.ort.ablage.pickel) liegt('pickel');
      if (this.wahl === 'hammer' && aktiv) {
        const q = this.tippt, hub = q ? (q.t < 0.05 ? 0.2 * (1 - q.t / 0.05) : 0.2 * sanft((q.t - 0.05) / 0.16)) : 0.2;
        hammerAn(p, V.norm(V.plus(n, k.f, -0.25)), hub);
      }
      const v = klemm(V.lang(this.tempo) / 220, 0, 1), s = V.lang(this.tempo) > 1 ? V.norm(this.tempo) : [0, 0, 0], uhr = this.zeit;
      if (this.wahl === 'pinsel' && aktiv) {
        const y = V.norm(V.plus(V.plus(V.plus(V.mal(n, 0.7), k.f, -0.28), k.rechts, 0.75), s, v * 0.35)), x = V.norm(V.kreuz(y, k.f)), hoch = this.fuehrt ? -1.2 : 2.5;
        liste.push({ netz: F.pinsel(), art: 'ding', M: M.lage(x, y, V.kreuz(x, y), V.plus(p, n, hoch)) });
      } else liegt('pinsel');
      if (this.wahl === 'schaufel' && aktiv) {
        // Beim Ausholen zurück, dann in den Sand, danach hebelt das Blatt hoch
        const { t } = this.richt, q = this.hieb, hebel = q && q.da ? Math.sin(klemm(q.t / 0.16, 0, 1) * Math.PI) * 0.35 : 0, y0 = V.mal(this.achse, -1), x = this.breitseite(V.norm(V.kreuz(t, y0)), y0, 0.35), y = V.dreh(y0, x, hebel), tief = q && q.da ? 5 * (1 - klemm(q.t / 0.16, 0, 1)) : -this.hub * 30;
        liste.push({ netz: F.schaufel(), art: 'ding', M: M.lage(x, y, V.kreuz(x, y), V.plus(p, this.achse, tief)) });
      } else liegt('schaufel');
      if (this.wahl === 'stab' && aktiv) {
        const q = this.tippt, tief = q ? 13 * Math.sin(Math.PI * klemm(q.t / 0.24, 0, 1)) - 3 * (1 - klemm(q.t / 0.05, 0, 1)) : -3, y = this.haltung(V.plus(V.plus(V.mal(n, 1), k.f, -0.12), k.rechts, 0.3), 14), x = V.norm(V.minus(k.rechts, V.mal(y, V.punkt(k.rechts, y))));
        liste.push({ netz: F.stab(), art: 'ding', M: M.lage(x, y, V.kreuz(x, y), V.plus(p, y, -tief)) });
      } else liegt('stab');
      const flach = this.wahl === 'harke' ? 'harke' : 'schaber', spitz = this.wahl === 'kelle' ? 'kelle' : 'nadel'; for (const w of ['harke', 'schaber', 'kelle', 'nadel']) if (w !== flach && w !== spitz) liegt(w);
      if (this.wahl === flach && aktiv) {
        // Die Kante liegt flach auf, der Griff lehnt nach rechts und schwingt beim Schaben leicht mit
        const y = this.haltung(V.plus(V.plus(V.plus(V.mal(n, 0.62), k.f, -0.2), k.rechts, 0.85), s, v * 0.12), 26), x = this.breitseite(V.norm(V.kreuz(y, n)), y, 0.4), hin = this.fuehrt ? (1 - v) * 2.2 * Math.sin(uhr * 21) : 0;
        liste.push({ netz: F[flach](), art: 'ding', M: M.lage(x, y, V.kreuz(x, y), V.plus(V.plus(p, n, this.fuehrt ? 0.1 : 2.4), k.rechts, hin)) });
      } else liegt(flach);
      if (this.wahl === spitz && aktiv) {
        const y = this.haltung(V.plus(V.plus(V.mal(n, 0.85), k.f, -0.2), k.rechts, 0.7), 12), x = V.norm(V.kreuz(y, k.f));
        const stich = spitz === 'kelle' ? 1.6 * Math.sin(uhr * 17) - 1.2 : 0.9 * Math.abs(Math.sin(uhr * 37)) - 0.4;
        liste.push({ netz: F[spitz](), art: 'ding', M: M.lage(x, y, V.kreuz(x, y), V.plus(p, y, this.fuehrt ? stich : 2)) });
      } else liegt(spitz);
      if (this.wahl === 'balg' && aktiv) {
        const y = this.haltung(V.plus(V.plus(V.mal(n, 0.8), k.f, -0.35), k.rechts, 0.8), 14), x = V.norm(V.kreuz(y, k.f)), q = this.balgt, eng = q ? 1 - 0.3 * Math.sin(Math.PI * klemm(q.t / 0.3, 0, 1)) : 1;
        liste.push({ netz: F.balg(), art: 'ding', M: M.lage(V.mal(x, eng), y, V.mal(V.kreuz(x, y), eng), V.plus(p, y, 10)) });
      } else liegt('balg');
    }
    // Dreht ein flaches Werkzeug etwas um seine Achse, damit man die Klinge von vorn und nicht nur ihre Kante sieht
    breitseite(x, y, a) { const q = V.norm(V.kreuz(y, this.K.f)); return V.norm(V.misch(x, V.mal(q, V.punkt(x, q) < 0 ? -1 : 1), a)); }
    // Neigt einen Griff so weit auf, dass er nicht in einer Kraterwand steckt
    haltung(wunsch, ab) {
      const p = this.spitze; let r = V.norm(wunsch); const y = r;
      for (let a = 0; a <= 1; a += 0.125) {
        r = V.norm(V.misch(y, [0, 1, 0], a)); let frei = true;
        for (let l = ab; l < 90 && frei; l += 7) frei = !this.block.fest(p[0] + r[0] * l, p[1] + r[1] * l - 4, p[2] + r[2] * l);
        if (frei) break;
      }
      return this.stiel = this.stiel ? V.norm(V.misch(this.stiel, r, 0.22)) : r;
    }
    fundDinge(liste) {
      const hand = this.wahl === 'hand' && this.treffer && this.ansicht === 'graben';
      for (const f of this.block.funde) {
        if (!this.blockDa && !f.geborgen) continue;
        let l, s = 1; const gl = this.glimmern.find((g) => g.f === f);
        if (this.zeigt && this.zeigt.f === f) {
          const q = this.zeigt, a = this.vorAuge(f), dreh = Q.mal(Q.achse(this.K.oben, Math.sin(q.winkel - 0.3) * 0.75), a.q), hin = sanft(q.t / 0.65), weg = sanft((q.t - q.halt) / 0.65), z2 = this.ablage(f);
          l = { o: V.misch(V.misch(q.von, a.o, hin), z2.o, weg), q: Q.misch(Q.misch(q.q, dreh, hin), z2.q, weg) };
          if (weg > 0) l.o[1] += Math.sin(weg * Math.PI) * 12;
        } else if (f.geborgen) l = this.ablage(f); else { l = this.fundLage(f); s = 1.012; }
        liste.push({
          netz: f.muschel, art: 'muschel', stoff: D.STOFF[f.art] ? D.STOFF[f.art].id : 0, muster: D.EDEL[f.art] && D.EDEL[f.art].muster, M: Q.lage(l.q, l.o, s), schaeden: f.schaeden, glanz: GLANZ[f.art], film: f.geborgen ? f.film : 0.55,
          schein: hand && this.treffer.fund === f.nr ? (this.zug ? 1 : 0.7) : 0, glimmer: gl ? gl.t / 0.9 : undefined
        });
      }
    }
    szene() {
      const dinge = []; if (this.block) { this.werkzeugDinge(dinge); this.fundDinge(dinge); }
      for (const c of this.brocken) { const l = Q.lage(c.q, c.p); const o = [c.p[0] - l[4] * c.hoch, c.p[1] - l[5] * c.hoch, c.p[2] - l[6] * c.hoch]; l[12] = o[0]; l[13] = o[1]; l[14] = o[2]; dinge.push({ teile: c.teile, art: 'gips', versatz: c.versatz, M: l }); }
      let n = 0; for (const s of this.splitter) { this.sD.set(s.p, n * 8); this.sD[n * 8 + 3] = s.s; this.sD.set(s.erz === s.q[3] < 0 ? s.q : s.q.map((x) => -x), n * 8 + 4); n++; }
      let m = 0; for (const w of this.wolken) { this.wD.set(w.p, m * 8); this.wD[m * 8 + 3] = w.r; const t = w.t / w.l; this.wD[m * 8 + 4] = w.a * Math.min(1, t * 9) * (1 - t) * (1 - t); this.wD[m * 8 + 5] = w.d; this.wD[m * 8 + 6] = w.k; this.wD[m * 8 + 7] = 0; m++; }
      const dazu = (D8, i, p, r, a, d, typ) => { D8.set(p, i * 8); D8.set([r, a, d, 0, typ], i * 8 + 3); };
      const k = this.K, q = this.zeigt;
      if (q && q.glanz > 0.02) dazu(this.wD, m++, V.plus(this.vorAuge(q.f).o, k.f, 24), 62, q.glanz * 0.15, this.zeit * 0.16, 2);
      let fn = 0;
      for (const u of this.funken) if (u.t > 0) { const t = u.t / u.l; dazu(this.fD, fn++, u.p, u.r, 1.5 * Math.min(1, t * 8) * (1 - t) * (0.55 + 0.45 * Math.sin(this.zeit * 17 + u.d * 9)), u.d, 1); }
      const kranz = q ? 0.72 * sanft(q.t / 0.6) * (1 - sanft((q.t - q.halt) / 0.6)) : 0.3 * this.puls, hell = (1 + (this.hang ? 0.18 : 0.35) * this.puls) * (q ? 1 - 0.4 * kranz : 1), ort = this.ort;
      return {
        auge: k.auge, ziel: k.ziel, fov: k.fov, fokus: this.fokus, blende: 3.1, zeit: this.zeit, lampe: this.lampenOrt(), lampeZiel: [0, 18, 4], lampeFarbe: ort.licht.map((x) => x * hell), radius: ort.radius, fenster: ort.fenster, kranz,
        block: !!this.block, tisch: !this.hang, floez: this.berg ? this.block.floez : null, kueste: this.strand ? this.hang : null, staubTisch: this.zaehler ? Math.min(1, this.zaehler.schlaege / 70) : 0, dinge, splitter: { n, d: this.sD }, staub: { n: m, d: this.wD }, funken: { n: fn, d: this.fD }, welle: this.welle, dunkel: this.dunkel || 0
      };
    }
  }
  Object.assign(D, { Spiel, Quat: Q, GLANZ, LAGE_SCHAU, SCHLAEGT });
})(globalThis.Digle = globalThis.Digle || {});
