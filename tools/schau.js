/* Digle – Schautisch für die Entwicklung. Im Browser mit ?dev=1 laden: await import('/tools/schau.js');
     schau.edel(schau.klar.slice(0, 20))   geschliffene Steine    schau.roh(D.STEINLISTE.slice(0, 20))   Rohsteine, Muscheln
     schau.glatt([...])   Cabochons    schau.aus()   zurück zum Spiel */
(function () {
  'use strict';
  const { D, spiel, bild } = window.digle, V = D.V3, Q = D.Quat, G = D.schliff; let szene = null, dreh = 0;
  const klar = D.STEINLISTE.filter((a) => D.EDEL[a].klar), alt = { szene: spiel.szene, schritt: spiel.schritt };
  const lager = new Map();
  function edelnetz(art, name, gross, farbe) {
    const k = [art, name, gross].join(); if (lager.has(k)) return lager.get(k);
    const b = G.bestwinkel(name, D.EDEL[art].n), e = G.entwurf(name, b), E = e.E.map((q) => [q[0], q[1], q[2], q[3] * gross]), m = G.netzAus(G.vielflach(E, 100), E); m.farbe = farbe; lager.set(k, m); return m;
  }
  function tafel(n, abstand, bau, was) {
    const sp = Math.ceil(Math.sqrt(n * 1.7)), ze = Math.ceil(n / sp), o = Object.assign({ el: 1.1, licht: [2.9, 2.5, 2], blende: 0.4, fov: 0.35 }, was), W = sp * abstand, H = ze * abstand;
    szene = () => {
      const ab = Math.max(H * 1.12, W * 1.12 / (innerWidth / innerHeight)) / (2 * Math.tan(o.fov / 2)), auge = [0, Math.sin(o.el) * ab, Math.cos(o.el) * ab], dinge = [];
      for (let i = 0; i < n; i++) dinge.push(...[].concat(bau(i, [((i % sp) - (sp - 1) / 2) * abstand, 0, (Math.floor(i / sp) - (ze - 1) / 2) * abstand])));
      return { auge, ziel: [0, 0, 0], fov: o.fov, fokus: ab, blende: o.blende, zeit: 1, lampe: [-W * 0.7, 260, -60], lampeZiel: [0, 0, 0], lampeFarbe: o.licht, radius: Math.max(W, H) * 0.75, fenster: 0.4, block: false, tisch: true, staubTisch: 0, dinge, dunkel: 0 };
    };
    spiel.szene = szene; spiel.schritt = function () { this.bewegt = 0; const w = innerWidth, h = innerHeight; this.K = this.K || this.kamera(w, h); };
    document.querySelectorAll('body > *:not(canvas)').forEach((x) => { x.style.visibility = 'hidden'; }); window.digle.runde(1 / 60);
  }
  const lage = (o, h, q) => Q.lage(q, [o[0], o[1] + h, o[2]], 1);
  window.schau = {
    klar, edelnetz,
    edel(arten, name, farbe, gross) {
      const n = Object.keys(G.SCHLIFFE), g = gross || 8;
      tafel(arten.length, 24, (i, o) => { const a = arten[i], s = name || n[i % n.length], m = edelnetz(a, s, g); return { netz: m, art: 'edel', stein: G.steinwerte(a, farbe || 0, g), M: lage(o, 8, Q.mal(Q.achse([1, 0, 0], 0.32 + dreh), Q.achse([0, 1, 0], 0.3))) }; });
    },
    roh(arten, farbe) { tafel(arten.length, 38, (i, o) => { const a = arten[i], m = D.muschel(a, farbe || 0), s = D.STOFF[a]; return { netz: m, art: 'muschel', stoff: s ? s.id : 0, muster: D.EDEL[a] && D.EDEL[a].muster, M: lage(o, m.halb[1], Q.achse([0, 1, 0], 0.3)), schaeden: [], glanz: s ? s.glanz : D.GLANZ[a], film: 0 }; }, { el: 1.0 }); },
    glatt(arten, name, farbe) {
      tafel(arten.length, 26, (i, o) => { const a = arten[i], n = name || ['cabrund', 'caboval', 'cabtropfen', 'kugel', 'scheibe'][i % 5], m = D.glatt(a, farbe || 0, n, 10), s = D.STOFF[a]; return { netz: m, art: 'muschel', stoff: s.id, blank: true, muster: D.EDEL[a].muster, M: lage(o, n === 'kugel' ? 10 : 2, Q.achse([1, 0, 0], 0.25)), schaeden: [], glanz: 0.08, film: 0 }; }, { el: 1.0 });
    },
    dreh(w) { dreh = w; }, aus() { delete spiel.szene; delete spiel.schritt; document.querySelectorAll('body > *').forEach((x) => { x.style.visibility = ''; }); }
  };
})();
