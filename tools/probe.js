/* Digle – Probespieler für die Entwicklung. Im Browser mit ?dev=1 laden:
     await import('/tools/probe.js'); await probe.fund(0); probe.lauf(5);
   Spielt über dieselben Eingaben wie ein Mensch und läuft auch in einem gedrosselten Fenster.
   Achtung: Es spielt im echten Spielstand. Zum Testen http://127.0.0.1:8170 öffnen, das hat einen eigenen Speicher
   und lässt den Stand unter http://localhost:8170 in Ruhe. */
(function () {
  'use strict';
  const g = window.digle, s = g.spiel, warte = (ms) => new Promise((r) => setTimeout(r, ms));
  const lauf = (sek, dt) => { const d = dt || 1 / 60; for (let i = 0; i < sek / d; i++) g.runde(d); };
  function auf(i, dx, dz) {
    const f = s.block.funde[i], x = f.ort[0] + (dx || 0), z = f.ort[2] + (dz || 0), q = s.projiziere([x, Math.max(0.1, s.block.hoehe(x, z)), z]); s.zeige(q[0], q[1]);
  }
  async function pinsle(i, sek, r) {
    s.nimm('pinsel'); auf(i); lauf(0.1); s.druecke();
    for (let t = 0; t < sek * 60; t++) { const a = t * 0.21, q = (r || 13) * (0.3 + 0.7 * Math.abs(Math.sin(t * 0.017))); auf(i, Math.cos(a) * q, Math.sin(a * 1.3) * q); g.runde(1 / 60); if (t % 15 === 0) await warte(2); }
    s.lass(); lauf(0.1);
  }
  // Legt einen Fund frei. grob = immer volle Kraft
  async function freilegen(i, grob) {
    const f = s.block.funde[i], r = Math.max(f.muschel.halb[0], f.muschel.halb[2]) + 3; let n = 0;
    for (; f.frei < 0.78 && n < 30; n++) {
      s.nimm('meissel');
      for (let k = 0; k < 6; k++) {
        const w = n * 1.1 + k * 2.4, q = r * Math.sqrt((k + 0.5) / 6); auf(i, Math.cos(w) * q, Math.sin(w) * q); lauf(0.2);
        const d = s.treffer && s.treffer.block ? s.block.abstand(f, s.treffer.p) : 0; if (d < 3.4) continue;
        s.schlage(grob ? 1 : d > 20 ? 1 : d > 12 ? 0.5 : 0); lauf(0.22); await warte(2);
      }
      if (f.frei > 0 || n > 3) await pinsle(i, 1.2, r);
    }
    return n;
  }
  // Führt Schaber, Nadel oder Pinsel sek Sekunden lang kreisend über einen Fund
  async function fuehre(w, i, sek, r) {
    s.nimm(w); auf(i); lauf(0.1); s.druecke();
    for (let t = 0; t < sek * 60; t++) { const a = t * 0.15, q = (r || 12) * (0.2 + 0.8 * Math.abs(Math.sin(t * 0.013))); auf(i, Math.cos(a) * q, Math.sin(a * 1.27) * q); g.runde(1 / 60); if (t % 15 === 0) await warte(2); }
    s.lass(); lauf(0.1);
  }
  async function birg(i) { s.nimm('hand'); auf(i); lauf(0.25); s.druecke(); lauf(0.9); return !!s.zeigt; }
  async function fund(i, grob) { const n = await freilegen(i, grob), da = await birg(i); return { runden: n, da, ...stand() }; }
  const stand = () => ({ funde: s.block.funde.map((f) => [f.art, +f.zustand.toFixed(2), +f.frei.toFixed(2), f.geborgen]), schlaege: s.zaehler.schlaege, ansicht: document.body.dataset.ansicht });
  window.probe = { lauf, warte, auf, pinsle, fuehre, freilegen, birg, fund, stand };
})();
/* Sucht ungültige Bildpunkte (NaN) über viele Kameralagen: await probe.pixel() muss { faul: 0 } melden. */
(function () {
  'use strict';
  const g = window.digle, s = g.spiel;
  function faul() {
    const gl = g.bild.gl; g.runde(1 / 60); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, d = new Float32Array(w * h * 4), l = [];
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, g.bild.fb2); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, d); const fehler = gl.getError(); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    if (fehler) throw new Error('readPixels ' + fehler);
    for (let i = 0; i < d.length; i += 4) if (!(d[i] + d[i + 1] + d[i + 2] + d[i + 3] < 9)) l.push([(i >> 2) % w, h - 1 - Math.floor((i >> 2) / w)]);
    return l;
  }
  window.probe.pixel = async () => {
    let bilder = 0, schlecht = 0, punkte = 0;
    for (let i = 0; i < 48; i++) {
      s.drehe(0.11, i % 8 < 4 ? 0.05 : -0.05); if (i % 12 === 5) s.zoome(1.15); if (i % 12 === 11) s.zoome(0.87);
      window.probe.lauf(0.25); const l = faul(); bilder++; if (l.length) { schlecht++; punkte += l.length; } if (i % 8 === 0) await window.probe.warte(2);
    }
    return { bilder, faul: schlecht, punkte };
  };
})();
