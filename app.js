'use strict';
const $ = id => document.getElementById(id);
const lesen = (k, sonst) => { try { return JSON.parse(localStorage.getItem(k)) ?? sonst; } catch { return sonst; } };
let rapporte = lesen('he-rapporte', []), kunden = lesen('he-kunden', []), aktiv = null, meldungZeit;
const FELDER = ['kunde', 'datum', 'arbeiten', 'von', 'bis', 'pause', 'stunden', 'kilometer', 'notizen'];

function speichern() {
  try { localStorage.setItem('he-rapporte', JSON.stringify(rapporte)); return true; }
  catch { melden('Speichern nicht möglich. Bitte die App vom Home-Bildschirm öffnen, nicht im privaten Modus.'); return false; }
}
function melden(t) { const m = $('meldung'); m.textContent = t; m.hidden = false; clearTimeout(meldungZeit); meldungZeit = setTimeout(() => m.hidden = true, 5000); }
function el(tag, eigenschaften, ...kinder) { const e = Object.assign(document.createElement(tag), eigenschaften); e.append(...kinder); return e; }
const zwei = n => String(n).padStart(2, '0');
const tag = d => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
const datumText = d => /^\d{4}-/.test(d || '') ? d.split('-').reverse().join('.') : 'ohne Datum';
const leer = r => !r.kunde && !r.arbeiten && !r.stunden && !r.kilometer && !r.notizen && !r.von && !r.bis && !r.material.some(m => m.was);

// --- Liste ---------------------------------------------------------------------
function eintrag(r) {
  const f = r.gesendet ? [] : Rapport.fehlt(r);
  const info = [datumText(r.datum), Rapport.zahl(r.stunden) ? `${Rapport.zahl(r.stunden)} Std.` : '', Rapport.zahl(r.kilometer) ? `${Rapport.zahl(r.kilometer)} km` : ''].filter(Boolean).join(' · ');
  const b = el('button', { type: 'button', className: 'karte eintrag' }, el('b', { textContent: r.kunde || 'Ohne Kunde' }), el('span', { className: 'leise', textContent: info }));
  if (r.arbeiten) b.append(el('span', { textContent: Rapport.eineZeile(r.arbeiten).slice(0, 90) }));
  if (f.length) b.append(el('span', { className: 'fehlt', textContent: f.join(', ') }));
  b.onclick = () => oeffnen(r);
  return b;
}
const bereit = () => rapporte.filter(r => !r.gesendet && !Rapport.fehlt(r).length);
function listeZeigen() {
  aktiv = null; $('formular').hidden = true; $('liste').hidden = false;
  const vor = rapporte.length; rapporte = rapporte.filter(r => !leer(r)); if (rapporte.length !== vor) speichern();
  const sort = l => l.sort((a, b) => (b.datum + b.id).localeCompare(a.datum + a.id));
  const offen = sort(rapporte.filter(r => !r.gesendet)), weg = sort(rapporte.filter(r => r.gesendet)).slice(0, 30);
  $('offen').replaceChildren(...offen.length ? [el('h2', { textContent: 'Noch zu senden' }), ...offen.map(eintrag)]
    : [el('p', { className: 'leise', textContent: weg.length ? 'Alles gesendet.' : 'Noch keine Rapporte. Tippe auf «Neuer Rapport».' })]);
  $('gesendet').replaceChildren(...weg.length ? [el('h2', { textContent: 'Gesendet' }), ...weg.map(eintrag)] : []);
  const n = bereit().length; $('senden').hidden = !n; $('senden').textContent = n === 1 ? '1 senden' : `${n} senden`;
  $('kundenzahl').textContent = kunden.length ? `(${kunden.length})` : ''; $('kundenweg').hidden = !kunden.length;
  scrollTo(0, 0);
}

