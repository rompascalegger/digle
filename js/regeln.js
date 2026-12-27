/* Digle – Regeln ohne Anzeige: Formeln aus dem Konzept, Zufall, Inhalt der Blöcke und Flöze.
   Längen in Millimetern, Volumen in Kubikzentimetern. Läuft auch in Node (tests/). */
(function (D) {
  'use strict';

  // ---------- Stellgrössen fürs Balancing ----------
  const BLOCK = { nx: 120, ny: 40, nz: 90 };          // 12 × 4 × 9 cm bei 1 mm je Zelle

  const WERTE = {
    kAbtrag: 0.12,            // cm³ je Energieeinheit bei Härte 1
    gips: {
      haerte: 1,
      beta: 1.4,              // wie stark Wasser aufweicht (Wasser kommt mit Stufe 2)
      leitung: 0.6           // Gips bröselt und schluckt Erschütterung; Sandstein = 1
    },
    meissel: {
      eLeicht: 4, eVoll: 12, lLeicht: 10, lVoll: 30,   // Konzepttabelle, λ in mm
      mehrLeicht: 1, mehrVoll: 1.9,                    // breite Klinge: Kräftige Schläge lösen überproportional viel
      klinge: 6                                        // halbe Breite der Schneide in mm
    },
    /* Schonende Werkzeuge. r = Reichweite in mm, die übrigen Werte sind Abtrag in mm je Sekunde nach Material.
       nah = Zuschlag dicht am Fund, rest = Schicht, die am Fund stehen bleibt, eben = 1: Buckel zuerst,
       ruhe = Wirkung ohne Bewegung. Sie rufen nie beschaedige() auf. */
    sanft: {
      pinsel: { r: 8, fest: 0.05, locker: 2.6, staub: 14, nah: 2.4, rest: 0, eben: 0, ruhe: 0.35 },
      schaber: { r: 9, fest: 6, locker: 9, staub: 6, nah: 0, rest: 0.8, eben: 1, ruhe: 0.3 },
      nadel: { r: 4, fest: 6, locker: 9, staub: 9, nah: 7, rest: 0, eben: 0, ruhe: 1 },
      harke: { r: 10, fest: 8, locker: 11, staub: 12, nah: 0, rest: 0.8, eben: 1, ruhe: 0.25 },
      kelle: { r: 5, fest: 8, locker: 11, staub: 11, nah: 7, rest: 0, eben: 0, ruhe: 0.6 }
    },
    balg: { r: 21 },
    ausholen: 0.85,           // Sekunden bis zur vollen Kraft
    /* Am Berg. Härten je Schicht: Ein Schlag löst in hartem Gestein weniger. Fels leitet die Erschütterung besser als Gips. */
    fels: { haerte: 1, beta: 0, leitung: 0.72, deck: 1.6, floez: 0.8, lehm: 0.4, lehmDicke: 2.6 },
    // Die Spitzhacke reisst grosse Stücke heraus. Dafür schadet sie viel früher als der Meissel.
    pickel: { eLeicht: 5, eVoll: 16, lLeicht: 10, lVoll: 30, mehrLeicht: 1.1, mehrVoll: 2.5, klinge: 0 },
    // Am Strand. Trockener Sand liegt locker, nasser ist etwas fester. steil = Höhe je mm, ab der eine Wand nachrutscht
    sand: { haerte: 1, beta: 0, leitung: 0.55, trocken: 0.7, nass: 1, steil: 2.1 },
    schaufel: { eLeicht: 3.8, eVoll: 13.5, lLeicht: 10, lVoll: 29, mehrLeicht: 1.5, mehrVoll: 2.3, klinge: 7 },
    reicheAder: 300,          // Gramm Erz, dann steckt in der nächsten Wand sicher ein neues Mineral
    kruste: 1.5,              // mm am Fund, die der Meissel stehen lässt
    bergenSicher: 0.75,       // ab diesem freien Anteil löst sich ein Fund schadlos
    bergenZug: 0.85,          // Sekunden ziehen
    bruchFaktor: 0.7,         // Schaden je fehlendem freien Anteil beim zu frühen Ziehen
    zustandMin: 0.04
  };

  /* S = Belastungsgrenze, R = Robustheit, groesse = längste Seite, hoehe = grobe Bauhöhe.
     Ein leichter Schlag hat Energie 4, ein voller 12: Alles unter S prallt an der Schale ab, auch direkt darauf.
     Der stärkste mögliche Treffer kostet (12 − S) / R, also 8 bis 10 %. */
  const ARTEN = {
    kamm:   { S: 6, R: 60, groesse: 31, hoehe: 11, hinweis: 'gerippt' },
    herz:   { S: 7, R: 55, groesse: 27, hoehe: 12, hinweis: 'gerippt' },
    turban: { S: 7.5, R: 55, groesse: 25, hoehe: 20, hinweis: 'gewunden' },
    turm:   { S: 6.2, R: 62, groesse: 36, hoehe: 12, hinweis: 'gewunden' },
    kauri:  { S: 8, R: 52, groesse: 27, hoehe: 12, hinweis: 'glatt' }
  };
  const ARTLISTE = Object.keys(ARTEN);                 // die fünf aus dem Gipsblock
  Object.assign(ARTEN, D.MEER);
  const BUCHTEN = D.BUCHTEN, BUCHTLISTE = Object.keys(BUCHTEN), MUSCHELLISTE = [].concat(...BUCHTLISTE.map((k) => BUCHTEN[k].arten));

  // Mineralien am Berg, gleiche Masse und Einheiten. Sie liegen flach im Flöz, hoehe zählt quer dazu.
  const STEINE = {
    malachit:     { S: 7, R: 55, groesse: 28, hoehe: 12 },
    azurit:       { S: 6.2, R: 60, groesse: 25, hoehe: 18 },
    kupfer:       { S: 9, R: 48, groesse: 29, hoehe: 11 },
    tigerauge:    { S: 8.5, R: 50, groesse: 30, hoehe: 13 },
    granat:       { S: 8, R: 52, groesse: 24, hoehe: 16 },
    pyrit:        { S: 6.6, R: 58, groesse: 25, hoehe: 18 },
    amethyst:     { S: 6.4, R: 60, groesse: 32, hoehe: 18 },
    bergkristall: { S: 6, R: 62, groesse: 35, hoehe: 13 },
    gold:         { S: 9.5, R: 46, groesse: 21, hoehe: 10, selten: 0.35 }
  };
  // Alle übrigen Steine, die Adern und die Muscheln vom Strand stehen in katalog.js
  Object.assign(STEINE, D.KATALOG_ARTEN);
  Object.assign(ARTEN, STEINE);
  // Was in welcher Ader steckt. dichte in g/cm³ für die Erzwaage.
  const FLOEZE = {}; for (const k in D.ADERN) FLOEZE[k] = { arten: D.ADERN[k].arten, dichte: D.ADERN[k].dichte };
  const FLOEZLISTE = Object.keys(FLOEZE), STEINLISTE = [].concat(...FLOEZLISTE.map((k) => FLOEZE[k].arten));
  const liste = (welt) => (welt === 'berg' ? STEINLISTE : MUSCHELLISTE);
  const weltVon = (art) => (STEINE[art] ? 'berg' : 'tisch');
  const FARBEN = 3;                                    // Farbvarianten je Art

  // ---------- Zufall mit Startwert ----------
  function streuwert(text) {
    let h = 2166136261;
    const s = String(text);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
    return h >>> 0;
  }
  function zufall(saat) {
    let a = typeof saat === 'number' ? saat >>> 0 : streuwert(saat);
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- Formeln aus dem Konzept ----------
  // V = k·E / (H0 · e^(−β·w))
  function volumen(E, material, feuchte) {
    return WERTE.kAbtrag * E / (material.haerte * Math.exp(-material.beta * (feuchte || 0)));
  }
  // ΔZ = max(0, E·e^(−d/λ) − S) / R
  function schaden(E, d, lambda, S, R) {
    return Math.max(0, E * Math.exp(-d / lambda) - S) / R;
  }
  // d_sicher = λ · ln(E/S) für E > S
  function sichererAbstand(E, S, lambda) {
    return E > S ? lambda * Math.log(E / S) : 0;
  }
  // W = B · Z^1,5 · (1 + D/2)
  function wert(B, Z, dok) { return B * Math.pow(Z, 1.5) * (1 + dok / 2); }

  // Bis zu diesem Ausholen hält jede Schale einen Schlag schadlos aus.
  const grenzeVon = (w) => Math.log(Math.min(...Object.keys(ARTEN).map((a) => ARTEN[a].S)) / w.eLeicht) / Math.log(w.eVoll / w.eLeicht);
  const schonKraft = grenzeVon(WERTE.meissel), schonKraftVon = (werkzeug) => (werkzeug === 'pickel' || werkzeug === 'schaufel' ? grenzeVon(WERTE[werkzeug]) : schonKraft);

  // Ausholen a von 0 (leichter Schlag) bis 1 (voller Schlag)
  function schlagwerte(a, werkzeug) {
    const m = WERTE[werkzeug || 'meissel'], t = Math.min(1, Math.max(0, a));
    return {
      E: m.eLeicht * Math.pow(m.eVoll / m.eLeicht, t),
      lambda: m.lLeicht * Math.pow(m.lVoll / m.lLeicht, t),
      mehr: m.mehrLeicht + (m.mehrVoll - m.mehrLeicht) * t
    };
  }

  // ---------- Inhalt eines Blocks ----------
  function passt(neu, liste, luft) {
    for (const f of liste) {
      const ra = ARTEN[f.art].groesse / 2, rb = ARTEN[neu.art].groesse / 2;
      const seitlich = Math.hypot(f.x - neu.x, f.z - neu.z) - ra - rb;
      const oben = f.tiefe < neu.tiefe ? f : neu, unten = oben === f ? neu : f;
      const senkrecht = unten.tiefe - (oben.tiefe + ARTEN[oben.art].hoehe);
      if (seitlich < luft && senkrecht < 4) return false;
    }
    return true;
  }

  // Zieht eine Art, seltene seltener
  function ziehe(l, z) { let s = 0; for (const a of l) s += ARTEN[a].selten || 1; s *= z(); for (const a of l) { s -= ARTEN[a].selten || 1; if (s <= 0) return a; } return l[0]; }
  // Muscheln vom Strand, die auch in den Gipsblock passen
  const GAST = 0.2, GAESTE = MUSCHELLISTE.filter((a) => !ARTLISTE.includes(a) && ARTEN[a].hoehe <= 21);

  /* saat: beliebiger Text. opt.erster: fester Lehraufbau des allerersten Blocks.
     opt.fehlend: Arten, von denen eine garantiert vorkommen muss. */
  function inhalt(saat, opt) {
    const o = opt || {}, z = zufall('inhalt:' + saat);
    const wahl = (l) => l[Math.floor(z() * l.length)];
    let arten = [wahl(ARTLISTE), wahl(ARTLISTE), wahl(ARTLISTE)];
    if (o.erster) {
      // Drei verschiedene, damit der erste Tisch abwechslungsreich aussieht.
      const topf = ARTLISTE.slice(); arten = [];
      while (arten.length < 3) arten.push(topf.splice(Math.floor(z() * topf.length), 1)[0]);
    }
    // Ab und zu steckt ein Gast vom Strand im Gips. Eigener Zufall, damit die Lage der übrigen gleich bleibt.
    const g = zufall('gast:' + saat); if (!o.erster) arten = arten.map((a) => (g() < GAST ? ziehe(GAESTE, g) : a));
    const neu5 = (o.fehlend || []).filter((a) => ARTLISTE.includes(a) || GAESTE.includes(a));
    if (neu5.length && !arten.some((a) => neu5.includes(a))) arten[Math.floor(z() * 3)] = wahl(neu5);

    const funde = [];
    const neu = (art, x, zz, tiefe) => ({
      art, farbe: Math.floor(z() * FARBEN), x, z: zz, tiefe,
      drehung: z() * Math.PI * 2, neigungX: (z() - 0.5) * 0.6, neigungZ: (z() - 0.5) * 0.6
    });

    if (o.erster) {
      // 1: knapp unter der Oberfläche. 2: tiefer. 3: direkt neben 2.
      const f1 = neu(arten[0], -30 + (z() - 0.5) * 6, 12 + (z() - 0.5) * 8, 4);
      const f2 = neu(arten[1], 13, -10, 14);
      const abstand = (ARTEN[arten[1]].groesse + ARTEN[arten[2]].groesse) / 2 + 2;
      const w = 0.62;
      const f3 = neu(arten[2], 13 + Math.cos(w) * abstand, -10 + Math.sin(w) * abstand, 13);
      f1.neigungX *= 0.4; f1.neigungZ *= 0.4;
      funde.push(f1, f2, f3);
    } else {
      for (let luft = 7; funde.length < 3; luft -= 0.5) {
        funde.length = 0;
        for (const art of arten) {
          const r = ARTEN[art].groesse / 2, h = ARTEN[art].hoehe;
          for (let v = 0; v < 120; v++) {
            const f = neu(art,
              (z() * 2 - 1) * (BLOCK.nx / 2 - 6 - r),
              (z() * 2 - 1) * (BLOCK.nz / 2 - 6 - r),
              4 + z() * (BLOCK.ny - 4 - h - 5));
            if (passt(f, funde, luft)) { funde.push(f); break; }
          }
        }
      }
    }
    return funde.map((f, i) => Object.assign({ nr: i }, f));
  }

  // Grober Hinweis für die Blockwahl: eine der drei Formen, nie die genaue Art.
  function hinweis(saat, funde) {
    return ARTEN[funde[Math.floor(zufall('hinweis:' + saat)() * funde.length)].art].hinweis;
  }

  // ---------- Flöz ----------
  /* Lage des Flözes in einer Wand: eine geneigte, leicht gewellte Schicht. Dieselbe Formel steht im Shader,
     deshalb läuft das Band im Gelände nahtlos weiter. */
  function floezLage(saat, typ) {
    const z = zufall('floez:' + saat), neig = 0.17 + z() * 0.09, w = (z() < 0.5 ? 0 : Math.PI) + (z() - 0.5) * 1.3, mitte = 18 + z() * 2;
    const n = [Math.sin(neig) * Math.cos(w), Math.cos(neig), Math.sin(neig) * Math.sin(w)];
    return { typ, hang: D.berg.variante(saat), n, o: n[1] * mitte, a: z() * 6.283, b: z() * 6.283, halb: 7 + z() * 1.2 };
  }
  // Abstand von der Mittelfläche, quer zur Schicht. Unter halb liegt ein Punkt im Flöz.
  const floezAbstand = (l, x, y, z) => l.n[0] * x + l.n[1] * y + l.n[2] * z - l.o + 1.5 * Math.sin(x / 17 + l.a) + 1.2 * Math.sin(z / 13 + l.b);
  const floezHoehe = (l, x, z) => (l.o - l.n[0] * x - l.n[2] * z - 1.5 * Math.sin(x / 17 + l.a) - 1.2 * Math.sin(z / 13 + l.b)) / l.n[1];

  /* Drei Mineralien, flach im Flöz. opt.fehlend: Arten, von denen eine sicher vorkommt (reiche Ader). */
  function wandInhalt(saat, typ, opt) {
    const o = opt || {}, z = zufall('wand:' + saat), l = floezLage(saat, typ), arten = FLOEZE[typ].arten;
    const zieh = () => ziehe(arten, z), wahl = [zieh(), zieh(), zieh()], neu = (o.fehlend || []).filter((a) => arten.includes(a));
    if (neu.length && !wahl.some((a) => neu.includes(a))) wahl[Math.floor(z() * 3)] = neu[Math.floor(z() * neu.length)];
    // Rundum muss Fels darüber liegen, sonst schaut der Fund schon aus der Wand: höchste erlaubte Mitte an dieser Stelle
    const H = D.berg.hang(l.hang).rasterHoehen(), decke = (x, q) => H[Math.round(x + BLOCK.nx / 2 + 0.5) + (BLOCK.nx + 2) * Math.round(q + BLOCK.nz / 2 + 0.5)];
    const hoechstens = (x, q, r, h, rand) => { let m = decke(x, q) - h; for (let k = 0; k < 16; k++) { const w = k * Math.PI / 4, e = k < 8 ? r + 2.5 : r * 0.55; m = Math.min(m, decke(x + Math.cos(w) * e, q + Math.sin(w) * e) - (k < 8 ? 0 : h * 0.8)); } return m - rand; };
    let funde = [];
    for (let luft = 6; funde.length < 3 && luft > -20; luft -= 0.12) {
      funde = []; const rand = Math.max(1, Math.min(3.6, 3.4 + luft * 0.3));
      for (const art of wahl) {
        const r = ARTEN[art].groesse / 2, h = ARTEN[art].hoehe / 2;
        for (let v = 0; v < 160; v++) {
          const x = (z() * 2 - 1) * (BLOCK.nx / 2 - 11 - r), zz = (z() * 2 - 1) * (BLOCK.nz / 2 - 11 - r), mitte = floezHoehe(l, x, zz), y = Math.min(mitte, hoechstens(x, zz, r, h, rand));
          if (y < h + 4 || y < mitte - 5 || !funde.every((f) => Math.hypot(f.x - x, f.y - y, f.z - zz) > r + ARTEN[f.art].groesse / 2 + luft)) continue;
          // Grundfläche in die Schicht legen: Ry(d)·Rx(a)·Rz(b) dreht die Hochachse auf die Flözrichtung
          const d = z() * Math.PI * 2, nx = Math.cos(d) * l.n[0] - Math.sin(d) * l.n[2], nz = Math.sin(d) * l.n[0] + Math.cos(d) * l.n[2];
          funde.push({ art, farbe: Math.floor(z() * FARBEN), x, y, z: zz, tiefe: BLOCK.ny - y - h, drehung: d, neigungX: Math.atan2(nz, l.n[1]) + (z() - 0.5) * 0.16, neigungZ: -Math.asin(nx) + (z() - 0.5) * 0.16 });
          break;
        }
      }
    }
    return funde.map((f, i) => Object.assign({ nr: i }, f));
  }

  // ---------- Bucht ----------
  /* Drei Muscheln im Sand, ganz bedeckt und flach gelegen. opt.fehlend wie oben. */
  function buchtInhalt(saat, bucht, opt) {
    const o = opt || {}, z = zufall('bucht:' + saat), arten = BUCHTEN[bucht].arten, H = D.strand.kueste(bucht, D.strand.variante(saat)).rasterHoehen();
    const wahl = [ziehe(arten, z), ziehe(arten, z), ziehe(arten, z)], neu = (o.fehlend || []).filter((a) => arten.includes(a));
    if (neu.length && !wahl.some((a) => neu.includes(a))) wahl[Math.floor(z() * 3)] = neu[Math.floor(z() * neu.length)];
    const hoch = (x, q) => H[Math.round(x + BLOCK.nx / 2 + 0.5) + (BLOCK.nx + 2) * Math.round(q + BLOCK.nz / 2 + 0.5)];
    let funde = [];
    for (let luft = 9; funde.length < 3 && luft > -20; luft -= 0.25) {
      funde = []; const not = Math.min(1, (9 - luft) / 12), deck = 2.2 - not, unten = 3.6 - 0.8 * not;      // wird es eng, darf es knapper werden
      for (const art of wahl) {
        const a = ARTEN[art], r = a.groesse / 2;
        for (let v = 0; v < 160; v++) {
          const x = (z() * 2 - 1) * (BLOCK.nx / 2 - 9.5 - r), q = (z() * 2 - 1) * (BLOCK.nz / 2 - 9.5 - r), kipp = Math.min(0.3, 4 / r), nX = (z() * 2 - 1) * kipp, nZ = (z() * 2 - 1) * kipp, h = a.hoehe / 2 + r * 0.55 * Math.max(Math.abs(nX), Math.abs(nZ));
          let decke = hoch(x, q); for (let k = 0; k < 12; k++) { const w = k * Math.PI / 6; decke = Math.min(decke, hoch(x + Math.cos(w) * r, q + Math.sin(w) * r)); }
          const platz = decke - deck - 2 * h - unten; if (platz < 0 || !funde.every((f) => Math.hypot(f.x - x, f.z - q) > r + ARTEN[f.art].groesse / 2 + luft)) continue;
          const y = decke - deck - h - z() * platz; funde.push({ art, farbe: Math.floor(z() * FARBEN), x, y, z: q, tiefe: BLOCK.ny - y - h, drehung: z() * Math.PI * 2, neigungX: nX, neigungZ: nZ }); break;
        }
      }
    }
    return funde.map((f, i) => Object.assign({ nr: i }, f));
  }

  // ---------- Tagesblock ----------
  const TAG_EINS = Date.UTC(2026, 11, 27);
  const zwei = (n) => String(n).padStart(2, '0');
  function tag(datum) {
    const d = datum || new Date();
    return d.getFullYear() + '-' + zwei(d.getMonth() + 1) + '-' + zwei(d.getDate());
  }
  function tagNummer(t) {
    const [j, m, d] = t.split('-').map(Number);
    return Math.round((Date.UTC(j, m - 1, d) - TAG_EINS) / 86400000) + 1;
  }

  // Tage in Folge bis heute, an denen mindestens ein Fund geborgen wurde. Wer heute noch nicht gespielt hat,
  // behält die Serie von gestern.
  function serie(tage, heute) {
    const [j, m, d] = heute.split('-').map(Number), zaehlt = (k) => { const e = tage[tag(new Date(j, m - 1, d - k))]; return !!e && e.z.length > 0; };
    let n = 0; for (let k = tage[heute] ? 0 : 1; zaehlt(k); k++) n++;
    return n;
  }

  // ---------- Nachweis für Stufe 2 ----------
  // verkauft: { art: Anzahl }, diese Arten gelten weiter als entdeckt
  function nachweis(alle, welt, verkauft) {
    const l = liste(welt), funde = alle.filter((f) => l.includes(f.art)), arten = new Set(funde.map((f) => f.art).concat(Object.keys(verkauft || {}).filter((a) => l.includes(a))));
    const beste = funde.reduce((m, f) => Math.max(m, f.z), 0);
    return { arten: arten.size, von: l.length, beste, erreicht: arten.size === l.length && beste >= 0.9 };
  }

  Object.assign(D, {
    BLOCK, WERTE, ARTEN, ARTLISTE, MUSCHELLISTE, BUCHTLISTE, STEINLISTE, FLOEZE, FLOEZLISTE, FARBEN, liste, weltVon, buchtInhalt, GAESTE,
    streuwert, zufall, volumen, schaden, sichererAbstand, wert, schlagwerte, schonKraft, schonKraftVon,
    inhalt, hinweis, floezLage, floezAbstand, floezHoehe, wandInhalt, tag, tagNummer, serie, nachweis
  });
})(globalThis.Digle = globalThis.Digle || {});
