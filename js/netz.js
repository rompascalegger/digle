/* Digle – Oberfläche aus dem Zellraster (Surface Nets), Würfel für Würfel.
   Das Modul ist eine in sich geschlossene Funktion: Sie läuft direkt oder als Text
   in einem Web Worker. So klappt es auch per Doppelklick ohne Server. */
(function (D) {
  'use strict';

  function NetzModul() {
    const K = 32, S = K + 4;                 // Würfelkante und Ausschnitt mit Rand
    const dS = new Uint8Array(S * S * S), mS = new Uint8Array(S * S * S), fS = new Uint8Array(S * S * S), hS = new Uint8Array(S * S * S);
    const nummer = new Int32Array(S * S * S);
    let f32 = new Float32Array(5 * 4096), u8 = new Uint8Array(f32.buffer), i8 = new Int8Array(f32.buffer);
    let ind = new Uint32Array(6 * 4096);
    const SY = S, SZ = S * S;
    const ECKE = [0, 1, SY, SY + 1, SZ, SZ + 1, SZ + SY, SZ + SY + 1];
    const KANTEN = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

    function platzV(n) {
      if (n * 5 + 5 <= f32.length) return;
      const g = new Float32Array(f32.length * 2); g.set(f32);
      f32 = g; u8 = new Uint8Array(f32.buffer); i8 = new Int8Array(f32.buffer);
    }

    /* v: { dichte, mat, fern, haut?, nx, ny, nz }. boden = unter y 0 gilt als fest.
       Ergebnis: verschachtelte Punkte zu 20 Byte (3 float Ort, 4 int8 Normale,
       4 uint8: Fundabstand, Staub, Lockerheit, verwitterte Haut) und Dreiecke. */
    function bilde(v, cx, cy, cz, boden) {
      const ox = cx * K - 3, oy = cy * K - 3, oz = cz * K - 3, { nx, ny, nz } = v;
      let voll = 0;
      for (let k = 0, q = 0; k < S; k++) for (let j = 0; j < S; j++) {
        const y = oy + j, z = oz + k, zu = z < 0 || z >= nz || y >= ny;
        const unten = y < 0 && !zu;
        const basis = nx * ((unten ? 0 : y) + ny * z);
        for (let i = 0; i < S; i++, q++) {
          const x = ox + i;
          if (zu || x < 0 || x >= nx || (unten && !boden)) { dS[q] = 0; mS[q] = 0; fS[q] = 255; hS[q] = 0; continue; }
          const p = basis + x;
          dS[q] = v.dichte[p]; mS[q] = v.mat[p]; fS[q] = v.fern[p]; hS[q] = v.haut ? v.haut[p] : 0;
          if (dS[q] >= 128) voll++;
        }
      }
      if (voll === 0 || voll === S * S * S) return null;

      let nv = 0, ni = 0;
      nummer.fill(-1);
      const w = new Float64Array(8);
      for (let k = 1; k <= K + 1; k++) for (let j = 1; j <= K + 1; j++) for (let i = 1; i <= K + 1; i++) {
        const q = i + SY * j + SZ * k;
        let maske = 0;
        for (let e = 0; e < 8; e++) if (dS[q + ECKE[e]] >= 128) maske |= 1 << e;
        if (maske === 0 || maske === 255) continue;
        let px = 0, py = 0, pz = 0, n = 0;
        for (let e = 0; e < 12; e++) {
          const a = KANTEN[e][0], b = KANTEN[e][1];
          if (((maske >> a) & 1) === ((maske >> b) & 1)) continue;
          const da = dS[q + ECKE[a]], db = dS[q + ECKE[b]], t = (127.5 - da) / (db - da);
          px += (a & 1) + ((b & 1) - (a & 1)) * t;
          py += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
          pz += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
          n++;
        }
        px /= n; py /= n; pz /= n;
        let gx = 0, gy = 0, gz = 0, fern = 0, staub = 0, locker = 0, fest = 0, haut = 0;
        for (let e = 0; e < 8; e++) {
          w[e] = ((e & 1) ? px : 1 - px) * (((e >> 1) & 1) ? py : 1 - py) * ((e >> 2) ? pz : 1 - pz);
          const r = q + ECKE[e];
          gx += w[e] * (dS[r + 1] - dS[r - 1]);
          gy += w[e] * (dS[r + SY] - dS[r - SY]);
          gz += w[e] * (dS[r + SZ] - dS[r - SZ]);
          fern += w[e] * fS[r];
          if ((maske >> e) & 1) { fest++; haut += hS[r]; if (mS[r] === 255) staub++; else locker += mS[r]; }
        }
        const l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
        platzV(nv);
        const o = nv * 5, b = nv * 20;
        f32[o] = ox + i + px + 0.5 - nx / 2; f32[o + 1] = oy + j + py + 0.5; f32[o + 2] = oz + k + pz + 0.5 - nz / 2;
        i8[b + 12] = -gx / l * 127; i8[b + 13] = -gy / l * 127; i8[b + 14] = -gz / l * 127; i8[b + 15] = 0;
        u8[b + 16] = fern; u8[b + 17] = staub / fest * 255; u8[b + 18] = locker / fest; u8[b + 19] = haut / fest;
        nummer[q] = nv++;
      }

      const flaeche = (a, b, c, d, um) => {
        a = nummer[a]; b = nummer[b]; c = nummer[c]; d = nummer[d];
        if (ni + 6 > ind.length) { const g = new Uint32Array(ind.length * 2); g.set(ind); ind = g; }
        if (um) { const t = b; b = d; d = t; }
        const A = a * 5, B = b * 5, C = c * 5, E = d * 5;
        const ac = (f32[A] - f32[C]) ** 2 + (f32[A + 1] - f32[C + 1]) ** 2 + (f32[A + 2] - f32[C + 2]) ** 2;
        const bd = (f32[B] - f32[E]) ** 2 + (f32[B + 1] - f32[E + 1]) ** 2 + (f32[B + 2] - f32[E + 2]) ** 2;
        if (ac <= bd) { ind[ni++] = a; ind[ni++] = b; ind[ni++] = c; ind[ni++] = a; ind[ni++] = c; ind[ni++] = d; }
        else { ind[ni++] = a; ind[ni++] = b; ind[ni++] = d; ind[ni++] = b; ind[ni++] = c; ind[ni++] = d; }
      };
      for (let k = 2; k <= K + 1; k++) for (let j = 2; j <= K + 1; j++) for (let i = 2; i <= K + 1; i++) {
        const q = i + SY * j + SZ * k, a = dS[q] >= 128;
        if (a !== (dS[q + 1] >= 128)) flaeche(q - SY - SZ, q - SZ, q, q - SY, !a);
        if (a !== (dS[q + SY] >= 128)) flaeche(q - SZ - 1, q - 1, q, q - SZ, !a);
        if (a !== (dS[q + SZ] >= 128)) flaeche(q - 1 - SY, q - SY, q, q - 1, !a);
      }
      if (!ni) return null;
      return { punkte: f32.buffer.slice(0, nv * 20), dreiecke: ind.buffer.slice(0, ni * 4) };
    }
    return { bilde, K };
  }

  // Läuft im Worker: hält eine Kopie des Rasters und bekommt nur geänderte Ausschnitte.
  function ArbeiterRumpf(modul) {
    const N = modul(); let v = null;
    self.onmessage = (e) => {
      const m = e.data;
      if (m.start) { v = m.start; return; }
      const [x0, y0, z0, x1, y1, z1] = m.kasten;
      let q = 0;
      for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) {
        const p = x0 + v.nx * (y + v.ny * z), l = x1 - x0 + 1;
        v.dichte.set(m.dichte.subarray(q, q + l), p); v.mat.set(m.mat.subarray(q, q + l), p); q += l;
      }
      const netze = [], frei = [];
      for (const c of m.wuerfel) {
        const n = N.bilde(v, c[0], c[1], c[2], true);
        netze.push({ c, n }); if (n) frei.push(n.punkte, n.dreiecke);
      }
      self.postMessage({ auftrag: m.auftrag, netze }, frei);
    };
  }

  const direkt = NetzModul(), K = direkt.K;

  /* Baut die Oberfläche eines Blocks neu, wenn möglich nebenher.
     fertig(netze) bekommt alle Würfel eines Auftrags zusammen, damit nie ein Spalt aufblitzt. */
  class Netzer {
    constructor(block, fertig) {
      this.block = block; this.fertig = fertig; this.auftrag = 0; this.offen = 0; this.wartet = null;
      this.w = null;
      try {
        const text = '(' + ArbeiterRumpf + ')(' + NetzModul + ')';
        this.url = URL.createObjectURL(new Blob([text], { type: 'text/javascript' }));
        this.w = new Worker(this.url);
        this.w.onmessage = (e) => { this.offen--; this.fertig(e.data.netze); this.weiter(); };
        this.w.onerror = () => { this.ende(); this.offen = 0; this.alles(); };
        const { dichte, mat, fern, haut, nx, ny, nz } = block;
        this.w.postMessage({ start: { dichte, mat, fern, haut, nx, ny, nz } });
      } catch (err) { this.w = null; }
    }
    alles() { const b = this.block; this.kasten([0, 0, 0, b.nx - 1, b.ny - 1, b.nz - 1]); }
    // Meldet einen geänderten Bereich an. Mehrere Meldungen werden zusammengefasst.
    kasten(k) {
      if (!k) return;
      const w = this.wartet;
      this.wartet = w ? [Math.min(w[0], k[0]), Math.min(w[1], k[1]), Math.min(w[2], k[2]), Math.max(w[3], k[3]), Math.max(w[4], k[4]), Math.max(w[5], k[5])] : k.slice();
      this.weiter();
    }
    weiter() {
      if (!this.wartet || this.offen > 0) return;
      const k = this.wartet, b = this.block; this.wartet = null;
      const wuerfel = [], c = (g, d) => Math.max(0, Math.floor((g + 1 + d) / K));
      const mx = Math.floor(b.nx / K), my = Math.floor(b.ny / K), mz = Math.floor(b.nz / K);
      for (let z = c(k[2], -2); z <= Math.min(mz, c(k[5], 2)); z++)
        for (let y = c(k[1], -2); y <= Math.min(my, c(k[4], 2)); y++)
          for (let x = c(k[0], -2); x <= Math.min(mx, c(k[3], 2)); x++) wuerfel.push([x, y, z]);
      if (!this.w) { this.fertig(wuerfel.map((q) => ({ c: q, n: direkt.bilde(b, q[0], q[1], q[2], true) }))); return; }
      const dx = k[3] - k[0] + 1, n = dx * (k[4] - k[1] + 1) * (k[5] - k[2] + 1);
      const dichte = new Uint8Array(n), mat = new Uint8Array(n);
      for (let z = k[2], q = 0; z <= k[5]; z++) for (let y = k[1]; y <= k[4]; y++, q += dx) {
        const p = k[0] + b.nx * (y + b.ny * z);
        dichte.set(b.dichte.subarray(p, p + dx), q); mat.set(b.mat.subarray(p, p + dx), q);
      }
      this.offen++;
      this.w.postMessage({ auftrag: ++this.auftrag, kasten: k, dichte, mat, wuerfel }, [dichte.buffer, mat.buffer]);
    }
    ende() { if (this.w) { this.w.terminate(); URL.revokeObjectURL(this.url); this.w = null; } }
  }

  // Netz eines losen Brockens aus einem kleinen eigenen Raster
  function brockenNetz(v) {
    const teile = [];
    for (let z = 0; z <= Math.floor(v.nz / K); z++) for (let y = 0; y <= Math.floor(v.ny / K); y++) for (let x = 0; x <= Math.floor(v.nx / K); x++) {
      const n = direkt.bilde(v, x, y, z, false); if (n) teile.push(n);
    }
    return teile;
  }

  D.NetzModul = NetzModul; D.Netzer = Netzer; D.brockenNetz = brockenNetz;
})(globalThis.Digle = globalThis.Digle || {});
