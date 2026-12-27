/* Digle – Ablauf und Oberfläche: Eingaben, Karten, Auswertung, Vitrine, Speichern. */
(function (D) {
  'use strict';
  const { T, Stand } = D, $ = (id) => document.getElementById(id), S = () => Stand.d;
  const sicher = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const buehne = $('buehne'), karte = $('karte');
  const dev = /[?&]dev=1/.test(location.search), ring = $('kraftring');

  D.sprache(S().sprache || (/^de/i.test(navigator.language || 'de') ? 'de' : 'en'));

  let bild;
  try { bild = new D.Bild(buehne); } catch (e) {
    document.body.innerHTML = '<div class="fehler"><p></p></div>'; document.querySelector('.fehler p').textContent = T('ladeFehler'); console.error(e); return;
  }
  buehne.addEventListener('webglcontextlost', (e) => { e.preventDefault(); }); buehne.addEventListener('webglcontextrestored', () => location.reload());

  const ton = new D.Ton(), spiel = new D.Spiel(bild, ton, ereignis), vitrine = new D.Vitrine(bild, ereignis), werk = new D.Werkstatt(bild, ton, (n, x) => pult.ereignis(n, x));
  const juwelier = new D.Juwelier({ karte, ton, melde: (t, l) => melde(t, l), zeige: (h) => zeigeKarte(h, 'riesig juwelier'), verkauft: () => { if (raum === 'vitrine') { vitrine.oeffne(vitrine.sicht, vitrine.seite); stueck(null); } else if (raum === 'werk') { if (werk.phase === 'fertig') werk.oeffne(); else if (werk.phase === 'wahl') pult.zeichne(); } } });
  const pult = new D.Pult($('werk'), werk, { melde: (t, l) => melde(t, l), brumme: (m) => brumme(m), zu: (o) => TUN.ort(o), vitrine: (f) => zurVitrine('schmuck', f), juwelier: (id) => juwelier.oeffne(id) });
  let raum = 'tisch', merkt = null, vorherArten = new Set();
  // Tisch, Strand und Berg: je eine offene Grabung. raum 'tisch' heisst hier: am Graben, egal wo. Sonst 'vitrine' oder 'werk'.
  const ORTE = ['tisch', 'strand', 'berg'], angefangen = { tisch: null, strand: null, berg: null }, holtAus = () => D.SCHLAEGT[spiel.wahl], welt = () => (spiel.block ? spiel.welt : ORTE.includes(S().welt) ? S().welt : 'tisch');
  const jetzt = () => (raum === 'vitrine' ? vitrine : raum === 'werk' ? werk : spiel);

  // ---------- Ansicht ----------
  function ansicht() {
    const a = raum !== 'tisch' ? raum : spiel.zeigt ? 'zeigen' : spiel.ansicht;
    if (document.body.dataset.ansicht !== a) document.body.dataset.ansicht = a;
    return a;
  }
  function leiste() {
    const da = spiel.werkzeuge(); document.querySelectorAll('#werkzeuge button').forEach((b) => { const w = b.dataset.w, i = da.indexOf(w); b.hidden = i < 0; if (i < 0) return; b.style.order = i; b.querySelector('kbd').textContent = i + 1; b.setAttribute('aria-pressed', w === spiel.wahl); b.title = T(w); b.setAttribute('aria-label', T(w)); });
    $('finger').classList.toggle('da', holtAus()); ring.style.setProperty('--grenze', D.schonKraftVon(spiel.wahl));
  }
  // Beschriftung, Werkzeuge und Anzeigen für den Ort, an dem man gerade ist
  function setzeOrt() {
    const w = welt(); D.ort = w; document.body.dataset.ort = w; texte(); zeigeErz(spiel.waage);
    $('kOrt').classList.toggle('ruft', w === 'tisch' && !(S().gelernt.berg && S().gelernt.strand) && S().funde.length > 0);
  }
  let erzVoll = false;
  function zeigeErz(e) {
    if (!e || !spiel.berg) return; const v = D.WERTE.reicheAder, n = S().erz - (spiel.auftrag.reich ? v : 0) + e.gramm;
    $('erz').querySelector('b').textContent = T('gramm', { n: Math.floor(e.gramm) }); $('erz').querySelector('span').textContent = T('erz_' + spiel.auftrag.floez); $('erz').style.setProperty('--f', '#' + D.ADERN[spiel.auftrag.floez].farbe); $('erz').style.setProperty('--voll', Math.min(1, Math.max(0, n / v)));
    if (n >= v && !erzVoll && raum === 'tisch' && !spiel.fertigGemeldet && Stand.fehlend('berg').length) { melde(T('reichDa'), 4200); ton.locker(); } erzVoll = n >= v;
  }
  // Wortlose Hinweise: Das passende Werkzeug pulst leise.
  function rufe() {
    const offen = spiel.offen(), los = offen.some((f) => f.frei >= D.WERTE.bergenSicher), an = offen.some((f) => f.frei > 0.05 && f.frei < D.WERTE.bergenSicher);
    const w = los ? 'hand' : an && !S().gelernt.pinsel ? 'pinsel' : null;
    document.querySelectorAll('#werkzeuge button').forEach((b) => b.classList.toggle('ruft', b.dataset.w === w));
  }
  function texte() {
    document.documentElement.lang = D.sprache();
    const n = { kVitrine: 'vitrine', kMenue: 'menue', schlagtaste: 'schlagen', winkelRegler: 'winkel', lampe: 'lampe', kOrt: 'orte', kWerk: 'werkstatt', kMarkt: 'juwelier', erz: 'erz' };
    for (const k in n) { $(k).title = T(n[k]); $(k).setAttribute('aria-label', T(n[k])); }
    $('werkzeuge').setAttribute('aria-label', T('werkzeuge')); buehne.setAttribute('aria-label', T('gipsblock')); leiste(); tonKnopf();
  }
  function tonKnopf() { const aus = S().opt.laut === 0; $('kTon').classList.toggle('stumm', aus); $('kTon').title = T(aus ? 'tonAn' : 'tonAus'); $('kTon').setAttribute('aria-label', $('kTon').title); }
  function einstellungen() {
    const o = S().opt; ton.pegel(o.laut); ton.musikAn = o.musik; spiel.fest = o.fest; bild.guete = o.guete === 'tief' ? 0 : 1; mass.neu(); tonKnopf();
  }
  let melderUhr = 0;
  function melde(t, lang) { const m = $('melder'); m.textContent = t; m.classList.add('da'); clearTimeout(melderUhr); melderUhr = setTimeout(() => m.classList.remove('da'), lang || 2200); }
  // Beim ersten Griff zu einem Werkzeug steht einmal da, wozu es gut ist.
  function erklaere(w) { const g = S().gelernt; if (g['h_' + w]) return; g['h_' + w] = true; Stand.schreib(); melde(T('h_' + w), 4600); }

  // Schriftzug wie auf dem Block
  $('logo').innerHTML = '<svg viewBox="-3 -3 101 30" aria-hidden="true"><path d="M0 24V0h7.700l6.700 4.300 2.400 7.700-2.400 7.700L7.700 24zM27 24V0M53.300 4.300 49.500 1 44.900 0l-5.500 4.300L37 12l2.400 7.700 5.500 4.300 5.300-1 3.600-3.800v-5.800H47M64 0v24h12M98.500 0H86v24h12.500M86 11.500h10"/></svg>';

  // Kleine Bilder aller Arten aus bilder/arten.webp, dieselben Körper wie im Spiel
  const B = D.BILDER || { spalten: 1, zeilen: 1, arten: [] };
  D.bildchen = (a, k) => { const i = B.arten.indexOf(a); return `<span class="bildchen ${k || ''}"${i < 0 ? '' : ` style="background-position:${B.spalten > 1 ? (i % B.spalten) / (B.spalten - 1) * 100 : 0}% ${B.zeilen > 1 ? Math.floor(i / B.spalten) / (B.zeilen - 1) * 100 : 0}%"`}></span>`; };
  // Die Gruppe, zu der eine Art gehört: ein Kasten der Vitrine
  function reihe(neu, arten) {
    const l = arten || D.gruppeVon(neu), w = D.weltVon(l[0]), da = Stand.arten(w), n = l.filter((a) => da.has(a)).length;
    return `<div class="reihe${l.length > 6 ? ' viele' : ''}" role="img" aria-label="${T(w === 'berg' ? 'sammlungB' : 'sammlung')}: ${n} / ${l.length}">${l.map((a) => D.bildchen(a, (da.has(a) ? 'da' : '') + (a === neu ? ' frisch' : ''))).join('')}</div>`;
  }
  const serienText = (n) => (n === 1 ? T('serie1') : T('serie', { n }));
  const brumme = (m) => { if (document.body.classList.contains('finger') && navigator.vibrate) navigator.vibrate(m); };

  // ---------- Ereignisse aus Spiel und Vitrine ----------
  let enthuellung = null;
  function ereignis(name, x) {
    if (name === 'werkzeug') { leiste(); if (x === 'pinsel' || x === 'nadel') { S().gelernt.pinsel = true; Stand.schreib(); } erklaere(x); rufe(); }
    else if (name === 'geaendert') { if (!S().gelernt.schlag) { S().gelernt.schlag = true; Stand.schreib(); $('geste').classList.remove('da'); } if (spiel.wahl === 'meissel') erklaere('meissel'); rufe(); merke(); if (holtAus()) brumme(9); }
    else if (name === 'erz') { zeigeErz(x); $('erz').classList.remove('tickt'); void $('erz').offsetWidth; $('erz').classList.add('tickt'); }
    else if (name === 'schaden') { const t = x.treffer.slice().sort((a, b) => b.dz - a.dz)[0]; $('ansage').textContent = D.ursache(t.eintrag); }
    else if (name === 'geborgen') {
      const f = x.f, w = D.weltVon(f.art), berg = w === 'berg', neu = !Stand.arten(w).has(f.art), alt = neu ? 0 : Stand.beste(f.art)[0].z; f.eintrag = Stand.neuerFund(f, spiel.auftrag); enthuellung = { neu };
      const da = Stand.arten(w).size, von = D.liste(w).length, plus = neu ? T(da === von ? (berg ? 'alleMineralien' : 'vollzaehlig') : berg ? 'neuesMineral' : 'neueArt', { a: da, v: von }) : D.prozent(f.zustand) > D.prozent(alt) ? T('bestwert', { z: D.P(alt) }) : '';
      $('zettel').className = 'r' + (f.zustand >= 0.97 ? 3 : f.zustand >= 0.9 ? 2 : f.zustand >= 0.6 ? 1 : 0);
      $('zettel').innerHTML = `<h2>${T(f.art)}</h2><p class="wert" aria-hidden="true">${D.P(0)}</p><div class="nach"><p class="rang"><span class="nurleser">${D.P(f.zustand)}, </span>${D.zustandWort(f.zustand)}</p><p class="leise">${sicher(D.hauptursache(f.schaeden))}</p>${plus ? `<p class="neu">${plus}</p>` : ''}${reihe(f.art)}</div>`;
      $('zettel').hidden = false; ansicht(); merke(true); brumme(30);
    } else if (name === 'zaehlt') { const w = $('zettel').querySelector('.wert'); if (w) w.textContent = D.P(x); }
    else if (name === 'stempel') { $('zettel').classList.add('fertig'); brumme(x.zustand >= 0.9 || enthuellung.neu ? [20, 40, 60] : 20); return enthuellung; }
    else if (name === 'entdeckt') { $('ansage').textContent = T('entdeckt'); brumme([12, 50, 12]); rufe(); } else if (name === 'abgelegt') { $('zettel').hidden = true; rufe(); ansicht(); merke(true); }
    else if (name === 'fertig') fertig(false);
    else if (name === 'winkel') $('winkelRegler').value = x * 100;
    else if (name === 'stueck') stueck(x);
  }

  // Zwischenstand: kurz nach der letzten Änderung und beim Verlassen
  function merke(gleich) {
    clearTimeout(merkt); if (!spiel.block || spiel.fertigGemeldet) return;
    const f = () => { merkt = null; if (spiel.block && !spiel.fertigGemeldet) Stand.blockSichern(spiel.sichern()); };
    if (gleich) f(); else merkt = setTimeout(f, 1800);
  }
  addEventListener('pagehide', () => merke(true)); document.addEventListener('visibilitychange', () => { if (document.hidden) { merke(true); spiel.lass(true); } });

  // ---------- Block beginnen und beenden ----------
  function beginne(auftrag, alt) {
    raum = 'tisch'; vorherArten = new Set(S().funde.filter((f) => !alt || !(f.woher === auftrag.art && f.nr === auftrag.nr && f.tag === (auftrag.tag || null))).map((f) => f.art));
    for (const i of ['ergebnis', 'zettel', 'stueck', 'fuss', 'werk']) $(i).hidden = true;
    enthuellung = null; spiel.beginne(auftrag, alt); spiel.wahl = spiel.werkzeuge()[0]; const w = welt(); S().welt = w; angefangen[w] = auftrag; erzVoll = false;
    if (w !== 'tisch' && !S().gelernt[w]) { S().gelernt[w] = true; melde(T('h_' + w), 5200); } Stand.schreib(); setzeOrt(); leiste(); rufe(); ansicht(); lampeZeigen();
    if (!S().gelernt.schlag) $('geste').classList.add('da'); if (!alt) merke(true);
  }
  function fertig(aufgegeben) {
    const b = spiel.block, a = spiel.auftrag, da = b.funde.filter((f) => f.geborgen).sort((x, y) => x.platz - y.platz);
    spiel.fertigGemeldet = true; clearTimeout(merkt); angefangen[welt()] = null; if (spiel.berg) spiel.waage = b.erz();
    const erg = { z: da.map((f) => f.zustand), schlaege: spiel.zaehler.schlaege, zeit: Math.round(spiel.zaehler.zeit) }, neu = da.some((f) => !vorherArten.has(f.art));
    if (spiel.berg) { erg.erz = Math.round(spiel.waage.gramm); erg.anteil = spiel.waage.anteil; }
    Stand.abschluss(a, erg, neu); auswertung = { a, da, erg, aufgegeben }; zeigeAuswertung(); ansicht();
  }
  let auswertung = null;
  function zeigeAuswertung() {
    const { a, da, erg, aufgegeben } = auswertung;
    const titel = aufgegeben ? T('ergebnisAuf') : a.art === 'tag' ? T('ergebnisTag', { n: a.nr }) : a.art === 'erster' ? T('ergebnisErster') : a.art === 'berg' ? T('ergebnisBerg', { f: T('floez_' + a.floez), n: a.nr }) : T(a.art === 'strand' ? 'ergebnisStrand' : 'ergebnis', { n: a.nr });
    const schleifbar = (f) => { const e = D.EDEL[f.art], s = f.eintrag && S().funde.find((q) => q.id === f.eintrag.id); return e && !e.metall && s && !s.schliff; };
    const spalten = [0, 1, 2].map((i) => { const f = da[i]; return f ? `<div><p class="zahl${f.zustand >= 0.9 ? ' gold' : ''}">${D.prozent(f.zustand)}<small>%</small></p><h3>${T(f.art)}</h3><p class="leise">${sicher(D.hauptursache(f.schaeden))}</p>${schleifbar(f) ? `<button type="button" class="taste klein" data-tu="schleife" data-x="${f.eintrag.id}">${T('schleifen')}</button>` : ''}</div>` : `<div><p class="zahl">–</p><h3>${T('nichtGeborgen')}</h3></div>`; });
    const min = Math.floor(erg.zeit / 60), sek = String(erg.zeit % 60).padStart(2, '0');
    const tage = a.art === 'tag' ? D.serie(S().tage, a.tag) : 0, dazu = tage ? `<span class="neu">${serienText(tage)}</span>` : a.art === 'berg' ? `<span class="neu">${T('erzWeg', { n: erg.erz, e: T('erz_' + a.floez), p: D.P(erg.anteil) })}</span>` : '';
    $('ergebnis').innerHTML = `<div class="drei">${spalten.join('')}</div><div class="unter"><h1>${titel}</h1>${dazu}<span class="leise">${erg.schlaege === 1 ? T('schlag1') : T('schlaege', { n: erg.schlaege })}, ${min}:${sek} min</span>${a.art === 'tag' ? `<button type="button" class="taste" data-tu="teilen">${T('teilen')}</button>` : ''}<button type="button" class="taste" data-tu="vitrine">${T('vitrine')}</button><button type="button" class="taste voll" data-tu="wahl">${T('naechster')}</button></div>`;
    $('ergebnis').hidden = false;
  }
  function aufgeben() { spiel.zeigt = null; spiel.ansicht = 'ergebnis'; $('zettel').hidden = true; fertig(true); spiel.abschluss(); ansicht(); }

  function teiltext(tag) {
    const e = S().tage[tag], serie = D.serie(S().tage, tag); if (!e) return '';
    const balken = [0, 1, 2].map((i) => { if (e.z[i] === undefined) return '⬛⬛⬛⬛⬛  –'; const n = Math.max(1, Math.round(e.z[i] * 5)); return '🐚'.repeat(n) + '⬜'.repeat(5 - n) + '  ' + D.P(e.z[i]); });
    const wo = /^https?:$/.test(location.protocol) && !/^(localhost|127\.|\[::1)/.test(location.host) ? '\n' + location.host : '';
    return `Digle ${T('tagN', { n: D.tagNummer(tag) })}\n${balken.join('\n')}\n${serie > 1 ? serienText(serie) + '\n' : ''}${T(e.schlaege === 1 ? 'schlag1' : 'schlaege', { n: e.schlaege })}, ${Math.floor(e.zeit / 60)}:${String(e.zeit % 60).padStart(2, '0')} min${wo}`;
  }
  async function teile(tag) {
    const t = teiltext(tag);
    if (document.body.classList.contains('finger') && navigator.share) { try { await navigator.share({ text: t }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(t); melde(T('kopiert')); } catch (e) { zeigeKarte(`<h2>${T('teilen')}</h2><p>${T('kopierenGingNicht')}</p><textarea readonly>${sicher(t)}</textarea>`); karte.querySelector('textarea').select(); }
  }

  // ---------- Karten ----------
  function zeigeKarte(html, breit, fest) {
    karte.className = breit === true ? 'breit' : breit || ''; karte.dataset.fest = fest ? '1' : '';
    karte.innerHTML = (fest ? '' : `<button type="button" class="rund zu" data-tu="zu" aria-label="${T('schliessen')}"><svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg></button>`) + html;
    if (!karte.open) karte.showModal(); spiel.lass(true);
  }
  const zu = () => { if (karte.open) karte.close(); };
  karte.addEventListener('cancel', (e) => { if (karte.dataset.fest) e.preventDefault(); });
  karte.addEventListener('click', (e) => { if (e.target === karte && !karte.dataset.fest) zu(); });

  let angebot = [];
  const ortWahl = (w) => `<div class="schalter" role="group">${ORTE.map((o) => `<button type="button" data-tu="ort" data-x="${o}" aria-pressed="${o === w}">${T('ort_' + o)}</button>`).join('')}</div>`;
  const auftragsname = (a) => (a.art === 'berg' ? T('floez_' + a.floez) : a.art === 'tag' ? T('tagN', { n: a.nr }) : T(a.art === 'strand' ? 'strandN' : 'blockN', { n: a.nr }));
  const farbeAus = (c) => '#' + c.map((x) => Math.round(255 * Math.min(1, Math.pow(x, 1 / 2.2))).toString(16).padStart(2, '0')).join('');
  function wahlkarte(wo) {
    const w = wo || welt(), da = angefangen[w], offen = da && !(spiel.block && spiel.auftrag === da), fest = raum === 'tisch' && !spiel.block;
    const unten = (dazu) => { const l = (dazu || '') + (fest ? `<button type="button" class="taste" data-tu="vitrine">${T('vitrine')}</button><button type="button" class="taste" data-tu="werk">${T('werkstatt')}</button><button type="button" class="taste" data-tu="juwelier">${T('juwelier')}</button>` : ''); return l ? `<div class="paar">${l}</div>` : ''; };
    if (offen) {                                       // dort liegt noch eine angefangene Grabung
      zeigeKarte(`${ortWahl(w)}<div class="wahl"><button type="button" class="ort_${w}" data-tu="weiter" data-x="${w}"><b>${auftragsname(da)}</b><span>${T('angefangen')}</span><span class="hin">${T('weiter')}</span></button></div>${unten()}`, true, fest); return;
    }
    if (w === 'berg') {
      angebot = Stand.waende(); const hat = Stand.arten('berg'), v = D.WERTE.reicheAder, n = Math.min(v, Math.floor(S().erz)), alle = hat.size === D.STEINLISTE.length;
      const k = angebot.map((a, i) => {
        const A = D.ADERN[a.floez], f = A.arten.filter((s) => hat.has(s)).length, vorrat = Math.floor(S().erze[a.floez] || 0);
        return `<button type="button" class="floez" data-block="${i}" style="--f:${farbeAus(A.farben[4])};--g:${farbeAus(A.farben[1])}"><b>${T('floez_' + a.floez)}</b><span class="steine">${A.arten.map((s) => D.bildchen(s, hat.has(s) ? 'da' : '')).join('')}</span><span>${T('gefundenVon', { a: f, v: A.arten.length })}</span><span>${T('erz_' + a.floez)}${vorrat ? ': ' + T('gramm', { n: vorrat }) : ''}</span>${a.reich ? `<span class="hin">${T('reich')}</span>` : ''}</button>`;
      }).join('');
      zeigeKarte(`${ortWahl(w)}<h2>${T('waehleF')}</h2><div class="erzstand" style="--voll:${n / v}">${alle ? '' : '<i></i>'}<p>${alle ? T('erzAlle', { n: Math.floor(S().erzTotal) }) : n >= v ? T('reichDa') : T('erzStand', { n, v })}</p></div><div class="wahl adern">${k}</div>${unten()}`, 'riesig', fest); return;
    }
    if (w === 'strand') {
      angebot = Stand.buchten(); const hat = Stand.arten('strand'), k = angebot.map((a, i) => `<button type="button" class="ort_strand" data-block="${i}"><b>${T('bucht_' + a.bucht)}</b><span class="steine">${D.BUCHTEN[a.bucht].arten.map((s) => D.bildchen(s, hat.has(s) ? 'da' : '')).join('')}</span><span>${T('buchtInfo_' + a.bucht)}</span><span class="hin">${T(a.hinweis)}</span></button>`).join('');
      zeigeKarte(`${ortWahl(w)}<h2>${T('waehleS')}</h2><div class="wahl">${k}</div><p class="leise unterwahl">${T('gefundenVon', { a: hat.size, v: D.liste('strand').length })}</p>${unten()}`, true, fest); return;
    }
    const tag = Stand.tagesblock(), schon = S().tage[tag.tag]; angebot = [tag, ...Stand.auswahl()];
    const mittel = schon ? D.P(schon.z.reduce((a, b) => a + b, 0) / 3) : '', n = D.serie(S().tage, tag.tag);
    const t = `<button type="button" class="tag" data-block="0" ${schon ? 'disabled' : ''}><b>${T('tagN', { n: tag.nr })}</b><span>${schon ? T('tagFertig', { z: mittel }) : T('tagInfo')}</span>${n ? `<span class="glut">${schon ? serienText(n) : T('serieHalten', { n })}</span>` : ''}<span class="hin">${schon ? T('tagMorgen') : T('dreiFunde')}</span></button>`;
    const b = angebot.slice(1).map((a, i) => `<button type="button" data-block="${i + 1}"><b>${T(i ? 'blockNb' : 'blockN', { n: a.nr })}</b><span>${T('masse')}</span><span class="hin">${T(a.hinweis)}</span></button>`).join('');
    zeigeKarte(`${ortWahl(w)}<h2>${T('waehle')}</h2><div class="wahl">${t}${b}</div>${unten(schon ? `<button type="button" class="taste" data-tu="teilen">${T('teilen')}</button>` : '')}`, true, fest);
  }
  // Zum anderen Ort. Was hier offen ist, bleibt gespeichert.
  async function wechsle(ziel) {
    zu(); if (raum !== 'tisch') { raum = 'tisch'; ton.schleif(0, 0, 0); for (const i of ['stueck', 'fuss', 'werk']) $(i).hidden = true; }
    if (spiel.block && welt() === ziel) { zumTisch(); return; }
    spiel.lass(true); merke(true); const alt = await Stand.blockLesen(ziel);
    if (alt && alt.auftrag) beginne(alt.auftrag, alt); else { angefangen[ziel] = null; if (ziel === 'tisch' && !S().bloecke) beginne(Stand.erster()); else wahlkarte(ziel); }
  }
  function menue() {
    const o = S().opt, laeuft = spiel.block && !spiel.fertigGemeldet, wahl = (n, w, l) => `<select data-opt="${n}">${l.map(([v, t]) => `<option value="${v}" ${String(v) === String(w) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
    zeigeKarte(`<h2>${T('menue')}</h2>
      <label class="zeile"><span>${T('laut')}</span><input type="range" min="0" max="1" step="0.05" value="${o.laut}" data-opt="laut"></label>
      <label class="zeile"><span>${T('musik')}</span><input type="checkbox" data-opt="musik" ${o.musik ? 'checked' : ''}></label>
      <label class="zeile"><span>${T('kraftOpt')}</span>${wahl('kraftart', o.fest === null ? 'halten' : 'fest', [['halten', T('kraftHalten')], ['fest', T('kraftFest')]])}</label>
      ${o.fest === null ? '' : `<label class="zeile"><span>${T('kraftWert')}</span><input type="range" min="0" max="1" step="0.05" value="${o.fest}" data-opt="fest"></label>`}
      <label class="zeile"><span>${T('ruhig')}</span><input type="checkbox" data-opt="ruhig" ${o.ruhig ? 'checked' : ''}></label>
      <label class="zeile"><span>${T('guete')}</span>${wahl('guete', o.guete, [['auto', T('gueteAuto')], ['hoch', T('gueteHoch')], ['tief', T('gueteTief')]])}</label>
      <label class="zeile"><span>${T('sprache')}</span>${wahl('sprache', D.sprache(), [['de', 'Deutsch'], ['en', 'English']])}</label>
      <div class="stapel"><button type="button" class="taste" data-tu="steuerung">${T('steuerung')}</button>
      ${laeuft ? `<button type="button" class="taste" data-tu="aufgeben">${T('aufgeben')}</button>` : `<button type="button" class="taste" data-tu="wahl">${T('neuerBlock')}</button>`}
      ${S().funde.length ? `<button type="button" class="taste" data-tu="loeschen">${T('loeschen')}</button>` : ''}</div>
      <p style="margin-top:18px"><a href="https://playle.io">${T('mehr')}</a></p>`);
  }
  function steuerung() {
    const f = document.body.classList.contains('finger'), z = (f ? [1, 2, 3, 7, 4, 5] : [1, 2, 3, 7, 4, 5, 6]).map((i) => `<dt>${T('s' + i)}</dt><dd>${T('s' + i + (f ? 'f' : 'm'))}</dd>`).join('');
    zeigeKarte(`<h2>${T('steuerung')}</h2><dl>${z}</dl>`);
  }
  const frage = (titel, text, tu, ja, nein) => zeigeKarte(`<h2>${titel}</h2><p>${text}</p><div class="paar"><button type="button" class="taste" data-tu="zu">${nein}</button><button type="button" class="taste rot" data-tu="${tu}">${ja}</button></div>`);

  function orte() {
    const k = ORTE.map((o) => { const l = D.liste(o), n = Stand.arten(o).size, a = angefangen[o]; return `<button type="button" class="ort_${o}" data-tu="gehe" data-x="${o}"><b>${T('ort_' + o)}</b><span>${T('ortInfo_' + o)}</span><span>${T('gefundenVon', { a: n, v: l.length })}</span><span class="hin">${a ? T('angefangenN', { n: auftragsname(a) }) : T('ortNeu_' + o)}</span></button>`; }).join('');
    zeigeKarte(`<h2>${T('wohin')}</h2><div class="wahl">${k}</div><div class="paar"><button type="button" class="taste" data-tu="werk">${T('werkstatt')}</button><button type="button" class="taste" data-tu="juwelier">${T('juwelier')}</button></div>`, true);
  }

  const TUN = {
    zu, vitrine: () => { zu(); zurVitrine(); }, wahl: () => wahlkarte(), menue, steuerung,
    teilen: () => teile(spiel.auftrag && spiel.auftrag.art === 'tag' && spiel.fertigGemeldet && !karte.open ? spiel.auftrag.tag : D.tag()),
    aufgeben: () => frage(T('aufgeben'), T('aufgebenFrage'), 'aufgebenJa', T('aufgebenJa'), T('weitergraben')), aufgebenJa: () => { zu(); aufgeben(); },
    // Ohne Angabe: Karte mit den drei Orten. Sonst dorthin, eine offene Grabung geht gleich weiter.
    ort: (x) => { if (!x) { orte(); return; } if (x === 'tisch' && !S().bloecke && !(spiel.block && welt() === 'tisch')) wechsle(x); else wahlkarte(x); }, weiter: (x) => wechsle(x), gehe: (x) => { if (angefangen[x] || (x === 'tisch' && !S().bloecke)) wechsle(x); else if (spiel.block && welt() === x) { zu(); zumTisch(); } else wahlkarte(x); },
    juwelier: (x) => juwelier.oeffne(+x || 0), werk: () => { zu(); zurWerkstatt(); }, schleife: (x) => { zu(); zurWerkstatt(S().funde.find((f) => f.id === +x)); },
    sicht: (x) => { vitrine.oeffne(x); stueck(null); }, seiteVor: () => { vitrine.blaetterSeite(1); stueck(null); }, seiteRueck: () => { vitrine.blaetterSeite(-1); stueck(null); },
    loeschen: () => frage(T('loeschen'), T('loeschenFrage'), 'loeschenJa', T('loeschenJa'), T('abbrechen')),
    loeschenJa: async () => { spiel.fertigGemeldet = true; await Stand.loesche(); location.reload(); },
    tisch: () => zumTisch(), zurueck: () => vitrine.zurueck(), vor: () => vitrine.blaettere(1), rueck: () => vitrine.blaettere(-1)
  };
  document.addEventListener('click', (e) => {
    const k = e.target.closest('[data-tu],[data-block],[data-w],[data-j]'); if (!k) return; ton.wecken(); if (k.dataset.j) { juwelier.klick(k.dataset.j, k.dataset.x); return; }
    if (k.dataset.tu) TUN[k.dataset.tu](k.dataset.x); else if (k.dataset.block) { zu(); beginne(angebot[+k.dataset.block]); } else spiel.nimm(k.dataset.w);
  });
  karte.addEventListener('input', (e) => {
    const n = e.target.dataset.opt, o = S().opt; if (!n) return;
    if (n === 'laut') { o.laut = +e.target.value; ton.wecken(); } else if (n === 'musik') o.musik = e.target.checked; else if (n === 'ruhig') o.ruhig = e.target.checked;
    else if (n === 'fest') o.fest = +e.target.value; else if (n === 'guete') o.guete = e.target.value;
    else if (n === 'kraftart') { o.fest = e.target.value === 'fest' ? Math.floor(D.schonKraft * 20) / 20 : null; menue(); } else if (n === 'sprache') { S().sprache = e.target.value; D.sprache(e.target.value); texte(); menue(); if (raum === 'vitrine') stueck(vitrine.fund()); else if (raum === 'werk') pult.zeichne(); else if (!$('ergebnis').hidden) zeigeAuswertung(); }
    Stand.schreib(); einstellungen();
  });
  $('kVitrine').onclick = () => { ton.wecken(); if (raum === 'vitrine') zumTisch(); else zurVitrine(); };
  $('kOrt').onclick = () => { ton.wecken(); TUN.ort(); }; $('kMarkt').onclick = () => { ton.wecken(); juwelier.oeffne(); }; $('kWerk').onclick = () => { ton.wecken(); if (raum === 'werk') zumTisch(); else zurWerkstatt(); };
  $('kMenue').onclick = $('logo').onclick = () => menue();
  let vorStumm = 0.8;
  $('kTon').onclick = () => { ton.wecken(); const o = S().opt; if (o.laut > 0) { vorStumm = o.laut; o.laut = 0; } else o.laut = vorStumm || 0.8; Stand.schreib(); einstellungen(); };

  // ---------- Vitrine ----------
  function zurVitrine(was, fund) {
    spiel.lass(true); merke(true); if (raum === 'werk') ton.schleif(0, 0, 0); raum = 'vitrine'; for (const i of ['ergebnis', 'zettel', 'werk']) $(i).hidden = true; vitrine.oeffne(was || (welt() === 'berg' ? 'steine' : 'muscheln'), undefined, fund); if (vitrine.wahl === null) stueck(null); ansicht();
  }
  // Ein halb geschliffener Stein bleibt in der Werkstatt liegen, bis man zurückkommt.
  function zurWerkstatt(fund) {
    spiel.lass(true); merke(true); raum = 'werk'; for (const i of ['ergebnis', 'zettel', 'stueck', 'fuss']) $(i).hidden = true; $('werk').hidden = false;
    if (fund || werk.phase === 'wahl' || werk.phase === 'fertig') werk.oeffne(fund); else pult.zeichne(); ansicht();
  }
  function zumTisch() {
    if (raum === 'werk') { werk.halte(false); ton.schleif(0, 0, 0); } raum = 'tisch'; for (const i of ['stueck', 'fuss', 'werk']) $(i).hidden = true; ansicht();
    if (!spiel.block) { wahlkarte(); return; }
    if (spiel.ansicht === 'ergebnis') { zeigeAuswertung(); $('ergebnis').hidden = false; } if (spiel.zeigt) $('zettel').hidden = false; spiel.wach();
  }
  const pfeil = (tu, name, links) => `<button type="button" class="rund" data-tu="${tu}" aria-label="${T(name)}"><svg viewBox="0 0 24 24"><path d="${links ? 'm14 6-6 6 6 6' : 'm10 6 6 6-6 6'}"/></svg></button>`;
  function stueck(f) {
    $('stueck').hidden = !f; $('fuss').hidden = !!f;
    if (!f) {
      const v = vitrine.sicht, schmuck = v === 'schmuck', berg = v === 'steine', n = D.nachweis(S().funde, berg ? 'berg' : 'tisch', S().verkauft), l = schmuck ? Stand.geschliffen() : [], da = vitrine.faecher.filter((x) => x.l.length).length;
      const titel = schmuck ? (l.length ? T(l.length === 1 ? 'schmuckZahl1' : 'schmuckZahl', { n: l.length, k: D.karat(l.reduce((s, x) => s + x.schliff.ct, 0)) }) : T('vitrineLeerS')) : `<b>${berg ? T('floez_' + D.FLOEZLISTE[vitrine.seite]) : T('bucht_' + D.BUCHTLISTE[vitrine.seite])}</b> ${T('gefundenVon', { a: da, v: vitrine.faecher.length })}`;
      const unter = schmuck ? '' : n.arten ? T(berg ? 'nachweisB' : 'nachweis', { a: n.arten, v: n.von, b: D.P(n.beste) }) : T(berg ? 'vitrineLeerB' : 'vitrineLeer');
      $('fuss').innerHTML = `<div class="schalter" role="group">${['muscheln', 'steine', 'schmuck'].map((x) => `<button type="button" data-tu="sicht" data-x="${x}" aria-pressed="${x === v}">${T('v_' + x)}</button>`).join('')}</div><div class="blaetter">${vitrine.seiten > 1 ? pfeil('seiteRueck', 'vorigerKasten', true) : ''}<p>${titel}${unter ? `<br><span class="leise">${unter}</span>` : ''}</p>${vitrine.seiten > 1 ? pfeil('seiteVor', 'naechsterKasten') : ''}</div><button type="button" class="taste voll" data-tu="tisch">${T('zumTisch')}</button>`;
      vitrine.unten = $('fuss').offsetHeight + 22; vitrine.bewegt = 0; return;
    }
    const l = vitrine.faecher[vitrine.wahl].l, datum = (am) => { const d = am.split('-').map(Number); return new Date(d[0], d[1] - 1, d[2]).toLocaleDateString(D.sprache() === 'de' ? 'de-CH' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); };
    const woher = f.woher === 'berg' ? T('vonBerg', { n: f.nr, f: T('floez_' + f.floez) }) : f.woher === 'erster' ? T('vonErster') : T({ tag: 'vonTag', strand: 'vonStrand' }[f.woher] || 'vonBlock', { n: f.nr }), her = `<p class="leise">${T('gefundenAm', { d: datum(f.am) })}, ${woher}</p>`, g = f.schliff;
    let kopf, zeilen;
    if (g) {
      kopf = `<div class="kopfzeile"><h2>${T(f.art)}, ${T('f_' + g.form)}</h2><b class="${g.b >= 0.85 ? 'gold' : ''}">${D.P(g.b)}</b></div><p class="leise">${T('geschliffenAm', { d: datum(g.am) })}. ${T('gefundenAm', { d: datum(f.am) })}, ${woher}</p>`;
      zeilen = [[T('gewicht'), D.karat(g.ct)], D.EDEL[f.art].klar ? [T('brillanz'), D.P(g.br)] : null, [T('praezision'), D.P(g.pr)], [T('reinheit'), D.P(g.re)], f.fassung ? [T(f.fassung.art), T('metall_' + f.fassung.metall)] : null].filter(Boolean).map((e) => `<li><span>${e[0]}</span><span>${e[1]}</span></li>`).join('');
    } else {
      // Die vier schlimmsten einzeln, der Rest als Summe, damit die Rechnung aufgeht
      const verlust = 100 - D.prozent(f.z), s = f.schaeden.filter((e) => e.t !== 'abbruch' && e.s >= 0.005).sort((a, b) => b.s - a.s).slice(0, 4).map((e) => [D.ursache(e), Math.max(1, Math.round(e.s * 100))]);
      const rest = verlust - s.reduce((m, e) => m + e[1], 0); if (rest > 0 && s.length) s.push([T('weitere'), rest]);
      kopf = `<div class="kopfzeile"><h2>${T(f.art)}</h2><b class="${f.z >= 0.9 ? 'gold' : ''}">${D.P(f.z)}</b></div>${her}`; zeilen = s.length ? s.map((e) => `<li><span>${sicher(e[0])}</span><span>−${T('proz', { z: e[1] })}</span></li>`).join('') : `<li><span>${T('ohneSchaden')}</span></li>`;
    }
    $('stueck').innerHTML = `${kopf}<ul>${zeilen}</ul><div class="unter">${l.length > 1 ? `${pfeil('rueck', 'vorige', true)}<span class="leise">${T('stueck', { i: vitrine.stueck + 1, n: l.length })}</span>${pfeil('vor', 'naechstes')}` : ''}<span class="luecke"></span>${!g && D.EDEL[f.art] && !D.EDEL[f.art].metall ? `<button type="button" class="taste" data-tu="schleife" data-x="${f.id}">${T('schleifen')}</button>` : ''}${D.EDEL[f.art] ? `<button type="button" class="taste" data-tu="juwelier" data-x="${f.id}">${T('verkaufen')}</button>` : ''}<button type="button" class="taste" data-tu="zurueck">${T('zurTafel')}</button></div>`;
  }

  // ---------- Eingaben auf der Bühne ----------
  const finger = new Map(); let drehtMit = null, zieht = false, zwei = null;
  const ndc = (e, hoch) => [e.clientX / innerWidth * 2 - 1, 1 - (e.clientY - (hoch || 0)) / innerHeight * 2];
  const istFinger = (e) => e.pointerType === 'touch';
  const halte = (el, e) => { try { el.setPointerCapture(e.pointerId); } catch (x) { /* Zeiger schon wieder weg */ } };
  // Der Finger verdeckt die Spitze: Das Werkzeug sitzt etwas darüber.
  const versatz = (e) => istFinger(e) && spiel.wahl !== 'hand' && spiel.wahl !== 'hammer' ? 62 : 0;
  function zeige(e) { const [x, y] = ndc(e, versatz(e)); spiel.zeige(x, y); }

  buehne.addEventListener('pointerdown', (e) => {
    ton.wecken(); buehne.focus({ preventScroll: true }); document.body.classList.toggle('finger', istFinger(e)); leiste();
    halte(buehne, e);
    finger.set(e.pointerId, [e.clientX, e.clientY]);
    if (raum !== 'tisch') { zieht = { x: e.clientX, y: e.clientY, weg: 0 }; if (raum === 'werk') werk.halte(true); return; }
    if (istFinger(e) && finger.size === 2) { spiel.lass(true); const p = [...finger.values()]; zwei = { m: [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2], d: Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) }; return; }
    if (e.button === 2 || e.button === 1) { drehtMit = e.pointerId; return; }
    if (e.button !== 0 || finger.size > 1) return;
    zeige(e); aktualisiere(); if (istFinger(e) && holtAus() && !spiel.zeigt && !spiel.liegend()) return;
    spiel.druecke();
  });
  buehne.addEventListener('pointermove', (e) => {
    const alt = finger.get(e.pointerId), dx = alt ? e.clientX - alt[0] : 0, dy = alt ? e.clientY - alt[1] : 0; if (alt) finger.set(e.pointerId, [e.clientX, e.clientY]);
    const m = Math.min(innerWidth, innerHeight);
    if (raum === 'vitrine') { if (zieht) { zieht.weg += Math.abs(dx) + Math.abs(dy); if (vitrine.wahl !== null) vitrine.ziehe(dx / m, dy / m); } const [x, y] = ndc(e); vitrine.zeigt = vitrine.fach(x, y); vitrine.bewegt = 0; return; }
    if (raum === 'werk') { if (zieht) werk.ziehe(dx / m, dy / m); return; }
    if (zwei && finger.size === 2) { const p = [...finger.values()], c = [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2], d = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); spiel.drehe((c[0] - zwei.m[0]) / m, (c[1] - zwei.m[1]) / m); if (d > 20) spiel.zoome(d / zwei.d); zwei = { m: c, d }; return; }
    if (drehtMit === e.pointerId) { spiel.drehe(dx / m, dy / m); return; }
    if (!zwei) zeige(e);
  });
  function los(e) {
    finger.delete(e.pointerId); if (drehtMit === e.pointerId) drehtMit = null;
    if (raum === 'vitrine') { if (zieht && zieht.weg < 8 && e.type === 'pointerup') { const [x, y] = ndc(e), i = vitrine.fach(x, y); if (i >= 0) vitrine.waehle(i); } zieht = false; return; }
    if (raum === 'werk') { zieht = false; werk.halte(false); return; }
    if (zwei) { if (!finger.size) zwei = null; return; }
    if (e.button === 0 || istFinger(e)) spiel.lass(e.type === 'pointercancel');
  }
  buehne.addEventListener('pointerup', los); buehne.addEventListener('pointercancel', los); buehne.addEventListener('contextmenu', (e) => e.preventDefault());
  buehne.addEventListener('wheel', (e) => { e.preventDefault(); if (raum !== 'tisch') return; const d = Math.sign(e.deltaY); if (e.ctrlKey || !holtAus()) spiel.zoome(d > 0 ? 0.92 : 1.087); else spiel.neige(-d * 0.075); }, { passive: false });

  const taste = $('schlagtaste');
  taste.addEventListener('pointerdown', (e) => { e.preventDefault(); halte(taste, e); spiel.zeiger.da = true; spiel.druecke(); });
  taste.addEventListener('pointerup', () => spiel.lass()); taste.addEventListener('pointercancel', () => spiel.lass(true)); taste.addEventListener('contextmenu', (e) => e.preventDefault());
  $('winkelRegler').addEventListener('input', (e) => { spiel.winkel = e.target.value / 100; spiel.wach(); });

  // Lampe: Richtung = Winkel, Abstand von der Mitte = wie flach das Licht streift
  const lampe = $('lampe');
  function lampeZeigen() { const l = spiel.sollLampe, r = (1.4 - l.el) / 1.3 * 0.4 * lampe.offsetWidth; lampe.querySelector('b').style.transform = `translate(${Math.sin(l.az) * r}px, ${Math.cos(l.az) * r}px)`; lampe.setAttribute('aria-valuenow', Math.round(((l.az * 57.3) % 360 + 360) % 360)); }
  function lampeZiehen(e) { const r = lampe.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; spiel.leuchte(Math.atan2(x, y), 1.4 - Math.min(1, Math.hypot(x, y) / (r.width * 0.4)) * 1.3); lampeZeigen(); }
  lampe.addEventListener('pointerdown', (e) => { halte(lampe, e); lampe.zieht = true; lampeZiehen(e); });
  lampe.addEventListener('pointermove', (e) => { if (lampe.zieht) lampeZiehen(e); }); for (const n of ['pointerup', 'pointercancel']) lampe.addEventListener(n, () => { lampe.zieht = false; });
  lampe.addEventListener('keydown', (e) => { const l = spiel.sollLampe, d = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); spiel.leuchte(l.az + d[0], l.el + d[1]); lampeZeigen(); } });

  addEventListener('keydown', (e) => {
    if (karte.open || e.ctrlKey || e.metaKey || e.altKey) return; const w = /^[1-9]$/.test(e.key) && raum === 'tisch' ? spiel.werkzeuge()[+e.key - 1] : null;
    if (raum === 'vitrine') { if (e.key === 'Escape') { if (vitrine.wahl !== null) vitrine.zurueck(); else zumTisch(); } else if (vitrine.wahl === null && /^Arrow(Left|Right)$/.test(e.key) && vitrine.seiten > 1) TUN[e.key === 'ArrowLeft' ? 'seiteRueck' : 'seiteVor'](); return; }
    if (raum === 'werk') { if (e.key === 'Escape') zumTisch(); else if (e.key === ' ' && !e.repeat && !e.target.closest('button:not(.halten)')) { e.preventDefault(); werk.halte(true); } else if (e.key.startsWith('Arrow') && e.target.tagName !== 'INPUT') { e.preventDefault(); werk.ziehe(e.key === 'ArrowLeft' ? -0.03 : e.key === 'ArrowRight' ? 0.03 : 0, e.key === 'ArrowUp' ? -0.03 : e.key === 'ArrowDown' ? 0.03 : 0); } return; }
    if (w) spiel.nimm(w);
    else if (e.key === ' ' && (e.target === buehne || e.target === document.body)) { e.preventDefault(); if (!e.repeat) spiel.druecke(); }
    else if (e.key.startsWith('Arrow')) { e.preventDefault(); spiel.drehe(e.key === 'ArrowLeft' ? 0.05 : e.key === 'ArrowRight' ? -0.05 : 0, e.key === 'ArrowUp' ? 0.05 : e.key === 'ArrowDown' ? -0.05 : 0); }
    else if (e.key === 'Escape') menue();
  });
  addEventListener('keyup', (e) => { if (e.key === ' ') { if (raum === 'werk') werk.halte(false); else spiel.lass(); } });
  addEventListener('blur', () => { spiel.lass(true); werk.halte(false); });

  let klasse = '';
  function aktualisiere() {
    let k = '';
    if (raum === 'vitrine') k = vitrine.wahl !== null ? (zieht ? 'zieht' : 'greif') : vitrine.zeigt >= 0 && vitrine.faecher[vitrine.zeigt] && vitrine.faecher[vitrine.zeigt].l.length ? 'waehlt' : '';
    else if (raum === 'werk') k = werk.phase === 'plan' || werk.phase === 'fertig' ? (zieht ? 'zieht' : 'greif') : werk.phase === 'wahl' ? '' : 'waehlt';
    else if (spiel.zeigt) k = 'waehlt'; else if (spiel.ansicht === 'graben') k = spiel.liegend() ? 'waehlt' : spiel.wahl === 'hand' ? (spiel.zug ? 'zieht' : 'greif') : 'werkzeug';
    if (k !== klasse) buehne.className = klasse = k;
  }

  // ---------- Auflösung passend zur Rechenleistung ----------
  // Bremst nicht die Grafik, sondern etwas anderes (Stromsparmodus, gedrosseltes Fenster), bringt weniger
  // Auflösung nichts. Dann geht es zurück auf den alten Wert, und eine Weile bleibt alles, wie es ist.
  const mass = {
    s: 1, summe: 0, n: 0, vor: null, ruhe: 0, gut: 0, hoch: 0,
    neu() { this.s = S().opt.guete === 'tief' ? 0.6 : 1; this.summe = this.n = this.ruhe = this.gut = this.hoch = 0; this.vor = null; },
    dichte() { return Math.min(devicePixelRatio || 1, S().opt.guete === 'hoch' ? 2 : 1.6) * this.s; },
    miss(dt) {
      if (S().opt.guete !== 'auto' || dt > 0.2) return;
      this.summe += dt; if (++this.n < 40) return;
      const m = this.summe / this.n; this.summe = this.n = 0;
      if (this.vor) {
        if (m > this.vor.m * 0.9) { if (this.s > 0.6) this.s *= 0.7; else { this.s = this.vor.s; this.vor = null; this.ruhe = 60; } return; }
        this.vor = null;
      }
      if (this.ruhe) { this.ruhe--; return; }
      if (m > 0.0215) { this.gut = 0; if (this.s > 0.5) { this.vor = { s: this.s, m }; this.s *= 0.7; } }
      else if (m < 0.0175 && this.s < 1 && this.hoch < 3 && ++this.gut > 8) { this.s = Math.min(1, this.s / 0.85); this.hoch++; this.gut = 0; }
    }
  };

  // Kraft beim Ausholen: grün schont jeden Fund, danach gelb, zuletzt rot
    function zeigeKraft() {
    const an = raum === 'tisch' && !!spiel.laden, k = spiel.kraft(), p = an && spiel.projiziere(spiel.spitze);
    ring.classList.toggle('da', !!p); if (!an) { taste.style.setProperty('--kraft', 0); return; }
    const f = k <= D.schonKraftVon(spiel.wahl) ? 'var(--tuch-hell)' : k < 0.8 ? 'var(--gold)' : '#ff5a3c';
    for (const e of [ring, taste]) { e.style.setProperty('--kraft', k); e.style.setProperty('--farbe', f); }
    if (p) ring.style.transform = `translate(${((p[0] + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - p[1]) / 2 * innerHeight).toFixed(1)}px)`;
  }

  // ---------- Hauptschleife ----------
  let zuletzt = 0, zaehl = 0, rest = 0;
  function runde(dt) {
    const w = Math.max(2, Math.round(innerWidth * mass.dichte())), h = Math.max(2, Math.round(innerHeight * mass.dichte())), r = jetzt();
    if (raum === 'tisch' && S().opt.ruhig) spiel.beben = 0;
    r.schritt(dt, w, h); ansicht(); aktualisiere();
    if (raum === 'tisch' && spiel.ansicht === 'graben' && !karte.open && spiel.zaehler && spiel.bewegt < 12) spiel.zaehler.zeit += dt;
    ton.draussen = raum === 'tisch' && !!spiel.berg; ton.meer = raum === 'tisch' && !!spiel.strand; if (raum !== 'tisch') { ton.takt(false); ton.pinsel(0); }
    zeigeKraft();
    bild.groesse(w, h); if (r.K) bild.zeichne(r.szene());
  }
  function schleife(t) {
    requestAnimationFrame(schleife); const dt = Math.min(0.25, (t - zuletzt) / 1000); zuletzt = t; const r = jetzt();
    // Steht alles still, reichen wenige Bilder. Das schont den Akku. Am Strand laufen die Wellen weiter, mit halb so vielen.
    const wellen = raum === 'tisch' && spiel.strand && !S().opt.ruhig;
    if (r.bewegt > 2.5 && ++zaehl % (wellen ? 2 : 6)) { r.bewegt += dt; rest = wellen ? dt : 0; return; }
    if (r.bewegt < 1) mass.miss(dt); runde(Math.min(0.05, dt + rest)); rest = 0;
  }

  // ---------- Start ----------
  (async function () {
    texte(); einstellungen(); lampeZeigen(); addEventListener('resize', () => { spiel.wach(); vitrine.bewegt = 0; if (raum === 'vitrine' && !$('fuss').hidden) vitrine.unten = $('fuss').offsetHeight + 22; werk.wach(); lampeZeigen(); });
    const da = {}; await Promise.all(ORTE.map(async (o) => { da[o] = await Stand.blockLesen(o); angefangen[o] = (da[o] && da[o].auftrag) || null; })); const alt = da[welt()]; setzeOrt();
    if (alt && alt.auftrag) beginne(alt.auftrag, alt);    // auch ein Tagesblock von gestern: Er zählt für den Tag, an dem er begonnen wurde
    else if (!S().bloecke && !S().funde.length && welt() === 'tisch') beginne(Stand.erster()); else { if (alt) Stand.blockWeg(welt()); spiel.block = null; wahlkarte(); }
    requestAnimationFrame((t) => { zuletzt = t; schleife(t); });
  })();
  if (dev) window.digle = { D, spiel, vitrine, werk, pult, juwelier, zurWerkstatt, raum: () => raum, bild, ton, Stand, mass, runde, beginne, fertig, wahlkarte, wechsle, angefangen, zurVitrine, teiltext };
})(globalThis.Digle = globalThis.Digle || {});
