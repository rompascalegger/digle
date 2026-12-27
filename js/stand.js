/* Digle – Spielstand, nur lokal im Browser.
   localStorage: Sammlung, Tage, Einstellungen. IndexedDB: der angefangene Block (Raster). */
(function (D) {
  'use strict';
  const NAME = 'digle.v1';
  const leer = () => ({
    v: 1, kennung: Math.random().toString(36).slice(2, 10), sprache: null, funde: [], bloecke: 0, naechster: 0, ohneNeu: 0, tage: {},
    opt: { laut: 0.8, musik: true, fest: null, guete: 'auto', ruhig: false }, gelernt: {}
  });

  function lies() {
    try {
      const s = JSON.parse(localStorage.getItem(NAME)); if (!s || s.v !== 1) return leer();
      const l = leer(); return Object.assign(l, s, { opt: Object.assign(l.opt, s.opt), gelernt: s.gelernt || {} });
    } catch (e) { return leer(); }
  }

  const Stand = {
    d: lies(),
    schreib() { try { localStorage.setItem(NAME, JSON.stringify(this.d)); return true; } catch (e) { return false; } },
    loesche() { this.d = leer(); try { localStorage.removeItem(NAME); } catch (e) { /* gesperrt */ } return this.blockWeg(); },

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
    blockSichern(b) { return this.mit('readwrite', (s) => s.put(b, 'laufend')); },
    blockLesen() { return this.mit('readonly', (s) => s.get('laufend')); },
    blockWeg() { return this.mit('readwrite', (s) => s.delete('laufend')); },

    // ---------- Sammlung ----------
    arten() { return new Set(this.d.funde.map((f) => f.art)); },
    fehlend() { const a = this.arten(); return D.ARTLISTE.filter((x) => !a.has(x)); },
    neuerFund(f, auftrag) {
      const e = {
        id: (this.d.funde.length ? this.d.funde[this.d.funde.length - 1].id : 0) + 1, art: f.art, farbe: f.farbe, z: Math.round(f.zustand * 1000) / 1000,
        schaeden: f.schaeden, am: D.tag(), woher: auftrag.art, tag: auftrag.tag || null, nr: auftrag.nr || null
      };
      this.d.funde.push(e); this.schreib(); return e;
    },
    beste(art) { return this.d.funde.filter((f) => f.art === art).sort((a, b) => b.z - a.z); },

    // ---------- Aufträge ----------
    erster() { return { art: 'erster', saat: 'erster:' + this.d.kennung, nr: 1, inhalt: D.inhalt('erster:' + this.d.kennung, { erster: true }) }; },
    auswahl() {
      const fehlend = this.d.ohneNeu >= 2 ? this.fehlend() : null;
      return [0, 1].map((i) => { const saat = 'block:' + this.d.kennung + ':' + this.d.naechster + ':' + i, inhalt = D.inhalt(saat, { fehlend }); return { art: 'block', saat, nr: this.d.bloecke + 1, inhalt, hinweis: D.hinweis(saat, inhalt) }; });
    },
    tagesblock(t) { const tag = t || D.tag(), saat = 'tag:' + tag; return { art: 'tag', saat, tag, nr: D.tagNummer(tag), inhalt: D.inhalt(saat) }; },
    // Nach dem letzten Fund oder beim Aufgeben
    abschluss(auftrag, ergebnis, neueArt) {
      if (auftrag.art === 'tag') { if (!this.d.tage[auftrag.tag]) this.d.tage[auftrag.tag] = ergebnis; }
      else { this.d.bloecke++; this.d.naechster++; this.d.ohneNeu = neueArt ? 0 : this.d.ohneNeu + 1; }
      this.schreib(); return this.blockWeg();
    }
  };
  D.Stand = Stand;
})(globalThis.Digle = globalThis.Digle || {});
