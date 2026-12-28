/* Tests der Spiellogik ohne Anzeige.
   Aufruf aus dem Projektordner, mit Node oder mit dem Node aus VS Code (siehe README):
     node tests/test.js            alle Gruppen
     node tests/test.js regeln     nur eine Gruppe (regeln, muscheln, steine, schliff, werkstatt, laden, block, schonend, spiel, berg, hang, hiebe, abbau, strand, graben) */
'use strict';
const path = require('path'), { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
for (const f of ['katalog', 'regeln', 'muscheln', 'meer', 'schliff', 'steine', 'berg', 'strand', 'netz', 'block', 'formen', 'bild', 'bilder', 'texte', 'spiel', 'schmuck', 'funkeln', 'werkstatt', 'juwelier']) require(path.join(__dirname, '..', 'js', f + '.js'));
const D = globalThis.Digle;

let gut = 0, schlecht = 0;
function pruefe(name, ok, info) {
  if (ok) { gut++; console.log('  ok   ' + name + (info ? '  [' + info + ']' : '')); }
  else { schlecht++; console.log('  FEHL ' + name + '  [' + (info || '') + ']'); }
}
const nahe = (a, b, t) => Math.abs(a - b) <= t;
const gruppen = {};
const mittel = (l) => l.reduce((a, x) => a + x, 0) / l.length;
// Rechnet lange Durchläufe gleichzeitig: jede Spielweise in mehreren Teilen, jeder Teil auf einem eigenen Kern
const TEILE = Math.max(1, Math.min(4, Math.floor(require('os').cpus().length / 6)));
const nebenher = async (was, stile) => {
  const teil = (stil, nr) => new Promise((fertig, fehler) => { const w = new Worker(__filename, { workerData: { was, stil, nr } }); w.once('message', fertig); w.once('error', fehler); });
  return Promise.all(stile.map(async (stil) => (await Promise.all(Array.from({ length: TEILE }, (_, nr) => teil(stil, nr)))).flat()));
};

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
  const gaeste = D.GAESTE.reduce((s, a) => s + (zahl[a] || 0), 0);
  pruefe('Alle fünf Arten vom Tisch gleich häufig, rund jeder fünfte Fund ist ein Gast vom Strand', D.ARTLISTE.every((a) => nahe(zahl[a] / (4500 - gaeste), 0.2, 0.02)) && nahe(gaeste / 4500, 0.2, 0.03) && D.GAESTE.every((a) => zahl[a] > 0), D.ARTLISTE.map((a) => a + ' ' + zahl[a]).join(', ') + ', Gäste ' + gaeste);
  let garantie = true;
  for (let i = 0; i < 300; i++) if (!D.inhalt('g' + i, { fehlend: ['turm'] }).some((f) => f.art === 'turm')) garantie = false;
  pruefe('Fehlende Art ist garantiert', garantie);
  // Konzept: für alle fünf Arten braucht man im Schnitt rund vier Blöcke.
  let summe = 0;
  for (let k = 0; k < 600; k++) {
    const da = new Set(); let ohne = 0, n = 0;
    while (da.size < 5) {
      const vorher = da.size;
      D.inhalt('s' + k + '/' + n, { erster: n === 0, fehlend: ohne >= 2 ? D.ARTLISTE.filter((a) => !da.has(a)) : null }).forEach((f) => { if (D.ARTLISTE.includes(f.art)) da.add(f.art); });
      ohne = da.size > vorher ? 0 : ohne + 1; n++;
    }
    summe += n;
  }
  pruefe('Rund vier Blöcke bis zu allen fünf Arten vom Tisch', nahe(summe / 600, 4.5, 1.2), (summe / 600).toFixed(2));
};

const pruefeKoerper = async (was) => {
  const l = (await nebenher('koerper', [was]))[0], n = D[was].length, schlimm = (k) => l.filter((x) => !x[k]).map((x) => x.art + ': ' + x.info).join('; ');
  pruefe(n + ' Körper: dicht, Normalen nach aussen', l.length === n && l.every((x) => x.dicht), schlimm('dicht'));
  pruefe(n + ' Körper: Masse wie im Katalog', l.length === n && l.every((x) => x.massig), schlimm('massig'));
};
gruppen.muscheln = () => pruefeKoerper('MUSCHELLISTE');
gruppen.steine = () => pruefeKoerper('STEINLISTE');
function koerper(art) {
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
  return { art, dicht: oh === 0 && vh > 0 && on === 0 && vn > 0, massig: nahe(Math.max(...m.halb) * 2, D.ARTEN[art].groesse, 0.01) && (!D.STOFF[art] || nahe(m.halb[1] * 2, D.ARTEN[art].hoehe, 1.5)) && !m.pos.some(Number.isNaN) && !m.nor.some(Number.isNaN), info: `offen ${oh}/${on}, Volumen ${vh.toFixed(0)}/${vn.toFixed(0)} mm³, Masse ${m.halb.map((x) => (x * 2).toFixed(1)).join(' × ')}, ${ms} ms` };
}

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
  const gefunden = {}; for (let i = 0; !D.ARTLISTE.every((a) => gefunden[a]) && i < 60; i++) for (const f of D.inhalt('art' + i)) gefunden[f.art] = gefunden[f.art] || ['art' + i, f.nr];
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

