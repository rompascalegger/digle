/* Digle – Spielstand, nur lokal im Browser.
   localStorage: Sammlung, Tage, Einstellungen. IndexedDB: der angefangene Block und die angefangene Wand (Raster). */
(function (D) {
  'use strict';
  const NAME = 'digle.v1', FORM = 1;
  const leer = () => ({
    v: 1, kennung: Math.random().toString(36).slice(2, 10), sprache: null, funde: [], bloecke: 0, naechster: 0, ohneNeu: 0, tage: {},
    welt: 'tisch', buchten: 0, waende: 0, erz: 0, erzTotal: 0,     // Berg: Erz bis zur nächsten reichen Ader und insgesamt, in Gramm
    geld: 0, verkauft: {},                             // Taler vom Juwelier, verkaufte Stücke je Art
    erze: {},                                          // Vorrat je Ader in Gramm, daraus entstehen Fassungen
    opt: { laut: 0.8, musik: true, fest: null, guete: 'auto', ruhig: false }, gelernt: {}
  });

  function lies() {
    try {
      const s = JSON.parse(localStorage.getItem(NAME)); if (!s || s.v !== 1) return leer();
      const l = leer(); return Object.assign(l, s, { opt: Object.assign(l.opt, s.opt), gelernt: s.gelernt || {}, erze: s.erze || {}, verkauft: s.verkauft || {} });
    } catch (e) { return leer(); }
  }

  const Stand = {
    d: lies(),
    schreib() { try { localStorage.setItem(NAME, JSON.stringify(this.d)); return true; } catch (e) { return false; } },
    loesche() { this.d = leer(); try { localStorage.removeItem(NAME); } catch (e) { /* gesperrt */ } return Promise.all([this.blockWeg(), this.blockWeg('berg'), this.blockWeg('strand')]); },

    // ---------- Angefangener Block ----------
    db() {
      return this._db || (this._db = new Promise((ok, nein) => {
        const r = indexedDB.open('digle', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('block');
        r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error);
      }));
    },
    async mit(art, f) {
      try {
        const db = await this.db();
        return await new Promise((ok, nein) => { const t = db.transaction('block', art), r = f(t.objectStore('block')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => nein(t.error); });
      } catch (e) { return null; }                    // privater Modus: dann eben ohne Zwischenstand
    },
    // Am Tisch, am Strand und am Berg kann je eine Grabung offen sein.
    fach: (welt) => (welt === 'berg' || welt === 'strand' ? 'laufend:' + welt : 'laufend'),
    // Ändert sich die Form von Hang oder Strand, FORM erhöhen: Angefangene Grabungen passen dann nicht mehr ins Gelände und beginnen neu.
    blockSichern(b) { b.form = FORM; return this.mit('readwrite', (s) => s.put(b, this.fach(b.auftrag.art))); },
    async blockLesen(welt) { const b = await this.mit('readonly', (s) => s.get(this.fach(welt))); return b && welt !== 'tisch' && b.form !== FORM ? null : b; },
    blockWeg(welt) { return this.mit('readwrite', (s) => s.delete(this.fach(welt))); },

    // ---------- Sammlung ----------
    // Was man verkauft hat, bleibt entdeckt.
    arten(welt) { const l = D.liste(welt); return new Set(this.d.funde.map((f) => f.art).concat(Object.keys(this.d.verkauft)).filter((a) => l.includes(a))); },
    fehlend(welt) { const a = this.arten(welt); return D.liste(welt).filter((x) => !a.has(x)); },
    neuerFund(f, auftrag) {
      const e = {
        id: this.d.nummer = Math.max(this.d.nummer || 0, ...this.d.funde.map((x) => x.id)) + 1, art: f.art, farbe: f.farbe, z: Math.round(f.zustand * 1000) / 1000,
        schaeden: f.schaeden, am: D.tag(), woher: auftrag.art, tag: auftrag.tag || null, nr: auftrag.nr || null
      };
      if (auftrag.floez) e.floez = auftrag.floez; if (auftrag.bucht) e.bucht = auftrag.bucht;
      this.d.funde.push(e); this.schreib(); return e;
    },
    beste(art) { return this.d.funde.filter((f) => f.art === art).sort((a, b) => b.z - a.z); },
    verkaufe(liste, preis) {
      let p = 0; for (const f of liste) { p += preis(f); this.d.verkauft[f.art] = (this.d.verkauft[f.art] || 0) + 1; }
      this.d.funde = this.d.funde.filter((f) => !liste.includes(f)); this.d.geld += p; this.schreib(); return p;
    },
    kaufe(betrag, dann) { if (this.d.geld < betrag) return false; this.d.geld -= betrag; dann(); this.schreib(); return true; },
    // Geschliffene Steine, der schönste zuerst
    geschliffen() { return this.d.funde.filter((f) => f.schliff).sort((a, b) => b.schliff.b - a.schliff.b || b.schliff.ct - a.schliff.ct); },
    /* Aus dem Rohstein wird ein Schmuckstein. Liefert einen Satz, wenn es ein Bestwert ist. */
    schleife(id, schliff) {
      const f = this.d.funde.find((x) => x.id === id); if (!f || f.schliff) return null;
      const alt = this.geschliffen().filter((x) => x.art === f.art)[0]; f.schliff = Object.assign({ am: D.tag() }, schliff); this.schreib();
      return !alt ? null : schliff.b > alt.schliff.b ? D.T('bestwert', { z: D.P(alt.schliff.b) }) : null;
    },
    fasse(id, art, metall) {
      const f = this.d.funde.find((x) => x.id === id), g = D.WERK.FASSUNG; if (!f || !f.schliff || f.fassung || !((this.d.erze[metall] || 0) >= g)) return false;
      this.d.erze[metall] -= g; f.fassung = { art, metall }; this.schreib(); return true;
    },

    // ---------- Aufträge ----------
    erster() { return { art: 'erster', saat: 'erster:' + this.d.kennung, nr: 1, inhalt: D.inhalt('erster:' + this.d.kennung, { erster: true }) }; },
    auswahl() {
      const fehlend = this.d.ohneNeu >= 2 ? this.fehlend() : null;
      return [0, 1].map((i) => { const saat = 'block:' + this.d.kennung + ':' + this.d.naechster + ':' + i, inhalt = D.inhalt(saat, { fehlend }); return { art: 'block', saat, nr: this.d.bloecke + 1, inhalt, hinweis: D.hinweis(saat, inhalt) }; });
    },
    tagesblock(t) { const tag = t || D.tag(), saat = 'tag:' + tag; return { art: 'tag', saat, tag, nr: D.tagNummer(tag), inhalt: D.inhalt(saat) }; },
    /* Zehn Adern zur Wahl. Meistens steckt ein Mineral darin, das noch fehlt, mit genug Erz sicher.
       Im Kimberlit liegt ein Rohdiamant, bis der erste gefunden ist. */
    waende() {
      const reich = this.d.erz >= D.WERTE.reicheAder, fehlend = this.fehlend('berg');
      return D.FLOEZLISTE.map((floez) => {
        const saat = 'wand:' + this.d.kennung + ':' + this.d.waende + ':' + floez, neu = fehlend.filter((a) => D.FLOEZE[floez].arten.includes(a)), sicher = this.d.waende === 0 || (reich && neu.length > 0) || D.zufall('sicher:' + saat)() < 0.6, diamant = neu.includes('diamant');
        return { art: 'berg', floez, saat, nr: this.d.waende + 1, reich: reich && neu.length > 0, inhalt: D.wandInhalt(saat, floez, { fehlend: diamant ? ['diamant'] : sicher ? neu.slice(0, this.d.waende ? 99 : 1) : null }) };
      });
    },
    // Drei Buchten zur Wahl. In der ersten und danach meistens steckt eine Art, die noch fehlt.
    buchten() {
      const fehlend = this.fehlend('strand');
      return D.BUCHTLISTE.map((bucht) => {
        const nr = this.d.buchten + 1, saat = 'bucht:' + this.d.kennung + ':' + nr + ':' + bucht, neu = fehlend.filter((a) => D.BUCHTEN[bucht].arten.includes(a)), sicher = nr <= 2 || D.zufall('sicher:' + saat)() < 0.6;
        const inhalt = D.buchtInhalt(saat, bucht, { fehlend: sicher ? neu : null }); return { art: 'strand', bucht, saat, nr, inhalt, hinweis: D.hinweis(saat, inhalt) };
      });
    },
    // Nach dem letzten Fund oder beim Aufgeben
    abschluss(auftrag, ergebnis, neueArt) {
      if (auftrag.art === 'berg') {
        this.d.waende++; if (auftrag.reich) this.d.erz = Math.max(0, this.d.erz - D.WERTE.reicheAder);
        this.d.erz += ergebnis.erz; this.d.erzTotal += ergebnis.erz; this.d.erze[auftrag.floez] = (this.d.erze[auftrag.floez] || 0) + ergebnis.erz; this.schreib(); return this.blockWeg('berg');
      }
      if (auftrag.art === 'strand') { this.d.buchten++; this.schreib(); return this.blockWeg('strand'); }
      if (auftrag.art === 'tag') { if (!this.d.tage[auftrag.tag]) this.d.tage[auftrag.tag] = ergebnis; }
      else { this.d.bloecke++; this.d.naechster++; this.d.ohneNeu = neueArt ? 0 : this.d.ohneNeu + 1; }
      this.schreib(); return this.blockWeg();
    }
  };
  D.Stand = Stand;
})(globalThis.Digle = globalThis.Digle || {});
