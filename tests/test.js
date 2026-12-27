/* Tests der Spiellogik ohne Anzeige.
   Aufruf aus dem Projektordner, mit Node oder mit dem Node aus VS Code (siehe README):
     node tests/test.js            alle Gruppen
     node tests/test.js regeln     nur eine Gruppe (regeln, muscheln, block, schonend, spiel) */
'use strict';
const path = require('path');
for (const f of ['regeln', 'muscheln', 'netz', 'block']) require(path.join(__dirname, '..', 'js', f + '.js'));
const D = globalThis.Digle;

let gut = 0, schlecht = 0;
function pruefe(name, ok, info) {
  if (ok) { gut++; console.log('  ok   ' + name + (info ? '  [' + info + ']' : '')); }
  else { schlecht++; console.log('  FEHL ' + name + '  [' + (info || '') + ']'); }
}
const nahe = (a, b, t) => Math.abs(a - b) <= t;
const gruppen = {};

gruppen.regeln = () => {
  const l = D.schlagwerte(0), v = D.schlagwerte(1);
  pruefe('Meissel leicht: 0,7 cm in Sandstein', nahe(D.sichererAbstand(l.E, 2, l.lambda), 7, 0.5), D.sichererAbstand(l.E, 2, l.lambda).toFixed(1) + ' mm');
  pruefe('Meissel voll: 5,4 cm in Sandstein', nahe(D.sichererAbstand(v.E, 2, v.lambda), 54, 0.5), D.sichererAbstand(v.E, 2, v.lambda).toFixed(1) + ' mm');
  const L = v.lambda * D.WERTE.gips.leitung, ds = D.sichererAbstand(v.E, 2, L);
  pruefe('Am sicheren Abstand entsteht kein Schaden', D.schaden(v.E, ds + 0.01, L, 2, 40) === 0 && D.schaden(v.E, ds - 0.5, L, 2, 40) > 0, 'Gips voll ' + ds.toFixed(1) + ' mm');
  pruefe('Leichter Schlag liegt bei jeder Art unter der Grenze', D.ARTLISTE.every((a) => l.E < D.ARTEN[a].S) && D.schonKraft > 0.3 && D.schonKraft < 0.6, 'sicher bis ' + D.schonKraft.toFixed(2));
  pruefe('Voller Treffer kostet höchstens 10 %', D.ARTLISTE.every((a) => { const s = D.schaden(v.E, 0, L, D.ARTEN[a].S, D.ARTEN[a].R); return s > 0.05 && s <= 0.101; }), D.ARTLISTE.map((a) => a + ' ' + D.schaden(v.E, 0, L, D.ARTEN[a].S, D.ARTEN[a].R).toFixed(3)).join(', '));
  pruefe('Krug 90 % mit Dokumentation: 256', nahe(D.wert(200, 0.9, 1), 256, 0.5));
  pruefe('Krug 50 % ohne Dokumentation: 71', nahe(D.wert(200, 0.5, 0), 71, 0.5));
  pruefe('Wasser macht Gips weicher', D.volumen(4, D.WERTE.gips, 1) > 3 * D.volumen(4, D.WERTE.gips, 0));
  pruefe('Tagesnummer', D.tagNummer('2026-12-27') === 1 && D.tagNummer('2027-01-01') === 6);
  pruefe('Tag in Ortszeit', D.tag(new Date(2027, 0, 5, 23, 59)) === '2027-01-05');
  pruefe('Gleicher Startwert, gleicher Inhalt', JSON.stringify(D.inhalt('tag:x')) === JSON.stringify(D.inhalt('tag:x')) && JSON.stringify(D.inhalt('a')) !== JSON.stringify(D.inhalt('b')));
  const E = { z: [0.5] }, T3 = { '2026-12-30': E, '2026-12-31': E, '2027-01-01': E };
  pruefe('Tagesserie über den Jahreswechsel', D.serie(T3, '2027-01-01') === 3 && D.serie(T3, '2027-01-02') === 3 && D.serie(T3, '2027-01-03') === 0 && D.serie({}, '2027-01-01') === 0);
  pruefe('Aufgeben ohne Fund zählt nicht zur Serie', D.serie({ ...T3, '2027-01-02': { z: [] } }, '2027-01-02') === 0 && D.serie({ ...T3, '2026-12-31': { z: [] } }, '2027-01-01') === 1);
  let drei = true, ab = true; const zahl = {};
  for (let i = 0; i < 1500; i++) {
    const f = D.inhalt('t' + i); if (f.length !== 3) drei = false;
    for (const a of f) { zahl[a.art] = (zahl[a.art] || 0) + 1; if (Math.abs(a.x) + D.ARTEN[a.art].groesse / 2 > 55 || Math.abs(a.z) + D.ARTEN[a.art].groesse / 2 > 40 || a.tiefe < 4) ab = false; }
  }
  pruefe('Immer genau drei Funde, alle im Block', drei && ab);
  pruefe('Alle fünf Arten gleich häufig', D.ARTLISTE.every((a) => nahe(zahl[a] / 4500, 0.2, 0.02)), JSON.stringify(zahl));
  let garantie = true;
  for (let i = 0; i < 300; i++) if (!D.inhalt('g' + i, { fehlend: ['turm'] }).some((f) => f.art === 'turm')) garantie = false;
  pruefe('Fehlende Art ist garantiert', garantie);
  // Konzept: für alle fünf Arten braucht man im Schnitt rund vier Blöcke.
  let summe = 0;
  for (let k = 0; k < 600; k++) {
    const da = new Set(); let ohne = 0, n = 0;
    while (da.size < 5) {
      const vorher = da.size;
      D.inhalt('s' + k + '/' + n, { erster: n === 0, fehlend: ohne >= 2 ? D.ARTLISTE.filter((a) => !da.has(a)) : null }).forEach((f) => da.add(f.art));
      ohne = da.size > vorher ? 0 : ohne + 1; n++;
    }
    summe += n;
  }
  pruefe('Rund vier Blöcke bis zu allen Arten', nahe(summe / 600, 4, 1), (summe / 600).toFixed(2));
};

