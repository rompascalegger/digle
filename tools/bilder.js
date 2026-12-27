/* Digle – macht die kleinen Bilder aller Arten für bilder/arten.webp aus denselben Körpern wie im Spiel.
   Im Browser mit ?dev=1 laden:  await import('/tools/bilder.js'); const b = await bilder.mache(); bilder.speichere(b)
   Danach die Datei nach bilder/arten.webp legen. Die Reihenfolge steht in js/bilder.js und muss D.MUSCHELLISTE + D.STEINLISTE sein. */
(function () {
  'use strict';
  const { D, spiel, bild, Stand } = window.digle, V = D.V3, Q = D.Quat, KACHEL = 96, SPALTEN = 12, NAH = 0.92, arten = D.MUSCHELLISTE.concat(D.STEINLISTE), warte = (ms) => new Promise((r) => setTimeout(r, ms));
  function szene(art, grund) {
    const el = 0.92, fov = 0.22, dinge = []; let r = 10;
    if (art) {
      const m = D.muschel(art, 0), s = D.STOFF[art], stein = !!D.EDEL[art], q = stein ? Q.mal(Q.achse([1, 0, 0], 0.12), Q.achse([0, 1, 0], 0.45)) : Q.achse([0, 1, 0], 0.3); r = 0;
      // Umkreis aus der Sicht der Kamera
      const M = Q.lage(q, [0, 0, 0], 1), h = [0, Math.cos(el), -Math.sin(el)], P = m.huelle.pos, box = [9e9, -9e9, 9e9, -9e9];
      for (let i = 0; i < P.length; i += 3) { const p = [0, 1, 2].map((a) => M[a] * P[i] + M[4 + a] * P[i + 1] + M[8 + a] * P[i + 2]), y = V.punkt(p, h); box[0] = Math.min(box[0], p[0]); box[1] = Math.max(box[1], p[0]); box[2] = Math.min(box[2], y); box[3] = Math.max(box[3], y); }
      r = Math.max(box[1] - box[0], box[3] - box[2]) / 2; const mx = (box[0] + box[1]) / 2, my = (box[2] + box[3]) / 2;
      dinge.push({ netz: m, art: 'muschel', stoff: s ? s.id : 0, muster: stein ? D.EDEL[art].muster : undefined, M: Q.lage(q, [-mx, -my * h[1], -my * h[2]], 1), schaeden: [], glanz: s ? s.glanz : D.GLANZ && D.GLANZ[art] !== undefined ? D.GLANZ[art] : 0.35, puls: 0, licht: 1 });
    }
    const ab = r / (NAH * Math.tan(fov / 2));
    return { auge: [0, Math.sin(el) * ab, Math.cos(el) * ab], ziel: [0, 0, 0], fov, fokus: ab, blende: 0, zeit: 1, lampe: [-r * 9, r * 16, r * 5], lampeZiel: [0, 0, 0], lampeFarbe: D.EDEL[art] ? [2.9, 2.6, 2.2] : [2.1, 1.85, 1.5], radius: r * 1.7, fenster: 0.55, block: false, tisch: false, staubTisch: 0, dinge, dunkel: 0, grund };
  }
  const flaeche = (n, m) => { const c = document.createElement('canvas'); c.width = n; c.height = m || n; return c; };
  async function mache() {
    const zeilen = Math.ceil(arten.length / SPALTEN), blatt = flaeche(SPALTEN * KACHEL, zeilen * KACHEL), b = blatt.getContext('2d'), alt = { s: spiel.szene, t: spiel.schritt }, n = Math.min(bild.w, bild.h), lese = flaeche(n), l = lese.getContext('2d', { willReadFrequently: true });
    const foto = (art, grund) => { bild.zeichne(szene(art, grund)); l.clearRect(0, 0, n, n); l.drawImage(bild.gl.canvas, (bild.w - n) / 2, (bild.h - n) / 2, n, n, 0, 0, n, n); return l.getImageData(0, 0, n, n); };
    // Zweimal fotografieren, vor Schwarz und vor Grau: Wo sich nichts ändert, ist der Körper
    const leerA = foto(null, [0, 0, 0]).data, leerB = foto(null, [0.5, 0.5, 0.5]).data, fehlt = [];
    for (let i = 0; i < arten.length; i++) {
      const A = foto(arten[i], [0, 0, 0]), B = foto(arten[i], [0.5, 0.5, 0.5]).data, a = A.data; let da = 0;
      for (let k = 0; k < a.length; k += 4) {
        const voll = leerB[k] + leerB[k + 1] + leerB[k + 2] - leerA[k] - leerA[k + 1] - leerA[k + 2], d = B[k] + B[k + 1] + B[k + 2] - a[k] - a[k + 1] - a[k + 2], al = Math.min(1, Math.max(0, 1 - d / Math.max(1, voll)));
        const e = al > 0.94 ? 1 : al < 0.05 ? 0 : al; a[k + 3] = e * 255; if (e) { da++; for (let j = 0; j < 3; j++) a[k + j] = Math.min(255, a[k + j] / e); }
      }
      if (da < n * n * 0.05) fehlt.push(arten[i]);
      l.putImageData(A, 0, 0); let q = lese, g = n;
      while (g > KACHEL * 2) { const h = Math.max(KACHEL, Math.round(g / 2)), c = flaeche(h), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(q, 0, 0, g, g, 0, 0, h, h); q = c; g = h; }
      b.imageSmoothingQuality = 'high'; b.drawImage(q, 0, 0, g, g, (i % SPALTEN) * KACHEL, Math.floor(i / SPALTEN) * KACHEL, KACHEL, KACHEL);
      if (i % 8 === 7) await warte(1);
    }
    const blob = await new Promise((r) => blatt.toBlob(r, 'image/webp', 0.82)); blob.info = { spalten: SPALTEN, zeilen, arten: arten.length, fehlt, kB: Math.round(blob.size / 1024) }; blob.blatt = blatt; return blob;
  }
  function speichere(blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'arten.webp'; a.click(); }
  window.bilder = { mache, speichere, szene, arten };
})();