// --- Formular ------------------------------------------------------------------
function oeffnen(r) {
  aktiv = r; $('liste').hidden = true; $('formular').hidden = false;
  for (const f of FELDER) $(f).value = r[f] || '';
  $('warnung').hidden = !r.gesendet; $('einzeln').textContent = r.gesendet ? 'Nochmals senden' : 'Senden';
  $('spaeter').textContent = r.gesendet ? 'Schliessen' : 'Später senden';
  $('diktathinweis').hidden = true; $('vorschlaege').replaceChildren(); materialZeigen(); scrollTo(0, 0);
}
function neu() {
  const d = new Date();
  const stempel = `${tag(d).replaceAll('-', '')}-${zwei(d.getHours())}${zwei(d.getMinutes())}${zwei(d.getSeconds())}`;
  const r = { id: `${stempel}-${Math.random().toString(36).slice(2, 5)}`, datum: tag(d), material: [] };
  rapporte.push(r); oeffnen(r);
}
function geaendert() { speichern(); }
for (const f of FELDER) $(f).addEventListener('input', () => {
  if (!aktiv) return;
  aktiv[f] = $(f).value;
  if (f === 'kunde') { aktiv.kundenNr = ''; vorschlagen(); }
  if (f === 'von' || f === 'bis' || f === 'pause') {
    const s = Rapport.stundenAus(aktiv.von, aktiv.bis, aktiv.pause);
    if (s !== null) $('stunden').value = aktiv.stunden = String(s);
  }
  geaendert();
});
function vorschlagen() {
  const bekannt = new Set(kunden.map(k => k.name.toLowerCase()));
  const frueher = [...new Map(rapporte.filter(r => r !== aktiv && r.kunde && !bekannt.has(r.kunde.toLowerCase())).map(r => [r.kunde.toLowerCase(), { nr: '', name: r.kunde, ort: '' }])).values()];
  $('vorschlaege').replaceChildren(...Rapport.vorschlaege([...kunden, ...frueher], $('kunde').value).filter(k => k.nr || k.name !== $('kunde').value).map(k => {
    const b = el('button', { type: 'button', textContent: k.name + (k.ort ? `, ${k.ort}` : '') });
    b.onclick = () => { $('kunde').value = aktiv.kunde = k.name; aktiv.kundenNr = k.nr; $('vorschlaege').replaceChildren(); geaendert(); };
    return b;
  }));
}
function materialZeigen() {
  $('material').replaceChildren(...aktiv.material.map((m, i) => {
    const feld = (k, name, klasse, extra) => {
      const e = el('input', { type: 'text', value: m[k] || '', placeholder: name, className: klasse, ...extra }); e.setAttribute('aria-label', `${name} ${i + 1}`);
      e.oninput = () => { m[k] = e.value; geaendert(); }; return e;
    };
    const weg = el('button', { type: 'button', className: 'knopf text weg', textContent: '×' }); weg.setAttribute('aria-label', `Material ${i + 1} entfernen`);
    weg.onclick = () => { aktiv.material.splice(i, 1); geaendert(); materialZeigen(); };
    return el('div', { className: 'stueck' }, feld('was', 'Material', 'was'), feld('menge', 'Menge', '', { inputMode: 'decimal' }), feld('einheit', 'Einheit', ''), weg);
  }));
}
$('materialneu').onclick = () => { aktiv.material.push({ menge: '1', einheit: 'Stk.', was: '' }); materialZeigen(); $('material').lastElementChild.querySelector('.was').focus(); };

// --- Diktieren: Apps vom Home-Bildschirm kommen auf dem iPhone nicht zuverlässig an die Spracherkennung,
// darum das Mikrofon der Tastatur. Der Knopf setzt den Cursor ans Ende, damit weiter angehängt wird.
$('diktieren').onclick = () => {
  const a = $('arbeiten'); if (a.value && !/\s$/.test(a.value)) a.value += ' ';
  $('diktathinweis').hidden = false; a.focus(); a.setSelectionRange(a.value.length, a.value.length);
};
$('arbeiten').addEventListener('blur', () => $('diktathinweis').hidden = true);

// --- Senden: «Teilen» → «In Dateien sichern» → OneDrive ---------------------------
async function senden(liste) {
  const dateien = liste.map(r => new File([Rapport.text(r)], `Rapport-${r.id}.txt`, { type: 'text/plain' }));
  if (navigator.canShare?.({ files: dateien })) {
    try { await navigator.share({ files: dateien }); }
    catch (e) { if (e.name !== 'AbortError') melden('Teilen hat nicht geklappt. Bitte nochmals versuchen.'); return false; }
  } else {
    for (const d of dateien) { const url = URL.createObjectURL(d); el('a', { href: url, download: d.name }).click(); setTimeout(() => URL.revokeObjectURL(url), 10000); }
  }
  for (const r of liste) r.gesendet = new Date().toISOString();
  speichern(); listeZeigen();
  melden(liste.length === 1 ? 'Rapport gesendet. Am PC «Arbeitsrapporte» öffnen.' : `${liste.length} Rapporte gesendet. Am PC «Arbeitsrapporte» öffnen.`);
  return true;
}
$('senden').onclick = () => senden(bereit());
$('einzeln').onclick = () => { const f = Rapport.fehlt(aktiv); if (f.length) melden(f.join(', ') + '.'); else senden([aktiv]); };
$('neu').onclick = neu;
$('zurueck').onclick = $('spaeter').onclick = listeZeigen;
$('loeschen').onclick = () => { if (leer(aktiv) || confirm('Diesen Rapport auf dem iPhone löschen?')) { rapporte = rapporte.filter(r => r !== aktiv); speichern(); listeZeigen(); } };
document.querySelector('form').addEventListener('submit', e => e.preventDefault());

// --- Kundenliste ---------------------------------------------------------------
$('kundendatei').onchange = async e => {
  const d = e.target.files[0]; e.target.value = ''; if (!d) return;
  const k = Rapport.kundenLesen(await d.text());
  if (!k) { melden('Das ist keine Kundenliste aus dem Programm («Export CSV»).'); return; }
  try { localStorage.setItem('he-kunden', JSON.stringify(k)); } catch { melden('Kein Platz für die Kundenliste.'); return; }
  kunden = k; listeZeigen(); melden(`${k.length} Kunden geladen.`);
};
$('kundenweg').onclick = () => { if (confirm('Kundenliste vom iPhone löschen?')) { kunden = []; localStorage.removeItem('he-kunden'); listeZeigen(); } };

$('installieren').hidden = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
listeZeigen();