gruppen.muscheln = () => {
  for (const art of D.ARTLISTE) {
    const t = Date.now(), m = D.muschel(art, 0), ms = Date.now() - t;
    const vol = (pos, idx) => { let v = 0; for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3]; v += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]); } return v / 6; };
    // Jede gerichtete Kante braucht ihr Gegenstück, sonst hat die Fläche ein Loch.
    const offen = (pos, idx) => {
      const nr = new Map(), k = (i) => { const s = [0, 1, 2].map((a) => Math.round(pos[i * 3 + a] * 500)).join(); if (!nr.has(s)) nr.set(s, nr.size); return nr.get(s); };
      const e = new Map();
      for (let i = 0; i < idx.length; i += 3) {
        const q = [k(idx[i]), k(idx[i + 1]), k(idx[i + 2])]; if (q[0] === q[1] || q[1] === q[2] || q[0] === q[2]) continue;
        for (let a = 0; a < 3; a++) { const u = q[a], v = q[(a + 1) % 3], s = u < v ? u + ',' + v : v + ',' + u; e.set(s, (e.get(s) || 0) + (u < v ? 1 : -1)); }
      }
      let n = 0; for (const x of e.values()) if (x) n++; return n;
    };
    const vh = vol(m.huelle.pos, m.huelle.idx), vn = vol(m.pos, m.idx), oh = offen(m.huelle.pos, m.huelle.idx), on = offen(m.pos, m.idx);
    pruefe(art + ': Hülle dicht, Normalen nach aussen', oh === 0 && vh > 0 && on === 0 && vn > 0, `offen ${oh}/${on}, Volumen ${vh.toFixed(0)}/${vn.toFixed(0)} mm³, ${m.pos.length / 3} Punkte, ${ms} ms`);
    pruefe(art + ': Masse', nahe(Math.max(...m.halb) * 2, D.ARTEN[art].groesse, 0.01) && !m.pos.some(Number.isNaN) && !m.nor.some(Number.isNaN), m.halb.map((x) => (x * 2).toFixed(1)).join(' × ') + ' mm, Hoehe erwartet ' + D.ARTEN[art].hoehe);
  }
};

