import * as L from './logic.js';
import { createStore } from './store.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const fmt = (k, o) => new Intl.DateTimeFormat('de-CH', o).format(L.parse(k));
const long = k => fmt(k, { weekday: 'long', day: 'numeric', month: 'long' });
const short = k => fmt(k, { day: 'numeric', month: 'long' });
const list = a => new Intl.ListFormat('de').format(a);
const nightsText = n => (n === 1 ? '1 Nacht' : `${n} Nächte`);
const HUES = [18, 340, 48, 200, 285, 100, 165, 5, 225, 70, 310, 135, 255];

const S = { user: undefined, plush: null, nights: null, tab: 'heute', reroll: 0, night: L.tonight(), month: null, editing: false };
let form = null; // offenes Blatt

const hue = p => HUES[[...p.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 13];
const photo = p => (p.photo
  ? `<img src="${esc(p.photo)}" alt="${esc(p.name)}">`
  : `<span class="ph" style="--h:${hue(p)}" role="img" aria-label="${esc(p.name)}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="24" cy="26" r="15"/><circle cx="76" cy="26" r="15"/><circle cx="50" cy="54" r="37"/><ellipse class="m" cx="50" cy="66" rx="17" ry="13"/><path class="l" d="M30 50q6 5 12 0M58 50q6 5 12 0M50 61v6"/></svg></span>`);
const byId = id => S.plush.find(p => p.id === id);
const sleepers = k => (S.nights[k] || []).map(byId).filter(Boolean);
const names = ps => list(ps.map(p => esc(p.name)));
const sleep = ps => (ps.length > 1 ? 'schlafen' : 'schläft');

/* ---------- Ansichten ---------- */
function heute() {
  const night = S.night, plush = S.plush;
  if (!plush.length) return `<header><h1>Willkommen</h1></header><div class="empty"><p>Erfasst zuerst eure Stofftiere mit Foto, Name und Geburtstag.</p><button class="primary" data-act="edit">Erstes Stofftier erfassen</button></div>`;
  const saved = sleepers(night), bday = L.birthdayPlush(plush, night);
  const order = L.suggestions(plush, S.nights, night);
  const who = saved.length ? saved : bday.length ? bday : [order[S.reroll % order.length]];
  const missing = L.missingNights(S.nights, night);

  let title, note, buttons;
  if (saved.length) {
    title = `${names(who)} ${sleep(who)} heute im Bett`;
    note = 'Ist eingetragen. Gute Nacht!';
    buttons = `<button class="quiet" data-act="pick" data-k="${night}">Ändern</button>`;
  } else if (bday.length) {
    title = `Heute ${bday.length > 1 ? 'gehören' : 'gehört'} ${names(bday)} ins Bett`;
    note = bday.map(p => {
      const tomorrow = L.addDays(night, 1), isT = L.isBirthday(p, tomorrow), age = L.ageOn(p, isT ? tomorrow : night);
      const turn = age ? ` und wird ${age}` : '';
      return isT ? `${esc(p.name)} hat morgen Geburtstag${turn}: heute und morgen Nacht im Bett.` : `${esc(p.name)} hat heute Geburtstag${turn}: zweite Geburtstagsnacht.`;
    }).join('<br>');
    buttons = `<button class="primary" data-act="accept">Eintragen</button><button class="quiet" data-act="pick" data-k="${night}">Doch jemand anderes</button>`;
  } else {
    const p = who[0], c = L.counts(plush, S.nights, night.slice(0, 4))[p.id], last = L.lastNight(S.nights, p.id, night);
    title = `Wie wäre es mit ${esc(p.name)}?`;
    note = `Dieses Jahr ${c ? `erst ${nightsText(c)}` : 'noch keine Nacht'} im Bett${last ? `, zuletzt am ${short(last)}` : ''}.`.replace('erst ', c > 5 ? '' : 'erst ');
    buttons = `<button class="primary" data-act="accept">${esc(p.name)} darf ins Bett</button><div class="row">${plush.length > 1 ? '<button class="quiet" data-act="reroll">Anderer Vorschlag</button>' : ''}<button class="quiet" data-act="pick" data-k="${night}">Selbst wählen</button></div>`;
  }
  const next = plush.map(p => ({ p, d: L.nextBirthday(p, L.addDays(night, 1)) })).sort((a, b) => a.d.localeCompare(b.d))[0];
  const inDays = L.daysBetween(night, next.d);
  return `<header><p class="sub">${long(night)}</p><h1>Heute Nacht</h1></header>
    <div class="bed n${Math.min(who.length, 3)} ${saved.length ? 'asleep' : ''}"><div class="heads">${who.map(p => `<div class="head">${photo(p)}</div>`).join('')}</div><div class="quilt" aria-hidden="true"></div></div>
    <section class="say"><h2>${title}</h2><p>${note}</p>${buttons}</section>
    ${missing.length ? `<button class="line" data-act="pick" data-k="${missing[0]}"><span>${missing.length === 1 ? `Die Nacht vom ${short(missing[0])} fehlt noch` : `${missing.length} vergangene Nächte fehlen noch`}</span><b>Nachtragen</b></button>` : ''}
    <button class="line" data-act="detail" data-id="${esc(next.p.id)}"><span>Nächster Geburtstag: ${esc(next.p.name)}</span><b>${inDays === 1 ? 'morgen' : `in ${inDays} Tagen`}</b></button>`;
}

function kalender() {
  const m = S.month || S.night.slice(0, 7), [y, mo] = m.split('-').map(Number);
  const first = new Date(y, mo - 1, 1, 12), days = new Date(y, mo, 0).getDate(), lead = (first.getDay() + 6) % 7;
  let cells = '<i></i>'.repeat(lead);
  for (let d = 1; d <= days; d++) {
    const k = `${m}-${String(d).padStart(2, '0')}`, who = sleepers(k), future = k > S.night;
    const bday = S.plush.filter(p => L.isBirthday(p, k)), reserved = L.birthdayPlush(S.plush, k);
    const show = who.length ? who : future ? reserved : [];
    const label = `${short(k)}${who.length ? `, ${names(who)}` : future && reserved.length ? `, reserviert für ${names(reserved)}` : ', nicht eingetragen'}${bday.length ? `, Geburtstag ${names(bday)}` : ''}`;
    cells += `<button class="day ${future ? 'future' : ''} ${k === S.night ? 'today' : ''} ${show.length > 1 ? 'two' : ''}" data-act="${future ? 'future' : 'pick'}" data-k="${k}" aria-label="${label}">${show.slice(0, 2).map(photo).join('')}<em>${d}</em>${bday.length ? '<u></u>' : ''}</button>`;
  }
  const b = S.plush.map(p => ({ p, d: L.birthdayIn(p, y) })).filter(x => x.d.startsWith(m)).sort((a, c) => a.d.localeCompare(c.d));
  return `<header class="cal"><button class="nav" data-act="month" data-n="-1" aria-label="Voriger Monat">‹</button><h1>${fmt(`${m}-01`, { month: 'long', year: 'numeric' })}</h1><button class="nav" data-act="month" data-n="1" aria-label="Nächster Monat">›</button></header>
    <div class="grid week">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(x => `<span>${x}</span>`).join('')}</div><div class="grid">${cells}</div>
    <p class="hint">Tippe auf eine Nacht, um sie einzutragen oder zu korrigieren.</p>
    ${b.length ? `<h2 class="sec"><u></u>Geburtstage</h2>${b.map(({ p, d }) => `<button class="line" data-act="detail" data-id="${esc(p.id)}"><span>${esc(p.name)}</span><b>${short(d)}</b></button>`).join('')}` : ''}`;
}

function tiere() {
  const ps = [...S.plush].sort((a, b) => L.nextBirthday(a, S.night).localeCompare(L.nextBirthday(b, S.night)));
  return `<header class="split"><div><h1>Stofftiere</h1><p class="sub">Nach nächstem Geburtstag sortiert</p></div><button class="nav" data-act="edit" aria-label="Stofftier hinzufügen">+</button></header>
    <div class="cards">${ps.map(p => `<button class="card" data-act="detail" data-id="${esc(p.id)}">${photo(p)}<strong>${esc(p.name)}</strong><span>${short(L.nextBirthday(p, S.night))}</span></button>`).join('')}</div>
    ${ps.length ? '' : '<p class="hint">Noch keine Stofftiere erfasst.</p>'}
    ${S.user.demo ? '<p class="hint">Demo-Modus: Beispieldaten, nur auf diesem Gerät gespeichert.</p>' : '<button class="quiet wide" data-act="logout">Abmelden</button>'}`;
}

function stand() {
  const years = [...new Set([S.night.slice(0, 4), ...Object.keys(S.nights).map(k => k.slice(0, 4))])].sort();
  const year = years.includes(S.year) ? S.year : S.night.slice(0, 4), i = years.indexOf(year);
  const c = L.counts(S.plush, S.nights, year), ps = [...S.plush].sort((a, b) => c[b.id] - c[a.id] || a.name.localeCompare(b.name));
  const vals = Object.values(c), max = Math.max(1, ...vals), diff = vals.length ? Math.max(...vals) - Math.min(...vals) : 0;
  const after = L.addDays(S.night, 1);
  const longest = S.plush.map(p => ({ p, l: L.lastNight(S.nights, p.id, after) })).sort((a, b) => (a.l || '').localeCompare(b.l || ''))[0];
  return `<header class="cal"><button class="nav" data-act="year" data-y="${years[i - 1] || ''}" ${i ? '' : 'disabled'} aria-label="Voriges Jahr">‹</button><h1>Stand ${year}</h1><button class="nav" data-act="year" data-y="${years[i + 1] || ''}" ${years[i + 1] ? '' : 'disabled'} aria-label="Nächstes Jahr">›</button></header>
    ${ps.length ? `<section class="say left"><h2>${diff <= 2 ? 'Alle sind fast gleichauf' : `${nightsText(diff)} liegen zwischen vorne und hinten`}</h2>
    <p>${longest.l ? `${esc(longest.p.name)} wartet am längsten: zuletzt am ${short(longest.l)}.` : `${esc(longest.p.name)} war noch nie eingetragen.`}</p></section>
    <ol class="rank">${ps.map(p => `<li><button data-act="detail" data-id="${esc(p.id)}">${photo(p)}<span>${esc(p.name)}</span><b>${c[p.id]}</b><i style="width:${(c[p.id] / max) * 100}%"></i></button></li>`).join('')}</ol><p class="hint">Anzahl Nächte im Bett, Geburtstage inbegriffen.</p>` : '<p class="hint">Noch keine Stofftiere erfasst.</p>'}`;
}

const login = () => `<form class="login" data-form="login"><h1>Bettgeflüster</h1><p>Meldet euch einmal an, danach bleibt ihr angemeldet.</p>
  <label>E-Mail<input name="email" type="email" autocomplete="username" required></label><label>Passwort<input name="pw" type="password" autocomplete="current-password" required></label><button class="primary">Anmelden</button></form>`;

const ICONS = {
  heute: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z', kalender: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  tiere: 'M12 21c5 0 8-3 8-7s-3-7-8-7-8 3-8 7 3 7 8 7ZM7 8a3 3 0 1 1-2-4M17 8a3 3 0 1 0 2-4M9 13v.5M15 13v.5M10.500 17h3', stand: 'M5 20v-6M12 20V5M19 20v-9'
};
const TABS = { heute: ['Heute', heute], kalender: ['Kalender', kalender], tiere: ['Stofftiere', tiere], stand: ['Stand', stand] };

function render() {
  const view = $('#view'), tabs = $('#tabs');
  if (S.user === null) { tabs.hidden = true; if (!$('.login')) view.innerHTML = login(); return; }
  if (!S.user || !S.plush || !S.nights) { view.innerHTML = '<p class="load">Einen Moment …</p>'; return; }
  tabs.hidden = false;
  tabs.innerHTML = Object.entries(TABS).map(([id, [t]]) => `<button data-act="tab" data-t="${id}" ${id === S.tab ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[id]}"/></svg>${t}</button>`).join('');
  view.innerHTML = TABS[S.tab][1]();
}

/* ---------- Blätter ---------- */
const sheet = $('#sheet');
const open = html => { sheet.innerHTML = html; if (!sheet.open) sheet.showModal(); };
const close = () => { form = null; if (sheet.open) sheet.close(); };
const top = t => `<div class="top"><h2>${t}</h2><button class="nav" data-act="close" aria-label="Schliessen">×</button></div>`;

function pickSheet() {
  const { k, ids } = form, bday = L.birthdayPlush(S.plush, k), c = L.counts(S.plush, S.nights, k.slice(0, 4));
  (S.nights[k] || []).forEach(id => { if (id in c && k.startsWith(k.slice(0, 4))) c[id]--; });
  const ps = [...S.plush].sort((a, b) => c[a.id] - c[b.id] || a.name.localeCompare(b.name)), low = ps[0];
  const chosen = ids.map(byId).filter(Boolean), lead = chosen.find(p => c[p.id] - c[low.id] >= 3);
  let msg = 'Wer am wenigsten Nächte hat, steht zuoberst.';
  const left = bday.filter(p => !ids.includes(p.id));
  if (left.length) msg = `Geburtstagsnacht: Eigentlich ${left.length > 1 ? 'gehören' : 'gehört'} ${names(left)} ins Bett.`;
  else if (lead && !bday.includes(lead)) msg = `${esc(lead.name)} war schon ${c[lead.id] - c[low.id]}-mal mehr dran als ${esc(low.name)}. Ihr dürft trotzdem.`;
  const at = sheet.querySelector('.picks')?.scrollTop || 0;
  open(`${top(`Nacht vom ${short(k)}`)}<p class="msg">${msg}</p><div class="picks">${ps.map(p => `<button data-act="toggle" data-id="${esc(p.id)}" aria-pressed="${ids.includes(p.id)}">${photo(p)}<strong>${esc(p.name)}</strong><span>${nightsText(c[p.id])}</span></button>`).join('')}</div>
    <button class="primary" data-act="savenight" ${ids.length ? '' : 'disabled'}>${ids.length ? `${names(chosen)} eintragen` : 'Wähle ein Stofftier'}</button>${S.nights[k] ? '<button class="quiet" data-act="clearnight">Eintrag löschen</button>' : ''}`);
  sheet.querySelector('.picks').scrollTop = at;
}

function detailSheet(id) {
  const p = byId(id); if (!p) return;
  const next = L.nextBirthday(p, S.night), last = L.lastNight(S.nights, id, L.addDays(S.night, 1)), y = S.night.slice(0, 4);
  const age = p.year ? L.ageOn(p, S.night) - (L.birthdayIn(p, +y) > S.night ? 1 : 0) : null;
  const own = L.birthdayIn(p, +next.slice(0, 4));
  open(`${top(esc(p.name))}<div class="big">${photo(p)}</div><dl><dt>Geburtstag</dt><dd>${p.day}. ${fmt(`2024-${String(p.month).padStart(2, '0')}-01`, { month: 'long' })}${p.year ? ` ${p.year}` : ''}</dd>
    ${age !== null && age >= 0 ? `<dt>Alter</dt><dd>${age} ${age === 1 ? 'Jahr' : 'Jahre'}</dd>` : ''}<dt>Nächste Geburtstagsnächte</dt><dd>${fmt(L.addDays(own, -1), { day: 'numeric', month: 'short' })} und ${fmt(own, { day: 'numeric', month: 'short' })}</dd>
    <dt>Nächte ${y}</dt><dd>${L.counts(S.plush, S.nights, y)[id]}</dd><dt>Zuletzt im Bett</dt><dd>${last ? short(last) : 'noch nie'}</dd></dl><button class="quiet" data-act="edit" data-id="${esc(id)}">Bearbeiten</button>`);
}

function editSheet(p) {
  form = { type: 'edit', id: p?.id, photo: p?.photo || null };
  const months = [...Array(12)].map((_, i) => fmt(`2024-${String(i + 1).padStart(2, '0')}-01`, { month: 'long' }));
  open(`${top(p ? 'Bearbeiten' : 'Neues Stofftier')}<form data-form="plush"><label class="pic"><span id="pic">${form.photo ? `<img src="${esc(form.photo)}" alt="">` : '+'}</span>${p?.photo ? 'Foto ändern' : 'Foto auswählen'}<input name="file" type="file" accept="image/*"></label>
    <label>Name<input name="name" value="${esc(p?.name)}" maxlength="40" autocomplete="off" required></label>
    <div class="date"><label>Tag<select name="day">${[...Array(31)].map((_, i) => `<option ${p?.day === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('')}</select></label>
    <label>Monat<select name="month">${months.map((m, i) => `<option value="${i + 1}" ${p?.month === i + 1 ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
    <label>Jahr<input name="year" inputmode="numeric" pattern="(19|20)[0-9]{2}" title="Vierstelliges Jahr" placeholder="optional" value="${p?.year || ''}"></label></div>
    <button class="primary">Speichern</button></form>${p ? `<button class="danger" data-act="delete" data-id="${esc(p.id)}">Stofftier löschen</button>` : ''}`);
}

const shrink = file => new Promise((ok, no) => {
  const img = new Image(), url = URL.createObjectURL(file);
  img.onload = () => {
    const s = Math.min(img.naturalWidth, img.naturalHeight), size = Math.min(640, s), c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
    g.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size);
    URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.8));
  };
  img.onerror = () => { URL.revokeObjectURL(url); no(new Error('Bild')); };
  img.src = url;
});

