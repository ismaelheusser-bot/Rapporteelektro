'use strict';
// Rechnen und Dateiformat, ohne Oberfläche. Das Format liest «RapportParser» im Windows-Programm;
// iphone/pruefen.js und der Test IphoneAppTests wachen darüber, dass beide zusammenpassen.
const Rapport = (() => {
  // Ein Feld = eine Zeile: Zeilenumbrüche würden sonst als neues Feld gelesen (z.B. eine Zeile «Material: …» im Text)
  const eineZeile = s => (s || '').split(/[\r\n]+/).map(z => z.trim()).filter(Boolean).join('; ');
  const zahl = s => {
    const t = String(s ?? '').replace(/['’\s]/g, '').replace(',', '.');
    return /^\d+(\.\d+)?$|^\.\d+$/.test(t) ? Number(t) : null;
  };
  const rund = n => Math.round((n + Number.EPSILON) * 100) / 100;
  const minuten = z => { const m = /^(\d\d):(\d\d)/.exec(z || ''); return m ? m[1] * 60 + +m[2] : null; };

  function stundenAus(von, bis, pause) {
    const a = minuten(von), b = minuten(bis);
    if (a === null || b === null) return null;
    let m = b - a; if (m < 0) m += 1440;                 // über Mitternacht
    return rund(Math.max(0, m - (zahl(pause) || 0)) / 60);
  }

  function fehlt(r) {
    const f = [];
    if (!eineZeile(r.kunde)) f.push('Kunde fehlt');
    for (const [k, n] of [['stunden', 'Stunden'], ['kilometer', 'Kilometer'], ['pause', 'Pause']])
      if (String(r[k] || '').trim() && zahl(r[k]) === null) f.push(n + ' ist keine Zahl');
    const material = (r.material || []).some(m => eineZeile(m.was));
    if (!eineZeile(r.arbeiten) && !zahl(r.stunden) && !zahl(r.kilometer) && !material) f.push('Arbeitsbeschrieb, Stunden oder Material fehlen');
    return f;
  }

  function materialText(liste) {
    return (liste || []).filter(m => eineZeile(m.was))
      .map(m => [eineZeile(m.menge), eineZeile(m.einheit), eineZeile(m.was)].filter(Boolean).join(' ')).join(', ');
  }

  function text(r) {
    const notiz = [];
    if (r.von && r.bis) notiz.push(`Zeit ${r.von}–${r.bis}` + (zahl(r.pause) ? `, Pause ${zahl(r.pause)} Min.` : ''));
    if (eineZeile(r.notizen)) notiz.push(eineZeile(r.notizen));
    const z = ['KMU-RAPPORT', `Datum: ${r.datum}`, `Kunde: ${eineZeile(r.kunde)}${r.kundenNr ? ', ' + r.kundenNr : ''}`,
      `Arbeiten: ${eineZeile(r.arbeiten)}`, `Stunden: ${zahl(r.stunden) || 0}`, `Kilometer: ${zahl(r.kilometer) || 0}`,
      `Material: ${materialText(r.material) || 'keins'}`];
    if (notiz.length) z.push(`Notizen: ${notiz.join('; ')}`);
    return z.join('\n') + '\n';
  }

  /** Kunden aus «Export CSV» des Windows-Programms: [{nr, name, ort}] */
  function kundenLesen(csv) {
    const zeilen = []; let feld = '', zeile = [], inQ = false;
    csv = csv.replace(/^\uFEFF/, '');
    const trenner = (csv.split('\n')[0].match(/;/g) || []).length ? ';' : ',';
    for (let i = 0; i < csv.length; i++) {
      const c = csv[i];
      if (inQ) { if (c === '"') { if (csv[i + 1] === '"') { feld += '"'; i++; } else inQ = false; } else feld += c; }
      else if (c === '"') inQ = true;
      else if (c === trenner) { zeile.push(feld); feld = ''; }
      else if (c === '\n') { zeile.push(feld.replace(/\r$/, '')); zeilen.push(zeile); zeile = []; feld = ''; }
      else feld += c;
    }
    if (feld || zeile.length) { zeile.push(feld); zeilen.push(zeile); }
    const kopf = (zeilen.shift() || []).map(k => k.trim().toLowerCase());
    const spalte = n => kopf.indexOf(n);
    const [nr, firma, vor, nach, ort] = ['kundennr', 'firma', 'vorname', 'nachname', 'ort'].map(spalte);
    if (nr < 0 || (firma < 0 && nach < 0)) return null;
    const w = (z, i) => i < 0 ? '' : (z[i] || '').trim();
    return zeilen.map(z => ({ nr: w(z, nr), name: w(z, firma) || `${w(z, vor)} ${w(z, nach)}`.trim(), ort: w(z, ort) })).filter(k => k.name);
  }

  const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function vorschlaege(kunden, eingabe, max = 5) {
    const woerter = norm(eingabe).split(/\s+/).filter(Boolean);
    if (!woerter.length) return [];
    return kunden.filter(k => { const t = norm(`${k.name} ${k.ort} ${k.nr}`); return woerter.every(w => t.includes(w)); }).slice(0, max);
  }
  return { eineZeile, zahl, stundenAus, fehlt, materialText, text, kundenLesen, vorschlaege };
})();
if (typeof module !== 'undefined') module.exports = Rapport;
