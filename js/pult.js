/* Digle – Bedienung der Werkstatt: Rohstein wählen, Schliff planen, Stufen schleifen, polieren, fassen. */
(function (D) {
  'use strict';
  const { T, Stand } = D, G = D.schliff, zwei = (x) => (Math.round(x * 100) / 100).toLocaleString(D.sprache() === 'de' ? 'de-CH' : 'en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  D.karat = (ct) => T('karat', { n: zwei(ct) });
  // Wort zum Schliff, wie beim Erhaltungszustand
  D.schliffWort = (b) => T(b >= 0.95 ? 'g95' : b >= 0.85 ? 'g85' : b >= 0.7 ? 'g70' : b >= 0.5 ? 'g50' : 'g0');

  // Facetten von oben als kleines Bild
  const umrisse = {};
  function umriss(form) {
    if (umrisse[form]) return umrisse[form]; let d = ''; const P = (p) => (p[0] * 10).toFixed(2) + ' ' + (p[2] * 10).toFixed(2);
    if (G.GLATTE[form]) { const r = G.GLATTE[form].radius, f = (k) => { let s = ''; for (let i = 0; i <= 48; i++) { const a = i / 48 * 6.2832, v = [Math.cos(a), 0, Math.sin(a)], q = r(v) * k; s += (i ? 'L' : 'M') + P([v[0] * q, 0, v[2] * q]); } return s; }; d = f(1) + 'M-4.500-2.500c1-2 2.500-3 4.500-3.200'; }
    else { const s = G.SCHLIFFE[form], e = G.entwurf(form, { pav: s.pav ? (s.pav[0] + s.pav[1]) / 2 : 0, kro: s.kro[0] + 9 }); for (const f of e.flaechen) if (e.E[f.nr][1] > 0.02) d += 'M' + f.ecken.map(P).join('L') + 'Z'; }
    return umrisse[form] = `<svg viewBox="-11.500 -11.500 23 23" aria-hidden="true"><path d="${d}"/></svg>`;
  }

  class Pult {
    /* tu: { melde, zu(ort), vitrine(fund), brumme } */
    constructor(el, werk, tu) {
      this.el = el; this.w = werk; this.tu = tu; this.fassen = false;
      new ResizeObserver(() => { werk.unten = el.hidden || innerHeight <= 480 && /schleifen|polieren/.test(el.dataset.phase) ? 0 : el.offsetHeight + 14; werk.wach(); }).observe(el);
      el.addEventListener('click', (e) => { const k = e.target.closest('[data-p]'); if (k) this.klick(k.dataset.p, k.dataset.x); });
      el.addEventListener('input', (e) => { const n = e.target.dataset.w; if (n) werk.setze(n, +e.target.value); });
      const halt = (an) => (e) => { if (!e.target.closest('.halten')) return; if (an) { e.preventDefault(); try { e.target.closest('.halten').setPointerCapture(e.pointerId); } catch (x) { /* schon weg */ } } werk.halte(an); };
      el.addEventListener('pointerdown', halt(true)); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, halt(false)); el.addEventListener('contextmenu', (e) => { if (e.target.closest('.halten')) e.preventDefault(); });
    }
    klick(was, x) {
      const w = this.w;
      if (was === 'stein') { const f = Stand.d.funde.find((q) => q.id === +x); if (f) w.nimm(f); }
      else if (was === 'probe') w.nimm({ art: 'bergkristall', farbe: 0, z: 1, schaeden: [], id: 0 });
      else if (was === 'form') { w.setze('form', x); this.zeichne(); } else if (was === 'lage') w.besteLage(); else if (was === 'los') w.beginne();
      else if (was === 'wahl') { this.fassen = false; w.oeffne(); } else if (was === 'fassen') { this.fassen = !this.fassen; this.zeichne(); }
      else if (was === 'fasse') { const [art, metall] = x.split(':'); if (Stand.fasse(w.eintrag.id, art, metall)) { this.fassen = false; w.fasse(art, metall); } }
      else if (was === 'juwelier') this.tu.juwelier(w.eintrag ? w.eintrag.id : 0); else if (was === 'berg') this.tu.zu('berg'); else if (was === 'vitrine') this.tu.vitrine(w.eintrag);
    }
    // Rohsteine, die sich schleifen lassen: je Art das beste Stück
    rohsteine() {
      const da = new Map(); for (const f of Stand.d.funde) { const e = D.EDEL[f.art]; if (!e || e.metall || f.schliff) continue; const q = da.get(f.art); if (!q) da.set(f.art, { f, n: 1 }); else { q.n++; if (f.z > q.f.z) q.f = f; } }
      return [...da.values()].sort((a, b) => (D.EDEL[a.f.art].selten || 1) - (D.EDEL[b.f.art].selten || 1) || b.f.z - a.f.z);
    }
    ereignis(name, x) {
      const w = this.w, el = this.el;
      if (name === 'phase') this.zeichne();
      else if (name === 'haelt') el.classList.toggle('haelt', x); else if (name === 'treffer') this.tu.brumme(12);
      else if (name === 'wert') this.werte();
      else if (name === 'stufe') {
        // Das Ergebnis steht kurz dort, wo sonst der Hinweis steht. Den Rest sagt das Licht am Stein.
        this.tu.brumme(x === 1 ? [14, 30, 14] : 14); this.wort = [T(x === 1 ? 'genau' : x > 0.75 ? 'fastGenau' : 'zuTief'), x === 1 ? 'gut' : x > 0.75 ? 'halb' : 'schlecht']; clearTimeout(this.uhr);
        this.uhr = setTimeout(() => { this.wort = null; const q = el.querySelector('.hinweis'); if (q) { q.className = 'hinweis'; q.textContent = this.hinweis(); } }, 1500);
        if (!Stand.d.gelernt.schleifen) { Stand.d.gelernt.schleifen = true; Stand.schreib(); }
      }
      else if (name === 'fertig') { this.fassen = false; if (x.id) { this.rekord = Stand.schleife(x.id, x.schliff); } else this.rekord = null; }
      else if (name === 'zaehlt') { const q = el.querySelector('.wert'); if (q) q.textContent = D.P(x); }
      else if (name === 'stempel') { const q = el.querySelector('.schau'); if (q) q.classList.add('fertig'); this.tu.brumme([20, 40, 60]); }
      else if (name === 'gefasst') { this.zeichne(); el.querySelector('.schau').classList.add('fertig'); const q = el.querySelector('.wert'); if (q) q.textContent = D.P(w.eintrag.schliff.b); }
    }
    werte() {
      const w = this.w, q = (k) => this.el.querySelector(k); if (!q('.ct')) return;
      q('.ct').textContent = D.karat(w.ct); q('.aus').textContent = T('ausbeute', { p: D.P(w.formVol * Math.pow(w.s, 3) / w.roh.vol) });
      if (!w.glatt) { const b = w.brillanz(); q('.bri b').textContent = D.P(b); q('.bri i').style.setProperty('--voll', b); q('.bri').classList.toggle('gold', b >= 0.95); for (const k of ['pav', 'kro']) { const e = q(`[data-w="${k}"]`); if (e) { e.value = w[k]; e.nextElementSibling.textContent = Math.round(w[k]) + '°'; } } }
    }
    stufenname(s) { const m = /^(\D+)(\d)$/.exec(s); return m ? T('st_' + m[1] + 'N', { n: m[2] }) : T('st_' + s); }
    hinweis() { return T(this.w.phase === 'polieren' ? 'haltPolieren' : Stand.d.gelernt.schleifen ? 'haltSchleifen' : 'schleifTipp'); }
    zeichne() {
      const w = this.w, el = this.el, p = w.phase, name = w.fund ? T(w.fund.art) : ''; el.dataset.phase = p; let h = '';
      if (p === 'wahl') {
        const l = this.rohsteine();
        h = `<h2>${T('werkWahl')}</h2>${l.length ? `<div class="steinwahl">${l.map(({ f, n }) => `<button type="button" data-p="stein" data-x="${f.id}">${D.bildchen(f.art, 'da')}<b>${T(f.art)}</b><span>${D.P(f.z)}${n > 1 ? ' · ' + T('malN', { n }) : ''}</span></button>`).join('')}</div>` : `<p class="leise">${T('werkLeer')}</p><div class="unter"><button type="button" class="taste" data-p="berg">${T('zumBerg')}</button><button type="button" class="taste voll" data-p="probe">${T('uebungsstein')}</button></div>`}`;
      } else if (p === 'plan') {
        const f = Object.keys(w.glatt ? G.GLATTE : G.SCHLIFFE), s = G.SCHLIFFE[w.form], regler = (k) => (s && s[k] ? `<label><span>${T(k)}</span><input type="range" data-w="${k}" min="${s[k][0]}" max="${s[k][1]}" step="0.5" value="${w[k]}"><output></output></label>` : '');
        h = `<div class="kopfzeile"><h2>${name}</h2><b class="ct"></b></div><div class="kopfzeile leise"><span>${T('drehTipp')}</span><span class="aus"></span></div>
          <div class="formen" role="group" aria-label="${T('schliffform')}">${f.map((k) => `<button type="button" data-p="form" data-x="${k}" aria-pressed="${k === w.form}">${umriss(k)}<span>${T('f_' + k)}</span></button>`).join('')}</div>
          ${w.glatt ? '' : `<div class="regler">${regler('pav')}${regler('kro')}<div class="bri"><span>${T('brillanz')}</span><i></i><b></b></div></div>`}
          <div class="unter"><button type="button" class="taste" data-p="wahl">${T('andererStein')}</button><button type="button" class="taste" data-p="lage">${T('besteLage')}</button><button type="button" class="taste voll" data-p="los">${T('schleifen')}</button></div>`;
      } else if (p === 'schleifen' || p === 'polieren') {
        const n = w.stufen.length, punkte = w.stufen.map((s, i) => { const g = w.genau[i]; return `<i class="${g === undefined ? (i === w.stufe ? 'jetzt' : '') : g === 1 ? 'gut' : g > 0.75 ? 'halb' : 'schlecht'}"></i>`; }).join('');
        h = `<button type="button" class="halten"><span class="stufen" role="img" aria-label="${Math.min(w.stufe + 1, n)} / ${n}">${punkte}</span><b>${p === 'polieren' ? T('polieren') : this.stufenname(w.stufen[w.stufe])}</b><span class="hinweis ${this.wort ? this.wort[1] : ''}">${this.wort ? this.wort[0] : this.hinweis()}</span></button>`;
      } else if (p === 'fertig') {
        const g = w.eintrag.schliff, r = g.b >= 0.95 ? 3 : g.b >= 0.85 ? 2 : g.b >= 0.6 ? 1 : 0, fa = w.eintrag.fassung, teile = [[w.glatt ? null : 'brillanz', g.br], ['praezision', g.pr], ['reinheit', g.re]].filter((x) => x[0]).map((x) => `${T(x[0])} ${D.P(x[1])}`).join(', ');
        const erze = Object.keys(D.ADERN).map((k) => [k, Math.floor(Stand.d.erze[k] || 0)]).sort((a, b) => b[1] - a[1]), reicht = erze.filter((e) => e[1] >= D.WERK.FASSUNG);
        const auswahl = this.fassen ? (reicht.length ? `<div class="metalle">${['ring', 'anhaenger'].map((a) => `<div><span>${T(a)}</span>${reicht.slice(0, 6).map(([k]) => `<button type="button" data-p="fasse" data-x="${a}:${k}" style="--f:#${D.ADERN[k].farbe}" title="${T('metall_' + k)}"><i></i>${T('metall_' + k)}</button>`).join('')}</div>`).join('')}</div>` : `<p class="leise">${T('keinErz', { n: D.WERK.FASSUNG, e: erze[0][1] ? `${T('erz_' + erze[0][0])} ${T('gramm', { n: erze[0][1] })}` : T('nichts') })}</p><button type="button" class="taste klein" data-p="juwelier">${T('keinErzKauf')}</button>`) : '';
        h = `<div class="schau r${r}"><h2>${name}, ${T('f_' + g.form)}</h2><p class="wert" aria-hidden="true">${D.P(0)}</p><div class="nach"><p class="rang">${D.karat(g.ct)}, ${D.schliffWort(g.b)}</p><p class="leise">${teile}</p>${this.rekord ? `<p class="neu">${this.rekord}</p>` : fa ? `<p class="neu">${T(fa.art + 'Aus', { m: T('metall_' + fa.metall) })}</p>` : w.probe ? `<p class="neu">${T('uebungFertig')}</p>` : ''}
          ${auswahl}<div class="unter">${w.probe || fa ? '' : `<button type="button" class="taste" data-p="fassen" aria-expanded="${this.fassen}">${T('fassen')}</button>`}${w.probe ? '' : `<button type="button" class="taste" data-p="vitrine">${T('vitrine')}</button><button type="button" class="taste" data-p="juwelier">${T('verkaufen')}</button>`}<button type="button" class="taste voll" data-p="wahl">${T('naechsterStein')}</button></div></div></div>`;
      }
      const fokus = document.activeElement && document.activeElement.classList.contains('halten'); el.innerHTML = h; el.hidden = false; if (fokus) { const q = el.querySelector('.halten'); if (q) q.focus({ preventScroll: true }); } if (p === 'plan') this.werte(); if (p === 'fertig' && w.gestempelt) { el.querySelector('.schau').classList.add('fertig'); el.querySelector('.wert').textContent = D.P(w.eintrag.schliff.b); }
      const an = el.querySelector('.formen [aria-pressed="true"]'); if (an) an.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
  }
  D.Pult = Pult; D.umriss = umriss;
})(globalThis.Digle = globalThis.Digle || {});
