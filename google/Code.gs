/**
 * Szaszifood HACCP napló – szinkron a Google Táblázattal.
 *
 * Beállítás (részletesen: BEALLITAS.md):
 *  1. Új Google Táblázat → Bővítmények → Apps Script → ide bemásolni ezt a fájlt.
 *  2. Futtatni egyszer a „beallitas” függvényt → a naplóban (Végrehajtási napló) megjelenik a KULCS.
 *  3. Telepítés → Új telepítés → Webalkalmazás; Végrehajtás: Én; Hozzáférés: Bárki → a webcím (…/exec).
 *  4. Az appban (üzemeltetőként) Beállítások → Szinkronizálás: webcím + kulcs.
 *
 * Adatok: a rejtett „_adatok” lap a nyers tár (ne szerkeszd kézzel). A többi lap (M1, M2, …)
 * minden feltöltéskor újraépül belőle, ezek csak olvasásra valók.
 */
var ADAT = '_adatok';
var TZ = 'Europe/Budapest';

function beallitas() {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('TOKEN')) p.setProperty('TOKEN', Utilities.getUuid().replace(/-/g, ''));
  adatLap_();
  Logger.log('KULCS (másold be az appba): ' + p.getProperty('TOKEN'));
}

function doGet() {
  return ContentService.createTextOutput('A Szaszifood HACCP szinkron működik.');
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var req = JSON.parse(e.postData.contents);
    var p = PropertiesService.getScriptProperties();
    if (!req.token || req.token !== p.getProperty('TOKEN')) return json_({ok: false, error: 'auth'});

    var sh = adatLap_();
    var vals = sh.getDataRange().getValues();      // fejléc: kulcs, ido, torolt, sorszam, ki, adat
    var idx = {};
    for (var i = 1; i < vals.length; i++) idx[vals[i][0]] = i;
    var seq = Number(p.getProperty('SEQ') || 0);
    var changed = {}, touched = [];

    (req.docs || []).forEach(function (d) {
      var at = idx[d.k];
      if (at != null && Number(vals[at][1]) > Number(d.t)) return;       // a táblázatban újabb van
      var data = d.d ? '' : JSON.stringify(d.v);
      if (data.length > 49000) throw new Error('túl nagy bejegyzés: ' + d.k);
      var row = [d.k, Number(d.t), d.d ? 1 : 0, ++seq, String(d.by || ''), data];
      if (at != null) vals[at] = row; else { at = vals.length; idx[d.k] = at; vals.push(row); }
      touched.push(at);
      changed[String(d.k).split('/')[0]] = true;
    });

    if (touched.length) {
      if (touched.length > 40) sh.getRange(1, 1, vals.length, 6).setValues(vals);
      else touched.forEach(function (at) { sh.getRange(at + 1, 1, 1, 6).setValues([vals[at]]); });
      p.setProperty('SEQ', String(seq));
    }

    // letöltés: minden, ami a készülék utolsó szinkronja óta változott
    var since = Number(req.since || 0), MAX = 2000;
    var newer = vals.slice(1).filter(function (r) { return Number(r[3]) > since; })
                             .sort(function (a, b) { return a[3] - b[3]; });
    var page = newer.slice(0, MAX);
    var more = newer.length > MAX;
    var docs = page.map(function (r) {
      var del = Number(r[2]) ? 1 : 0;
      return {k: r[0], t: Number(r[1]), d: del, v: del ? null : JSON.parse(r[5] || 'null')};
    });
    var cursor = more ? Number(page[page.length - 1][3]) : seq;

    if (touched.length) { try { olvashatoLapok_(vals, changed); } catch (err) { console.error(err); } }
    return json_({ok: true, cursor: cursor, more: more, docs: docs});
  } catch (err) {
    return json_({ok: false, error: String(err && err.message || err)});
  } finally {
    lock.releaseLock();
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function adatLap_() {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(ADAT);
  if (!sh) {
    sh = ss.insertSheet(ADAT);
    sh.getRange('A:F').setNumberFormat('@');
    sh.getRange('B:D').setNumberFormat('0');
    sh.appendRow(['kulcs', 'ido', 'torolt', 'sorszam', 'ki', 'adat']);
    sh.hideSheet();
  }
  return sh;
}

/* ---------- olvasható lapok ---------- */
var DC_TETEL = {
  viz: ['Személyi higiénia', 'Hideg-meleg víz megléte'], fert: ['Személyi higiénia', 'Fertőtlenítőszer, papírtörölköző'],
  ruha: ['Személyi higiénia', 'Munka- és védőruha megléte, viselése, előírások betartása'],
  hhom: ['Hűtőtárolók (büfékocsi)', 'Hőmérők, hőmérséklet-kijelzők megléte'], hszak: ['Hűtőtárolók (büfékocsi)', 'Termékek szakosítása, tárolása'],
  hmusz: ['Hűtőtárolók (büfékocsi)', 'Hűtőtárolók műszaki állapota'],
  fal: ['Telephely', 'Fal, padozat tisztasága'], bere: ['Telephely', 'Berendezések tisztasága, műszaki állapota'],
  tszak: ['Telephely', 'Termékek szakosított tárolása'], hull: ['Telephely', 'Hulladékgyűjtők állapota'],
  lejar: ['Telephely', 'Minőségmegőrzési és fogyaszthatósági idők'], rovar: ['Telephely', 'Rovar és rágcsáló elleni védelem'],
  eszk: ['Mosogatás, takarítás', 'Eszközök, tisztítószerek megléte, állapota'], mosog: ['Mosogatás, takarítás', 'Mosogató, csepegtető állapota, tisztasága'],
  mkiir: ['Mosogatás, takarítás', 'Mosogatás menetének kiírása'], tiszta: ['Mosogatás, takarítás', 'Tiszta eszközök tárolása'],
  tkiir: ['Mosogatás, takarítás', 'Takarítás menetének kiírása'],
  kber: ['Büfékocsi', 'Berendezés tisztasága, műszaki állapota'], kdok: ['Büfékocsi', 'Működéshez szükséges dokumentumok megléte'],
  karb: ['Karbantartás', 'Karbantartás utáni tisztítás']};
var M4_FELADAT = {tech: 'Technológiai tér', zold: 'Zöldség-előkészítő', kocsi: 'Büfékocsi', felulet: 'Munkafelületek, vágódeszkák', grill: 'Grill, sütők, fritőz',kezmoso: 'Kézmosó, mosogató', padlo: 'Padló',
  hulladek: 'Hulladék ürítése', dobozok: 'Szállítódobozok', viz: 'Ivóvíztartály (friss víz)'};
var M4B_FELADAT = {hutok: 'Hűtők kiürítése, lemosása, fertőtlenítése, szárítása', gyujtok: 'Hulladékgyűjtők mosása, fertőtlenítése',
  jarmu: 'Szállító jármű rakterének takarítása', falak: 'Falak, ajtók, polcok, ablakok lemosása',
  tartaly: 'Ivóvíztartály (mozgó egység) fertőtlenítése', fagyaszto: 'Fagyasztó leolvasztása, takarítása'};
var TIPUS = {cold: 'hűtött', frozen: 'fagyasztott', dry: 'száraz'};

function olvashatoLapok_(vals, changed) {
  var docs = {};
  vals.slice(1).forEach(function (r) {
    if (Number(r[2])) return;
    var parts = String(r[0]).split('/');
    (docs[parts[0]] = docs[parts[0]] || []).push({p: parts, v: JSON.parse(r[5] || 'null')});
  });
  var set = {};
  (docs.set || []).forEach(function (d) { set[d.p[1]] = d.v; });
  var egysegek = {};
  (set.units || []).forEach(function (u) { egysegek[u.id] = u.name; });
  var v = function (col) { return (docs[col] || []).map(function (d) { return d.v; }); };
  var dt = function (x) { return x ? Utilities.formatDate(new Date(x), TZ, 'yyyy.MM.dd HH:mm') : ''; };
  var ora = function (x) { return x ? Utilities.formatDate(new Date(x), TZ, 'HH:mm') : ''; };
  var menny = function (r) { return r.qty ? r.qty + (r.unit ? ' ' + r.unit : '') : ''; };
  var javit = function (r) { return (r.corrs || []).map(function (c) { return c.from + ' → ' + c.to + ' (' + c.who + ')'; }).join('; '); };
  var szerint = function (f) { return function (a, b) { return String(f(a)).localeCompare(String(f(b))); }; };

  if (changed.m1) lap_('M1 Áruátvétel',
    ['Dátum', 'Idő', 'Beszállító', 'Termék', 'Mennyiség', 'Számla / szállítólevél', 'Min. megőrzés', 'Típus', 'Hőm. (°C)', 'Ép csomagolás', 'Elfogadva', 'Megjegyzés', 'Javítás', 'Aláírás'],
    v('m1').sort(szerint(function (r) { return r.date + r.time; })).map(function (r) {
      return [r.date, r.time, r.supplier, r.product, menny(r), r.doc, r.bestBefore, TIPUS[r.type] || '', r.type === 'dry' ? '' : r.temp,
        r.packOk ? 'Igen' : 'Nem', r.accepted ? 'Igen' : 'Nem', r.note, javit(r), r.who];
    }));

  if (changed.m2 || changed.set) {
    // két lap, mint a kézikönyvben; a régi időpontnevek (reggel/este) de/du-ként
    var kocsi = {}, DEDU = {reggel: 'de', 'nyitáskor': 'de', este: 'du', 'napközben': 'du'};
    (set.units || []).forEach(function (u) { if (u.loc === 'truck') kocsi[u.id] = true; });
    [['5.1.4 Hűtőnapló büfékocsi', true], ['5.1.4 Hűtőnapló bázis', false]].forEach(function (x) {
      lap_(x[0], ['Dátum', 'Hűtő / fagyasztó', 'Mérés', 'Érték (°C)', 'Idő', 'Aláírás', 'Kontrollmérés', 'Javítás'],
        (docs.m2 || []).filter(function (d) { return !!kocsi[d.p[2].split('_')[0]] === x[1]; }).map(function (d) {
          var k = d.p[2].split('_'), r = d.v, rc = r.recheck, mikor = k.slice(1).join('_');
          return [d.p[1], egysegek[k[0]] || k[0], DEDU[mikor] || mikor, r.v, r.t, r.who,
            rc ? (rc.v != null ? rc.v + ' °C (' + rc.t + ', ' + rc.who + ')' : 'függőben') : '', javit(r)];
        }).sort(szerint(function (r) { return r[0] + r[4] + r[1]; })));
    });
  }

  if (changed.m3) lap_('M3 Hőkezelés',
    ['Dátum', 'Idő', 'Termék', 'Maghőm. sütés után (°C)', 'Javítás', 'Aláírás'],
    v('m3').sort(szerint(function (r) { return r.date + r.time; })).map(function (r) {
      return [r.date, r.time, r.product, r.core, javit(r), r.who];
    }));

  if (changed.truck) lap_('Büfékocsi használat', ['Dátum', 'Használatban', 'Helyszín / rendezvény', 'Idő', 'Rögzítette'],
    (docs.truck || []).map(function (d) { var r = d.v; return [d.p[1], r.used ? 'Igen' : 'Nem', r.place, r.t, r.who]; })
      .sort(szerint(function (r) { return r[0]; })));

  if (changed.dc) lap_('Napi ellenőrző lap', ['Dátum', 'Terület', 'Követelmény', 'Eredmény', 'Idő', 'Aláírás'],
    (docs.dc || []).map(function (d) {
      var t = DC_TETEL[d.p[2]] || ['', d.p[2]], r = d.v;
      return [d.p[1], t[0], t[1], {ok: '✓ megfelelő', bad: '– hiányosság', na: 'nem volt'}[r.s] || r.s, r.t, r.who];
    }).sort(szerint(function (r) { return r[0] + r[4]; })));

  if (changed.oil) lap_('5.1.8 Sütőzsiradék', ['Sütőzsiradék', 'Betöltés dátuma', 'Betöltött mennyiség (liter)', 'Sütési üzemóra (óra)', 'Nap végén selejtezésre kerülő mennyiség (liter)', 'Lezárva (olajcsere)', 'Aláírás'],
    v('oil').sort(szerint(function (b) { return b.filledAt; })).map(function (b) {
      var ms = (b.runs || []).reduce(function (s, r) { return s + ((r.e ? Date.parse(r.e) : Date.now()) - Date.parse(r.s)); }, 0);
      var perc = Math.floor(ms / 60000);
      return [b.fryer, dt(b.filledAt), b.liters, Math.floor(perc / 60) + ':' + ('0' + perc % 60).slice(-2) + (ms >= 8 * 3600e3 ? ' (túllépve!)' : ''),
        (b.discards || []).map(function (x) { return x.date + ': ' + x.liters + ' l'; }).join('; '), dt(b.closedAt), b.who];
    }));

  if (changed.cal) lap_('Hőmérő-kalibrálás', ['Dátum', 'Idő', 'Hőmérő', 'Jeges víz (°C)', 'Forrásban lévő víz (°C)', 'Megfelelő', 'Aláírás'],
    v('cal').sort(szerint(function (r) { return r.date + r.time; })).map(function (r) {
      return [r.date, r.time, r.thermo, r.ice, r.boil, r.ok ? 'Igen' : 'Nem', r.who];
    }));

  if (changed.edu) lap_('Oktatás', ['Dátum', 'Oktatás témája', 'Résztvevők', 'Oktató', 'Időtartam', 'Aláírások', 'Rögzítette'],
    v('edu').sort(szerint(function (r) { return r.date; })).map(function (r) {
      var p = r.people || [], n = p.filter(function (x) { return r.sigs && r.sigs[x]; }).length;
      return [r.date, r.topic, p.join(', '), r.trainer, r.duration, r.sigs ? n + '/' + p.length + ' aláírva' : 'aláírás nélkül (korábbi)', r.who];
    }));

  if (changed.pest) lap_('Rovarirtás', ['Dátum', 'Végezte', 'Használt vegyszerek', 'Ellenőrzés, megjegyzés', 'Rögzítette'],
    v('pest').sort(szerint(function (r) { return r.date; })).map(function (r) { return [r.date, r.by, r.chems, r.note, r.who]; }));

  if (changed.cloth) lap_('5.1.3 Munkaruha', ['Név', 'Dátum', 'Aláírás'],
    (docs.cloth || []).map(function (d) { return [decodeURIComponent(d.p[1]), d.v.date, d.v.sig ? 'aláírva (kép az appban és az Excelben)' : 'aláírás nélkül (korábbi)']; }));

  if (changed.close) lap_('Nap zárása', ['Dátum', 'Idő', 'Lezárta (Ellenőrizte / Az ellenőrzést végezte)', 'Aláírás', 'Hiányzó hűtőmérések', 'Kitöltetlen eltérések', 'Napi ellenőrzés', 'Takarítás', 'Megjegyzés'],
    (docs.close || []).map(function (d) {
      var r = d.v, s = r.sum || {};
      return [d.p[1], r.t, r.who, r.sig ? 'aláírva' : '', (s.m2Miss || []).join(', ') || 'nincs', s.devs || 0,
        s.dc ? s.dc[0] + '/' + s.dc[1] + (s.dcBad ? ', ' + s.dcBad + ' hiányosság' : '') : '', s.m4 ? s.m4[0] + '/' + s.m4[1] : '', r.note];
    }).sort(szerint(function (r) { return r[0]; })));

  if (changed.fcl || changed.set) lap_('Hűtőtakarítás', ['Dátum', 'Idő', 'Hűtő / fagyasztó', 'Takarította'],
    v('fcl').sort(szerint(function (r) { return r.date + r.t; })).map(function (r) { return [r.date, r.t, egysegek[r.unit] || r.name, r.who]; }));

  if (changed.m4) lap_('M4 Napi takarítás', ['Dátum', 'Feladat', 'Idő', 'Aláírás'],
    (docs.m4 || []).map(function (d) { return [d.p[1], M4_FELADAT[d.p[2]] || d.p[2], d.v.t, d.v.who]; })
      .sort(szerint(function (r) { return r[0] + r[2]; })));

  if (changed.m4b) lap_('M4B Heti-havi takarítás', ['Hét / hónap', 'Feladat', 'Elvégezve', 'Aláírás'],
    (docs.m4b || []).map(function (d) { return [d.p[1], M4B_FELADAT[d.p[2]] || d.p[2], d.v.date, d.v.who]; })
      .sort(szerint(function (r) { return r[0]; })));

  if (changed.m6) lap_('5.1.2 Műszaknapló',
    ['Dátum', 'Hiányosság', 'Érintett termék', 'Feladat (intézkedés)', 'Ok és megelőzés', 'Felelős', 'Határidő', 'Téves bevitel', 'Rögzítette'],
    v('m6').sort(szerint(function (r) { return r.ts; })).map(function (r) {
      return [dt(r.ts), r.issue, r.product, r.immediate || 'HIÁNYZIK', r.cause, r.resp != null ? r.resp : r.who, r.due != null ? r.due : r.date, r.erroneous ? 'Igen' : '', r.who];
    }));

  if (changed.m9) lap_('M9 Felolvasztás',
    ['Termék', 'Mennyiség', 'Kezdés', 'Teljesen felolvadt', 'Felhasználható eddig', 'Lezárva', 'Felhasználva / selejtezve', 'Aláírás'],
    v('m9').sort(szerint(function (r) { return r.start; })).map(function (r) {
      return [r.product, menny(r), dt(r.start), dt(r.thawedAt), dt(r.useBy), dt(r.end), r.endReason || 'folyamatban', r.who];
    }));

  if (changed.review) lap_('Heti ellenőrzés', ['Hét', 'Dátum', 'Naplók átnézve', 'Helyesbítők értékelve', 'Megjegyzés', 'Aláírás'],
    (docs.review || []).map(function (d) {
      var r = d.v; return [d.p[1], r.date, r.logs ? 'Igen' : 'Nem', r.devs ? 'Igen' : 'Nem', r.note, r.who];
    }).sort(szerint(function (r) { return r[0]; })));

  if (changed.set) lap_('M7 Beszállítók', ['Beszállító', 'Cím', 'FELIR / nyilvántartási szám', 'Kapcsolattartó, telefon', 'Szállított termékek'],
    (set.supList || []).map(function (s) {
      var termekek = (set.prodList || []).filter(function (p) { return (p.suppliers || []).indexOf(s.id) >= 0; })
        .map(function (p) { return p.name; }).join(', ');
      return [s.name, s.address, s.felir, s.contact, termekek];
    }));
}

function lap_(name, head, rows) {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(name) || ss.insertSheet(name);
  sh.clearContents();
  // a felhasználó által írt szöveg ne legyen képletként értelmezve
  var tiszta = function (x) {
    if (x == null) return '';
    if (typeof x === 'string' && /^[=+\-@]/.test(x)) return "'" + x;
    return x;
  };
  var data = [head].concat(rows.map(function (r) { return head.map(function (_, i) { return tiszta(r[i]); }); }));
  sh.getRange(1, 1, data.length, head.length).setValues(data);
  sh.getRange(1, 1, 1, head.length).setFontWeight('bold').setBackground('#E4E9EC');
  sh.setFrozenRows(1);
}
