/* Digle – Regeln ohne Anzeige: Formeln aus dem Konzept, Zufall, Inhalt der Blöcke.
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
      nadel: { r: 4, fest: 6, locker: 9, staub: 9, nah: 7, rest: 0, eben: 0, ruhe: 1 }
    },
    balg: { r: 21 },
    ausholen: 0.85,           // Sekunden bis zur vollen Kraft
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
  const ARTLISTE = Object.keys(ARTEN);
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
  const schonKraft = Math.log(Math.min(...ARTLISTE.map((a) => ARTEN[a].S)) / WERTE.meissel.eLeicht) / Math.log(WERTE.meissel.eVoll / WERTE.meissel.eLeicht);

  // Ausholen a von 0 (leichter Schlag) bis 1 (voller Schlag)
  function schlagwerte(a) {
    const m = WERTE.meissel, t = Math.min(1, Math.max(0, a));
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
    if (o.fehlend && o.fehlend.length && !arten.some((a) => o.fehlend.includes(a))) {
      arten[Math.floor(z() * 3)] = wahl(o.fehlend);
    }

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
  function nachweis(funde) {
    const arten = new Set(funde.map((f) => f.art));
    const beste = funde.reduce((m, f) => Math.max(m, f.z), 0);
    return { arten: arten.size, von: ARTLISTE.length, beste, erreicht: arten.size === ARTLISTE.length && beste >= 0.9 };
  }

  Object.assign(D, {
    BLOCK, WERTE, ARTEN, ARTLISTE, FARBEN,
    streuwert, zufall, volumen, schaden, sichererAbstand, wert, schlagwerte, schonKraft,
    inhalt, hinweis, tag, tagNummer, serie, nachweis
  });
})(globalThis.Digle = globalThis.Digle || {});