let timer;
function toast(t) {
  const el = $('#toast'); (sheet.open ? sheet : document.body).append(el);
  el.textContent = t; el.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => el.classList.remove('on'), 3500);
}

/* ---------- Aktionen ---------- */
const act = {
  tab: d => { S.tab = d.t; S.month = null; render(); scrollTo(0, 0); },
  accept: () => {
    const b = L.birthdayPlush(S.plush, S.night), o = L.suggestions(S.plush, S.nights, S.night);
    store.saveNight(S.night, (b.length ? b : [o[S.reroll % o.length]]).map(p => p.id));
  },
  reroll: () => { S.reroll++; render(); },
  pick: d => { form = { type: 'pick', k: d.k, ids: S.nights[d.k] ? sleepers(d.k).map(p => p.id) : L.birthdayPlush(S.plush, d.k).map(p => p.id) }; pickSheet(); },
  // Normalerweise schläft genau eines im Bett; nur bei zwei Geburtstagen sind mehrere wählbar.
  toggle: d => {
    const multi = L.birthdayPlush(S.plush, form.k).length > 1, has = form.ids.includes(d.id);
    form.ids = has ? form.ids.filter(x => x !== d.id) : multi ? [...form.ids, d.id] : [d.id];
    pickSheet();
  },
  savenight: () => { const { k, ids } = form; close(); store.saveNight(k, ids); toast('Eingetragen'); },
  clearnight: () => { const { k } = form; close(); store.clearNight(k); toast('Eintrag gelöscht'); },
  future: d => { const r = L.birthdayPlush(S.plush, d.k); toast(r.length ? `${list(r.map(p => p.name))}: Geburtstagsnacht` : 'Diese Nacht ist noch frei'); },
  month: d => { const [y, m] = (S.month || S.night.slice(0, 7)).split('-').map(Number); S.month = L.key(new Date(y, m - 1 + +d.n, 1)).slice(0, 7); render(); },
  year: d => { S.year = d.y; render(); },
  detail: d => { form = null; detailSheet(d.id); },
  edit: d => editSheet(d.id && byId(d.id)),
  delete: d => { if (confirm(`${byId(d.id).name} wirklich löschen? Die eingetragenen Nächte werden dann nicht mehr angezeigt.`)) { close(); store.deletePlush(d.id); } },
  close, logout: () => store.logout()
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b) act[b.dataset.act](b.dataset); else if (e.target === sheet) close();
});
sheet.addEventListener('close', () => { form = null; document.body.append($('#toast')); });
document.addEventListener('change', async e => {
  if (e.target.name !== 'file' || !e.target.files[0]) return;
  const mine = form;
  try { mine.photo = await shrink(e.target.files[0]); if (form === mine) $('#pic').innerHTML = `<img src="${mine.photo}" alt="">`; } catch { toast('Dieses Bild lässt sich nicht öffnen. Bitte ein anderes wählen.'); }
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  if (e.target.dataset.form === 'login') {
    const b = e.target.querySelector('button'); b.disabled = true;
    try { await store.login(f.email.trim(), f.pw); } catch (x) {
      toast(x.code === 'auth/network-request-failed' ? 'Keine Verbindung. Bitte später nochmals versuchen.' : x.code === 'auth/too-many-requests' ? 'Zu viele Versuche. Bitte kurz warten.' : 'E-Mail oder Passwort stimmt nicht.');
      b.disabled = false;
    }
    return;
  }
  const day = +f.day, month = +f.month, year = f.year ? +f.year : null, name = f.name.trim();
  if (!name) return toast('Bitte einen Namen eingeben.');
  if (day > new Date(year || 2024, month, 0).getDate()) return toast('Dieses Datum gibt es nicht.');
  const p = { name, day, month, year, photo: form.photo }; if (form.id) p.id = form.id;
  close(); store.savePlush(p); toast('Gespeichert');
});

const tick = () => { const n = L.tonight(); if (n !== S.night) { S.night = n; S.reroll = 0; render(); } };
document.addEventListener('visibilitychange', tick); setInterval(tick, 60000);

const store = createStore(window.FIREBASE_CONFIG, {
  user: u => { S.user = u; if (!u) S.plush = S.nights = null; render(); },
  plush: p => { S.plush = p; render(); },
  nights: n => { S.nights = n; render(); },
  error: e => { console.error(e); toast(e.code === 'permission-denied' ? 'Kein Zugriff: Dieses Konto ist nicht freigegeben.' : 'Speichern hat nicht geklappt. Bitte nochmals versuchen.'); }
});
render();
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !window.PREVIEW) navigator.serviceWorker.register('sw.js').catch(() => {});
