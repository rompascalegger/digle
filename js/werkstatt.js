/* Digle – Werkstatt: Rohstein wählen, Schliff planen, Stufe um Stufe schleifen, polieren, fassen.
   Der Stein liegt in seinen eigenen Koordinaten (Rundiste y = 0, Tafel +y, mm). T = Drehung vom Rohstein dorthin. */
(function (D) {
  'use strict';
  const { V3: V, Quat: Q, T: TX } = D, G = D.schliff, klemm = (x, a, b) => Math.min(b, Math.max(a, x)), z = Math.random;
  const sanft = (t) => { const u = klemm(t, 0, 1); return u * u * (3 - 2 * u); };
  const ORT = [0, 46, 0], GRUEN = 0.93, ENDE = 1.22, FASSUNG = 120, FUNKEN = 240, NASS = 300;
  const drehV = (q, v) => { const [x, y, w, s] = q, t = [2 * (y * v[2] - w * v[1]), 2 * (w * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + s * t[0] + y * t[2] - w * t[1], v[1] + s * t[1] + w * t[0] - x * t[2], v[2] + s * t[2] + x * t[1] - y * t[0]]; };
  const um = (q) => [-q[0], -q[1], -q[2], q[3]], matrix = (q) => { const a = drehV(q, [1, 0, 0]), b = drehV(q, [0, 1, 0]), c = drehV(q, [0, 0, 1]); return [...a, ...b, ...c]; };
  const zufallsdrehung = () => Q.norm([0, 0, 0, 0].map(() => { let s = 0; for (let i = 0; i < 4; i++) s += z() - 0.5; return s; }));
  // Richtungen, gleichmässig über die Kugel verteilt
  const RICHTUNGEN = Array.from({ length: 420 }, (_, i) => { const y = 1 - 2 * (i + 0.5) / 420, a = i * 2.39996, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r]; });

  class Werkstatt {
    constructor(bild, ton, sagt) {
      this.bild = bild; this.ton = ton; this.sagt = sagt; this.zeit = 0; this.bewegt = 0; this.phase = 'wahl'; this.funken = []; this.nass = []; this.fD = new Float32Array((FUNKEN + NASS + 4) * 8); this.nD = new Float32Array((NASS + 2) * 8); this.lD = new Float32Array(D.funkeln.MAX * 8); this.blitz = 0;
      this.fD2 = null; this.blick = { q: [0, 0, 0, 1], v: [0, 0] }; this.heran = 0; this.rad = 0; this.lauf = 0;
    }
    // ---------- Rohstein auf den Tisch ----------
    oeffne(fund) { for (const n of ['edel', 'edelMatt', 'stein', 'glut', 'fleck']) this.bild.vor(n); this.zeit = 0; this.bewegt = 0; this.funken.length = this.nass.length = 0; this.fund = null; this.phase = 'wahl'; if (fund) this.nimm(fund); else this.sagt('phase'); }
    nimm(fund) {
      const e = this.e = D.EDEL[fund.art]; this.fund = fund; this.roh = D.rohstein(fund.art, fund.farbe); this.glatt = !e.klar; this.probe = !fund.id;
      this.form = this.glatt ? 'caboval' : { smaragd: 'smaragd', ametrin: 'smaragd', wassermelone: 'smaragd', aquamarin: 'smaragd' }[fund.art] || 'brillant';
      const s = G.SCHLIFFE[this.form]; this.pav = s && s.pav ? Math.round(s.pav[0] + (s.pav[1] - s.pav[0]) * 0.75) : 0; this.kro = s ? Math.round(s.kro[0] + (s.kro[1] - s.kro[0]) * 0.2) : 0;
      this.T = Q.norm(Q.mal(Q.achse([0, 1, 0], z() * 6.283), Q.achse([1, 0, 0], 0.4 + z() * 0.5))); this.rein = 0.55 + 0.45 * fund.z; this.ein = D.schmuck.einschluesse(fund, 7); this.phase = 'plan'; this.wert = null; this.blick = { q: [0, 0, 0, 1], v: [0, 0] };
      this.passe(); this.sagt('phase'); this.ton.ablegen();
    }
    entwurf() { return G.entwurf(this.form, this); }
    // Grösster Stein, der in dieser Lage in den Rohstein passt
    passe() {
      this.bewegt = 0;
      if (this.glatt) {
        const r = G.GLATTE[this.form].radius, q = um(this.T); let s = 1e9, v = 0; this.rohR = RICHTUNGEN.map((d) => this.roh.radius(drehV(q, d))[0]); this.formR = RICHTUNGEN.map((d) => r(d));
        RICHTUNGEN.forEach((_, i) => { s = Math.min(s, this.rohR[i] / this.formR[i]); v += Math.pow(this.formR[i], 3); }); this.s = s * 0.985; this.formVol = v / RICHTUNGEN.length * 4 * Math.PI / 3; this.c = [0, 0, 0];
      } else { const e = this.entwurf(), p = G.einpassen(this.roh.ebenen, e.ecken, matrix(um(this.T))); this.s = p.s; this.c = p.c; this.formVol = e.vol; }
      this.ct = G.karat(this.formVol * Math.pow(this.s, 3), this.e.dichte); this.rohNeu = true; this.planNeu = true;
    }
    brillanz() { const k = [this.form, this.pav, this.kro].join(); if (this.glatt) return 1; if (!this.wert || this.wert.k !== k) this.wert = { k, w: G.brillanz(this.form, this, this.e.n) }; return this.wert.w; }
    besteLage() {
      let best = { s: 0 }; const alt = this.T, probe = (T) => { this.T = T; this.passe(); if (this.s > best.s) best = { s: this.s, T }; };
      probe(alt); for (let i = 0; i < (this.glatt ? 60 : 420); i++) probe(zufallsdrehung());
      for (let w = 0.3; w > 0.012; w *= 0.8) for (let i = 0; i < (this.glatt ? 3 : 12); i++) probe(Q.norm(Q.mal(Q.achse(V.norm([z() - 0.5, z() - 0.5, z() - 0.5]), w), best.T)));
      this.T = alt; this.ziel = best.T; this.passe(); this.ton.locker();
    }
    setze(was, wert) { if (was === 'form') { this.form = wert; const s = G.SCHLIFFE[wert]; if (s) { this.pav = s.pav ? klemm(this.pav || 42, ...s.pav) : 0; this.kro = klemm(this.kro, ...s.kro); } } else this[was] = wert; this.passe(); this.sagt('wert'); }
    // Ebenen des Rohsteins in Steinkoordinaten
    rohEbenen() { return this.roh.ebenen.map((e) => { const n = drehV(this.T, e); return [n[0], n[1], n[2], e[3] - V.punkt(e, this.c)]; }); }

    // ---------- Schleifen ----------
    beginne() {
      this.passe(); this.phase = 'schleifen'; this.stufe = 0; this.p = 0; this.genau = []; this.haelt = false; this.druck = 0; this.wende = 0; this.nr = 0; this.pol = 0; this.weite = 0; this.bogen = 0;
      if (this.glatt) { this.stufen = ['kuppe', 'boden']; this.delta = [0, 0]; RICHTUNGEN.forEach((d, i) => { const k = d[1] >= 0 ? 0 : 1; this.delta[k] = Math.max(this.delta[k], this.rohR[i] - this.formR[i] * this.s); }); this.p2 = [0, 0]; }
      else {
        const e = this.entwurf(), da = new Set(e.flaechen.map((f) => f.nr)); this.nummern = {}; e.stufe.forEach((s, i) => { if (da.has(i)) (this.nummern[s] = this.nummern[s] || []).push(i); }); this.stufen = e.stufen.filter((s) => this.nummern[s]);
        this.basis = this.rohEbenen(); this.fertigE = []; this.ansetzen();
      }
      this.baue(true); this.sagt('phase');
    }
    zielE(i) { const e = this.entwurf().E[i]; return [e[0], e[1], e[2], e[3] * this.s]; }
    // Wie weit steht der Stein über den Flächen dieser Stufe vor?
    ansetzen() {
      const l = this.nummern[this.stufen[this.stufe]], E = this.basis.concat(this.fertigE.map((i) => this.zielE(i))), P = [].concat(...G.vielflach(E, 200).map((f) => f.ecken));
      this.vor = l.map((i) => { const e = this.zielE(i); let m = e[3]; for (const p of P) m = Math.max(m, V.punkt(e, p)); return m; }); this.tief = Math.max(0.05, ...this.vor.map((v, k) => v - this.zielE(l[k])[3])); this.pk = l.map(() => 0);
    }
    halte(an) { if (this.phase !== 'schleifen' && this.phase !== 'polieren') return; if (an && this.wende > 0) return; if (this.haelt && !an && this.phase === 'schleifen' && this.p >= GRUEN) this.stufeFertig(); this.haelt = an; this.druck = an ? this.druck : 0; this.wach(); this.sagt('haelt', an); }
    stufeFertig() {
      const p = this.p, zuviel = Math.max(0, p - 1), g = klemm(1 - zuviel * 3.2, 0.3, 1); this.genau.push(g); this.ton.stempel(g === 1 ? 2 : g > 0.75 ? 1 : 0, false); this.sagt('stufe', g); this.haelt = false; this.druck = 0; this.sagt('haelt', false);
      this.blitz = 1; this.gut = g; const nah = this.beruehrung(); for (let i = 0; i < (g === 1 ? 34 : 8); i++) this.funke(nah.p, V.plus(V.mal(nah.n, -20 - z() * 40), [z() - 0.5, z() - 0.2, z() - 0.5], 70), 0.3 + z() * 0.6, 0.5 + z() * 0.7, g === 1 && z() < 0.5 ? 0.02 + z() : 0);
      if (zuviel) this.s *= 1 - Math.min(0.045, zuviel * (this.glatt ? 0.12 : this.tief / this.s * 0.5));     // Zu tief geschliffen kostet Grösse
      if (this.glatt) this.p2[this.stufe] = 1; else this.fertigE.push(...this.nummern[this.stufen[this.stufe]]);
      const oben = this.kopfueber(); this.stufe++; this.p = 0; this.nr = 0;
      if (this.stufe >= this.stufen.length) { this.phase = 'polieren'; this.pol = 0; this.klar = 0; this.stufe = this.stufen.length; } else if (!this.glatt) this.ansetzen();
      if (this.kopfueber() !== oben) this.wende = 1; this.baue(true); this.sagt('phase');
    }
    // Zuerst das Unterteil, dafür steckt der Stein mit der Tafel im Kitt.
    kopfueber() { if (this.phase === 'polieren') return this.glatt ? false : this.pol < 0.45; const s = this.stufen[this.stufe]; return this.glatt ? s === 'boden' : /^unten|^rand|^boden/.test(s || 'tafel') && !(s === 'rand' && this.form === 'rose'); }
    // Körper im jetzigen Zustand
    koerper() {
      if (this.glatt) {
        const r = G.GLATTE[this.form].radius, q = um(this.T), s = this.s, d = this.delta.map((x, i) => x * (1 - Math.min(1, this.p2[i]))), roh = this.roh; let fertig = this.p2[0] >= 1 && this.p2[1] >= 1;
        return D.glatt(this.fund.art, this.fund.farbe, this.form, s, fertig ? null : (v) => { const a = r(v) * s, w = sanft(v[1] * 5 + 0.5), g = a + d[0] * w + d[1] * (1 - w), k = roh.radius(drehV(q, v)); return k[0] < g ? [k[0], Math.min(k[1], 0.75)] : [g, 1]; }, fertig ? 90 : this.haelt ? 56 : 84);
      }
      const e = this.basis.concat(this.fertigE.map((i) => this.zielE(i))), art = this.basis.map(() => 0.6).concat(this.fertigE.map(() => 1)), nr = this.basis.map(() => -1).concat(this.fertigE);
      if (this.phase === 'schleifen') { const l = this.nummern[this.stufen[this.stufe]]; l.forEach((i, k) => { const q = this.zielE(i), d = q[3] + (1 - this.pk[k]) * this.tief; if (d < this.vor[k]) { q[3] = d; e.push(q); art.push(1); nr.push(i); } }); }
      const F = G.vielflach(e, 200).slice(0, 112), n = G.netzAus(F, e); n.matt = n.nr.map((i) => art[i]); n.nummer = n.nr.map((i) => nr[i]); return n;
    }
    baue(jetzt) { if (!jetzt && this.zeit - (this.gebaut || 0) < (this.glatt ? 0.05 : 0.02)) return; this.gebaut = this.zeit; if (this.netz) this.bild.netzWeg(this.netz); this.netz = this.koerper(); let m = 0; const p = this.netz.pos; for (let i = 0; i < p.length; i += 3) m = Math.max(m, p[i] * p[i] + p[i + 1] * p[i + 1] + p[i + 2] * p[i + 2]); this.radius = Math.sqrt(m); }

    // ---------- Fertig ----------
    abschluss() {
      const praez = this.genau.reduce((a, b) => a + b, 0) / this.genau.length, br = this.brillanz(), wert = klemm(br * praez * this.rein, 0.03, 1);
      this.ct = G.karat(this.formVol * Math.pow(this.s, 3), this.e.dichte); this.phase = 'fertig'; this.zaehlt = 0; this.gestempelt = false;
      const s = { form: this.form, pav: this.pav, kro: this.kro, s: Math.round(this.s * 1000) / 1000, ct: Math.round(this.ct * 100) / 100, b: Math.round(wert * 1000) / 1000, br: Math.round(br * 1000) / 1000, pr: Math.round(praez * 1000) / 1000, re: Math.round(this.rein * 1000) / 1000 };
      this.eintrag = Object.assign({}, this.fund, { schliff: s }); this.blick = { q: Q.achse([1, 0, 0], 0.78), v: [0, 0], eigen: 3, uhr: 0 }; if (this.netz) { this.bild.netzWeg(this.netz); this.netz = null; } this.nass.length = 0; this.blitz = 1; this.sagt('fertig', this.eintrag); this.sagt('phase');
    }
    fasse(art, metall) { this.eintrag.fassung = { art, metall }; this.blick = { q: D.schmuck.haltung(this.eintrag), v: [0, 0], eigen: art === 'ring' ? 3 : 0, haengt: art === 'anhaenger', uhr: 0 }; this.wach(); this.ton.stempel(2, false); this.regnen(40); this.sagt('gefasst', this.eintrag); }

    // ---------- Eingaben ----------
    wach() { this.bewegt = 0; }
    ziehe(dx, dy) {
      this.wach(); const d = Q.mal(Q.achse([0, 1, 0], dx * 4.4), Q.achse([1, 0, 0], dy * 4.4));
      if (this.phase === 'plan') { this.ziel = null; const k = this.lage(); this.T = Q.norm(Q.mal(Q.mal(Q.mal(um(k), d), k), this.T)); this.passe(); this.sagt('wert'); }
      else if (this.phase === 'fertig') { this.blick.q = Q.norm(Q.mal(d, this.blick.q)); this.blick.v = [dx * 55, dy * 55]; this.blick.eigen = 0; }
    }
    // ton 0 = golden, sonst ein Farbton des Regenbogens
    funke(p, v, r, l, ton) { if (this.funken.length >= FUNKEN) this.funken.shift(); this.funken.push({ p: p.slice(), v, r, l, t: 0, d: z() * 1.57, ton: ton || 0 }); }
    // Tropfen (3) fallen, Nebel (4) schwebt
    tropfe(p, v, r, l, art) { if (this.nass.length >= NASS) this.nass.shift(); this.nass.push({ p: p.slice(), v, r, l, t: 0, art, d: z() }); }
    spritze(b, dt) {
      const s = this.scheibenLage(b), an = this.haelt && !this.wende; if (this.phase === 'polieren') dt *= 0.12; const streu = (k) => [(z() - 0.5) * k, (z() - 0.5) * k, (z() - 0.5) * k];
      if (an) {
        for (let n = dt * 120; z() < n; n--) this.tropfe(V.plus(b.p, streu(3)), V.plus(V.plus(V.mal(s.flug, 40 + z() * z() * 190), b.n, 4 + z() * 26), streu(46)), 0.07 + z() * z() * 0.34, 0.5 + z() * 0.7, 3);
        for (let n = dt * 26; z() < n; n--) this.tropfe(V.plus(b.p, streu(2)), V.plus(V.mal(s.flug, 14 + z() * 30), streu(12)), 2.2 + z() * 3.4, 0.5 + z() * 0.6, 4);
      }
      // Vom Rand der Scheibe löst sich, was der Schwung nicht mehr hält
      for (let n = dt * (an ? 46 : 9) * this.rad; z() < n; n--) { const w = z() * 6.283, r = V.plus(V.mal(s.T, Math.cos(w)), s.quer, Math.sin(w)), t = V.kreuz(s.y, r); this.tropfe(V.plus(s.o, r, 40.4), V.plus(V.plus(V.mal(t, 50 + z() * 90), r, 26 + z() * 30), streu(14)), 0.08 + z() * z() * 0.3, 0.9, 3); }
    }
    regnen(n, bunt) { for (let i = 0; i < n; i++) { const w = z() * 6.283, v = 16 + z() * 50; this.funke(ORT, [Math.cos(w) * v, Math.sin(w) * v + 8, (z() - 0.3) * 30], 0.35 + z() * 0.8, 0.8 + z() * 1.3, bunt && z() < bunt ? 0.02 + z() : 0); } }
    // Mitte, Achsen und Schwung der Scheibe, die den Stein in b berührt. weg = Abstand, solange sie wartet
    scheibenLage(b, weg) { const w = weg || 0, W = V.norm([0.80, -0.36, -0.48]), T = V.norm(V.minus(W, V.mal(b.n, V.punkt(W, b.n)))), y = V.mal(b.n, -1); return { T, y, quer: V.kreuz(T, y), o: V.plus(V.plus(b.p, T, 34 + w * 10), b.n, 0.05 + w * 9), flug: V.norm(V.kreuz(T, y)) }; }

    // Lage des Steins in der Welt
    lage() {
      if (this.phase === 'plan') return Q.mal(Q.achse([0, 1, 0], 0.35 + Math.sin(this.zeit * 0.6) * 0.16), Q.achse([1, 0, 0], 0.62 + Math.sin(this.zeit * 0.43) * 0.05));
      if (this.phase === 'fertig') return this.blick.q;
      const auf = this.wende > 0 ? sanft(this.wende) : 0, k = this.kopfueber() ? 1 - auf : auf;
      return Q.mal(Q.achse([0, 0, 1], Math.PI * k), Q.achse([0, 1, 0], (this.drall || 0) * (1 - 2 * k)));
    }
    // Wo die Scheibe den Stein trifft: Punkt und Normale in der Welt
    beruehrung() {
      const q = this.lage(), A = V.norm([0.80, 0, -0.60]); let hang = 0.7, d = this.s;
      if (this.glatt || this.phase === 'polieren') { hang = this.phase === 'polieren' ? 0.6 + 0.5 * Math.sin(this.lauf * 1.1) : 0.25 + 0.95 * (0.5 + 0.5 * Math.sin(this.lauf * 2.3)); }
      else { const l = this.nummern[this.stufen[this.stufe]] || this.nummern.tafel, e = this.zielE(l[this.nr % l.length]); hang = Math.asin(klemm(Math.hypot(e[0], e[2]), 0, 1)); d = e[3] + (1 - this.p) * this.tief; }
      const n = V.plus(V.mal(A, Math.sin(hang)), [0, 1, 0], Math.cos(hang));
      if (this.glatt || this.phase === 'polieren') { const v = drehV(um(q), n); d = this.glatt ? G.GLATTE[this.form].radius(v) * this.s + (this.phase === 'polieren' ? 0 : this.delta[Math.min(this.stufe, 1)] * (1 - Math.min(1, this.p))) : (() => { let m = 0; for (const p of this.entwurf().ecken) m = Math.max(m, V.punkt(p, v)); return m * this.s; })(); }
      return { n, p: V.plus(ORT, n, d) };
    }

    // ---------- Zeitschritt ----------
    schritt(dt, w, h) {
      this.zeit += dt; this.bewegt = 0; const f = 1 - Math.exp(-dt * 7);
      if (this.phase === 'plan' && this.ziel) { this.T = Q.misch(this.T, this.ziel, 1 - Math.exp(-dt * 6)); const c = Math.abs(this.T.reduce((s, x, i) => s + x * this.ziel[i], 0)); if (c > 0.99999) { this.T = this.ziel; this.ziel = null; } this.passe(); this.sagt('wert'); }
      const arbeitet = this.phase === 'schleifen' || this.phase === 'polieren'; if (this.wende > 0) this.wende = Math.max(0, this.wende - dt * 1.7);
      this.rad += ((arbeitet ? 1 : 0) - this.rad) * (1 - Math.exp(-dt * 2.5)); this.lauf += dt * this.rad;
      if (this.haelt && this.phase === 'schleifen') {
        // Kurz vor der Tiefe nimmt man Druck weg, das lässt Zeit zum Loslassen
        this.druck += dt; const v = Math.min(0.52, 0.17 + this.druck * 0.36) * (1 - 0.55 * sanft((this.p - 0.76) / 0.16)), vor = this.p; this.p += v * dt; if (this.glatt) this.p2[this.stufe] = this.p; if (vor < GRUEN && this.p >= GRUEN) { this.ton.treffer(); this.sagt('treffer'); }
        const l = this.glatt ? 8 : this.pk.length; this.takt = (this.takt || 0) + dt; if (this.takt > klemm(1.25 / l, 0.075, 0.17)) { this.takt = 0; this.nr++; }
        // Nur die Facette an der Scheibe wird tiefer, die anderen holen beim nächsten Umlauf auf
        if (!this.glatt) { const k = this.nr % l, rest = 0.3 * Math.max(0, 1 - this.p) + 0.012; this.pk = this.pk.map((x, i) => (i === k ? this.p : Math.max(x, this.p - rest))); }
        if (this.p > 1) { const b = this.beruehrung(), s = this.scheibenLage(b); for (let n = dt * 150; z() < n; n--) this.funke(b.p, V.plus(V.plus(V.mal(s.flug, 60 + z() * 110), b.n, z() * 30), [z() - 0.5, z() - 0.5, z() - 0.5], 50), 0.16 + z() * 0.26, 0.2 + z() * 0.35); }
        this.baue(); if (this.p >= ENDE) this.stufeFertig();
      } else if (this.haelt && this.phase === 'polieren') {
        const vor = this.pol, war = this.kopfueber(); this.pol = Math.min(1, this.pol + dt / 4.2); this.takt = (this.takt || 0) + dt; if (this.takt > 0.2) { this.takt = 0; this.nr++; }
        if (Math.floor(this.pol * 7) > Math.floor(vor * 7)) { this.ton.zaehle(this.pol); this.regnen(7, 0.6); } if (this.kopfueber() !== war) this.wende = 1; if (this.pol >= 1) { this.haelt = false; this.sagt('haelt', false); this.abschluss(); }
      }
      this.ton.schleif(this.haelt ? (this.phase === 'polieren' ? 0.45 : 1) : 0, this.phase === 'polieren' ? 0.2 : klemm(this.p, 0, 1.2), this.rad);
      if (arbeitet) { let soll = 0; if (!this.glatt && this.phase === 'schleifen') { const l = this.nummern[this.stufen[this.stufe]], e = this.zielE(l[this.nr % l.length]); const w = Math.atan2(e[2], e[0]); soll = (this.kopfueber() ? Math.PI - w : w) + 0.6435; } else soll = this.lauf * 2.4; let d = soll - (this.drall || 0); d -= Math.round(d / 6.28318) * 6.28318; this.drall = (this.drall || 0) + d * (1 - Math.exp(-dt * 22)); }
      this.nah = (this.nah || 0) + ((this.haelt && !this.wende ? 0 : 1) - (this.nah || 0)) * (1 - Math.exp(-dt * 14));
      const zu = (k, soll, tempo) => { this[k] = (this[k] || 0) + (soll - (this[k] || 0)) * (1 - Math.exp(-dt * tempo)); };
      if (arbeitet) { if (!this.netz) this.baue(true); this.weite = this.weite ? this.weite + (this.radius - this.weite) * (1 - Math.exp(-dt * 3.2)) : this.radius; if (this.rad > 0.05) this.spritze(this.beruehrung(), dt); }
      zu('feucht', arbeitet && this.haelt ? (this.phase === 'polieren' ? 0.12 : 1) : 0, arbeitet && this.haelt ? 5 : 0.7); zu('bogen', this.phase === 'schleifen' ? (this.haelt ? 1 : 0.5) : 0, 9); zu('farbe', this.phase === 'schleifen' ? (this.p > 1 ? 2 : this.p >= GRUEN ? 1 : 0) : 0, 20); zu('dicht', arbeitet && this.haelt ? 1 : 0, 2.2); this.blitz = Math.max(0, this.blitz - dt * (this.phase === 'fertig' ? 0.42 : 1.3));
      if (this.phase === 'fertig') {
        const a = Math.exp(-dt * 1.6), b = this.blick; b.v = [b.v[0] * a, b.v[1] * a]; b.uhr += dt; b.eigen = b.haengt ? 0 : b.eigen * a + 0.42 * (1 - a); if (b.haengt) b.v[0] += Math.cos(b.uhr * 0.9) * 0.62 * dt; b.q = Q.norm(Q.mal(Q.mal(Q.mal(Q.achse([0, 1, 0], b.v[0] * dt), Q.achse([1, 0, 0], b.v[1] * dt)), b.q), Q.achse([0, 1, 0], b.eigen * dt)));
        if (!this.gestempelt) { const alt = this.zaehlt; this.zaehlt = Math.min(1, this.zaehlt + dt / 1.5); const v = this.eintrag.schliff.b * (1 - Math.pow(1 - this.zaehlt, 2.2)); if (Math.floor(v * 20) > Math.floor(this.eintrag.schliff.b * (1 - Math.pow(1 - alt, 2.2)) * 20)) this.ton.zaehle(v); this.sagt('zaehlt', v); if (this.zaehlt >= 1) { this.gestempelt = true; const s = this.eintrag.schliff.b; this.ton.stempel(s >= 0.95 ? 3 : s >= 0.85 ? 2 : s >= 0.6 ? 1 : 0, true); this.regnen(s >= 0.85 ? 130 : 45, 0.55); this.blitz = s >= 0.85 ? 1 : 0.6; this.streif = 0; this.sagt('stempel'); } }
      }
      for (let i = this.funken.length - 1; i >= 0; i--) { const q = this.funken[i]; q.t += dt; if (q.t > q.l) { this.funken.splice(i, 1); continue; } const d = Math.exp(-1.7 * dt); q.v = [q.v[0] * d, q.v[1] * d - 60 * dt, q.v[2] * d]; q.p = V.plus(q.p, q.v, dt); }
      for (let i = this.nass.length - 1; i >= 0; i--) {
        const q = this.nass[i]; q.t += dt; if (q.t > q.l || q.p[1] < 0.3) { this.nass.splice(i, 1); continue; }
        if (q.art === 3) q.v[1] -= 460 * dt; else { const d = Math.exp(-2.6 * dt); q.v = [q.v[0] * d, q.v[1] * d - 3 * dt, q.v[2] * d]; q.r += 5 * dt; } q.p = V.plus(q.p, q.v, dt);
      }
      if (this.streif !== undefined) { this.streif += dt / 1.1; if (this.streif > 1) this.streif = undefined; }
      this.kamera(w, h, f); this.ton.takt(false);
    }
    kamera(w, h, f) {
      const seite = w / h, fov = 0.4, t = Math.tan(fov / 2), r = this.phase === 'wahl' ? 30 : this.phase === 'plan' ? Math.max(...this.roh.halb) * 1.12 : this.phase === 'fertig' ? this.platz() : Math.max(9, this.weite * (this.phase === 'polieren' ? 1.42 : 1.36)) * (1 - 0.07 * (this.dicht || 0));
      // Freier Teil der Fläche über der Bedienung
      const leiste = klemm((this.unten || 0) / innerHeight, 0, 0.62), oben = 70 / innerHeight, frei = 1 - leiste - oben, mitte = 1 - 2 * (oben + frei / 2);
      const ab = Math.max(r / (t * frei), r * 1.05 / (t * seite)); this.ab = this.ab ? this.ab + (ab - this.ab) * f : ab; this.mitte = this.mitte === undefined ? mitte : this.mitte + (mitte - this.mitte) * f;
      const az = 0.12, el = this.phase === 'wahl' ? 0.5 : 0.52, ri = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], vor = V.mal(ri, -1), rechts = V.norm(V.kreuz(vor, [0, 1, 0])), hoch = V.kreuz(rechts, vor);
      const m = ORT, ziel = V.plus(m, hoch, -this.mitte * t * this.ab), auge = V.plus(ziel, ri, this.ab);
      this.K = { auge, ziel, f: vor, rechts, oben: hoch, fov, t, seite, ab: this.ab };
    }
    // Farbe der Facettenkanten: warm beim Schleifen, grün bei genau erreichter Tiefe, rot darüber
    kante() { const f = this.farbe || 0, A = [1, 0.66, 0.3], B = [0.3, 1, 0.74], C = [1, 0.2, 0.1], c = f < 1 ? V.misch(A, B, f) : V.misch(B, C, f - 1); if (this.phase !== 'schleifen') return [0, 0, 0, 0]; return [...c, (0.10 + 0.34 * this.p * this.p) * (0.5 + 0.5 * (this.dicht || 0)) + 0.5 * Math.min(1, f)]; }
    // Steinmehl im Wasser: die Farbe des Steins, milchig
    brei() { if (!this.e) return [1, 1, 1, 0]; const c = (this.e.farben[this.fund ? this.fund.farbe : 0] || this.e.farben[0]).map((x) => 0.35 + 0.5 * Math.pow(x, 2.2)); return [...c, this.feucht || 0]; }
    schein() { const c = this.e.farben[this.eintrag.farbe] || this.e.farben[0], m = Math.max(...c, 0.2); return c.map((x) => 0.16 + 0.84 * Math.pow(x / m, 2.2)); }
    platz() { const g = this.eintrag, b = D.schmuck.bedarf(g); return g.fassung ? Math.max(b.halb * 1.25, 17) : Math.max(8, g.schliff.s * 1.5); }

    // ---------- Bild ----------
    szene() {
      const k = this.K, dinge = [], F = D.formen, p = this.phase; let ziel = ORT;
      const maschine = (lage, weg) => {
        const s = this.sl = this.scheibenLage(lage, weg), ruck = this.haelt ? 0.035 : 0, x = V.dreh(s.T, s.y, this.lauf * 26), o = V.plus(s.o, s.y, (z() - 0.5) * ruck);
        dinge.push({ netz: p === 'polieren' ? F.polierscheibe() : F.scheibe(), art: 'ding', dreh: this.rad, nass: 0.35 + 0.65 * (this.feucht || 0), brei: p === 'polieren' ? [1, 1, 1, Math.min(1, this.pol * 3)] : this.brei(), M: D.M4.lage(x, s.y, V.kreuz(x, s.y), o) });
      };
      if (p === 'plan') {
        const q = this.lage(), M = Q.lage(q, ORT);
        if (this.planNeu || !this.planNetz) { this.planNeu = false; if (this.planNetz) this.bild.netzWeg(this.planNetz); if (this.glatt) this.planNetz = D.glatt(this.fund.art, this.fund.farbe, this.form, this.s, null, 64); else { const E = this.entwurf().E.map((e) => [e[0], e[1], e[2], e[3] * this.s]); this.planNetz = G.netzAus(G.vielflach(E, 200), E); } }
        if (this.rohNeu || !this.rohNetz) {
          this.rohNeu = false; if (this.rohNetz) this.bild.netzWeg(this.rohNetz);
          if (this.glatt) { const u = um(this.T); this.rohNetz = D.glatt(this.fund.art, this.fund.farbe, this.form, 1, (d) => [this.roh.radius(drehV(u, d))[0], 1], 40); this.rohNetz.ebenen = new Float32Array(0); } else { const E = this.rohEbenen(); this.rohNetz = G.netzAus(G.vielflach(E, 200), E); }
        }
        if (this.glatt) dinge.push({ netz: this.planNetz, art: 'muschel', stoff: D.STOFF[this.fund.art].id, blank: true, muster: this.e.muster, M, schaeden: [], glanz: 0.1, film: 0 });
        else dinge.push({ netz: this.planNetz, art: 'edel', stein: G.steinwerte(this.fund.art, this.fund.farbe, this.s), ein: D.schmuck.einschluesse(this.fund, this.s), M });
        dinge.push({ netz: this.rohNetz, art: 'geist', kraft: 1, stein: G.steinwerte(this.glatt ? 'bergkristall' : this.fund.art, this.glatt ? 0 : this.fund.farbe, 9), M });
      } else if (p === 'schleifen' || p === 'polieren') {
        const q = this.lage(), M = Q.lage(q, ORT); if (!this.netz) this.baue(true);
        if (this.glatt) dinge.push({ netz: this.netz, art: 'muschel', stoff: D.STOFF[this.fund.art].id, blank: true, muster: this.e.muster, M, schaeden: [], glanz: (p === 'polieren' ? 0.6 - 0.52 * sanft(this.pol) : 0.62) * (1 - 0.45 * this.feucht), film: 0 });
        else {
          const n = this.netz, l = this.stufen, fl = this.nummern, matt = this.mattP || (this.mattP = []);
          for (let i = 0; i < n.matt.length; i++) { let m = n.matt[i]; if (p === 'schleifen' && m === 1) { const k = fl[l[this.stufe]].indexOf(n.nummer[i]); if (k >= 0) m = this.haelt && k === this.nr % this.pk.length ? 5 : 3; } if (p === 'polieren' && n.nummer[i] >= 0) { const st = l.findIndex((s) => fl[s].includes(n.nummer[i])), an = (st + fl[l[st]].indexOf(n.nummer[i]) / fl[l[st]].length) / l.length; m = 1 - sanft((this.pol * 1.08 - an * 0.98) * 14); } matt[i] = m; }
          dinge.push({ netz: n, art: 'edel', matt, wisch: p === 'polieren' ? 1 : 0, nass: this.feucht || 0, kante: this.kante(), stein: G.steinwerte(this.fund.art, this.fund.farbe, this.s), ein: D.schmuck.einschluesse(this.fund, this.s), M });
        }
        // Kittstock unter dem Stein
        let u = 0, tropf = 0; const v = um(q), nach = drehV(v, [0, -1, 0]);
        if (this.glatt) u = G.GLATTE[this.form].radius(nach) * this.s;
        else if (!this.kopfueber()) for (let i = 0; i < this.netz.pos.length; i += 3) u = Math.max(u, V.punkt(nach, [this.netz.pos[i], this.netz.pos[i + 1], this.netz.pos[i + 2]]));
        else {
          // Wie tief der Stein über der Mitte und über dem Rand des Kelchs hängt. Eine Schräge füllt der Lack aus
          const E = this.netz.ebenen, tief = (x, y) => { const a = drehV(v, [x, 0, y]); let t = 1e9; for (let i = 0; i < E.length; i += 4) { const w = E[i] * nach[0] + E[i + 1] * nach[1] + E[i + 2] * nach[2], d = E[i + 3] - E[i] * a[0] - E[i + 1] * a[1] - E[i + 2] * a[2]; if (w > 1e-4) t = Math.min(t, d / w); else if (d < 0) return 0; } return t; };
          const mitte = tief(0, 0); u = mitte; for (let i = 0; i < 12; i++) u = Math.max(u, tief(4.1 * Math.cos(i * 0.5236), 4.1 * Math.sin(i * 0.5236))); tropf = u - mitte;
        }
        const halb = (k, soll) => { this[k] = this[k] === undefined || Math.abs(this[k] - soll) > 9 ? soll : this[k] + (soll - this[k]) * 0.2; return this[k]; }; halb('stock', u); halb('tropf', tropf);
        const oben = ORT[1] - this.stock + (this.kopfueber() || this.glatt ? 0.5 : this.stock * 0.38); dinge.push({ netz: F.kitt(), art: 'ding', M: Q.lage(Q.achse([0, 1, 0], this.drall || 0), [ORT[0], oben, ORT[2]]) });
        if (this.tropf > 0.3) dinge.push({ netz: F.lacktropfen(), art: 'ding', M: D.M4.lage([4.1, 0, 0], [0, this.tropf + 2.4, 0], [0, 0, 4.1], [ORT[0], oben - 1.9, ORT[2]]) });
        maschine(this.beruehrung(), this.nah);
      } else if (p === 'fertig') { const b = D.schmuck.bedarf(this.eintrag), c = drehV(this.blick.q, [0, (b.oben - b.unten) / 2, 0]); dinge.push(...D.schmuck.zeige(this.eintrag, this.blick.q, V.minus(ORT, c), 1, this.streif === undefined ? null : { glimmer: this.streif })); }
      else { dinge.push({ netz: F.kitt(), art: 'ding', M: Q.lage([0, 0, 0, 1], [0, 46, 0]) }); maschine({ n: V.norm([0.4, 0.9, -0.2]), p: [2, 56, -3] }, 0.6); ziel = [0, 40, 0]; }
      const dazu = (i, q, r, a, d) => { this.fD.set(q, i * 8); this.fD.set([r, a, d, 0, 1], i * 8 + 3); }; let fn = 0;
      for (const u of this.funken) { const t = u.t / u.l; dazu(fn, u.p, u.r, 1.4 * Math.min(1, t * 8) * (1 - t) * (0.55 + 0.45 * Math.sin(this.zeit * 17 + u.d * 9)), u.d); this.fD[fn++ * 8 + 6] = u.ton; }
      const schau = p === 'fertig';
      // Tropfen liegen nach der Unschärfe im Bild, damit sie klar funkeln. Was hinter Stein oder Scheibe fliegt, fällt weg
      const verdeckt = (q) => {
        const r = V.minus(q, k.auge), l = V.lang(r), d = V.mal(r, 1 / l), m = V.minus(ORT, k.auge), a = V.punkt(m, d); if (a < l && V.lang(V.minus(m, V.mal(d, a))) < this.radius * 0.8) return true;
        const s = this.sl, w = V.punkt(d, s.y), t = V.punkt(V.minus(s.o, k.auge), s.y) / w; return t > 0 && t < l - 0.3 && V.lang(V.minus(V.plus(k.auge, d, t), s.o)) < 40.4;
      };
      if (this.sl) for (const u of this.nass) if (u.art === 3 && !verdeckt(u.p)) { const t = u.t / u.l, x = V.punkt(u.v, k.rechts), y = V.punkt(u.v, k.oben); this.fD.set([...u.p, u.r, Math.min(1, (1 - t) * 5), Math.atan2(-x, y), 1 + Math.min(1.5, Math.hypot(x, y) * 0.009), 3], fn++ * 8); }
      // Tiefenbogen um den Stein. Er liegt über allem, damit man ihn aus dem Augenwinkel sieht
      if (this.bogen > 0.02 || (this.blitz > 0 && p === 'polieren')) { this.fD.set([...ORT, this.weite * 1.2 / 0.8, Math.max(this.bogen, 0), 0, this.p / ENDE, 5], fn * 8); fn++; }
      // Wasser, und beim fertigen Stein ein Strahlenkranz dahinter
      let sn = 0; const e = p === 'fertig' ? D.schmuck.bedarf(this.eintrag).halb : 0;
      if (schau) this.nD.set([...V.plus(ORT, k.f, e + 6), e * 3.7, (0.06 + 0.26 * this.blitz) * klemm(this.blick.uhr, 0, 1), this.zeit * 0.13, 0, 2], sn++ * 8);
      for (const u of this.nass) if (u.art === 4) { const t = u.t / u.l; this.nD.set([...u.p, u.r, 0.17 * Math.min(1, t * 6) * (1 - t), u.d * 6 + t, u.d, 4], sn++ * 8); }
      // Lichtflecken, die der Stein auf den Tisch wirft
      const stark = schau ? sanft(this.blick.uhr / 1.2) * (1 + 0.8 * this.blitz) : p === 'polieren' ? Math.pow(this.pol, 1.6) * 0.8 : p === 'plan' ? 0.45 : 0, flecken = stark > 0.02 ? D.funkeln.flecken(dinge.find((d) => d.art === 'edel'), [-150, 250, 130], stark, this.lD) : null;
      return {
        auge: k.auge, ziel: k.ziel, fov: k.fov, fokus: k.ab, blende: 1.5, zeit: this.zeit, lampe: [-150, 250, 130], lampeZiel: ziel, lampeFarbe: this.glatt ? [1.75, 1.5, 1.2] : [2.3, 1.95, 1.55], radius: 74, fenster: 0.42, kranz: schau ? 0.36 : 0.3, mehr: p === 'schleifen' ? 1 : 4, strahl: schau ? 1.05 + 0.7 * this.blitz : p === 'plan' ? 0.5 : 0.9, blueten: (this.glatt ? 0.6 : 0.85) + 0.7 * this.blitz * (schau ? 1 : 0.35), flecken, ton: schau ? this.schein() : [1, 0.62, 0.24], staub: { n: sn, d: this.nD }, bogen: [GRUEN / ENDE, 1 / ENDE, this.blitz * (this.gut === 1 ? 1 : 0.4), this.farbe || 0],
        block: false, tisch: true, staubTisch: 0, dinge, funken: { n: fn, d: this.fD }, dunkel: 0
      };
    }
  }
  D.Werkstatt = Werkstatt; D.WERK = { GRUEN, ENDE, FASSUNG };
})(globalThis.Digle = globalThis.Digle || {});