function neu(saat, opt) { return new D.Block(saat, D.inhalt(saat, opt)); }

gruppen.block = () => {
  let t = Date.now(); const b = neu('erster', { erster: true }); const bau = Date.now() - t;
  let voll = 0; for (const d of b.dichte) voll += d / 255;
  pruefe('Block baut', voll > 370000 && voll < 432000, (voll / 1000).toFixed(0) + ' cm³ in ' + bau + ' ms');
  pruefe('Funde liegen unberührt im Gips', b.funde.every((f) => f.frei < 0.02), b.funde.map((f) => f.art + ' frei ' + f.frei.toFixed(3) + ' y ' + f.ort[1].toFixed(0)).join(', '));
  pruefe('Kein loses Stück im frischen Block', b.loesen().brocken.length === 0);

  t = Date.now(); let netze = 0, dreiecke = 0;
  const kanten = new Map(), NM = D.NetzModul();
  for (let z = 0; z < 3; z++) for (let y = 0; y < 2; y++) for (let x = 0; x < 4; x++) {
    const n = NM.bilde(b, x, y, z, true); if (!n) continue; netze++;
    dreiecke += n.dreiecke.byteLength / 12;
    const P = new Float32Array(n.punkte), I = new Uint32Array(n.dreiecke);
    const k = (i) => Math.round(P[i * 5] * 400) + ',' + Math.round(P[i * 5 + 1] * 400) + ',' + Math.round(P[i * 5 + 2] * 400);
    for (let i = 0; i < I.length; i += 3) for (let a = 0; a < 3; a++) { const u = k(I[i + a]), v = k(I[i + (a + 1) % 3]); if (u === v) continue; const s = u < v ? u + '|' + v : v + '|' + u; kanten.set(s, (kanten.get(s) || 0) + (u < v ? 1 : -1)); }
  }
  let loch = 0; for (const [s, n] of kanten) if (n && !s.split('|').every((p) => +p.split(',')[1] < 0)) loch++;
  pruefe('Oberfläche ohne Risse zwischen den Würfeln', loch === 0, netze + ' Würfel, ' + dreiecke + ' Dreiecke, offene Kanten ' + loch);

  const hit = b.strahl([0, 200, 0], [0, -1, 0]);
  pruefe('Sichtstrahl trifft die Oberseite', hit && nahe(hit.p[1], 39.2, 0.6) && hit.n[1] > 0.95, hit && hit.p[1].toFixed(2));

  // Abtrag entspricht der Formel
  for (const kraft of [0, 1]) {
    const c = neu('abtrag' + kraft, { erster: true }), h = c.strahl([-10, 200, -36], [0, -1, 0]);
    t = Date.now(); const r = c.schlag(h.p, h.n, [0, -1, 0], kraft, [0, 0, 1]); const ms = Date.now() - t;
    const soll = D.volumen(D.schlagwerte(kraft).E, D.WERTE.gips, 0) * 1000 * D.schlagwerte(kraft).mehr;
    pruefe('Abtrag folgt V = k·E/H, Kraft ' + kraft, nahe(r.weg / soll, 1, 0.12), r.weg.toFixed(0) + ' statt ' + soll.toFixed(0) + ' mm³, ' + ms + ' ms, Krater ' + (h.p[1] - c.hoehe(-10, -36)) + ' mm tief');
  }

  // Schaden: voller Schlag über dem flachen Fund trifft, leichter am Rand nicht
  const c = neu('schaden', { erster: true }), f = c.funde[0], ueber = c.strahl([f.ort[0], 200, f.ort[2]], [0, -1, 0]);
  const weit = c.strahl([f.ort[0], 200, -36], [0, -1, 0]);
  c.schlag(weit.p, weit.n, [0, -1, 0], 0); pruefe('Leichter Schlag weit weg schadet nicht', c.funde.every((x) => x.zustand === 1));
  const r = c.schlag(ueber.p, ueber.n, [0, -1, 0], 1);
  pruefe('Voller Schlag über dem Fund schadet', f.zustand < 0.995 && f.zustand > 0.88 && r.treffer.length >= 1 && f.schaeden.length > 0, f.art + ' ' + f.zustand.toFixed(2) + ' ' + JSON.stringify(f.schaeden[0]));
  pruefe('Klopfen klingt über dem Fund dumpfer', c.naehe(ueber.p).dumpf > 0.5 && c.naehe(weit.p).dumpf < 0.15, c.naehe(ueber.p).dumpf.toFixed(2) + ' / ' + c.naehe(weit.p).dumpf.toFixed(2));

  // Abgetrenntes Stück fällt
  const e = neu('lose', { erster: true });
  for (let z = 0; z < 90; z++) for (let y = 30; y < 40; y++) for (let x = 0; x < 120; x++) { const i = x + 120 * (y + 40 * z); if (y < 32 || x < 90) if (!e.fundzelle[i]) e.dichte[i] = 0; }
  const los = e.loesen();
  pruefe('Abgetrenntes Stück wird zum Brocken', los.brocken.length === 1 && los.brocken[0].zellen > 5000 && D.brockenNetz(los.brocken[0].raster).length > 0, los.brocken.map((x) => x.zellen).join());
  // Speichern und laden
  const s = c.sichern(), g = new D.Block('schaden', D.inhalt('schaden', { erster: true }), JSON.parse(JSON.stringify({ funde: s.funde })) && s);
  pruefe('Gespeicherter Stand lädt gleich', g.funde[0].zustand === f.zustand && g.dichte.every((x, i) => x === c.dichte[i]));
};

