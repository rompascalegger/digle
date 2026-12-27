/* Digle – der Juwelier: kauft Rohsteine, geschliffene Steine und Schmuck, verkauft Metall und Karten.
   Preise folgen dem Konzept W = B · Z^1,5: Seltenheit und Gewicht, dann zählt der Zustand oder der Schliff. */
(function (D) {
  'use strict';
  // Wofür Sammler mehr zahlen, als die Seltenheit im Spiel allein ergibt
  const RUF = { diamant: 14, rubin: 4, smaragd: 3.4, saphir: 3.2, paraiba: 2.4, alexandrit: 2.4, padparadscha: 0.9, jadeit: 2, edelopal: 1.8, tansanit: 1.5, spinell: 1.4, demantoid: 1.3, tsavorit: 1.3, aquamarin: 1.4, topas: 1.2, sternrubin: 1.4, sternsaphir: 1.4 };
  const JE_KARAT = { gold: 14, kupfer: 2.2 }, METALL = { kupfer: 30, eisen: 25, quarz: 320, kimberlit: 140, pegmatit: 110, greisen: 35, glimmer: 60, marmor: 95, lava: 460, kohle: 45 }, KARTE = 600, WUNSCH = 1.5;
  const wertJeKarat = (art) => { const e = D.EDEL[art]; return JE_KARAT[art] || 6 / Math.pow(e.selten || 1, 1.6) * (RUF[art] || 1) * (e.klar ? 1 : 0.55); };
  const rohkarat = (f) => { const e = D.EDEL[f.art]; return e.metall ? 100 : D.schliff.karat(D.rohstein(f.art, f.farbe).vol, e.dichte); };

  /* Was heute gesucht ist: eine Ader, eine Schliffform oder eine Fassung. Für alle gleich, wie der Tagesblock. */
  function wunsch(tag) {
    const z = D.zufall('juwelier:' + tag), w = z(), l = Object.keys(D.schliff.SCHLIFFE).concat(Object.keys(D.schliff.GLATTE));
    return w < 0.5 ? { art: 'ader', was: D.FLOEZLISTE[Math.floor(z() * D.FLOEZLISTE.length)] } : w < 0.85 ? { art: 'form', was: l[Math.floor(z() * l.length)] } : { art: 'fassung', was: z() < 0.5 ? 'ring' : 'anhaenger' };
  }
  const passtZu = (f, w) => (w.art === 'ader' ? D.EDEL[f.art].floez === w.was : w.art === 'form' ? !!f.schliff && f.schliff.form === w.was : !!f.fassung && f.fassung.art === w.was);
  // Preis in Talern. Muscheln kauft er nicht, dafür gibt es 0.
  function preis(f, w) {
    if (!D.EDEL[f.art]) return 0; const g = f.schliff, b = wertJeKarat(f.art); let p;
    if (g) p = b * Math.pow(g.ct, 1.2) * (0.12 + 0.88 * Math.pow(g.b, 2)); else p = b * Math.pow(rohkarat(f), 1.05) * 0.13 * Math.pow(f.z, 1.5);
    if (f.fassung) p = p * 1.2 + METALL[f.fassung.metall] * 1.8;
    return Math.max(1, Math.round(p * (w && passtZu(f, w) ? WUNSCH : 1)));
  }

  // ---------- Theke ----------
  class Juwelier {
    /* tu: { karte(html), melde, ton, gehe(id) } */
    constructor(tu) { this.tu = tu; this.wahl = new Set(); this.sicht = 'alle'; }
    ware() {
      const w = this.wunsch = wunsch(D.tag()), zahl = {}; for (const f of D.Stand.d.funde) zahl[f.art] = (zahl[f.art] || 0) + 1;
      return D.Stand.d.funde.filter((f) => D.EDEL[f.art]).map((f) => ({ f, p: preis(f, w), heute: passtZu(f, w), einzig: zahl[f.art] === 1 })).sort((a, b) => b.p - a.p);
    }
    oeffne(id) { this.wahl.clear(); this.sicht = 'alle'; if (id) this.wahl.add(id); this.zeichne(); }
    zeichne() {
      const T = D.T, alle = this.ware(), l = alle.filter((x) => this.sicht === 'alle' || (this.sicht === 'roh') === !x.f.schliff), w = this.wunsch, geld = D.Stand.d.geld, taler = (n) => T('taler', { n: n.toLocaleString(D.sprache() === 'de' ? 'de-CH' : 'en-GB') });
      const summe = alle.filter((x) => this.wahl.has(x.f.id)).reduce((s, x) => s + x.p, 0), gesucht = w.art === 'ader' ? T('sucht_ader', { x: T('floez_' + w.was) }) : w.art === 'form' ? T('sucht_form', { x: T('f_' + w.was) }) : T('sucht_' + w.was);
      const bild = (f) => (f.schliff ? `<span class="gem" style="--f:rgb(${D.EDEL[f.art].farben[f.farbe].map((x) => Math.round(x * 255)).join()})">${D.umriss(f.schliff.form)}</span>` : D.bildchen(f.art, 'da'));
      const tafel = l.map((x) => `<button type="button" data-j="wahl" data-x="${x.f.id}" aria-pressed="${this.wahl.has(x.f.id)}">${bild(x.f)}<b>${T(x.f.art)}</b><span>${x.f.fassung ? T(x.f.fassung.art) + ', ' : ''}${x.f.schliff ? D.karat(x.f.schliff.ct) + ', ' + D.P(x.f.schliff.b) : T('roh') + ', ' + D.P(x.f.z)}</span><strong>${taler(x.p)}</strong>${x.heute ? `<em>${T('gesucht')}</em>` : x.einzig ? `<em class="leise">${T('einzig')}</em>` : ''}</button>`).join('');
      const metalle = D.FLOEZLISTE.map((k) => `<button type="button" data-j="metall" data-x="${k}" style="--f:#${D.ADERN[k].farbe}" ${geld >= METALL[k] ? '' : 'disabled'}><i></i>${T('metall_' + k)}<b>${taler(METALL[k])}</b></button>`).join('');
      const oben = this.tu.karte.querySelector('.steinwahl'), rolle = oben ? oben.scrollTop : 0;
      this.tu.zeige(`<div class="kopfzeile"><h2>${T('juwelier')}</h2><b class="geld">${taler(geld)}</b></div><p class="wunsch">${gesucht}</p>
        ${alle.length ? `<div class="schalter" role="group">${['alle', 'roh', 'geschliffen'].map((x) => `<button type="button" data-j="sicht" data-x="${x}" aria-pressed="${x === this.sicht}">${T('j_' + x)}</button>`).join('')}</div><div class="steinwahl theke">${tafel || `<p class="leise">${T('j_leer')}</p>`}</div>
        <button type="button" class="taste voll verkauf" data-j="verkaufe" ${summe ? '' : 'disabled'}>${summe ? T(this.wahl.size === 1 ? 'verkaufe1' : 'verkaufeN', { n: this.wahl.size, p: taler(summe) }) : T('waehleAus')}</button>` : `<p class="leise">${T('j_nichts')}</p>`}
        <h3>${T('j_kaufen')}</h3><div class="metalle kauf">${metalle}<button type="button" data-j="karte" ${geld >= KARTE && D.Stand.fehlend('berg').length ? '' : 'disabled'}>${T('aderkarte')}<b>${taler(KARTE)}</b></button></div><p class="leise">${T('j_info', { n: D.WERK.FASSUNG })}</p>`);
      const neu = this.tu.karte.querySelector('.steinwahl'); if (neu) neu.scrollTop = rolle;
    }
    klick(was, x) {
      const S = D.Stand, t = this.tu;
      if (was === 'wahl') { const id = +x; if (!this.wahl.delete(id)) this.wahl.add(id); this.zeichne(); }
      else if (was === 'sicht') { this.sicht = x; this.zeichne(); }
      else if (was === 'metall') { if (S.kaufe(METALL[x], () => { S.d.erze[x] = (S.d.erze[x] || 0) + D.WERK.FASSUNG; })) { t.ton.locker(); t.melde(D.T('gekauftMetall', { m: D.T('metall_' + x) })); this.zeichne(); } }
      else if (was === 'karte') { if (S.kaufe(KARTE, () => { S.d.erz = Math.max(S.d.erz, 0) + D.WERTE.reicheAder; })) { t.ton.locker(); t.melde(D.T('gekauftKarte'), 4000); this.zeichne(); } }
      else if (was === 'verkaufe') {
        const w = wunsch(D.tag()), l = S.d.funde.filter((f) => this.wahl.has(f.id)); if (!l.length) return; const alt = S.d.geld, p = S.verkaufe(l, (f) => preis(f, w)); this.wahl.clear(); this.zeichne(); this.zaehle(alt, alt + p); t.verkauft(l);
      }
    }
    // Der Betrag läuft hoch, dazu klimpert es
    zaehle(von, bis) {
      const el = this.tu.karte.querySelector('.geld'), t0 = performance.now(), dauer = 700 + Math.min(900, (bis - von) * 0.6); let tick = -1; if (!el) return; el.classList.add('steigt');
      const f = (t) => { if (!el.isConnected) return; const k = Math.min(1, (t - t0) / dauer), v = von + (bis - von) * (1 - Math.pow(1 - k, 2.4)), n = Math.floor(k * 9); if (n > tick) { tick = n; this.tu.ton.zaehle(k); } el.textContent = D.T('taler', { n: Math.round(v).toLocaleString(D.sprache() === 'de' ? 'de-CH' : 'en-GB') }); if (k < 1) requestAnimationFrame(f); else { el.classList.remove('steigt'); this.tu.ton.stempel(bis - von > 1500 ? 3 : bis - von > 300 ? 2 : 1, false); } };
      requestAnimationFrame(f);
    }
  }
  Object.assign(D, { Juwelier, preis, wunsch, METALLPREIS: METALL, KARTENPREIS: KARTE });
})(globalThis.Digle = globalThis.Digle || {});