gruppen.berg = async () => {
  let drin = true, imFloez = true, arten = true, eng = 0; const zahl = {}; let luft = 99;
  for (const [i, t, f] of (await nebenher('waende', [0]))[0]) {
    const l = D.floezLage('t' + i, t); if (f.length !== 3) drin = false;
    f.forEach((a, k) => {
      const r = D.ARTEN[a.art].groesse / 2; zahl[a.art] = (zahl[a.art] || 0) + 1;
      if (Math.abs(a.x) + r > 53 || Math.abs(a.z) + r > 38 || a.y < 6 || a.y > 38) drin = false;
      if (Math.abs(D.floezAbstand(l, a.x, a.y, a.z)) > 5) imFloez = false;
      if (!D.FLOEZE[t].arten.includes(a.art)) arten = false;
      for (let m = 0; m < k; m++) { const u = Math.hypot(a.x - f[m].x, a.y - f[m].y, a.z - f[m].z) - r - D.ARTEN[f[m].art].groesse / 2; luft = Math.min(luft, u); if (u < -5) eng++; }
    });
  }
  pruefe('Immer genau drei Mineralien, alle im Fels', drin);
  pruefe('Alle liegen im Flöz und passen zu ihm', imFloez && arten);
  pruefe('Zwei Mineralien kommen sich kaum je zu nahe', luft > -12 && eng <= 9, 'kleinste Luft der Hüllkugeln ' + luft.toFixed(1) + ' mm, ' + eng + ' von 3000 Wänden eng');
  const haeufig = (l) => l.reduce((s, a) => s + zahl[a], 0) / l.length, selten = D.STEINLISTE.filter((a) => (D.EDEL[a].selten || 1) < 0.5), uebrig = D.STEINLISTE.filter((a) => (D.EDEL[a].selten || 1) >= 0.9);
  pruefe('Alle 109 Mineralien in zehn Adern kommen vor, seltene seltener', D.STEINLISTE.length === 109 && D.FLOEZLISTE.length === 10 && D.STEINLISTE.every((a) => zahl[a] > 3) && haeufig(selten) < haeufig(uebrig) * 0.6, `häufige ${haeufig(uebrig).toFixed(0)}, seltene ${haeufig(selten).toFixed(0)} Mal, am seltensten ${D.STEINLISTE.slice().sort((a, b) => zahl[a] - zahl[b]).slice(0, 4).map((a) => a + ' ' + zahl[a]).join(', ')}`);
  pruefe('Gleicher Startwert, gleiche Wand', JSON.stringify(D.wandInhalt('x', 'eisen')) === JSON.stringify(D.wandInhalt('x', 'eisen')));
  let garantie = true; for (let i = 0; i < 200; i++) if (!D.wandInhalt('g' + i, 'quarz', { fehlend: ['gold'] }).some((f) => f.art === 'gold')) garantie = false;
  pruefe('Reiche Ader enthält das fehlende Mineral', garantie);
};
gruppen.hang = () => {
  for (const t of D.FLOEZLISTE) {
    const s = 'fels' + t, b = wand(s, t); let v = 0; for (const d of b.dichte) v += d / 255000;
    pruefe(t + ': Hang baut, nichts ist lose, Funde stecken darin oder blitzen höchstens hervor', v > 225 && v < 270 && b.loesen().brocken.length === 0 && b.funde.every((f) => f.frei < 0.3), `${v.toFixed(0)} cm³, frei ${b.funde.map((f) => f.frei.toFixed(3)).join(' ')}`);
    pruefe(t + ': frische Wand wiegt null Erz', b.erz().gramm === 0 && b.erzVoll > 0, (b.erzVoll / 255000 * D.FLOEZE[t].dichte).toFixed(0) + ' g im Flöz');
  }

  // Der Abtrag folgt der Härte: Deckgestein hart, Flöz weich
  const b = wand('felskupfer', 'kupfer'), W = D.WERTE.fels, seite = { deck: null, floez: null };
  for (let x = -40; x <= 40; x += 4) for (let z = -28; z <= 28; z += 4) {
    const h = b.strahl([x, 200, z], [0, -1, 0]); if (!h || h.n[1] < 0.9 || b.funde.some((f) => b.abstand(f, h.p) < 16)) continue;
    const s = D.floezAbstand(b.floez, h.p[0], h.p[1], h.p[2]) - b.floez.halb;
    if (s > 9) seite.deck = seite.deck || h;
  }
  for (let x = -40; x <= 40 && !seite.floez; x += 4) {        // das Flöz tritt vorne zutage
    const h = b.strahl([x, D.floezHoehe(b.floez, x, 38), 200], [0, 0, -1]);
    if (h && h.n[2] > 0.85 && Math.abs(D.floezAbstand(b.floez, h.p[0], h.p[1], h.p[2])) < 2 && !b.funde.some((f) => b.abstand(f, h.p) < 16)) seite.floez = h;
  }
  const weg = (h, w, k, r) => { const c = wand('felskupfer', 'kupfer'); return c.schlag(h.p, h.n, r || [0, -1, 0], k, [0, 0, 1], w); };
  const soll = (w, k, hart) => { const s = D.schlagwerte(k, w); return D.volumen(s.E, W, 0) * 1000 * s.mehr / hart; };
  const dm = weg(seite.deck, 'meissel', 1), dp = weg(seite.deck, 'pickel', 1);
  pruefe('Abtrag im Deckgestein folgt V = k·E/H', nahe(dm.weg / soll('meissel', 1, W.deck), 1, 0.15) && nahe(dp.weg / soll('pickel', 1, W.deck), 1, 0.15), `Meissel ${dm.weg.toFixed(0)} von ${soll('meissel', 1, W.deck).toFixed(0)}, Hacke ${dp.weg.toFixed(0)} von ${soll('pickel', 1, W.deck).toFixed(0)} mm³`);
  pruefe('Die Spitzhacke löst deutlich mehr als der Meissel', dp.weg > dm.weg * 1.7);
  if (seite.floez) { const f = weg(seite.floez, 'meissel', 1, [0, 0, -1]); pruefe('Im Flöz geht es schneller, und es gibt Erz', f.weg > dm.weg * 1.3 && f.erzTeil > 0.6 && dm.erzTeil < 0.2, `${f.weg.toFixed(0)} mm³, Erzanteil ${f.erzTeil.toFixed(2)}`); }
  else pruefe('Im Flöz geht es schneller, und es gibt Erz', false, 'keine freie Stelle im Flöz gefunden');
};
gruppen.hiebe = () => {
  // Schläge direkt auf jedes Mineral: leicht unschädlich, voll spürbar, nie gleich zerstört
  const heil = [], meissel = [], hacke = [], wer = {}, PROBE = ['malachit', 'tigerauge', 'gold', 'diamant', 'smaragd', 'fluorit', 'bernstein', 'topas', 'feueropal', 'kyanit', 'gagat', 'ammolith'].filter((a) => D.EDEL[a]);
  for (let i = 0; !PROBE.every((a) => wer[a]) && i < 400; i++) for (const t of D.FLOEZLISTE) for (const f of D.wandInhalt('art' + i, t)) wer[f.art] = wer[f.art] || ['art' + i, t, f.nr];
  for (const art of PROBE) for (const w of ['meissel', 'pickel']) {
    const [s, t, nr] = wer[art], c = wand(s, t), f = c.funde[nr], h = blank(c, f), k = D.schonKraftVon(w);
    for (let i = 0; i < 20; i++) c.schlag(h.p, h.n, [0.25, -0.968, 0], k * (i % 5) / 4, [0, 0, 1], w);
    heil.push(f.zustand); c.schlag(h.p, h.n, [0.25, -0.968, 0], 1, [0, 0, 1], w); (w === 'pickel' ? hacke : meissel).push(f.zustand);
  }
  pruefe('Leichte Schläge direkt auf ein Mineral: kein Kratzer, auch nicht mit der Hacke', heil.every((x) => x === 1), 'Hacke schonend bis ' + D.schonKraftVon('pickel').toFixed(2));
  pruefe('Ein voller Meisselschlag kostet höchstens 11 %', meissel.every((x) => x < 0.98 && x > 0.89), meissel.map((x) => x.toFixed(2)).join(' '));
  pruefe('Ein voller Hackenschlag kostet mehr, zerbricht aber nichts', hacke.every((x, i) => x < meissel[i] && x > 0.75), hacke.map((x) => x.toFixed(2)).join(' '));

  // Erzwaage und Spielstand
  const c = wand('waage', 'eisen'); for (let i = 0; i < 40; i++) { const h = c.strahl([-45 + (i * 13) % 90, 200, -25 + (i * 7) % 50], [0, -1, 0]); if (h) c.schlag(h.p, h.n, [0, -1, 0], 1, [0, 0, 1], 'pickel'); }
  const e = c.erz(), st = JSON.parse(JSON.stringify({ funde: c.sichern().funde })), g = new D.Block('waage', D.wandInhalt('waage', 'eisen'), { ...c.sichern(), funde: st.funde }, 'eisen');
  pruefe('Die Waage zählt abgebautes Erz', e.gramm > 5 && e.anteil > 0 && e.anteil < 1, e.gramm.toFixed(0) + ' g, ' + (e.anteil * 100).toFixed(0) + ' %');
  pruefe('Gespeicherte Wand lädt gleich', nahe(g.erz().gramm, e.gramm, 0.01) && g.dichte.every((x, i) => x === c.dichte[i]) && g.hart.every((x, i) => x === c.hart[i]));
};
const wand = (saat, typ) => new D.Block(saat, D.wandInhalt(saat, typ), null, typ);