// Legt die Oberseite eines Funds frei, ohne ihn zu berühren, damit Schläge direkt auf der Schale landen.
function blank(b, f) {
  for (let i = 0; i < b.dichte.length; i++) { const x = i % 120, y = ((i - x) / 120) % 40; if (!b.fundzelle[i] && y + 0.5 > f.ort[1]) { b.dichte[i] = 0; b.mat[i] = 0; } }
  return b.strahl([f.ort[0], 200, f.ort[2]], [0, -1, 0]);
}
gruppen.schonend = () => {
  const gefunden = {}; for (let i = 0; Object.keys(gefunden).length < 5 && i < 60; i++) for (const f of D.inhalt('art' + i)) gefunden[f.art] = gefunden[f.art] || ['art' + i, f.nr];
  const heil = [], einer = [], drei = [];
  for (const art of D.ARTLISTE) {
    const [saat, nr] = gefunden[art], b = neu(saat), f = b.funde[nr], h = blank(b, f);
    for (let i = 0; i < 25; i++) b.schlag(h.p, h.n, [0.25, -0.968, 0], D.schonKraft * (i % 5) / 4, [0, 0, 1]);
    heil.push(f.zustand);
    b.schlag(h.p, h.n, [0.25, -0.968, 0], 1, [0, 0, 1]); einer.push([f.zustand, f.schaeden.some((s) => s.t === 'abbruch')]);
    b.schlag(h.p, h.n, [0.25, -0.968, 0], 1, [0, 0, 1]); b.schlag(h.p, h.n, [0.25, -0.968, 0], 1, [0, 0, 1]); drei.push(f.zustand);
  }
  pruefe('25 leichte Schläge direkt auf die Schale: kein Kratzer', heil.every((z) => z === 1), heil.join(' '));
  pruefe('Ein voller Schlag direkt darauf: Riss, aber nichts bricht ab', einer.every(([z, ab]) => z < 0.96 && z > 0.89 && !ab), einer.map((e) => e[0].toFixed(2)).join(' '));
  pruefe('Nach drei vollen Treffern ist der Fund noch lange nicht zerbrochen', drei.every((z) => z > 0.68), drei.map((z) => z.toFixed(2)).join(' '));

  // Abtrag je Sekunde auf frischer Fläche, dazu der Vergleich mit dem Meissel
  const rate = {};
  for (const art of ['schaber', 'nadel', 'pinsel']) {
    const b = neu('rate', { erster: true }); let m = 0;
    for (let i = 0; i < 90; i++) { const h = b.strahl([-20 + 14 * Math.sin(i * 0.2), 200, -30 + 6 * Math.cos(i * 0.13)], [0, -1, 0]), e = b.trage(h.p, 1 / 45, 80, art, h.n); if (e) m += e.menge; }
    rate[art] = m / 2;
  }
  const s = D.schlagwerte(1), voll = D.volumen(s.E, D.WERTE.gips, 0) * 1000 * s.mehr;
  pruefe('Schaber trägt spürbar ab, bleibt aber langsamer als der Meissel', rate.schaber > 180 && rate.schaber < voll / 2.5 && rate.pinsel < 20, `mm³/s: Schaber ${rate.schaber.toFixed(0)}, Nadel ${rate.nadel.toFixed(0)}, Pinsel ${rate.pinsel.toFixed(0)}, voller Schlag ${voll.toFixed(0)} mm³`);

  // Der Blasebalg räumt den Staub nach einem Schlag weg, ohne festen Gips anzurühren
  const b = neu('balg', { erster: true }), h = b.strahl([-20, 200, -30], [0, -1, 0]); b.schlag(h.p, h.n, [0, -1, 0], 1, [0, 0, 1]);
  const staub = () => { let n = 0; for (let i = 0; i < b.mat.length; i++) if (b.mat[i] === D.STAUB) n += b.dichte[i] / 255; return n; }, vor = staub();
  let fest = 0; for (let i = 0; i < b.mat.length; i++) if (!b.mat[i]) fest += b.dichte[i];
  const t = Date.now(); for (let i = 0; i < 4; i++) b.blase(h.p); const ms = (Date.now() - t) / 4;
  let danach = 0; for (let i = 0; i < b.mat.length; i++) if (!b.mat[i]) danach += b.dichte[i];
  pruefe('Blasebalg räumt den Staub weg, festen Gips nicht', vor > 60 && staub() < vor * 0.35 && danach === fest, `${vor.toFixed(0)} → ${staub().toFixed(0)} mm³, ${ms.toFixed(1)} ms je Stoss`);

  // Ganzer Block nur mit schonenden Werkzeugen
  const p = [0, 1].map((i) => partie('partie' + i, 3)), z = p.flatMap((x) => x.zustand), zeit = p.reduce((a, x) => a + x.pinselzeit, 0) / p.length;
  pruefe('Nur schonende Werkzeuge: jeder Fund makellos und frei', z.every((x) => x === 1) && p.every((x) => x.frei.every((f) => f >= D.WERTE.bergenSicher)), `${zeit.toFixed(0)} s Arbeit je Block, kleinster freier Anteil ${Math.min(...p.flatMap((x) => x.frei)).toFixed(2)}`);
};

