/* Digle – alle Klänge aus Formeln, keine Tondateien.
   Jeder Schlag mischt drei Anteile: Werkzeug, Material und den Fund darunter.
   dumpf läuft von 0 (nichts in der Nähe) bis 1 (Fund direkt darunter). */
(function (D) {
  'use strict';
  const z = Math.random;

  class Ton {
    constructor() { this.laut = 0.8; this.musikAn = true; this.k = null; this.ruhe = 0; this.pinselZiel = 0; }
    // Browser erlauben Ton erst nach einer Eingabe.
    wecken() {
      if (this.k) { if (this.k.state === 'suspended') this.k.resume(); return; }
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      const k = this.k = new A();
      this.aus = k.createGain(); this.aus.gain.value = this.laut;
      const g = k.createDynamicsCompressor(); g.threshold.value = -14; g.ratio.value = 5; g.attack.value = 0.002; g.release.value = 0.12;
      this.aus.connect(g); g.connect(k.destination);
      this.rauschen = this.puffer(2, () => z() * 2 - 1);
      const raum = (dauer, form) => { const c = k.createConvolver(); c.buffer = this.puffer(dauer, (t) => (z() * 2 - 1) * Math.pow(1 - t / dauer, form), 2); return c; };
      this.hall = k.createGain(); this.hall.gain.value = 0.16; const h = raum(0.45, 5); this.hall.connect(h); h.connect(this.aus);
      this.weit = k.createGain(); this.weit.gain.value = 0.7; const w = raum(3.2, 2.6); this.weit.connect(w);
      this.musik = k.createGain(); this.musik.gain.value = 0; w.connect(this.musik); this.musik.connect(this.aus);
      // Pinsel: ein Dauergeräusch, dessen Pegel dem Tempo folgt
      const q = k.createBufferSource(); q.buffer = this.rauschen; q.loop = true;
      this.pF = k.createBiquadFilter(); this.pF.type = 'bandpass'; this.pF.frequency.value = 3400; this.pF.Q.value = 0.7;
      this.pG = k.createGain(); this.pG.gain.value = 0; q.connect(this.pF); this.pF.connect(this.pG); this.pG.connect(this.aus); q.start();
      // Wind auf dem Grat, nur am Berg zu hören
      const wq = k.createBufferSource(); wq.buffer = this.rauschen; wq.loop = true; wq.playbackRate.value = 0.7;
      this.wF = k.createBiquadFilter(); this.wF.type = 'bandpass'; this.wF.frequency.value = 340; this.wF.Q.value = 0.8;
      this.wG = k.createGain(); this.wG.gain.value = 0; wq.connect(this.wF); this.wF.connect(this.wG); this.wG.connect(this.aus); wq.start();
      this.naechste = k.currentTime + 2;
    }
    puffer(dauer, f, kanaele) {
      const n = Math.floor(dauer * this.k.sampleRate), b = this.k.createBuffer(kanaele || 1, n, this.k.sampleRate);
      for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = f(i / this.k.sampleRate); }
      return b;
    }
    pegel(v) { this.laut = v; if (this.k) this.aus.gain.setTargetAtTime(v, this.k.currentTime, 0.03); }

    ziel(n, trocken) { n.connect(trocken || this.aus); if (!trocken) n.connect(this.hall); }
    // Schwingung mit Ausklang; bis = Endfrequenz
    klang(f, dauer, staerke, o) {
      const k = this.k, p = o || {}, t = k.currentTime + (p.nach || 0), s = k.createOscillator(), g = k.createGain();
      s.type = p.form || 'sine'; s.frequency.setValueAtTime(f, t); if (p.bis) s.frequency.exponentialRampToValueAtTime(p.bis, t + dauer * 0.6);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(staerke, t + (p.an || 0.0015)); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
      s.connect(g); this.ziel(g, p.ziel); s.start(t); s.stop(t + dauer + 0.02);
    }
    stoss(art, f, Q, dauer, staerke, o) {
      const k = this.k, p = o || {}, t = k.currentTime + (p.nach || 0), s = k.createBufferSource(), b = k.createBiquadFilter(), g = k.createGain();
      s.buffer = this.rauschen; b.type = art; b.frequency.setValueAtTime(f, t); if (p.bis) b.frequency.exponentialRampToValueAtTime(p.bis, t + dauer); b.Q.value = Q;
      g.gain.setValueAtTime(staerke, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
      s.connect(b); b.connect(g); this.ziel(g); s.start(t, z() * 1.6); s.stop(t + dauer + 0.02);
    }

    // Meissel und Hammer oder Spitzhacke. aufFund: Die Spitze sitzt direkt auf der Schale. Fels klingt härter als Gips.
    schlag(kraft, dumpf, aufFund, hacke) {
      if (!this.k) return; const v = 0.45 + 0.55 * kraft, u = dumpf, y = (1 + (z() - 0.5) * 0.05) * (hacke ? 0.72 : 1);
      if (this.draussen) { this.stoss('bandpass', 3100 - 1300 * u, 1.4, 0.035, 0.5 * v); this.klang(1240 * y * (1 - 0.3 * u), 0.05, 0.13 * v, { form: 'triangle', bis: 820 * y }); if (hacke) this.klang(96, 0.2, 0.3 * v, { bis: 54 }); }
      [2130, 3480, 5210, 7350].forEach((f, i) => this.klang(f * y * (1 + (z() - 0.5) * 0.01), 0.15 / (1 + i * 0.5), 0.085 * v * (1 - 0.65 * u) / (1 + i * 0.6)));
      this.stoss('lowpass', 2100 - 1500 * u, 0.6, 0.07 + 0.05 * kraft, 0.62 * v);
      this.stoss('bandpass', 900 - 420 * u, 0.9, 0.05, 0.5 * v);
      this.klang(188 - 92 * u, 0.1 + 0.2 * u, (0.34 + 0.42 * u) * v, { bis: 92 - 34 * u });
      if (u > 0.25) this.klang(236 - 60 * u, 0.24, 0.12 * u * v, { form: 'triangle' });
      if (aufFund) { this.klang(3120 * y, 0.05, 0.16 * v); this.klang(4710 * y, 0.035, 0.1 * v); }
      this.rieseln(3 + kraft * 9, 0.05);
    }
    // Schaufel im Sand: ein langes Rauschen, über einem Fund dumpfer
    schaufeln(kraft, dumpf, aufFund) {
      if (!this.k) return; const v = 0.45 + 0.55 * kraft, u = dumpf;
      this.stoss('bandpass', 1900 - 800 * u, 0.6, 0.2 + 0.14 * kraft, 0.75 * v, { bis: 620 }); this.stoss('highpass', 4200, 0.5, 0.13, 0.2 * v); this.stoss('bandpass', 1100, 0.5, 0.34, 0.22 * v, { nach: 0.1, bis: 2600 });
      this.klang(150 - 60 * u, 0.12 + 0.16 * u, (0.12 + 0.4 * u) * v, { bis: 70 }); if (aufFund) { this.klang(2650, 0.06, 0.16 * v); this.klang(3980, 0.04, 0.08 * v); }
      this.rieseln(4 + kraft * 8, 0.14);
    }
    // Abklopfen: Der Unterschied zwischen hohl und voll muss deutlich sein.
    klopf(dumpf, aufFund) {
      if (!this.k) return; const u = dumpf, y = 1 + (z() - 0.5) * 0.03;
      this.stoss('lowpass', 3200 - 2500 * u, 0.7, 0.035, 0.42);
      this.klang((430 - 285 * u) * y, 0.055 + 0.21 * u, 0.36 + 0.2 * u, { bis: (330 - 225 * u) * y });
      this.klang((905 - 500 * u) * y, 0.04 + 0.08 * u, 0.13 * (1 - 0.6 * u), { form: 'triangle' });
      if (aufFund) this.klang(2650 * y, 0.07, 0.12);
    }
    // Schaden: im Freien scharf, unter Gips gedämpft
    knacken(dz, verdeckt) {
      if (!this.k) return; const n = 3 + Math.min(7, Math.round(dz * 40)), v = Math.min(1, 0.4 + dz * 5);
      for (let i = 0; i < n; i++) {
        const nach = i * i * 0.0045 + z() * 0.012, f = verdeckt ? 700 + z() * 700 : 2300 + z() * 3600;
        this.stoss('bandpass', f, 2.5, 0.014 + z() * 0.016, 0.9 * v * (1 - i / n * 0.6), { nach });
        this.klang(f * 0.55, 0.03, 0.16 * v, { nach, form: 'triangle' });
      }
      if (dz > 0.12) this.klang(verdeckt ? 300 : 1450, 0.16, 0.16 * v, { bis: verdeckt ? 170 : 880, nach: 0.02, form: 'triangle' });
    }
    rieseln(n, nach) {
      if (!this.k) return;
      for (let i = 0; i < n; i++) this.stoss('bandpass', 1500 + z() * 3800, 3, 0.012 + z() * 0.014, 0.05 + z() * 0.07, { nach: (nach || 0) + 0.03 + z() * z() * 0.55 });
    }
    poltern(v) { if (!this.k) return; this.klang(115, 0.13, 0.34 * v, { bis: 62 }); this.stoss('lowpass', 850, 0.7, 0.09, 0.5 * v); this.rieseln(7 * v, 0.02); }
    ablegen() { if (!this.k) return; this.klang(1850, 0.05, 0.06); this.klang(2790, 0.035, 0.04); this.stoss('lowpass', 1100, 0.7, 0.05, 0.16); }
    knarren(fest) {
      if (!this.k) return; const f = 170 + z() * 90;
      if (fest) this.stoss('bandpass', f * 5, 7, 0.05, 0.5); else this.stoss('bandpass', 1300, 1.2, 0.03, 0.06);
      if (fest) this.klang(f, 0.05, 0.07, { form: 'sawtooth' });
    }
    // Ein Fund löst sich aus dem Gips
    geborgen() { if (!this.k) return; this.stoss('lowpass', 500, 0.8, 0.18, 0.45, { bis: 2100 }); this.klang(196, 0.7, 0.09, { nach: 0.08, an: 0.05, bis: 294 }); }
    // Der erste Zipfel eines Funds: ein kurzes, helles Aufglitzern
    entdeckt() {
      if (!this.k) return;
      [880, 1174.7, 1568, 2349].forEach((f, i) => { this.klang(f, 0.9, 0.12, { nach: 0.09 + i * 0.075, an: 0.006, ziel: this.hall }); this.klang(f, 0.5, 0.065, { nach: 0.09 + i * 0.075, an: 0.006 }); });
      this.klang(293.7, 1.4, 0.12, { nach: 0.09, an: 0.05 });
    }
    // Fund sitzt locker: zwei weiche Töne nach oben
    locker() { if (!this.k) return; this.klang(523.3, 0.35, 0.08, { an: 0.008 }); this.klang(784, 0.6, 0.08, { nach: 0.11, an: 0.008 }); }
    zaehle(t) { if (!this.k) return; this.klang(420 + 620 * t, 0.05, 0.045, { form: 'triangle' }); }
    // Schluss des Zählens. rang 3 makellos, 2 sehr gut, 1 gut, 0 beschädigt
    stempel(rang, neu) {
      if (!this.k) return;
      this.klang(120, 0.16, 0.3, { bis: 70 }); this.stoss('lowpass', 900, 0.7, 0.06, 0.3);
      const l = [[311.1, 370], [392, 493.9, 587.3], [392, 493.9, 587.3, 784], [392, 587.3, 784, 987.8, 1174.7, 1568]][rang];
      l.forEach((f, i) => { this.klang(f, 1.7, 0.07, { nach: 0.05 + i * 0.07, an: 0.008 }); this.klang(f * 2, 0.8, 0.02, { nach: 0.05 + i * 0.07, an: 0.006, ziel: this.hall }); });
      if (neu) [1318.5, 1568, 2093].forEach((f, i) => this.klang(f, 0.9, 0.045, { nach: 0.5 + i * 0.09, an: 0.006 }));
    }
    // Dauergeräusch der schonenden Werkzeuge. Je näher am Fund, desto tiefer klingt der Schaber.
    pinsel(tempo, art, dumpf) {
      this.pinselZiel = Math.min(1, tempo); if (tempo > 0) { this.pinselArt = art || 'pinsel'; this.pinselDumpf = dumpf || 0; }
    }
    // Die Nadel tickt in schnellen kleinen Stichen.
    stich(dumpf) { if (!this.k) return; const u = dumpf || 0; this.stoss('bandpass', (3600 + z() * 1500) * (1 - 0.45 * u), 3, 0.016, 0.16); this.klang((2500 + z() * 500) * (1 - 0.4 * u), 0.018, 0.035); if (z() < 0.3) this.rieseln(1, 0.01); }
    // Stoss aus dem Blasebalg
    puste() {
      if (!this.k) return;
      this.stoss('bandpass', 700, 0.6, 0.26, 0.85, { bis: 2600 }); this.stoss('highpass', 3200, 0.5, 0.2, 0.12, { nach: 0.02 });
      this.klang(150, 0.12, 0.1, { bis: 95 }); this.stoss('bandpass', 1500, 5, 0.09, 0.1, { nach: 0.24, bis: 900 });
    }
    // Beim Ausholen: Ab hier kann ein Schlag einem Fund schaden.
    grenze() { if (!this.k) return; this.klang(587.3, 0.07, 0.06, { form: 'triangle', an: 0.004 }); }

    // Die Facette sitzt genau: eine kleine Glocke auf dem Ton, auf den das Singen gerade eingerastet ist
    treffer() { if (!this.k) return; [587.3, 880, 1174.7].forEach((f, i) => { this.klang(f, 0.9 - i * 0.2, 0.07 / (1 + i * 0.7), { nach: i * 0.035, an: 0.004 }); this.klang(f * 2, 0.6, 0.02, { nach: i * 0.035, an: 0.004, ziel: this.hall }); }); }
    // Schleifscheibe: Rauschen, Wasser und ein Singen, das mit der Tiefe steigt. In der richtigen Tiefe steht es still, darüber wird es schrill. laeuft = Drehzahl 0 bis 1
    schleif(druck, tiefe, laeuft) {
      if (!this.k) return; const k = this.k, t = k.currentTime;
      if (!this.sG) {
        if (!laeuft) return; const q = k.createBufferSource(); q.buffer = this.rauschen; q.loop = true; this.sF = k.createBiquadFilter(); this.sF.type = 'bandpass'; this.sF.Q.value = 1.6; this.sG = k.createGain(); this.sG.gain.value = 0; q.connect(this.sF); this.sF.connect(this.sG); this.sG.connect(this.aus); this.wasserF = k.createBiquadFilter(); this.wasserF.type = 'highpass'; this.wasserF.frequency.value = 5200; this.wasserG = k.createGain(); this.wasserG.gain.value = 0; q.connect(this.wasserF); this.wasserF.connect(this.wasserG); this.wasserG.connect(this.aus); q.start();
        this.sO = k.createOscillator(); this.sO.type = 'triangle'; this.oG = k.createGain(); this.oG.gain.value = 0; this.sO.connect(this.oG); this.oG.connect(this.aus); this.sO.start();
      }
      const zuTief = tiefe > 1 ? druck : 0, weg = Math.min(1, tiefe / 0.93); this.sG.gain.setTargetAtTime(0.018 * laeuft + 0.13 * druck + 0.12 * zuTief, t, 0.05); this.sF.frequency.setTargetAtTime(500 + 1300 * druck + 1100 * weg * druck + 1600 * zuTief, t, 0.05); this.wasserG.gain.setTargetAtTime(0.004 * laeuft + 0.03 * druck, t, 0.09);
      this.oG.gain.setTargetAtTime(0.008 * laeuft + (0.012 + 0.016 * weg * weg) * druck, t, 0.05); this.sO.frequency.setTargetAtTime(druck ? (zuTief ? 740 : 196 + 391.3 * weg) : 92 + 40 * laeuft, t, zuTief ? 0.03 : 0.05);
    }

    // Leise Einzeltöne. ruhe = 1 schaltet sie beim Freilegen ganz aus.
    takt(ruhe) {
      if (!this.k) return; const k = this.k, t = k.currentTime;
      const [grund, mehr, pegel, welle] = { pinsel: [2300, 2300, 0.2, 31], schaber: [1150, 900, 0.42, 47], nadel: [3000, 0, 0, 1], harke: [1500, 1700, 0.42, 23], kelle: [2100, 1100, 0.26, 17] }[this.pinselArt || 'pinsel'];
      this.pG.gain.setTargetAtTime(this.pinselZiel * pegel * (0.75 + 0.25 * Math.sin(t * welle)), t, 0.03);
      this.pF.frequency.setTargetAtTime((grund + mehr * this.pinselZiel) * (1 - 0.45 * (this.pinselDumpf || 0)), t, 0.05);
      // Brandung am Strand, im Takt der Wellen
      if (this.meer) { const w = 0.5 + 0.5 * Math.sin(t * 0.52), x = 0.5 + 0.5 * Math.sin(t * 0.91 + 1.3); this.wG.gain.setTargetAtTime(0.035 + 0.075 * w * w + 0.03 * x, t, 0.4); this.wF.frequency.setTargetAtTime(420 + 900 * w + 250 * x, t, 0.5); }
      else this.wG.gain.setTargetAtTime(this.draussen ? 0.05 + 0.035 * Math.sin(t * 0.43) + 0.02 * Math.sin(t * 1.13 + 2) : 0, t, 0.6); if (!this.meer) this.wF.frequency.setTargetAtTime(330 + 120 * Math.sin(t * 0.31) + 60 * Math.sin(t * 0.83), t, 0.5);
      this.musik.gain.setTargetAtTime(this.musikAn && !ruhe ? 0.5 : 0, t, ruhe ? 0.7 : 2.2);
      if (!this.musikAn || ruhe) { this.naechste = Math.max(this.naechste, t + 1.5); return; }
      if (t < this.naechste) return;
      const leiter = [146.8, 174.6, 196, 220, 261.6, 293.7, 349.2, 392, 440], tief = z() < 0.24;
      this.schritt = Math.max(0, Math.min(leiter.length - 1, (this.schritt === undefined ? 4 : this.schritt) + Math.round((z() - 0.5) * 5)));
      const f = tief ? leiter[Math.floor(z() * 3)] / 2 : leiter[this.schritt], l = 0.045 + z() * 0.03;
      this.klang(f, 2.8, l, { an: 0.02, ziel: this.weit }); this.klang(f * 2.003, 1.3, l * 0.28, { an: 0.012, ziel: this.weit });
      if (z() < 0.3) this.klang(f * 1.5, 2.4, l * 0.5, { an: 0.03, nach: 0.35, ziel: this.weit });
      // Von weit unten Kuhglocken
      if (this.draussen && z() < 0.22) { const g = [523, 587, 659, 698][Math.floor(z() * 4)] * 0.75; for (let i = 0; i < 3 + z() * 4; i++) { const n = i * (0.42 + z() * 0.16); this.klang(g, 0.7, 0.014, { nach: n, ziel: this.weit }); this.klang(g * 2.71, 0.35, 0.008, { nach: n, ziel: this.weit }); } }
      // Möwen in der Ferne
      if (this.meer && z() < 0.2) for (let i = 0, n = 2 + z() * 3; i < n; i++) { const g = 1500 + z() * 260; this.klang(g, 0.34, 0.011, { nach: i * 0.42, an: 0.04, bis: g * 0.66, form: 'triangle', ziel: this.weit }); }
      this.naechste = t + [0.7, 1.4, 1.4, 2.1, 2.8, 4.2][Math.floor(z() * 6)];
    }
  }
  D.Ton = Ton;
})(globalThis.Digle = globalThis.Digle || {});