/* Spielt eine Wand durch. stil: 0 grob (immer volle Hacke), 1 normal, 2 vorsichtig */
function abbau(saat, typ, stil) {
  const b = wand(saat, typ), z = D.zufall('p' + saat); let schlaege = 0, feinzeit = 0;
  const oben = (x, zz) => b.strahl([x, 200, zz], [0, -1, 0]);
  const sicher = (w, k, f) => { const s = D.schlagwerte(k, w); return D.sichererAbstand(s.E, D.ARTEN[f.art].S, s.lambda * D.WERTE.fels.leitung); };
  for (const f of b.funde.slice().sort((a, c) => c.ort[1] - a.ort[1])) {
    const r = D.ARTEN[f.art].groesse / 2 + 1;
    for (let runde = 0; runde < 260 && f.frei < 0.78; runde++) {
      let ziel = null, hoch = -99;
      for (let i = 0; i < 14; i++) {
        const w = z() * 6.283, a = Math.sqrt(z()) * r, h = oben(f.ort[0] + Math.cos(w) * a, f.ort[2] + Math.sin(w) * a);
        if (!h || h.fund === f.nr) continue; const u = b.zelle(h.p), hoehe = h.p[1] + (u >= 0 && b.fern[u] < 24 ? -50 : 0); if (hoehe > hoch) { hoch = hoehe; ziel = h; }
      }
      const nah = ziel ? b.abstand(f, ziel.p) : 0;
      if (ziel && nah > 3.4) {
        // [Werkzeug, Kraft] nach Abstand. Der Normale schätzt grosszügig, der Vorsichtige hält den sicheren Abstand ein.
        let w = 'pickel', k = 1;
        if (stil === 1) { if (nah < 9) { w = 'meissel'; k = 0.6; } else if (nah < 17) w = 'meissel'; }
        if (stil === 2) { const s = [['pickel', 1], ['meissel', 1], ['pickel', 0.4], ['meissel', 0.6]].find(([a, q]) => nah > sicher(a, q, f)); [w, k] = s || ['meissel', D.schonKraft]; }
        b.schlag(ziel.p, ziel.n, [0.25, -0.968, 0], k, [0, 0, 1], w); schlaege++;
      } else for (let i = 0; i < 20; i++) {
        const w = z() * 6.283, a = Math.sqrt(z()) * r, h = oben(f.ort[0] + Math.cos(w) * a, f.ort[2] + Math.sin(w) * a);
        if (h) b.trage(h.p, 1 / 30, 80, runde % 3 ? 'nadel' : 'pinsel', h.n); feinzeit += 1 / 30;
      }
      f.frei = b.messeFrei(f);
    }
    b.bergen(f);
  }
  return { z: b.funde.map((f) => f.zustand), frei: b.funde.map((f) => f.frei), schlaege, feinzeit, erz: b.erz().gramm };
}
gruppen.abbau = async () => {
  const erg = [], alle = await nebenher('abbau', [0, 1, 2]);
  for (const v of [0, 1, 2]) {
    const p = alle[v];
    const e = erg[v] = { z: mittel(p.flatMap((x) => x.z)), s: mittel(p.map((x) => x.schlaege)), t: mittel(p.map((x) => x.feinzeit)), e: mittel(p.map((x) => x.erz)), f: Math.min(...p.flatMap((x) => x.frei)), best: Math.max(...p.flatMap((x) => x.z)) };
    console.log('  ' + ['grob', 'normal', 'vorsichtig'][v] + `: Zustand ${(e.z * 100).toFixed(0)} %, Schläge ${e.s.toFixed(0)}, Feinarbeit ${e.t.toFixed(0)} s, Erz ${e.e.toFixed(0)} g, kleinster freier Anteil ${e.f.toFixed(2)}, bestes ${(e.best * 100).toFixed(0)} %`);
  }
  pruefe('Vorsicht zahlt sich auch am Berg aus', erg[2].z > erg[1].z + 0.03 && erg[1].z > erg[0].z + 0.05);
  pruefe('Auch grobes Spiel zerbricht die Mineralien nicht gleich', erg[0].z > 0.4);
  pruefe('90 % sind mit Sorgfalt erreichbar', erg[2].best >= 0.9 && erg[2].z > 0.85);
  pruefe('Jedes Mineral lässt sich ganz freilegen', erg[2].f >= D.WERTE.bergenSicher && erg[1].f >= D.WERTE.bergenSicher);
  pruefe('Eine reiche Ader gibt es nach zwei bis fünf Wänden', mittel(erg.map((e) => D.WERTE.reicheAder / e.e)) > 2 && mittel(erg.map((e) => D.WERTE.reicheAder / e.e)) < 5, erg.map((e) => (D.WERTE.reicheAder / e.e).toFixed(1)).join(' / ') + ' Wände');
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
gruppen.spiel = async () => {
  const erg = {}, alle = await nebenher('spiel', [0, 1, 2]);
  for (const v of [0, 1, 2]) {
    const p = alle[v];
    erg[v] = { z: mittel(p.map((x) => mittel(x.zustand))), s: mittel(p.map((x) => x.schlaege)), t: mittel(p.map((x) => x.pinselzeit)), f: Math.min(...p.map((x) => Math.min(...x.frei))), best: Math.max(...p.map((x) => Math.max(...x.zustand))) };
    console.log('  ' + ['grob', 'normal', 'vorsichtig'][v] + `: Zustand ${(erg[v].z * 100).toFixed(0)} %, Schläge ${erg[v].s.toFixed(0)}, Pinselzeit ${erg[v].t.toFixed(0)} s, kleinster freier Anteil ${erg[v].f.toFixed(2)}, bester ${(erg[v].best * 100).toFixed(0)} %`);
  }
  pruefe('Vorsicht zahlt sich deutlich aus', erg[2].z > erg[1].z + 0.1 && erg[1].z > erg[0].z + 0.06 && erg[2].z > erg[0].z + 0.25);
  pruefe('Auch grobes Spiel zerbricht die Funde nicht gleich', erg[0].z > 0.5);
  pruefe('90 % sind mit Sorgfalt erreichbar', erg[2].best >= 0.9);
  pruefe('Jeder Fund lässt sich ganz freilegen', erg[2].f >= D.WERTE.bergenSicher);
};

// ---------- Strand ----------
const sand = (saat, bucht, alt) => new D.Block(saat, D.buchtInhalt(saat, bucht), alt || null, null, D.strand.kueste(bucht, D.strand.variante(saat)));
/* Gräbt eine Bucht aus. stil: 0 grob (immer volle Schaufel), 1 normal, 2 vorsichtig, 3 nur Harke, Kelle und Pinsel */
function graben(saat, bucht, stil) {
  const b = sand(saat, bucht), z = D.zufall('p' + saat); let schlaege = 0, feinzeit = 0;
  const oben = (x, zz) => b.strahl([x, 200, zz], [0, -1, 0]), sicher = (k, f) => { const s = D.schlagwerte(k, 'schaufel'); return D.sichererAbstand(s.E, D.ARTEN[f.art].S, s.lambda * D.WERTE.sand.leitung); };
  for (const f of b.funde.slice().sort((a, c) => a.tiefe - c.tiefe)) {
    const r = D.ARTEN[f.art].groesse / 2 + 1;
    for (let runde = 0; runde < 260 && f.frei < 0.78; runde++) {
      let ziel = null, hoch = -99;
      for (let i = 0; i < 14; i++) { const w = z() * 6.283, a = Math.sqrt(z()) * r, h = oben(f.ort[0] + Math.cos(w) * a, f.ort[2] + Math.sin(w) * a); if (!h || h.fund === f.nr) continue; const u = b.zelle(h.p), hoehe = h.p[1] + (u >= 0 && b.fern[u] < 22 ? -50 : 0); if (hoehe > hoch) { hoch = hoehe; ziel = h; } }
      const nah = ziel ? b.abstand(f, ziel.p) : 0;
      if (ziel && nah > 3.2 && stil < 3) {
        const k = [1, nah > 8 ? 1 : 0.5, nah > sicher(1, f) + 3 ? 1 : nah > sicher(0.6, f) + 3 ? 0.6 : D.schonKraftVon('schaufel')][stil]; b.schlag(ziel.p, ziel.n, [0.25, -0.968, 0], k, [0, 0, 1], 'schaufel'); schlaege++;
      } else {
        const w0 = stil === 3 && nah > 3 ? 'harke' : runde % 3 ? 'kelle' : 'pinsel';
        for (let i = 0; i < 20; i++) { const w = z() * 6.283, a = Math.sqrt(z()) * (w0 === 'harke' ? 7 : r), m = w0 === 'harke' ? ziel.p : f.ort, h = oben(m[0] + Math.cos(w) * a, m[2] + Math.sin(w) * a); if (h) b.trage(h.p, 1 / 30, 80, w0, h.n); feinzeit += 1 / 30; }
        b.rutsche([Math.floor(f.ort[0] + 60 - r), 0, Math.floor(f.ort[2] + 45 - r), Math.ceil(f.ort[0] + 60 + r), 39, Math.ceil(f.ort[2] + 45 + r)]);
      }
      f.frei = b.messeFrei(f);
    }
    b.bergen(f);
  }
  return { z: b.funde.map((f) => f.zustand), frei: b.funde.map((f) => f.frei), schlaege, feinzeit };
}
gruppen.strand = () => {
  let drei = true, passt = true, garantie = true; const zahl = {};
  for (const b of D.BUCHTLISTE) for (let i = 0; i < 250; i++) { const f = D.buchtInhalt('b' + i, b); if (f.length !== 3) drei = false; for (const a of f) { zahl[a.art] = (zahl[a.art] || 0) + 1; if (!D.BUCHTEN[b].arten.includes(a.art) || Math.abs(a.x) + D.ARTEN[a.art].groesse / 2 > 52 || Math.abs(a.z) + D.ARTEN[a.art].groesse / 2 > 37) passt = false; } if (i < 60) for (const n of ['engel', 'nautilus', 'triton']) if (D.BUCHTEN[b].arten.includes(n) && !D.buchtInhalt('g' + i, b, { fehlend: [n] }).some((x) => x.art === n)) garantie = false; }
  pruefe('Drei Muscheln je Bucht, alle im Sand und passend', drei && passt);
  pruefe('Alle 35 Arten kommen vor, die alten fünf sind dabei', D.MUSCHELLISTE.length === 35 && D.MUSCHELLISTE.every((a) => zahl[a] > 0) && D.ARTLISTE.every((a) => D.MUSCHELLISTE.includes(a)), Object.keys(zahl).length + ' Arten');
  pruefe('Eine fehlende Muschel ist garantiert', garantie);
  for (const n of D.BUCHTLISTE) {
    const t = Date.now(), b = sand('frisch' + n, n), ms = Date.now() - t; let v = 0; for (const d of b.dichte) v += d / 255000; const vor = b.dichte.slice(), k = b.rutsche([0, 0, 0, 119, 39, 89]); let bewegt = 0; for (let i = 0; i < vor.length; i++) bewegt += Math.abs(vor[i] - b.dichte[i]) / 255;
    pruefe(n + ': Sand baut, bleibt von selbst liegen und deckt alles zu', v > 240 && v < 400 && b.loesen().brocken.length === 0 && b.funde.every((f) => f.frei < 0.02) && bewegt < 400, `${v.toFixed(0)} cm³ in ${ms} ms, frei ${b.funde.map((f) => f.frei.toFixed(3)).join(' ')}, gerutscht ${bewegt.toFixed(0)} mm³`);
  }
  // Schaufel: leicht unschädlich, voll spürbar, nie gleich zerstört. Harke, Kelle und Pinsel schaden nie.
  const wer = {}; for (let i = 0; !D.MUSCHELLISTE.every((a) => wer[a]) && i < 200; i++) for (const n of D.BUCHTLISTE) for (const f of D.buchtInhalt('art' + i, n)) wer[f.art] = wer[f.art] || ['art' + i, n, f.nr];
  const heil = [], voll = []; for (const art of ['kauri', 'messer', 'triton', 'engel', 'nautilus', 'auster', 'wendeltreppe']) { const [s, n, nr] = wer[art], c = sand(s, n), f = c.funde[nr], h = blank(c, f), k = D.schonKraftVon('schaufel'); for (let i = 0; i < 20; i++) c.schlag(h.p, h.n, [0.25, -0.968, 0], k * (i % 5) / 4, [0, 0, 1], 'schaufel'); heil.push(f.zustand); c.schlag(h.p, h.n, [0.25, -0.968, 0], 1, [0, 0, 1], 'schaufel'); voll.push(f.zustand); }
  pruefe('Leichtes Schaufeln direkt auf der Schale: kein Kratzer', heil.every((x) => x === 1), 'schonend bis ' + D.schonKraftVon('schaufel').toFixed(2));
  pruefe('Ein voller Stich kostet spürbar, zerbricht aber nichts', voll.every((x) => x < 0.985 && x > 0.8), voll.map((x) => x.toFixed(2)).join(' '));
  // Nachrutschen: Nach einem Loch gibt es keine senkrechten Wände mehr, und kein Fund wird berührt
  const c = sand('loch', 'sand'), h = c.strahl([0, 200, 20], [0, -1, 0]); for (let i = 0; i < 9; i++) { const q = c.strahl([(i % 3 - 1) * 6, 200, 20 + (Math.floor(i / 3) - 1) * 6], [0, -1, 0]); if (q && i % 2 === 0) c.schlag(q.p, q.n, [0, -1, 0], 1, [0, 0, 1], 'schaufel'); }
  let steil = 0, stellen = 0; for (let x = -18; x < 18; x++) for (let q = 4; q < 30; q++) { const u = (x + 60) + 120 * (q + 45) * 40; let n = 255; for (let y = 0; y < 40; y++) n = Math.min(n, c.fern[u + 120 * y], c.fern[u + 1 + 120 * y]); if (n < 40) continue; stellen++; if (Math.abs(c.hoehe(x + 0.5, q + 0.5) - c.hoehe(x + 1.5, q + 0.5)) > 5) steil++; }
  pruefe('Sand rutscht nach statt senkrecht zu stehen', steil < stellen * 0.05 && h.p[1] - c.hoehe(0, 20) > 4, `${steil} von ${stellen} Stellen steil, Loch ${(h.p[1] - c.hoehe(0, 20)).toFixed(0)} mm tief`);
  const st = JSON.parse(JSON.stringify({ funde: c.sichern().funde })), g = sand('loch', 'sand', { ...c.sichern(), funde: st.funde }); pruefe('Gespeicherte Bucht lädt gleich', g.dichte.every((x, i) => x === c.dichte[i]));
};
gruppen.graben = async () => {
  const erg = [], alle = await nebenher('graben', [0, 1, 2, 3]);
  for (const v of [0, 1, 2, 3]) {
    const p = alle[v];
    const e = erg[v] = { z: mittel(p.flatMap((x) => x.z)), s: mittel(p.map((x) => x.schlaege)), t: mittel(p.map((x) => x.feinzeit)), f: Math.min(...p.flatMap((x) => x.frei)), best: Math.max(...p.flatMap((x) => x.z)) };
    console.log('  ' + ['grob', 'normal', 'vorsichtig', 'nur von Hand'][v] + `: Zustand ${(e.z * 100).toFixed(0)} %, Stiche ${e.s.toFixed(0)}, Feinarbeit ${e.t.toFixed(0)} s, kleinster freier Anteil ${e.f.toFixed(2)}, beste ${(e.best * 100).toFixed(0)} %`);
  }
  pruefe('Vorsicht zahlt sich auch am Strand aus', erg[2].z > erg[1].z + 0.03 && erg[1].z > erg[0].z + 0.05 && erg[3].z === 1);
  pruefe('Auch grobes Schaufeln zerbricht die Muscheln nicht gleich', erg[0].z > 0.4);
  pruefe('Jede Muschel lässt sich ganz freilegen', erg.every((e) => e.f >= D.WERTE.bergenSicher));
};

// ---------- Schliffe ----------
gruppen.schliff = () => {
  const G = D.schliff, namen = Object.keys(G.SCHLIFFE), voll = [], fern = [];
  for (const n of namen) {
    const b = G.bestwinkel(n, 1.77), e = G.entwurf(n, b); if (!(e.vol > 0 && new Set(e.flaechen.map((f) => f.nr)).size === e.E.length)) voll.push(n);
    if (!(G.brillanz(n, b, 1.77) > 0.98)) fern.push(n + ' bestes'); if (G.SCHLIFFE[n].pav) { const x = G.brillanz(n, { pav: G.SCHLIFFE[n].pav[0], kro: G.SCHLIFFE[n].kro[1] }, 1.77); if (!(x < 0.97 && x > 0.05)) fern.push(n + ' ' + x.toFixed(2)); }
  }
  pruefe(namen.length + ' Facettenschliffe: jede Facette ist da', voll.length === 0, voll.join(', '));
  pruefe('Der beste Winkel bringt volle Brillanz, ein schlechter weniger', fern.length === 0, fern.join(', '));
  const d = G.bestwinkel('brillant', 2.42), q = G.bestwinkel('brillant', 1.55); pruefe('Diamant und Quarz haben ihre Winkel wie im Lehrbuch', nahe(d.pav, 40.75, 2.5) && nahe(q.pav, 42.5, 3), `Pavillon Diamant ${d.pav.toFixed(1)}°, Quarz ${q.pav.toFixed(1)}°`);
  // Jeder Rohstein lässt sich schleifen, und der Stein passt ganz hinein
  const I = [1, 0, 0, 0, 1, 0, 0, 0, 1], e = G.entwurf('brillant', q), raus = [], quote = [];
  for (const a of D.STEINLISTE.filter((x) => D.EDEL[x].klar)) { const roh = D.rohstein(a, 0), E = roh.E || roh.ebenen, f = E && G.einpassen(E, e.ecken, I); if (!f || !(f.s > 1)) { raus.push(a); continue; } quote.push(e.vol * f.s ** 3 / roh.vol); if (!e.ecken.every((p) => E.every((h) => h[0] * (p[0] * f.s + f.c[0]) + h[1] * (p[1] * f.s + f.c[1]) + h[2] * (p[2] * f.s + f.c[2]) <= h[3] + 0.02))) raus.push(a + ' ragt heraus'); }
  pruefe(quote.length + ' klare Rohsteine: ein Brillant passt ganz hinein', raus.length === 0 && quote.every((x) => x > 0.03 && x < 0.8), raus.join(', ') + ' Ausbeute ' + (Math.min(...quote) * 100).toFixed(0) + ' bis ' + (Math.max(...quote) * 100).toFixed(0) + ' %');
};

// ---------- Werkstatt ----------
// Schleift einen Stein von Anfang bis Ende. bis = Tiefe, bei der losgelassen wird
function schleife(fund, form, bis) {
  const rufe = {}, ton = new Proxy({}, { get: (_, k) => () => { rufe[k] = (rufe[k] || 0) + 1; } }), stufen = [], W = new D.Werkstatt({ netzWeg() {}, vor() {} }, ton, (n, x) => { if (n === 'stufe') stufen.push(x); });
  const lauf = (t) => { for (let i = 0; i < t * 60; i++) { W.schritt(1 / 60, 1280, 800); pruefSzene(W.szene()); } }; let gruen = 0, schlecht = 0, meist = 0;
  const pruefSzene = (s) => { meist = Math.max(meist, s.funken.n); for (const p of [s.funken, s.staub]) for (let i = 0; i < p.n * 8; i++) if (!Number.isFinite(p.d[i])) schlecht++; if (s.flecken) for (let i = 0; i < s.flecken.n * 8; i++) if (!Number.isFinite(s.flecken.d[i])) schlecht++; };
  globalThis.innerHeight = globalThis.innerHeight || 800; W.oeffne(); W.nimm(fund); if (form) W.setze('form', form); W.besteLage(); lauf(1); W.beginne(); const s0 = W.s;
  for (let k = 0; k < 40 && W.phase === 'schleifen'; k++) { lauf(1); const st = W.stufe; W.halte(true); let n = 0, g = 0; while (W.phase === 'schleifen' && W.stufe === st && W.p < bis && n++ < 900) { lauf(1 / 60); if (W.p >= D.WERK.GRUEN && W.p <= 1) g++; } if (!gruen || g < gruen) gruen = g; W.halte(false); }
  lauf(1); const polier = W.phase; W.halte(true); for (let i = 0; i < 20 && W.phase === 'polieren'; i++) { lauf(1); W.halte(true); } lauf(3);
  return { W, rufe, stufen, polier, gruen: gruen / 60, schlecht, meist, s0 };
}
gruppen.werkstatt = () => {
  const genau = schleife({ art: 'diamant', farbe: 0, z: 1, schaeden: [], id: 0 }, 'brillant', 0.95), g = genau.W.eintrag && genau.W.eintrag.schliff;
  pruefe('Ein Brillant geht durch alle Stufen, Politur und Schluss', genau.polier === 'polieren' && genau.W.phase === 'fertig' && genau.stufen.length === genau.W.stufen.length, genau.W.phase + ' ' + genau.stufen.length);
  pruefe('Bei Grün losgelassen ist genau, ohne Verlust an Grösse', genau.stufen.every((x) => x === 1) && nahe(genau.W.s, genau.s0, 1e-6) && g.pr === 1);
  pruefe('In jeder Stufe klingt die Glocke einmal', genau.rufe.treffer === genau.stufen.length, genau.rufe.treffer + ' von ' + genau.stufen.length);
  const spaet = schleife({ art: 'diamant', farbe: 0, z: 1, schaeden: [], id: 0 }, 'brillant', 1.15);
  pruefe('Zu tief geschliffen kostet Präzision und Grösse', spaet.stufen.every((x) => x < 0.8) && spaet.W.s < spaet.s0 * 0.99 && spaet.W.eintrag.schliff.pr < 0.8);
  pruefe('Zum Loslassen bleibt Zeit', spaet.gruen >= 0.2, (spaet.gruen * 1000).toFixed(0) + ' ms im grünen Feld');
  const rund = schleife({ art: 'malachit', farbe: 0, z: 1, schaeden: [], id: 0 }, null, 0.95); pruefe('Ein Cabochon wird ebenso fertig', rund.W.phase === 'fertig' && rund.stufen.every((x) => x === 1));
  pruefe('Funken, Tropfen und Lichtflecken haben gültige Werte und Platz im Puffer', [genau, spaet, rund].every((x) => x.schlecht === 0 && x.meist <= 640), 'höchstens ' + Math.max(genau.meist, spaet.meist, rund.meist));
  // Schwerpunkte der Facetten: ihre Flächen ergeben zusammen die Oberfläche, und jeder liegt auf seiner Ebene
  const n = D.schmuck.schliffnetz(genau.W.eintrag), dinge = D.schmuck.zeige(genau.W.eintrag, D.Quat.achse([1, 0, 0], 0.78), [0, 46, 0]), raus = new Float32Array(D.funkeln.MAX * 8), l = D.funkeln.flecken(dinge[0], [-150, 250, 130], 1, raus);
  let ober = 0, weit = 0; for (let i = 0; i < n.idx.length; i += 3) { const p = [0, 1, 2].map((k) => Array.from(n.pos.subarray(n.idx[i + k] * 3, n.idx[i + k] * 3 + 3))), u = D.V3.minus(p[1], p[0]), v = D.V3.minus(p[2], p[0]); ober += D.V3.lang(D.V3.kreuz(u, v)) / 2; }
  let summe = 0; for (let k = 0; k < n.mitten.length; k += 4) { summe += n.mitten[k + 3]; if (n.mitten[k + 3] > 0) weit = Math.max(weit, Math.abs(n.ebenen[k] * n.mitten[k] + n.ebenen[k + 1] * n.mitten[k + 1] + n.ebenen[k + 2] * n.mitten[k + 2] - n.ebenen[k + 3])); }
  pruefe('Facettenflächen und ihre Mitten stimmen', nahe(summe, ober, ober * 1e-3) && weit < 1e-3, summe.toFixed(1) + ' / ' + ober.toFixed(1) + ' mm²');
  let weich = 0; for (let i = 0; i < l.n; i++) if (raus[i * 8 + 6] > 0.5) weich++; pruefe('Ein Diamant wirft Lichtflecken mit Farbband auf den Tisch', l.n > 15 && l.n <= D.funkeln.MAX && weich > 5, l.n + ' Flecken, ' + weich + ' mit breitem Farbband');
};

// ---------- Juwelier und Texte ----------
gruppen.laden = () => {
  const roh = {}, fertig = {}, geschliffen = (a) => { const e = D.EDEL[a], ct = D.schliff.karat(D.rohstein(a, 0).vol, e.dichte) * 0.35; return { form: 'brillant', ct, b: 0.95 }; };
  for (const a of D.STEINLISTE) { roh[a] = D.preis({ art: a, farbe: 0, z: 0.95 }); if (!D.EDEL[a].metall) fertig[a] = D.preis({ art: a, farbe: 0, z: 0.95, schliff: geschliffen(a) }); }
  pruefe('Jeder Stein hat einen Preis, geschliffen bringt er mehr als roh', D.STEINLISTE.every((a) => roh[a] > 0 && Number.isInteger(roh[a])) && Object.keys(fertig).every((a) => fertig[a] > roh[a]), Object.keys(fertig).filter((a) => !(fertig[a] > roh[a])).join(', ') || `Diamant roh ${roh.diamant}, geschliffen ${fertig.diamant}`);
  const l = Object.keys(fertig).sort((a, b) => fertig[b] - fertig[a]); pruefe('Diamant gehört zu den teuersten, obwohl er im Kimberlit häufig ist', l.indexOf('diamant') < 9 && fertig.diamant > 5 * fertig[l[l.length >> 1]], 'Platz ' + (l.indexOf('diamant') + 1) + ', Mitte ' + fertig[l[l.length >> 1]] + ', ' + l.slice(0, 6).map((a) => a + ' ' + fertig[a]).join(', '));
  pruefe('Beschädigt bringt er weniger', D.preis({ art: 'rubin', farbe: 0, z: 0.4 }) < roh.rubin * 0.8);
  const w = new Set(); let gleich = true; for (let i = 0; i < 60; i++) { const s = '2027-0' + (1 + i % 9) + '-' + (10 + i % 19), a = D.wunsch(s); w.add(a.art + a.was); if (JSON.stringify(a) !== JSON.stringify(D.wunsch(s))) gleich = false; }
  pruefe('Der Tageswunsch wechselt und ist für alle gleich', gleich && w.size > 8, w.size + ' verschiedene Wünsche');
  pruefe('Der Wunsch bringt mehr', D.preis({ art: 'diamant', farbe: 0, z: 1 }, { art: 'ader', was: D.EDEL.diamant.floez }) > D.preis({ art: 'diamant', farbe: 0, z: 1 }) * 1.3);
  const ohne = D.MUSCHELLISTE.concat(D.STEINLISTE).filter((a) => { const x = D.TEXTE[a]; return !x || !x[0] || !x[1]; }); pruefe('Alle 144 Arten haben einen Namen auf Deutsch und Englisch', ohne.length === 0, ohne.slice(0, 9).join(', '));
  const B = D.BILDER.arten, soll = D.MUSCHELLISTE.concat(D.STEINLISTE); pruefe('Zu jeder Art gibt es ein kleines Bild, in dieser Reihenfolge', B.length === soll.length && soll.every((a, i) => B[i] === a), B.length + ' Bilder');
};

// Je Gruppe: die Liste der Aufgaben und was mit einer zu tun ist
const LAEUFE = {
  koerper: [(v) => D[v], (a) => koerper(a)],
  waende: [() => Array.from({ length: 300 }, (_, i) => D.FLOEZLISTE.map((t) => [i, t])).flat(), ([i, t]) => [i, t, D.wandInhalt('t' + i, t)]],
  spiel: [() => [0, 1, 2, 3, 4], (i, v) => partie('partie' + i, v)],
  abbau: [() => [0, 1].flatMap((i) => D.FLOEZLISTE.map((t) => [i, t])), ([i, t], v) => abbau('abbau' + i + t, t, v)],
  graben: [(v) => (v === 3 ? [0] : [0, 1, 2]).flatMap((i) => D.BUCHTLISTE.map((n) => [i, n])), ([i, n], v) => graben('graben' + i + n, n, v)]
};
const wahl = process.argv[2];
if (!isMainThread) { const [liste, tu] = LAEUFE[workerData.was]; parentPort.postMessage(liste(workerData.stil).filter((_, i) => i % TEILE === workerData.nr).map((x) => tu(x, workerData.stil))); }
else (async () => {
  for (const g of Object.keys(gruppen)) if (!wahl || wahl === g) { console.log(g); const t = Date.now(); await gruppen[g](); console.log('  – ' + (Date.now() - t) + ' ms'); }
  console.log(`${gut} gut, ${schlecht} fehlgeschlagen`);
  process.exit(schlecht ? 1 : 0);
})();