/* Spielt einen Block mit einfachen Strategien durch: grob, vorsichtig.
   Prüft, ob Können belohnt wird und die Dauer zum Konzept passt.
   stil: 0 grob (immer volle Kraft), 1 normal, 2 vorsichtig, 3 nur Schaber, Nadel, Pinsel und Blasebalg */
function partie(saat, stil) {
  const b = neu(saat), z = D.zufall('p' + saat); let schlaege = 0, pinselzeit = 0;
  const oben = (x, zz) => b.strahl([x, 200, zz], [0, -1, 0]);
  for (const f of b.funde.slice().sort((a, c) => a.tiefe - c.tiefe)) {
    const r = D.ARTEN[f.art].groesse / 2 + 1;
    for (let runde = 0; runde < 260 && f.frei < 0.78; runde++) {
      // höchste Stelle über dem Fund suchen
      let ziel = null, hoch = -1;
      for (let i = 0; i < 14; i++) {
        const w = z() * 6.283, a = Math.sqrt(z()) * r, h = oben(f.ort[0] + Math.cos(w) * a, f.ort[2] + Math.sin(w) * a);
        if (!h || h.fund === f.nr) continue;
        const u = b.zelle(h.p), hoehe = h.p[1] + (u >= 0 && b.fern[u] < 20 ? -50 : 0);
        if (hoehe > hoch) { hoch = hoehe; ziel = h; }
      }
      const nah = ziel ? b.abstand(f, ziel.p) : 0;
      if (stil === 3) {
        if (!ziel) ziel = oben(f.ort[0], f.ort[2]);
        const art = nah > 2.6 ? 'schaber' : 'nadel';
        for (let i = 0; i < 15; i++) {
          const w = z() * 6.283, a = Math.sqrt(z()) * (art === 'nadel' ? r : 7), m = art === 'nadel' ? f.ort : ziel.p, h = oben(m[0] + Math.cos(w) * a, m[2] + Math.sin(w) * a);
          if (h) b.trage(h.p, 1 / 30, 80, art, h.n); pinselzeit += 1 / 30;
        }
        if (runde % 6 === 0) { b.blase(ziel.p); pinselzeit += 0.35; }
      } else if (ziel && nah > 3.2) {
        const kraft = [1, nah > 5 ? 1 : 0.6, nah > 20 ? 1 : nah > 12 ? 0.6 : 0.2][stil];
        const s = b.schlag(ziel.p, ziel.n, [0.25, -0.968, 0], kraft, [0, 0, 1]); schlaege++;
        if (!s) break;
      } else for (let i = 0; i < 20; i++) {
        const w = z() * 6.283, a = Math.sqrt(z()) * r, h = oben(f.ort[0] + Math.cos(w) * a, f.ort[2] + Math.sin(w) * a);
        if (h) b.trage(h.p, 1 / 30, 80, 'pinsel', h.n); pinselzeit += 1 / 30;
      }
      f.frei = b.messeFrei(f);
    }
    b.bergen(f);
  }
  return { zustand: b.funde.map((f) => f.zustand), frei: b.funde.map((f) => f.frei), schlaege, pinselzeit };
}
gruppen.spiel = () => {
  const mittel = (l) => l.reduce((a, x) => a + x, 0) / l.length, erg = {};
  for (const v of [0, 1, 2]) {
    const p = []; for (let i = 0; i < 5; i++) p.push(partie('partie' + i, v));
    erg[v] = { z: mittel(p.map((x) => mittel(x.zustand))), s: mittel(p.map((x) => x.schlaege)), t: mittel(p.map((x) => x.pinselzeit)), f: Math.min(...p.map((x) => Math.min(...x.frei))), best: Math.max(...p.map((x) => Math.max(...x.zustand))) };
    console.log('  ' + ['grob', 'normal', 'vorsichtig'][v] + `: Zustand ${(erg[v].z * 100).toFixed(0)} %, Schläge ${erg[v].s.toFixed(0)}, Pinselzeit ${erg[v].t.toFixed(0)} s, kleinster freier Anteil ${erg[v].f.toFixed(2)}, bester ${(erg[v].best * 100).toFixed(0)} %`);
  }
  pruefe('Vorsicht zahlt sich deutlich aus', erg[2].z > erg[1].z + 0.1 && erg[1].z > erg[0].z + 0.06 && erg[2].z > erg[0].z + 0.25);
  pruefe('Auch grobes Spiel zerbricht die Funde nicht gleich', erg[0].z > 0.5);
  pruefe('90 % sind mit Sorgfalt erreichbar', erg[2].best >= 0.9);
  pruefe('Jeder Fund lässt sich ganz freilegen', erg[2].f >= D.WERTE.bergenSicher);
};

const wahl = process.argv[2];
for (const g of Object.keys(gruppen)) if (!wahl || wahl === g) { console.log(g); const t = Date.now(); gruppen[g](); console.log('  – ' + (Date.now() - t) + ' ms'); }
console.log(`${gut} gut, ${schlecht} fehlgeschlagen`);
process.exit(schlecht ? 1 : 0);
