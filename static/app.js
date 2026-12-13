// Saathi practice build: one page, five screens, no framework.
// The device remembers its role and a token per role, so "Switch role" can come back without setting up again.

const $ = (sel, root = document) => root.querySelector(sel);
const app = $('#app');
const store = {
  get role() { return localStorage.getItem('saathi.role'); },
  set role(r) { r ? localStorage.setItem('saathi.role', r) : localStorage.removeItem('saathi.role'); },
  token(role) { return localStorage.getItem('saathi.token.' + role); },
  setToken(role, t) { t ? localStorage.setItem('saathi.token.' + role, t) : localStorage.removeItem('saathi.token.' + role); },
  fams() { try { return JSON.parse(localStorage.getItem('saathi.fams')) || []; } catch { return []; } },
  saveFams(l) { localStorage.setItem('saathi.fams', JSON.stringify(l)); },
};

// A family phone can follow several elders (Mummy and Nani): one link token per elder.
// 'saathi.token.family' is the elder on screen; 'saathi.fams' lists them all.
function famList() {
  const l = store.fams(), cur = store.token('family');
  if (cur && !l.some(f => f.token === cur)) { l.push({ token: cur, label: '' }); store.saveFams(l); }
  return l;
}
function addFam(token, label) {
  store.saveFams([...famList().filter(f => f.token !== token), { token, label }]);
  store.setToken('family', token);
}
function dropFam(token) {
  const l = famList().filter(f => f.token !== token);
  store.saveFams(l); store.setToken('family', l[0]?.token || null);
  return l.length;
}

async function api(path, { method = 'GET', body, role = store.role, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const t = token || (role && store.token(role));
  if (t) headers.Authorization = 'Bearer ' + t;
  headers['X-Saathi-Voice'] = localStorage.getItem('saathi.voice') || '1';
  const res = await fetch(path, { method, headers, body: body && JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = Array.isArray(data.detail) ? data.detail.map(d => d.msg.replace(/^Value error, /, '')).join('. ') : data.detail;
    throw Object.assign(new Error(msg || 'Something went wrong. Please try again.'), { status: res.status, field: Array.isArray(data.detail) ? data.detail[0]?.loc?.at(-1) : null });
  }
  return data;
}

// The app scrolls inside the phone frame on a computer, and the page itself on a phone.
function scrollToY(y) { const s = document.getElementById('screen'); if (s) s.scrollTop = y; window.scrollTo(0, y); }
function scrolledY() { return document.getElementById('screen')?.scrollTop || window.scrollY; }

// The Saathi name at the top: back to "How will you use Saathi?". Someone signed in stays signed in until
// they log out, so picking their side again goes straight back.
document.addEventListener('click', ev => {
  if (!ev.target.closest('[data-home]') || busy) return;
  closeLive(); clearTimeout(ring.timer); famView = 'home'; tab = 'home'; elderMine = false; heroSeen = true; store.role = null;
  route();
});

// Log out: back to "Who are you?". Family links end (the code is needed again). The elder's sign-in stays on this
// phone, because without it their account could never be opened again; "Delete my account" removes it for good.
document.addEventListener('click', async ev => {
  if (!ev.target.closest('[data-logout]') || busy) return;
  const role = store.role;
  // Before the parent signs in there is no other phone to get a family code from
  const stuck = role === 'family' && $('#pendingCard') && !$('#pendingCard').hidden;
  if (!confirm(stuck ? 'Your parent has not signed in yet. If you log out now you cannot get back to this setup. Log out anyway?'
    : role === 'family' ? 'Log out? To sign in again you will need a family code from your parent\'s phone.' : t('sureLogout'))) return;
  if (role === 'family') {
    closeLive();   // first, so this phone doesn't hear about its own leaving
    for (const f of famList()) await api('/api/logout', { method: 'POST', token: f.token }).catch(() => {});
    store.saveFams([]); store.setToken('family', null);
    localStorage.removeItem('saathi.push.family');
    FAM = null;
  }
  if (role === 'elder') phoneReminder(null);   // logged out: no more call notifications
  closeLive(); clearTimeout(ring.timer); famView = 'home'; tab = 'home'; elderMine = false; heroSeen = true; store.role = null; route();
});

// Language button on every screen. The family's screens are translated by flang.js.
// A call or ringing screen is left alone so that changing language never drops the call.
const LANG_SCREENS = ['t-welcome', 't-elderlogin', 't-accept', 't-onboard', 't-guide', 't-elder', 't-done', 't-voice',
  't-start', 't-setup', 't-link', 't-family', 't-history'];
let onLang = null;   // how the open screen redraws itself in a new language, when it needs more than applyT
function paintLang() {
  const name = ['Hinglish', 'हिन्दी', 'English'][li()];
  $('#langName').textContent = name;
  $('#langBtn').setAttribute('aria-label', `Language: ${name} / भाषा`);
  $('#langMenu').querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === LANGS[li()]));
}
function langMenu(open) { $('#langMenu').hidden = !open; $('#langBtn').setAttribute('aria-expanded', open); }
function show(id) {
  app.replaceChildren($('#' + id).content.cloneNode(true));
  applyT(app); applySize();
  onLang = null; langMenu(false);
  $('#langSwitch').hidden = !LANG_SCREENS.includes(id);
  document.body.dataset.screen = id;
  paintLang();
  app.querySelectorAll('[data-switch]').forEach(b => b.onclick = () => { closeLive(); clearTimeout(ring.timer); famView = 'home'; heroSeen = true; store.role = null; route(); });
  scrollToY(0);
}

function toast(text) {
  const t = $('#toast'); t.textContent = text; t.hidden = false;
  clearTimeout(toast.timer); toast.timer = setTimeout(() => t.hidden = true, 3500);
}

const time12 = hhmm => { const [h, m] = hhmm.split(':').map(Number); return `${(h % 12) || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// "Every day" or "Mon, Wed, Fri", for the family's (English) screens
const callDaysEn = e => everyDay(e.call_days) ? 'every day' : [...e.call_days].map(i => DAY_NAMES[i][2]).join(', ');

// The elder's home: when Saathi calls next, in the elder's words
function nextCallText(e) {
  const td = e.today || {};
  return !e.consent.calls ? t('callsOff')
    : td.state === 'waiting' ? t('waiting', { time: sayHHMM(e.call_time) })
    : td.state === 'retrying' ? t('retrying', { time: sayISO(td.next_at) })
    : td.state === 'missed' ? t('missed')
    : td.state === 'rest' ? t('rest', { day: callDayName((new Date(td.next_at).getDay() + 6) % 7), time: sayHHMM(e.call_time) })
    : everyDay(e.call_days) ? t('daily', { time: sayHHMM(e.call_time) })
    : t('someDays', { days: dayList(e.call_days), time: sayHHMM(e.call_time) });
}

// In "Your choices": change the call time and days. Each change is saved at once.
function scheduleEditor(e) {
  const box = $('#schedule'), time = $('#schedTime'), wrap = $('#schedDays');
  box.hidden = !e.consent.calls;
  time.value = e.call_time;
  let days = new Set([...(e.call_days || '0123456')].map(Number));
  const save = async change => {
    try {
      await api('/api/elders/me', { method: 'PATCH', body: change });
      const me = (await api('/api/me')).elder;
      ME = me; $('#nextCall').textContent = nextCallText(me); toast(t('sSaved'));
      return true;
    } catch (ex) { toast(ex.message); return false; }
  };
  const draw = () => {
    wrap.querySelector('[data-every]').setAttribute('aria-pressed', String(days.size === 7));
    wrap.querySelectorAll('[data-day]').forEach(b => b.setAttribute('aria-pressed', String(days.has(+b.dataset.day))));
  };
  wrap.innerHTML = `<button type="button" data-every>${esc(t('sEvery'))}</button>`
    + DAY_NAMES.map((d, i) => `<button type="button" data-day="${i}">${esc(callDayName(i))}</button>`).join('');
  wrap.onclick = async ev => {
    const b = ev.target.closest('button'); if (!b) return;
    const before = new Set(days);
    if (b.dataset.every !== undefined) days = new Set([0, 1, 2, 3, 4, 5, 6]);
    else { const i = +b.dataset.day; days.has(i) ? days.delete(i) : days.add(i); }
    if (!days.size) { days = before; return toast(t('sOneDay')); }
    draw();
    if (!await save({ call_days: [...days].sort().join('') })) { days = before; draw(); }
  };
  time.onchange = async () => { if (time.value && !await save({ call_time: time.value })) time.value = ME.call_time; };
  draw();
}

// ---------- bottom tabs ----------
// Each part of a home screen says which tab it is on (data-tab); the bar just shows one tab's parts at a time.
const ICON = {
  home: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z',
  meds: 'M10 21l11-11a5 5 0 0 0-7-7L3 14a5 5 0 0 0 7 7z M9 9l6 6',
  family: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M2 21c0-4 3-7 7-7s7 3 7 7 M17 4a4 4 0 0 1 0 7 M18 14c2.5 1 4 3.5 4 7',
  history: 'M4 6h16v15H4z M4 10h16 M8 3v5 M16 3v5',
  alerts: 'M6 16V10a6 6 0 0 1 12 0v6l2 2H4z M10 21h4',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19 12h3 M2 12h3 M12 2v3 M12 19v3 M5 5l2 2 M17 17l2 2 M19 5l-2 2 M7 17l-2 2',
};
const TABS = {
  elder: [['home', 'tabHome'], ['meds', 'tabMeds'], ['family', 'tabFamily'], ['settings', 'tabSettings']],
  family: [['home', 'Home'], ['history', 'History'], ['alerts', 'Alerts'], ['settings', 'Settings']],
};
let tab = 'home';
let elderMine = false;   // the parent has one screen (calling); this is their permissions and data, behind a small link
// Long tabs are split: the tab shows a short list, and each row opens one part on its own page.
const PAGES = {
  'family home': [['today', '💬', "Today's check-in", '#today'], ['week', '🗓️', 'This week', '#weekCard'], ['notes', '📝', 'Family notes', '.card:has(#noteForm)']],
  'family settings': [['details', '👤', 'Details and sign-in code', '.card:has(#facts)'], ['meds', '💊', 'Medicine reminders', '.card:has(#remForm)'],
    ['people', '🆘', 'People nearby', '#contactsCard'], ['bell', '🔔', 'Notifications', '#notifyCard'],
    ['patterns', '📈', 'Health patterns', '.card:has(#patToggle)'], ['data', '🔒', 'Privacy and data', '.card:has(#delAccount)']],
  'family history': [['charts', '❤️', 'Blood pressure and blood sugar', '#bpCard, #sugarCard'], ['doctor', '🩺', 'Summary for the doctor', '#doctorCard'],
    ['timeline', '🕘', 'Timeline', '.card:has(#timeline)']],
};
let page = '';   // "elder settings call": which part is open, if any
function openPage(role, id) {
  page = id ? `${role} ${tab} ${id}` : ''; scrollToY(0);
  role === 'family' && tab === 'history' ? historyScreen(FAM.e) : paintTab(role);
}
function paintPages(role) {
  app.querySelectorAll('.pagenav').forEach(n => n.remove());
  app.querySelectorAll('.offpage').forEach(n => n.classList.remove('offpage'));
  const root = app.querySelector('.screen'), list = PAGES[`${role} ${tab}`];
  if (!root || !list) return;
  const parts = list.map(([id, icon, label, sel]) => ({ id, icon, label: role === 'elder' ? t(label) : label,
    els: [...root.querySelectorAll(sel)].filter(el => !el.classList.contains('offtab')) })).filter(p => p.els.length);
  const open = parts.find(p => page === `${role} ${tab} ${p.id}`);
  const nav = document.createElement('div');
  if (open) {
    // only this part, under a way back
    [...root.children].forEach(el => { if (!el.matches('.topbar, .elders') && !open.els.includes(el)) el.classList.add('offpage'); });
    nav.className = 'pagenav';
    nav.innerHTML = `<button type="button" class="link back">← ${esc(role === 'elder' ? t('obBack') : 'Back').replace(/^← ?/, '')}</button>`;
    nav.onclick = () => openPage(role, '');
    root.insertBefore(nav, open.els[0]);
    return;
  }
  // a row only for a part that has something in it
  const rows = parts.filter(p => p.els.some(el => !el.hidden && !el.classList.contains('gone')));
  parts.forEach(p => p.els.forEach(el => el.classList.add('offpage')));
  if (!rows.length) return;
  nav.className = 'pagenav menu';
  nav.innerHTML = rows.map(p => `<button type="button" data-page="${p.id}"><i aria-hidden="true">${p.icon}</i><span>${esc(p.label)}</span><b aria-hidden="true">›</b></button>`).join('');
  nav.onclick = ev => { const b = ev.target.closest('[data-page]'); if (b) openPage(role, b.dataset.page); };
  root.insertBefore(nav, parts[0].els[0]);
}
function paintTab(role) {
  app.querySelectorAll('[data-tab]').forEach(el => el.classList.toggle('offtab', !el.dataset.tab.split(' ').includes(tab)));
  app.querySelectorAll('.tabs button').forEach(b => b.dataset.go === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (role === 'family' && tab !== 'history' && FAM) {
    familyHeading(tab);
  }
  paintPages(role);
}
function tabs(role) {
  const bar = document.createElement('nav');
  bar.className = 'tabs'; bar.setAttribute('aria-label', 'Sections');
  bar.innerHTML = TABS[role].map(([id, label]) => `<button type="button" data-go="${id}">
    <svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[id]}"/></svg>
    <span>${esc(role === 'elder' ? t(label) : label)}</span></button>`).join('');
  app.append(bar);
  bar.onclick = ev => {
    const b = ev.target.closest('[data-go]'); if (!b) return;
    const was = tab; tab = b.dataset.go; page = ''; scrollToY(0);
    if (role === 'family' && tab === 'history') return historyScreen(FAM.e);
    if (role === 'family' && was === 'history') return goHome();
    paintTab(role);
  };
  paintTab(role);
}

// ---------- reset the welcome steps, and delete data ----------
// Reset shows the welcome screen and the how-to guide again; nothing is deleted and this phone stays signed in.
document.addEventListener('click', ev => {
  if (!ev.target.closest('[data-reset]') || busy) return;
  ['elder', 'family'].forEach(r => localStorage.removeItem('saathi.guide.' + r));
  closeLive(); famView = 'home'; heroSeen = false; store.role = null; route();
});
async function deleteData(what) {
  try { return await api('/api/data/delete', { method: 'POST', body: { what } }); }
  catch (ex) { toast(ex.message); }
}
function elderGone() {   // this elder's account no longer exists
  closeLive(); store.setToken('elder', null); localStorage.removeItem('saathi.guide.elder'); ME = null; store.role = null; route();
}
function elderData(e) {
  const ask = e.delete_request;
  $('#delAsk').hidden = !ask;
  if (ask) $('#delAskText').textContent = t(ask.what === 'account' ? 'delAskAccount' : 'delAskHistory', { name: ask.by });
  const answer = async yes => {
    if (yes && !confirm(t(ask.what === 'account' ? 'sureAccount' : 'sureHistory'))) return;
    try {
      const r = await api('/api/data/answer', { method: 'POST', body: { yes } });
      if (r.deleted === 'account') return elderGone();
      toast(t(yes ? 'deleted' : 'kept')); route();
    } catch (ex) { toast(ex.message); }
  };
  $('#delYes').onclick = () => answer(true);
  $('#delNo').onclick = () => answer(false);
  $('#delHistory').onclick = async () => { if (confirm(t('sureHistory')) && await deleteData('history')) { toast(t('deleted')); route(); } };
  $('#delAccount').onclick = async () => { if (confirm(t('sureAccount')) && await deleteData('account')) elderGone(); };
}
function familyData(e) {
  const L = e.family_label, ask = e.delete_request;
  $('#delAccount').textContent = `Remove ${L} from Saathi`;
  $('#delHint').textContent = `${L} must agree on their own phone. Nothing is deleted until then.`;
  $('#delPending').hidden = !ask;
  if (ask) $('#delPending').textContent = `⏳ Waiting for ${L} to agree to ${ask.what === 'account' ? 'being removed' : 'deleting the history'} (asked by ${ask.by}).`;
  const request = async (what, question) => {
    if (confirm(question) && await deleteData(what)) { toast(`Asked ${L}. Nothing is deleted until they agree.`); familyRefresh(); }
  };
  $('#delHistory').onclick = () => request('history', `Ask ${L} to delete all check-ins, recordings and notes? This cannot be undone once they agree.`);
  $('#delAccount').onclick = () => request('account', `Ask ${L} to remove their account and everything in it? This cannot be undone once they agree.`);
}

// Until the elder signs in and says yes: show the code to give them, and leave the empty dashboard out.
function familyPending(e) {
  const L = e.family_label, show6 = c => c.replace(/(...)(...)/, '$1 $2');
  const newCode = async () => {
    try { return (await api('/api/family/elder-code', { method: 'POST' })).code; } catch (ex) { toast(ex.message); }
  };
  $('#editElder').onclick = () => { closeLive(); familySetup(e); };
  $('#elderCodeBtn').onclick = async () => {
    if (e.accepted && !confirm(`Make a new code? Using it signs ${L} in on that phone and signs out the old one.`)) return;
    const c = await newCode(); if (!c) return;
    $('#elderCode').hidden = false; $('#elderCode').textContent = show6(c);
  };
  const card = $('#pendingCard');
  card.hidden = e.accepted;
  if (e.accepted) return;
  $('#pendingTitle').textContent = `One step left: ${L} signs in`;
  $('#pendingText').textContent = `On ${L}'s phone, open Saathi, choose "Saathi for myself" and type this code. It works once, for 7 days.`;
  $('#pendingCode').textContent = e.elder_code ? show6(e.elder_code) : 'Code used or expired';
  $('#pendingNew').onclick = async () => { if (await newCode()) familyRefresh(); };
  $('#elderCodeBtn').hidden = true;
  ['#famTiles', '#weekCard', '#today', '#delHistory'].forEach(s => $(s).classList.add('gone'));
  $('#patToggle').closest('.card').classList.add('gone');
  $('#delHint').textContent = `${L} hasn't signed in yet, so you can remove this at once.`;
}

// ---------- health patterns over months: the family asks, the elder agrees ----------
async function setPatterns(on) {
  try { await api('/api/patterns/consent', { method: 'POST', body: { on } }); return true; }
  catch (ex) { toast(ex.message); return false; }
}
function elderPatterns(e) {
  const p = e.patterns, who = e.family.map(f => f.name).join(', ');
  $('#patAsk').hidden = !(p.family && !p.elder);
  $('#patAskText').textContent = t('patAsk', { name: who });
  $('#patOnCard').hidden = !(p.family && p.elder);
  $('#patYes').onclick = async () => { if (await setPatterns(true)) route(); };
  $('#patNo').onclick = $('#patOff').onclick = async () => { if (await setPatterns(false)) route(); };
}
const concernItems = list => list.map(c => `<li><b>${esc(c.title)}</b><span>${esc(c.detail)}</span></li>`).join('');
async function familyPatterns(e) {
  const L = e.family_label, p = e.patterns, on = p.family && p.elder;
  $('#patState').textContent = on ? `On. Saathi looks for things that keep coming back in ${L}'s check-ins.`
    : p.family ? `⏳ Waiting for ${L} to agree on their own phone.`
    : `Off. Saathi can look for things that keep coming back over months. ${L} must agree too.`;
  $('#patToggle').textContent = p.family ? 'Turn off' : `Ask ${L}`;
  $('#patToggle').onclick = async () => { if (await setPatterns(!p.family)) familyRefresh(); };
  const card = $('#patCard');
  if (!on || !e.consent.share) { card.hidden = true; return; }
  let data;
  try { data = await api('/api/patterns'); } catch { card.hidden = true; return; }
  if (!card.isConnected) return;
  card.hidden = false; $('#noAlerts').hidden = true;
  if (data.concerns[0]) patPeek(data.concerns[0]);
  $('#patList').innerHTML = concernItems(data.concerns) || '<li class="empty">Nothing has kept coming back.</li>';
  $('#patNote').textContent = 'Counted from what was said in check-ins. Not a diagnosis.'
    + (data.ai_ready ? ' The AI only reads made-up sample check-ins, never real ones.' : ' AI is not set up on the server.');
  const btn = $('#patAi');
  btn.hidden = !data.ai_ready;
  btn.onclick = async () => {
    btn.disabled = true; btn.textContent = 'Looking…';
    try {
      const r = await api('/api/patterns/ai', { method: 'POST' });
      $('#patAiOut').innerHTML = `<p class="label">AI noticed, in ${r.checkins} sample check-ins</p><ul class="plist">${concernItems(r.concerns) || '<li class="empty">Nothing stood out.</li>'}</ul>`;
    } catch (ex) { toast(ex.message); }
    btn.disabled = false; btn.textContent = '✨ Ask AI to look closer';
  };
}

// ---------- router ----------
async function route() {
  const role = store.role;
  setDevice();
  if (!role) return welcome();
  if (!store.token(role)) return role === 'elder' ? elderLogin() : familyStart();
  try {
    const me = await api('/api/me');
    if (me.elder?.demo) {   // there is no demo mode any more: a phone still on the sample family goes back to the start
      role === 'family' ? dropFam(store.token('family')) : store.setToken(role, null);
      store.role = null; return route();
    }
    if (role === 'family' && !localStorage.getItem('saathi.guide.family')) {   // first time on this phone: how to use it
      openLive();
      return onboard(role, me.elder, route);
    }
    if (role === 'elder' && !me.elder.accepted) elderAccept(me.elder);
    else role === 'elder' ? elderHome(me.elder) : familyHome(me.elder, me.name);
    openLive();
  } catch (e) {
    if (e.status === 401) { role === 'family' ? dropFam(store.token('family')) : store.setToken(role, null); return route(); }
    app.innerHTML = `<section class="screen"><h1>Can't reach Saathi</h1><p class="lead">${esc(e.message)}</p><button class="primary wide" onclick="location.reload()">Try again</button></section>`;
  }
}

let heroSeen = false;   // the opening picture shows once; "Switch role" goes straight to the two choices
// The opening screen moves on by itself after a few seconds; the button skips the wait.
const HERO_MS = 3000;
let heroTimer = null, heroWait = () => {}, heroStay = false;   // heroStay: they came back to it with the arrow, so let them look
function welcome() {
  endSplash();   // this screen has its own opening picture
  clearTimeout(heroTimer);
  if (!store.token('elder')) phoneReminder(null);   // account deleted or signed out: no more call notifications
  tab = 'home';
  show('t-welcome');
  $('#hero').hidden = heroSeen;
  $('#whoBack').onclick = () => { heroSeen = false; heroStay = true; route(); };
  const begin = () => { clearTimeout(heroTimer); heroSeen = true; const hero = $('#hero'); if (hero) hero.hidden = true; scrollToY(0); };
  $('#getStarted').onclick = begin;
  $('#watchHow').onclick = () => playVideo(`/static/video/saathi-elder-${['hinglish', 'hindi', 'en'][tl()]}.mp4?v=6`);
  heroWait = () => { clearTimeout(heroTimer); if (!heroSeen && !heroStay) heroTimer = setTimeout(begin, HERO_MS); };
  heroWait();
  // the parent goes straight to their code; a son or daughter sees the video and then sets everything up
  app.querySelectorAll('[data-role]').forEach(b => b.onclick = () => {
    const role = b.dataset.role; store.role = role;
    if (role === 'family' && !store.token('family')) localStorage.setItem('saathi.lang.family', localStorage.getItem('saathi.lang') || 'english');
    if (role === 'family' && !localStorage.getItem('saathi.guide.family') && !store.token(role)) return onboard(role, null, route);
    route();
  });
}

// A walkthrough video over the whole screen. The video is upright (9:16) like the phone, and the space around it has the
// video's own background colour, so there are no black bars and nothing is cut off. Tapping the picture pauses it.
function playVideo(src) {
  const box = document.createElement('div'); box.id = 'videoBox';
  box.innerHTML = `<video src="${src}" playsinline preload="auto"></video>
    <div class="vidbtns"><button type="button" data-pause></button><button type="button" data-again>${T.tourReplay[tl()]}</button><button type="button" data-close>${T.tourClose[tl()]}</button></div>`;
  document.body.appendChild(box);
  const v = box.querySelector('video'), pause = box.querySelector('[data-pause]');
  const label = () => { pause.textContent = T[v.paused ? 'tourPlay' : 'tourPause'][tl()]; };
  const flip = () => { if (v.paused) v.play().catch(() => {}); else v.pause(); };
  v.onplay = v.onpause = v.onended = label;
  stopSpeaking(); label();
  v.play().catch(() => {});   // if the browser says no, the Play button is there
  v.onclick = pause.onclick = flip;
  box.querySelector('[data-again]').onclick = () => { v.currentTime = 0; v.play().catch(() => {}); };
  box.querySelector('[data-close]').onclick = () => { v.pause(); box.remove(); };
}

// ---------- the family sets Saathi up, the elder signs in with a code ----------
function familyStart(adding = false) {
  show('t-start');
  if (adding) $('#startTitle').textContent = 'Add another elder';
  $('#startNew').onclick = () => familySetup(null, adding);
  $('#startCode').onclick = () => linkScreen(adding);
  $('#startBack').onclick = () => { famView = 'home'; if (!adding) { heroSeen = true; store.role = null; } route(); };
}
function elderLogin() {
  show('t-elderlogin');
  const form = $('#codeForm'), err = $('#codeError');
  form.onsubmit = async ev => {
    ev.preventDefault(); err.hidden = true;
    const code = form.code.value.replace(/\D/g, '');
    if (code.length !== 6) { err.textContent = t('codeShort'); err.hidden = false; return form.code.focus(); }
    try {
      const res = await api('/api/elder-login', { method: 'POST', role: null, body: { code } });
      closeLive();
      // a language they picked on this phone before signing in wins over the one the family filled in
      const picked = localStorage.getItem('saathi.lang.picked') && localStorage.getItem('saathi.lang');
      if (!picked) localStorage.setItem('saathi.lang', res.elder.language);
      store.setToken('elder', res.token);
      if (picked && picked !== res.elder.language) await api('/api/elders/me', { method: 'PATCH', body: { language: picked } }).catch(() => {});
      localStorage.removeItem('saathi.lang.picked');
      // signing in is their yes, as written above the button; each part can be turned off in Settings
      if (!res.elder.accepted) await api('/api/elders/me/accept', { method: 'POST', body: { consent_calls: true, consent_share: true, consent_record: true } });
      route();
    } catch (ex) { err.textContent = ex.status === 404 ? t('codeWrong') : ex.message; err.hidden = false; }
  };
}
// the elder's own yes: nothing is switched on until this
function elderAccept(e) {
  ME = e; busy = false;
  show('t-accept');
  const who = e.family.map(f => f.name).join(', ');
  $('#accTitle').textContent = t('accTitle', { name: who });
  $('#accText').textContent = t('accText', { first: e.first_name, time: sayHHMM(e.call_time) });
  $('#accYes').onclick = async () => {
    try {
      await api('/api/elders/me/accept', { method: 'POST', body: { consent_calls: $('#accCalls').checked, consent_share: $('#accShare').checked, consent_record: $('#accRecord').checked } });
      route();
    } catch (ex) { toast(ex.message); }
  };
  $('#accNo').onclick = () => { closeLive(); heroSeen = true; store.role = null; route(); };
}
async function familySetup(edit, adding = false) {
  famView = 'setup';
  show('t-setup');
  const form = $('#setup'), steps = [...form.querySelectorAll('fieldset')], bars = [...app.querySelectorAll('.steps i')];
  const err = $('#setupError'), other = form.family_label_other;
  let step = 0, label = '';
  if (edit) { $('#setupTitle').textContent = `Change ${edit.family_label}'s details`; $('#yourName').hidden = true; }
  else form.your_name.value = adding ? FAM?.myName || '' : '';
  // Back on the first step leaves the form
  const leave = () => { famView = 'home'; edit || adding ? route() : familyStart(); };

  const labels = await api('/api/labels').catch(() => ['Papa', 'Mummy', 'Dadi', 'Dada', 'Nani', 'Nana']);
  const chips = $('#labelChips');
  [...labels, 'Other'].forEach(l => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = l; b.setAttribute('aria-pressed', 'false');
    b.onclick = () => {
      chips.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      other.hidden = l !== 'Other'; label = l === 'Other' ? '' : l;
      if (l === 'Other') other.focus();
    };
    chips.append(b);
  });
  other.oninput = () => label = other.value.trim();
  // every day, or only the days picked (Mon ... Sun)
  const dayChips = $('#dayChips'), days = new Set();
  ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach((d, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = d; b.setAttribute('aria-pressed', 'false');
    b.onclick = () => { days.has(i) ? days.delete(i) : days.add(i); b.setAttribute('aria-pressed', String(days.has(i))); };
    dayChips.append(b);
  });
  form.querySelectorAll('[name=day_mode]').forEach(r => r.onchange = () => dayChips.hidden = form.day_mode.value !== 'some');
  const callDays = () => form.day_mode.value === 'some' ? [...days].sort().join('') : '0123456';
  form.name.oninput = () => {
    const first = form.name.value.trim().split(/\s+/)[0];
    $('#greetPreview').textContent = first ? `Saathi will greet them as "Namaste ${first} ji".` : 'Saathi will greet them by name.';
  };

  const fail = (msg, input) => { err.textContent = msg; err.hidden = false; if (input) { input.setAttribute('aria-invalid', 'true'); input.focus(); } };
  const check = () => {
    err.hidden = true; form.querySelectorAll('[aria-invalid]').forEach(i => i.removeAttribute('aria-invalid'));
    if (step === 0 && !edit && !form.your_name.value.trim()) return fail('Please type your name.', form.your_name), false;
    if (step === 0 && form.name.value.trim().length < 2) return fail('Please type their name.', form.name), false;
    if (step === 1 && !label) return fail('Choose what you call them, or type it.', other.hidden ? null : other), false;
    if (step === 2) {
      const d = form.phone.value.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
      if (!/^[6-9]\d{9}$/.test(d)) return fail('Enter a 10-digit mobile number.', form.phone), false;
      if (!form.call_time.value) return fail('Choose a call time.', form.call_time), false;
      if (!callDays()) return fail('Choose at least one day for the call.'), false;
    }
    return true;
  };
  const go = i => {
    step = i;
    steps.forEach((f, j) => f.hidden = j !== i);
    bars.forEach((b, j) => b.classList.toggle('on', j <= i));
    $('#next').textContent = i === steps.length - 1 ? 'Finish' : 'Next';
    steps[i].querySelector('input:not([hidden])')?.focus();
  };
  $('#back').onclick = () => step ? go(step - 1) : leave();
  form.onsubmit = async e => {
    e.preventDefault();
    if (!check()) return;
    if (step < steps.length - 1) return go(step + 1);
    const btn = $('#next'); btn.disabled = true; btn.textContent = 'Saving...';
    try {
      const details = { name: form.name.value, family_label: label, phone: form.phone.value, call_time: form.call_time.value,
        call_days: callDays(), language: form.language.value };
      if (edit) await api('/api/family/elder', { method: 'PATCH', body: details });
      else {
        const res = await api('/api/family/setup', { method: 'POST', role: null, body: { ...details, your_name: form.your_name.value } });
        addFam(res.token, res.elder.family_label);
        pushForNewElder(res.token);
        tab = 'home';
      }
      famView = 'home'; route();
    } catch (ex) {
      btn.disabled = false; btn.textContent = 'Finish';
      const back = { name: 0, family_label: 1, phone: 2, call_time: 2, call_days: 2, language: 2 }[ex.field];
      if (back !== undefined) go(back);
      fail(ex.message);
    }
  };
  if (edit) {   // start from what is there now
    form.name.value = edit.name; form.phone.value = edit.phone.slice(-10); form.call_time.value = edit.call_time;
    form.querySelector(`[name=language][value="${edit.language}"]`).checked = true;
    const chip = [...chips.children].find(b => b.textContent === edit.family_label);
    if (chip) chip.click(); else { chips.lastElementChild.click(); other.value = label = edit.family_label; }
    if (edit.call_days !== '0123456') {
      form.querySelector('[name=day_mode][value=some]').checked = true; dayChips.hidden = false;
      [...edit.call_days].forEach(d => dayChips.children[+d].click());
    }
  }
  go(0);
}

// ---------- shared helpers for calls ----------
const isToday = iso => new Date(iso).toDateString() === new Date().toDateString();
const clock = iso => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();
const fmtReading = r => r.type === 'bp' ? `BP ${r.s}/${r.d}` : `Sugar ${r.v}`;
const LEVEL = { routine: ['All okay', 'ok'], attention: ['Needs attention', 'warn'], urgent: ['Urgent', 'urgent'], unknown: ['Unclear', 'unknown'], none: ['Not completed', 'unknown'] };
const MED = { taken: 'Taken', missed: 'Missed', null: 'Not reported' };
let ME = null;           // the elder profile, for the elder's own screens
let busy = false;        // true while a call or its result is on screen: live updates must not replace it

// ---------- elder home ----------
// In the iPhone app, the phone itself shows a notification at the call time, even with Saathi closed
function phoneReminder(e) {
  const native = window.webkit?.messageHandlers?.callTime;
  if (!native) return;
  native.postMessage(e && e.consent.calls ? { on: true, time: e.call_time, days: e.call_days || '0123456',
    body: e.language === 'english' ? 'It is time for your Saathi call. Tap to talk.'
      : e.language === 'hinglish' ? 'Saathi ki call ka samay ho gaya. Baat karne ke liye dabaiye.'
      : 'साथी की कॉल का समय हो गया। बात करने के लिए दबाइए।' } : { on: false });
}

async function elderHome(e) {
  phoneReminder(e);
  ME = e; busy = false;
  const [{ calls }, { reminders }] = await Promise.all([
    api('/api/calls?limit=10').catch(() => ({ calls: [] })),
    api('/api/reminders').catch(() => ({ reminders: [] })),
  ]);
  if (store.role !== 'elder' || busy) return;
  if (kp()) return e.today?.state === 'ringing' ? ring(e.today) : kpIdle(e);
  show('t-elder');
  $('#hello').textContent = t('hello', { first: e.first_name }).replace('\n', ' ');
  medCard(reminders);
  const callWords = key => { $('#startLabel').textContent = t(key).replace(/^📞\s*/u, ''); };
  callWords('startCall');
  $('#startCall').onclick = () => startCall('checkin');
  $('#helpCall').onclick = () => startCall('help');
  $('#guideElder').onclick = () => guide('elder', e, route);
  $('#startCall').hidden = !e.consent.calls;
  // a real phone call through Twilio, only when it is set up on the server
  $('#callMyPhone').hidden = !e.phone_calls || !e.consent.calls;
  $('#callMyPhone').onclick = async ev => {
    const b = ev.currentTarget; b.disabled = true;
    try { const r = await api('/api/phone/call-now', { method: 'POST' }); toast(t('phoneCalling', { phone: r.phone })); }
    catch (ex) { toast(ex.message); }
    setTimeout(() => b.disabled = false, 15000);   // one call at a time
  };
  const td = e.today || {};
  const today = calls.find(c => c.kind === 'checkin' && isToday(c.started_at));
  const box = $('#todayElder');
  if (today && today.status !== 'missed') {
    box.hidden = false;
    box.innerHTML = today.status === 'answered' ? t('doneToday', { time: sayISO(today.started_at) })
      : today.status === 'ok' ? t('okToday', { time: sayISO(today.started_at) })
      : t('unfinished');
    if (['answered', 'ok'].includes(today.status)) callWords('talkAgain');
  }
  $('#nextCall').textContent = nextCallText(e);
  scheduleEditor(e);
  $('#imOk').hidden = !e.consent.calls || ['answered', 'ok'].includes(today?.status);
  $('#imOk').onclick = () => imOk($('#imOk'));
  $('#code').textContent = e.link_code.replace(/(...)(...)/, '$1 $2');
  $('#people').innerHTML = e.family.length
    ? e.family.map(f => `<li>${esc(t('linked', { name: f.name }))}</li>`).join('')
    : `<li class="empty">${esc(t('noneLinked'))}</li>`;
  app.querySelectorAll('[data-consent]').forEach(box => {
    const k = box.dataset.consent; box.checked = e.consent[k];
    box.onchange = async () => {
      box.disabled = true;
      try { await api('/api/elders/me', { method: 'PATCH', body: { ['consent_' + k]: box.checked } }); if (k === 'calls') $('#schedule').hidden = !box.checked; }
      catch (ex) { box.checked = !box.checked; toast(ex.message); }
      box.disabled = false;
    };
  });
  renderReminders(reminders, e.family_label, () => route());
  notifyCard();
  elderData(e);
  elderPatterns(e);
  // no bar for the parent: everything else is looked after by the family
  const open = (mine) => { elderMine = mine; tab = mine ? 'settings' : 'home'; scrollToY(0); paintTab('elder'); };
  $('#elderMine').onclick = () => open(true);
  $('#elderBack').onclick = () => open(false);
  tab = elderMine ? 'settings' : 'home';
  paintTab('elder');
  quickTiles(e);
  $('#sosList').innerHTML = (e.contacts || []).map(c =>
      `<a class="sosbtn" href="tel:${esc(c.phone)}">📞 ${esc(c.name)} <small>${esc(c.relation)}</small></a>`).join('')
    + (e.contacts?.length ? '' : `<p class="hint">${esc(t('sosEmpty'))}</p>`)
    + `<a class="sosbtn s112" href="tel:112">${esc(t('sos112'))}</a>`;
  // last: a ring or a reminder replaces this screen
  if (td.state === 'ringing') return ring(td);
  const due = reminders.find(r => r.today?.status === 'due');
  if (due) reminderScreen(due.today.id, due.label);
}

const medIcon = () => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON.meds}"/></svg>`;
// Home, elder: the medicine that matters now, and three big shortcuts
function medCard(list) {
  const box = $('#medCard'), now = new Date().toTimeString().slice(0, 5);
  const due = list.find(r => ['due', 'snoozed', 'missed'].includes(r.today?.status));
  const r = due || list.filter(x => !x.today && x.time >= now).sort((a, b) => a.time.localeCompare(b.time))[0];
  box.hidden = !r;
  if (!r) return;
  box.innerHTML = `<p class="med"><span class="ico">${medIcon()}</span><b>${esc(r.label)} · ${esc(sayHHMM(r.time))}</b></p>`
    + (due ? `<button type="button" class="took">${esc(t('took'))}</button>` : '');
  const b = box.querySelector('.took');
  if (b) b.onclick = async () => {
    b.disabled = true;
    try { await api(`/api/doses/${r.today.id}`, { method: 'POST', body: { action: 'taken' } }); toast(t('remTakenToast')); route(); }
    catch (ex) { toast(ex.message); b.disabled = false; }
  };
}
const TILE = {
  call: '<path d="M5 3h4l2 5-3 2a14 14 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  mic: '<path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3z M5 11a7 7 0 0 0 14 0 M12 18v3"/>',
  warn: '<path d="M12 4l9 16H3z M12 10v4 M12 17v.5"/>',
};
const tileIcon = k => `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TILE[k]}</svg>`;
function quickTiles(e) {
  $('#quickTiles').innerHTML =
    (e.contacts || []).map(c => `<a class="tile" href="tel:${esc(c.phone)}">${tileIcon('call')}<span>${esc(t('qCall', { name: c.name }))}</span></a>`).join('')
    + `<button type="button" class="tile" data-msg>${tileIcon('mic')}<span>${esc(t('qMsg'))}</span></button>`
    + `<a class="tile sos112" href="tel:112">${tileIcon('warn')}<span>${esc(t('qSos'))}</span></a>`;
  $('#quickTiles').classList.toggle('two', !e.contacts?.length);
  $('#quickTiles [data-msg]').onclick = () => startCall('help');
}

// Home, family: what needs a look, and today's medicine and BP at a glance
function familyGlance(e, calls, reminders) {
  const attn = $('#attnCard'), tiles = $('#famTiles');
  const open = e.consent.share && calls.find(c => c.concern && !c.review && c.kind === 'checkin');
  attn.hidden = !open;
  if (open) attn.innerHTML = `<b>⚠️ Needs attention</b><span>${plainReasons(open).map(esc).join(' · ')}</span>
    <small>${new Date(open.started_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${clock(open.started_at)} · self-reported</small>`;
  attn.onclick = () => $('.tabs [data-go=alerts]').click();
  tiles.hidden = !e.consent.share;
  const checkins = calls.filter(c => c.kind === 'checkin');
  const today = checkins.find(c => isToday(c.started_at));
  const doses = reminders.map(r => r.today?.status).filter(Boolean);
  const med = doses.includes('missed') || today?.summary.med === 'missed' ? 'Missed'
    : doses.some(s => s === 'due' || s === 'snoozed') ? 'Due now'
    : doses.includes('taken') || today?.summary.med === 'taken' ? 'Taken' : 'Not yet';
  const withBp = checkins.find(c => c.summary.readings.some(r => r.type === 'bp'));
  const bp = withBp?.summary.readings.find(r => r.type === 'bp');
  const day = withBp && (isToday(withBp.started_at) ? clock(withBp.started_at) : new Date(withBp.started_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }));
  // only boxes that have something to say
  const stats = [];
  if (reminders.length || med !== 'Not yet') stats.push(`<div class="stat${med === 'Missed' ? ' alert' : ''}"><span class="ico">${medIcon()}</span><small>Medicine today</small><b>${med}</b></div>`);
  if (bp) stats.push(`<div class="stat${bp.out_of_range ? ' alert' : ''}"><span class="ico">❤️</span><small>BP, ${day}</small><b>${bp.s}/${bp.d}</b></div>`);
  tiles.innerHTML = stats.join('');
  tiles.hidden = !e.consent.share || !stats.length;
}
function patPeek(concern) {
  const box = $('#patPeek'); if (!box) return;
  box.hidden = !concern;
  if (concern) box.innerHTML = `<b>🔍 Pattern noticed</b><span>${esc(concern.title)}. ${esc(concern.detail)}</span><small>Worth telling the doctor. This is not a diagnosis.</small>`;
  box.onclick = () => $('.tabs [data-go=alerts]').click();
}

// Elder switcher (family phone following several elders), with a count of things waiting for review
async function renderSwitch() {
  const nav = $('#elderSwitch'); if (!nav) return;
  const l = famList(), cur = store.token('family');
  const info = await Promise.all(l.map(f => api('/api/open', { token: f.token })
    .catch(ex => ex.status === 401 ? null : { label: f.label, open: 0 })));
  const keep = l.filter((f, i) => info[i]).map(f => ({ ...f, ...info[l.indexOf(f)] }));
  store.saveFams(keep.map(({ token, label }) => ({ token, label })));   // forget links that no longer work
  if (!$('#elderSwitch')) return;
  nav.hidden = keep.length < 2;
  nav.innerHTML = keep.map((f, i) => `<button data-fam="${i}" aria-pressed="${f.token === cur}">${esc(f.label)}`
    + (f.open ? ` <span class="dot" aria-label="${f.open} to review">${f.open}</span>` : '') + '</button>').join('');
  nav.querySelectorAll('[data-fam]').forEach(b => b.onclick = () => {
    const f = keep[+b.dataset.fam]; if (f.token === cur) return;
    closeLive(); store.setToken('family', f.token); famView = 'home'; scrollToY(0); route();
  });
}

// ---------- how to use: a short guide, the first time on this phone and from "❓ How to use" ----------
// Welcome and elder guides follow the chosen language (texts in i18n.js) and can be read aloud;
// the family guide is in English like the rest of the family screens.
const FAMILY_GUIDE = (L, linked) => [
  linked
    ? ['👋', `You're linked to ${L}`, `After each daily check-in you'll see how ${L} is feeling, medicine, and any BP or sugar reading ${L} gave. It's what ${L} said, not a medical assessment.`]
    : ['👋', 'Stay close, every day', `Next you add your parent's name, number and call time, and give them a short code. Then, after each daily check-in, you'll see how they are feeling, medicine, and any BP or sugar reading they gave. It's what they said, not a medical assessment.`],
  ['🚨', 'Red cards come first', `A message from ${L}, or a check-in that needs attention, shows at the top in red with a suggested next step. Tap "I contacted ${L}" or "Mark reviewed" so the rest of the family knows it's handled.`],
  ['📈', 'See the pattern', '"This week" and the trend cards show changes over several days. History has charts and "Copy summary for doctor" for the next visit.'],
  ['💊', `Set things up for ${L}`, `Add medicine reminders and people nearby (a neighbour or a relative close by). They appear on ${L}'s phone as reminders and one-tap call buttons.`],
  ['🔔', "Don't miss anything", 'Turn on notifications to hear about messages even when Saathi is closed. If you look after more than one person, use "➕ Follow another elder".'],
  ['🔒', `${L} decides`, `${L} can turn sharing off at any time. Then you'll only see the messages ${L} chooses to send.`],
];
let guiding = false;
const cap = x => x.replace(/(^|[.!?]\s+)([a-z])/g, (_, a, b) => a + b.toUpperCase());   // "your elder decides" at a sentence start
function guide(kind, e, done, auto, back) {   // auto: start reading aloud straight away (the ▶ button)
  guiding = true; stopSpeaking();
  show('t-guide');
  const L = e?.family_label || 'your elder';
  // a time in each language, for "Har din {time} phone bajega"; before setup, "at the time you choose"
  const timeIn = i => {
    if (!e?.call_time) return ['aapke chune hue samay par', 'आपके चुने हुए समय पर', 'your chosen time'][i];
    const [h, m] = e.call_time.split(':').map(Number), mm = String(m).padStart(2, '0');
    if (i === 2) return `${(h % 12) || 12}:${mm} ${h < 12 ? 'AM' : 'PM'}`;
    const part = h >= 4 && h < 12 ? ['subah', 'सुबह'] : h >= 12 && h < 16 ? ['dopahar', 'दोपहर'] : h >= 16 && h < 20 ? ['shaam', 'शाम'] : ['raat', 'रात'];
    return `${part[i]} ${(h % 12) || 12}:${mm}`;
  };
  const fill = (k, i) => (T[k]?.[i] ?? '').replace('{time}', timeIn(i));
  const split = x => { const m = x.match(/^(\S+)\s+(.*)$/s); return m ? [m[1], m[2]] : ['', x]; };
  const makeSlides = () => kind === 'family'
    ? FAMILY_GUIDE(L, !!e).map(([icon, title, body]) => ({ icon, title: cap(title), body: cap(body) }))
    : Array.from({ length: kind === 'elder' ? 6 : 3 }, (_, n) => {
        const k = `g${kind === 'elder' ? 'e' : 'w'}${n + 1}`, [icon, title] = split(t(k + 't'));
        return { key: k, icon, title, body: t(k + 'b', { time: timeIn(li()) }),
                 // what the voice reads, in all three forms, like Saathi's call lines
                 line: Object.fromEntries(['latin', 'deva', 'en'].map((f, i) => [f, `${split(fill(k + 't', i))[1].replace(/[?.]$/, '')}${i === 1 ? '।' : '.'} ${fill(k + 'b', i)}`])) };
      });
  let slides = makeSlides();
  const say = (k, en) => kind === 'family' ? en : t(k);
  // the guide is read by the male ElevenLabs voice (the server speaks only the guide's own texts); the phone's voice is the fallback
  const speakSlide = async sl => {
    stopSpeaking();
    const call_time = e?.call_time ? `&time=${e.call_time}` : '';
    const audio = await api(`/api/guide-voice?key=${sl.key}&lang=${en() ? 'english' : 'hindi'}${call_time}`).then(r => r.audio, () => []);
    if (!guiding || slides[i] !== sl) return;   // they moved on or closed the guide while the voice was being made
    speak({ ...sl.line, audio });
  };
  let i = 0;
  const finish = () => { guiding = false; stopSpeaking(); localStorage.setItem('saathi.guide.' + kind, '1'); done(); };
  const draw = (read = false) => {
    const sl = slides[i];
    $('#gIcon').textContent = sl.icon; $('#gTitle').textContent = sl.title; $('#gText').textContent = sl.body;
    $('#gStepText').textContent = kind === 'family' ? `${i + 1} of ${slides.length}` : t('gStep', { n: i + 1, of: slides.length });
    $('#gDots').innerHTML = slides.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('');
    $('#gBack').hidden = i === 0 && !back; $('#gBack').textContent = say('gBack', '← Back');
    $('#gNext').textContent = i === slides.length - 1 ? say('gDone', "Let's start ✓") : say('gNext', 'Next →');
    $('#gSkip').textContent = say('gSkip', 'Skip'); $('#gSkip').hidden = i === slides.length - 1;
    $('#gListen').hidden = !sl.line; $('#gListen').textContent = t('gListen');
    $('#gListen').onclick = () => speakSlide(sl);
    if (read && sl.line) speakSlide(sl); else stopSpeaking();
    $('#gNext').focus({ preventScroll: true });
  };
  onLang = () => { slides = makeSlides(); draw(); };
  $('#gNext').onclick = () => { if (i === slides.length - 1) return finish(); i++; draw(true); };
  $('#gBack').onclick = () => { if (i) { i--; return draw(true); } stopSpeaking(); back(); };
  $('#gSkip').onclick = finish;
  draw(auto);
}

// People nearby (family dashboard): add / remove
function renderContacts(list, L) {
  const ul = $('#contactList'); if (!ul) return;
  $('#contactsHint').textContent = `Someone who can check on ${L} quickly, like a neighbour or a relative close by. They show as call buttons on ${L}'s phone, and next to urgent messages here.`;
  ul.innerHTML = list.length ? list.map(c => `
    <li><span><b>${esc(c.name)}</b> · ${esc(c.relation)}<br><a href="tel:${esc(c.phone)}">${esc(c.phone)}</a></span>
      <button class="link small" data-del-contact="${c.id}" aria-label="Remove ${esc(c.name)}">Remove</button></li>`).join('')
    : `<li class="empty">No one added yet. Add a neighbour or relative who lives close to ${esc(L)}.</li>`;
  ul.querySelectorAll('[data-del-contact]').forEach(b => b.onclick = async () => {
    if (!confirm('Remove this contact?')) return;
    b.disabled = true;
    try { await api(`/api/contacts/${b.dataset.delContact}`, { method: 'DELETE' }); familyRefresh(); }
    catch (ex) { toast(ex.message); b.disabled = false; }
  });
  const f = $('#contactForm');
  $('#contactForm button').hidden = list.length >= 5;
  f.onsubmit = async ev => {
    ev.preventDefault();
    const body = Object.fromEntries(new FormData(f));
    if (!body.name.trim() || !body.relation.trim() || !body.phone.trim()) return toast('Please fill in name, who they are, and the number');
    f.querySelector('button').disabled = true;
    try { await api('/api/contacts', { method: 'POST', body }); f.reset(); toast(`Added ${body.name.trim()}`); familyRefresh(); }
    catch (ex) { toast(ex.message); }
    f.querySelector('button').disabled = false;
  };
}

// "Aa" button: text size, and for the elder Saathi's voice. Language has its own button.
const SHEET = $('#settingsSheet');
function openSettings() {
  const elder = store.role !== 'family';
  $('#sizeSlide').hidden = !elder;   // the parent slides to a size; the family picks from four buttons
  $('#sizeButtons').hidden = elder;
  $('#sheetTitle').dataset.t = elder ? 'sTitle' : 'textSize';   // the family has no voice to pick
  $('#sheetVoice').replaceChildren(...(store.role === 'family' ? [] : [$('#t-voice').content.cloneNode(true)]));
  applyT(SHEET); applySize(); paintVoice();
  SHEET.hidden = false; $('#sheetDone').focus();
}
function closeSettings() {
  if (SHEET.hidden) return;
  SHEET.hidden = true;
  if (store.role === 'elder' && ME && !busy) route();   // re-draw the screen at the new size
  $('[data-settings]')?.focus();
}
document.addEventListener('click', ev => { if (ev.target.closest('[data-settings]')) openSettings(); });
SHEET.addEventListener('click', ev => { if (ev.target === SHEET) closeSettings(); });
$('#sheetDone').onclick = closeSettings;
SHEET.addEventListener('click', ev => { const b = ev.target.closest('[data-size]'); if (b) setSize(+b.dataset.size); });
$('#sizeRange').oninput = ev => setSize(+ev.target.value);
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !SHEET.hidden) closeSettings(); });

// Which of Saathi's two voices, and how fast. Kept on this phone; choosing one plays a sample.
function paintVoice() {
  const v = localStorage.getItem('saathi.voice') || '1', s = localStorage.getItem('saathi.speed') || 'normal';
  document.querySelectorAll('[data-vpick]').forEach(b => b.setAttribute('aria-checked', b.dataset.vpick === v));
  document.querySelectorAll('[data-speed]').forEach(b => b.setAttribute('aria-checked', b.dataset.speed === s));
}
async function playSample() {
  const english = (ME?.language || localStorage.getItem('saathi.lang')) === 'english';
  const v = localStorage.getItem('saathi.voice') || '1';
  stopSpeaking();
  const audio = await api(`/api/voice-sample?voice=${v}&lang=${english ? 'english' : 'hindi'}`).then(r => r.audio, () => []);
  speak({ audio, latin: 'Namaste! Main Saathi hoon. Aaj aap kaise hain?', deva: 'नमस्ते! मैं साथी हूँ। आज आप कैसे हैं?', en: 'Hello! I am Saathi. How are you today?' });
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-vpick], [data-speed]'); if (!b) return;
  if (b.dataset.vpick) localStorage.setItem('saathi.voice', b.dataset.vpick);
  else localStorage.setItem('saathi.speed', b.dataset.speed);
  paintVoice(); playSample();
});

// ---------- onboarding: a video, then text size and (for the elder) Saathi's voice, then the how-to guide ----------
function onboard(role, e, done, start = 0) {
  guiding = true; stopSpeaking();   // like the guide: live updates don't redraw the screen meanwhile
  show('t-onboard');
  const steps = role === 'elder' ? ['video', 'size', 'voice'] : ['video', 'size'];
  if (role === 'elder') $('#obVoice').append($('#t-voice').content.cloneNode(true));
  const video = $('#obVideo');
  const play = $('#obPlay'), gear = $('#obGear'), langs = $('#obLangs');
  const openLangs = on => { langs.hidden = !on; gear.setAttribute('aria-expanded', String(on)); };
  const load = () => {
    const l = ['hinglish', 'hindi', 'en'][tl()];
    video.controls = false; play.hidden = false; openLangs(false); video.classList.remove('playing'); gear.hidden = false;
    gear.textContent = ['Hinglish', 'हिन्दी', 'English'][tl()] + ' ▾';
    video.poster = '/static/video/poster.jpg';
    $('#obCard').hidden = false;
    video.src = `/static/video/saathi-${role}-${l}.mp4?v=${role === 'elder' ? 6 : 4}`;
  };
  play.onclick = () => { openLangs(false); video.play().catch(() => {}); };
  video.onplay = () => { video.controls = true; play.hidden = true; $('#obCard').hidden = true; video.classList.add('playing'); gear.hidden = true; };
  video.onpause = video.onended = () => { gear.hidden = false; };
  gear.onclick = () => { video.pause(); openLangs(langs.hidden); };
  let i = start;
  const draw = () => {
    const step = steps[i];
    applyT(app);
    app.querySelectorAll('[data-ob]').forEach(el => { el.hidden = el.dataset.ob !== step; });
    $('#obStep').textContent = `${i + 1} / ${steps.length}`;
    $('#obTitle').textContent = t(`ob_${step}`);
    $('#obText').textContent = t(`ob_${step}_sub`);
    $('#obArrow').hidden = step !== 'video';
    app.querySelector('.onboard').classList.toggle('vidstep', step === 'video');
    if (step === 'video') $('#obNext').textContent = t('obContinue');
    if (step !== 'video') video.pause();
    applySize(); paintVoice(); scrollToY(0);
  };
  const next = () => { video.pause(); stopSpeaking(); video.removeAttribute('src'); guide(role, e, done, false, () => onboard(role, e, done, steps.length - 1)); };
  // back from the first step leaves for "who is this phone for?"
  const back = () => { video.pause(); stopSpeaking(); if (i) { i--; return draw(); } guiding = false; store.role = null; route(); };
  $('#obNext').onclick = () => { if (i === steps.length - 1) return next(); stopSpeaking(); i++; draw(); };
  $('#obBack').onclick = $('#obArrow').onclick = back;
  $('#obSkip').onclick = next;
  // a new language: the words and the video follow (the document-wide handler saves it first)
  app.querySelectorAll('[data-ob] [data-lang]').forEach(b => b.addEventListener('click', () => setTimeout(() => { load(); draw(); })));
  onLang = () => { load(); draw(); };
  load(); draw();
}

// Language switch (in the "Aa" sheet): saved to the elder's profile, so calls and notifications follow it too
document.addEventListener('click', async ev => {
  if (ev.target.closest('#langBtn')) {
    clearTimeout(heroTimer);   // the opening screen waits while they pick a language
    return langMenu($('#langMenu').hidden);
  }
  langMenu(false);
  heroWait();   // the list is closed again: carry on
  const b = ev.target.closest('[data-lang]'); if (!b) return;
  if (store.role === 'family') localStorage.setItem('saathi.lang.family', b.dataset.lang);   // only the family member's screens
  else {
    localStorage.setItem('saathi.lang', b.dataset.lang);
    if (!store.token('elder')) localStorage.setItem('saathi.lang.picked', '1');   // chosen before signing in: keep it after
  }
  const redraw = () => { applyT(app); applyT(SHEET); if ($('#splash')) applyT($('#splash')); paintLang(); onLang?.(); fRefresh(); };
  if (store.role !== 'elder' || !ME) return redraw();  // welcome screen: just re-draw
  const language = b.dataset.lang; if (language === ME.language) return;
  const before = ME.language;
  ME.language = language; redraw();   // show it at once
  try { await api('/api/elders/me', { method: 'PATCH', body: { language } }); if (SHEET.hidden && !onLang) route(); }
  catch (ex) { ME.language = before; redraw(); toast(ex.message); }
});

// Medicine reminders card: the same on the elder's and the family's screen.
const DOSE = { due: ['⏰ Due now', 'warn'], snoozed: ['⏰ Snoozed', 'warn'], taken: ['✔ Taken', 'ok'], missed: ['Not confirmed', 'unknown'] };
function renderReminders(list, L, refresh) {
  const ul = $('#remList'); if (!ul) return;
  const fam = store.role === 'family';
  ul.innerHTML = list.length ? list.map(r => {
    const st = r.today && DOSE[r.today.status];
    const when = fam ? time12(r.time) : sayHHMM(r.time);
    return `<li><span class="remwhat"><b>${when}</b> ${esc(r.label)}${fam ? `<br><span class="meta">Added by ${esc(r.created_by)}</span>` : ''}</span>
      ${st ? `<span class="badge ${st[1]}">${fam ? st[0] : t('dose_' + r.today.status)}${r.today.status === 'taken' && r.today.done_at ? ' ' + (fam ? clock(r.today.done_at) : sayISO(r.today.done_at)) : ''}</span>` : ''}
      <button class="link small" data-rem-del="${r.id}" aria-label="Remove the ${esc(r.label)} reminder">✕</button></li>`;
  }).join('') : `<li class="empty">${fam ? 'No reminders yet.' : esc(t('remEmpty'))}</li>`;
  $('#remHint').textContent = fam
    ? `Saathi reminds ${L} on the phone at these times. If ${L} doesn't tap "Le li" within an hour, it shows here as not confirmed.`
    : t('remHint');
  ul.querySelectorAll('[data-rem-del]').forEach(b => b.onclick = async () => {
    if (!confirm(fam ? 'Remove this reminder?' : t('remRemove'))) return;
    try { await api(`/api/reminders/${b.dataset.remDel}`, { method: 'DELETE' }); refresh(); } catch (ex) { toast(ex.message); }
  });
  const form = $('#remForm');
  form.onsubmit = async ev => {
    ev.preventDefault();
    const label = form.label.value.trim();
    if (!label) { form.label.focus(); return toast(fam ? 'Write the medicine name, for example BP ki goli' : t('remNeedName')); }
    try { await api('/api/reminders', { method: 'POST', body: { label, time: form.time.value } }); toast(fam ? `Reminder added for ${time12(form.time.value)}` : t('remAdded', { time: sayHHMM(form.time.value) })); refresh(); }
    catch (ex) { toast(ex.message); }
  };
}

function reminderScreen(id, label) {
  busy = true; guiding = false;
  show('t-reminder');
  const first = ME?.first_name || '';
  const line = { latin: `${first} ji, ${label} lene ka samay ho gaya hai.`, deva: `${first} जी, ${label} लेने का समय हो गया है।`,
                 en: `${first} ji, it's time to take your ${label}.` };
  $('#remSay').textContent = showText(line);
  if ('speechSynthesis' in window) pickVoice();
  api(`/api/doses/${id}/say`).then(speak, () => speak(line));
  navigator.vibrate?.([300, 150, 300]);
  const act = async action => {
    stopSpeaking();
    try { await api(`/api/doses/${id}`, { method: 'POST', body: { action } }); toast(t(action === 'taken' ? 'remTakenToast' : 'remSnoozeToast')); }
    catch (ex) { toast(ex.message); }
    busy = false; route();
  };
  $('#remTaken').onclick = () => act('taken');
  $('#remSnooze').onclick = () => act('snooze');
}

// ---------- family ----------
function linkScreen(adding = false) {
  show('t-link');
  const form = $('#linkForm'), err = $('#linkError');
  if (adding) {
    $('#linkTitle').textContent = 'Follow another elder';
    $('#linkLead').textContent = `Ask them for the 6-letter code on their Saathi screen. You'll switch between them at the top of your dashboard.`;
    form.name.value = FAM?.myName || '';
  }
  $('#linkBack').onclick = () => familyStart(adding);
  form.onsubmit = async ev => {
    ev.preventDefault(); err.hidden = true;
    const code = form.code.value.replace(/[\s-]/g, '').toUpperCase();
    if (code.length !== 6) { err.textContent = 'The code has 6 letters and numbers.'; err.hidden = false; return form.code.focus(); }
    if (!form.name.value.trim()) { err.textContent = 'Please type your name.'; err.hidden = false; return form.name.focus(); }
    try {
      const res = await api('/api/link', { method: 'POST', role: null, body: { code, name: form.name.value } });
      addFam(res.token, res.elder.family_label);
      pushForNewElder(res.token);
      famView = 'home'; route();
    } catch (ex) { err.textContent = ex.message; err.hidden = false; }
  };
}

// The top of the family screen: a greeting for the time of day on Home, the tab's name elsewhere.
function familyHeading(tab) {
  const h = new Date().getHours(), hi = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  $('#famTitle').textContent = tab === 'home' ? `${hi}, ${FAM.myName}! ${h < 17 ? '☀️' : '🌙'}` : tab === 'alerts' ? 'Alerts' : 'Settings';
  $('#famTitle').classList.toggle('greet', tab === 'home');
  $('#famHi').textContent = tab === 'home' ? "Today's updates." : `Hi ${FAM.myName} · Family`;
}

async function familyHome(e, myName) {
  // keep a half-written note and the scroll position when a live update re-draws the screen
  const draft = $('#noteText')?.value || '', draftFor = $('#noteForm')?.dataset.callId || '', y = scrolledY();
  const [{ calls }, { notes }, { trends, week }, { reminders }] = await Promise.all([
    api('/api/calls?limit=60').catch(() => ({ calls: [] })),
    api('/api/notes').catch(() => ({ notes: [] })),
    api('/api/trends').catch(() => ({ trends: [], week: null })),
    api('/api/reminders').catch(() => ({ reminders: [] })),
  ]);
  if (store.role !== 'family' || famView !== 'home') return;
  show('t-family');
  const L = e.family_label; // "Mummy", "Dadi"... never a hardcoded "Papa" or "he"
  FAM = { e, calls, myName };
  renderSwitch();
  $('#addElder').onclick = () => { closeLive(); famView = 'add'; familyStart(true); };
  familyPending(e);
  $('#guideFamily').onclick = () => guide('family', e, route);
  familyHeading('home');
  $('#famCall').href = 'tel:' + e.phone;
  $('#famCallLabel').textContent = `Call ${L}`;
  $('#sharingOff').hidden = e.consent.share || !e.accepted;
  $('#sharingOffText').textContent = `${L} has turned off sharing, so you'll only see messages ${L} chooses to send you.`;
  $('#today').hidden = !e.consent.share;
  const callBtn = (ghost = false) => `<a class="callbtn ${ghost ? 'ghost' : ''}" href="tel:${esc(e.phone)}">📞 Call ${esc(L)}</a>`;
  const when = iso => `${isToday(iso) ? 'Today' : new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${clock(iso)}`;

  // review buttons, or who already handled it
  const actions = c => c.review
    ? `<p class="reviewed">✔ ${c.review.action === 'contacted' ? `${esc(c.review.by)} contacted ${esc(L)}` : `Reviewed by ${esc(c.review.by)}`} · ${when(c.review.at)}</p>`
    : `<div class="actions">
         <button data-review="contacted" data-id="${c.id}">📞 I contacted ${esc(L)}</button>
         <button data-review="reviewed" data-id="${c.id}" class="ghost">✔ Mark reviewed</button>
         <button data-note-for="${c.id}" class="link small">Add a note</button>
       </div>`;
  const nearby = (e.contacts || []).map(p => `<a class="callbtn ghost" href="tel:${esc(p.phone)}">📞 ${esc(p.name)} (${esc(p.relation)})</a>`).join('');
  const nextStep = c => c.next_step ? `<p class="next"><b>Suggested next step:</b> ${esc(c.next_step)}</p>`
    + (c.summary?.level === 'urgent' && nearby ? `<div class="nearby">${nearby}</div>` : '') : '';
  const notesFor = c => notes.filter(n => n.call_id === c.id).reverse()
    .map(n => `<p class="inote">📝 <b>${esc(n.author)}:</b> ${esc(n.text)}</p>`).join('');

  // 1. messages the elder chose to send: first, in red, until someone handles them
  const helps = calls.filter(c => c.kind === 'help' && !c.review);
  $('#helpCards').innerHTML = helps.map(c => `
    <div class="card help ${c.summary.level === 'urgent' ? 'urgent' : ''}">
      <h2>🚨 ${esc(L)} left a message</h2>
      <p class="meta">${when(c.started_at)}</p>
      ${listenBtn(c, L)}
      ${fold(c, `<p class="quote">“${esc(c.summary.help_msg)}”</p>`)}
      ${nextStep(c)}
      ${callBtn()}
      ${notesFor(c)}
      ${actions(c)}
    </div>`).join('');

  // 1a. this week, day by day
  weekCard(e, week);

  // 1b. patterns over several days
  $('#trendCards').innerHTML = trends.map(t => `
    <div class="card trend">
      <h2>📈 ${esc(t.title)}</h2>
      <p>${esc(t.detail)}</p>
      <p class="next"><b>Suggested next step:</b> ${esc(t.next_step)}</p>
    </div>`).join('');

  // 2. today's check-in
  const today = calls.find(c => c.kind === 'checkin' && isToday(c.started_at));
  const body = $('#todayBody');
  const t = e.today || {}, lastTry = t.tries?.at(-1);
  if (!today) {
    body.innerHTML = `<p>${esc(
      !e.consent.calls ? `${L} has paused daily calls.`
      : t.state === 'ringing' ? `📞 Saathi is calling ${L} now${t.tries.length > 1 ? ` (try ${t.tries.length} of ${t.max_tries})` : ''}.`
      : t.state === 'retrying' ? `${lastTry.outcome === 'declined' ? `${L} tapped "Not now"` : 'No answer'} at ${clock(lastTry.at)}. Saathi will try again at ${clock(t.next_at)} (try ${t.tries.length + 1} of ${t.max_tries}). This is common and doesn't mean something is wrong.`
      : t.state === 'rest' ? `No call today: Saathi calls ${L} on ${callDaysEn(e)}. Next call: ${new Date(t.next_at).toLocaleDateString('en-IN', { weekday: 'long' })}, ${time12(e.call_time)}.`
      : t.state === 'late' ? `Saathi didn't call at ${time12(e.call_time)} today. ${L} can still start the call from the app.`
      : `Nothing yet today. ${L}'s call is at ${time12(e.call_time)}.`)}</p>`;
  } else if (today.status === 'ok') {
    body.innerHTML = `<p><span class="badge ok">👍 All fine</span> <span class="meta">${clock(today.started_at)}</span></p>
      <p>${esc(L)} tapped "I'm OK today" instead of talking. No readings today.</p>${callBtn(true)}`;
  } else if (['declined', 'unanswered', 'missed'].includes(today.status)) {
    body.innerHTML = `<p><span class="badge unknown">Not completed</span></p>
      <p>${today.status === 'missed' ? `${esc(today.summary.reasons[0])}.` : today.status === 'declined' ? `${esc(L)} tapped "Not now" at ${clock(today.started_at)}.` : `${esc(L)} didn't respond during the call at ${clock(today.started_at)}.`}
      This doesn't mean something is wrong, and it doesn't mean everything is fine.</p>
      ${today.concern ? nextStep(today) + callBtn() + notesFor(today) + actions(today) : callBtn(true)}`;
  } else {
    body.innerHTML = checkinBody(today, L) + (today.concern ? nextStep(today) + callBtn() + notesFor(today) + actions(today) : '')
      + `<p class="meta">Self-reported by ${esc(L)}. Not a medical assessment.</p>`;
  }

  // 3. earlier concerns: they stay here, even if a later call went well, until someone reviews them
  const open = calls.filter(c => c.concern && !c.review && c.kind === 'checkin' && c !== today);
  $('#openConcerns').hidden = !open.length;
  $('#openTitle').textContent = `Still open (${open.length})`;
  $('#openList').innerHTML = open.map(c => `
    <div class="concern">
      <p><span class="badge ${LEVEL[c.summary.level][1]}">${LEVEL[c.summary.level][0]}</span> <span class="meta">${when(c.started_at)}</span></p>
      ${listenBtn(c, L)}
      <p class="why">${plainReasons(c).map(esc).join(' · ')}</p>
      ${endNotes(c.summary, c)}
      ${nextStep(c)}${notesFor(c)}${actions(c)}
    </div>`).join('');

  // 4. family notes
  const callById = Object.fromEntries(calls.map(c => [c.id, c]));
  $('#noteList').innerHTML = notes.length ? notes.slice(0, 10).map(n => `
    <li><b>${esc(n.author)}</b> <span class="meta">${when(n.created_at)}${n.call_id && callById[n.call_id] ? ` · about the ${callById[n.call_id].kind === 'help' ? 'message' : 'check-in'} of ${when(callById[n.call_id].started_at)}` : ''}</span><br>${esc(n.text)}</li>`).join('')
    : `<li class="empty">No notes yet. Let the family know when you've spoken to ${esc(L)}.</li>`;
  const form = $('#noteForm');
  $('#noteText').placeholder = `For example: "I spoke to ${L} at 2 pm, all fine"`;
  $('#noteText').value = draft;
  setNoteTarget(draftFor);
  form.onsubmit = async ev => {
    ev.preventDefault();
    const text = $('#noteText').value.trim();
    if (!text) return $('#noteText').focus();
    const btn = form.querySelector('button[type=submit]'); btn.disabled = true;
    try {
      await api('/api/notes', { method: 'POST', body: { text, call_id: form.dataset.callId ? +form.dataset.callId : null } });
      $('#noteText').value = ''; setNoteTarget('');
      familyRefresh();
    } catch (ex) { toast(ex.message); btn.disabled = false; }
  };
  $('#noteClear').onclick = () => setNoteTarget('');

  app.querySelectorAll('[data-review]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    try { await api(`/api/calls/${b.dataset.id}/review`, { method: 'POST', body: { action: b.dataset.review } }); familyRefresh(); }
    catch (ex) { toast(ex.message); b.disabled = false; }
  });
  app.querySelectorAll('[data-note-for]').forEach(b => b.onclick = () => {
    setNoteTarget(b.dataset.noteFor);
    if (tab === 'home') openPage('family', 'notes'); $('#noteText').focus(); $('#noteForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  $('#openHistory').onclick = () => historyScreen(e);
  renderReminders(reminders, L, familyRefresh);
  notifyCard(L);
  renderContacts(e.contacts || [], L);

  $('#facts').innerHTML = [
    ['Name', e.name], ['Call', !e.accepted ? `${callDaysEn(e)} at ${time12(e.call_time)}, once ${L} signs in` : e.consent.calls ? `${callDaysEn(e)} at ${time12(e.call_time)}, ${e.phone_calls ? 'phone call and app' : 'in the app'}` : 'Paused'],
    ['Language', { hindi: 'Hindi', hinglish: 'Hinglish', english: 'English' }[e.language] || e.language], ['Phone', e.phone],
    ...(e.accepted ? [['Voice recordings', e.consent.record ? 'Allowed' : 'Off']] : []),
    ['Family linked', e.family.map(f => f.name).join(', ')],
  ].map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');
  $('#noAlerts').hidden = !!($('#helpCards').children.length || $('#trendCards').children.length || open.length);
  familyData(e);
  familySample(e);
  familyGlance(e, calls, reminders);
  patPeek(e.consent.share ? trends[0] : null);
  familyPatterns(e);
  if (tab === 'history') tab = 'home';
  tabs('family');
  if (y) scrollToY(y);
}

// Sample data: shown on the home tab while it is there, or while there is nothing to show yet. Always labelled.
async function familySample(e) {
  const { count } = await api('/api/sample').catch(() => ({ count: null }));
  if (count === null || store.role !== 'family' || !$('#sampleBar')) return;
  $('#sampleBar').hidden = !e.accepted || (!count && !!FAM?.calls.length);
  $('#sampleText').textContent = count ? 'These include made-up sample check-ins, not real ones.'
    : 'No check-ins yet. See how Saathi looks with a month of made-up ones.';
  app.querySelectorAll('[data-sample]').forEach(b => {
    b.hidden = !e.accepted;
    b.textContent = count ? '🧹 Remove sample data' : 'Show sample data';
    b.onclick = async () => {
      if (count && !confirm('Remove the made-up sample check-ins? Real check-ins stay.')) return;
      b.disabled = true;
      try {
        await api('/api/sample', { method: count ? 'DELETE' : 'POST' });
        toast(count ? 'Sample data removed' : 'Sample data added');
        await familyRefresh();
      } catch (ex) { toast(ex.message); }
      b.disabled = false;
    };
  });
}

let FAM = null;
async function familyRefresh() {
  const me = await api('/api/me').catch(() => null);
  if (me && store.role === 'family') familyHome(me.elder, me.name);
}

function setNoteTarget(callId) {
  const form = $('#noteForm'); if (!form) return;
  const c = callId && FAM?.calls.find(x => x.id === +callId);
  form.dataset.callId = c ? c.id : '';
  $('#noteAbout').hidden = !c;
  if (c) $('#noteAboutText').textContent = `About the ${c.kind === 'help' ? 'message' : 'check-in'} of ${isToday(c.started_at) ? 'today' : new Date(c.started_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${clock(c.started_at)}`;
}

function checkinBody(c, L) {
  const s = c.summary, [lvl, cls] = LEVEL[s.level] || LEVEL.unknown;
  const said = s.symptoms.filter(x => !x.startsWith('Since: '));
  const since = s.symptoms.find(x => x.startsWith('Since: '));
  return `
    <p><span class="badge ${cls}">${lvl}</span> <span class="meta">${clock(c.started_at)}${c.status === 'ended_early' ? ' · call ended early' : ''}</span></p>
    ${listenBtn(c, L)}
    <dl class="facts">
      <dt>Feeling</dt><dd>${said.length ? (c.has_voice ? 'Not feeling well <span class="meta">· in the recording</span>'
        : said.map(x => `“${esc(x)}”`).join('<br>') + (since ? `<br><span class="meta">${esc(since)}</span>` : '')) : s.feel === 'fine' ? 'Said they are fine' : 'Not clear'}</dd>
      <dt>Medicine</dt><dd>${MED[s.med]}</dd>
      <dt>Readings</dt><dd>${s.readings.length ? s.readings.map(r => fmtReading(r) + (r.out_of_range ? ' ⚠️' : '')).join(', ') + ' <span class="meta">(confirmed)</span>' : 'None given'}</dd>
    </dl>
    ${endNotes(s, c)}
    ${s.reasons.length ? `<p class="why"><b>Why:</b> ${plainReasons(c).map(esc).join(' · ')}</p>` : ''}
    ${c.has_voice && (said.length || endNotes(s)) ? fold(c, said.map(x => `<p>“${esc(x)}”</p>`).join('') + endNotes(s)) : ''}`;
}
// what the elder chose to tell the family at the end of the call ("Kuch aur kehna chahte hain?")
const endNotes = (s, c) => {
  const said = (s.notes || []).filter(n => n.startsWith('Said at the end: ')).map(n => n.slice(17));
  if (!said.length) return '';
  if (c?.has_voice) return `<p class="saidend"><b>Also said something at the end</b> <span class="meta">· in the recording</span></p>`;
  return `<p class="saidend"><b>Also said:</b> ${said.map(x => esc(x)).join('<br>')}</p>`;
};
// With a recording, the family hears the elder's own voice. The machine's text of it can have mistakes,
// so it is not written out: the reasons say what kind of thing was said, and the text stays folded away.
const plainReasons = c => !c.has_voice ? c.summary.reasons : [...new Set(c.summary.reasons.map(r =>
  r.startsWith('Said: ') ? 'Talked about how they feel (listen to the recording)' : r.startsWith('Sent a message: ') ? 'Left a voice message' : r))];
const fold = (c, html) => c.has_voice
  ? `<details class="heardtext"><summary>Read what Saathi heard (may have mistakes)</summary>${html}</details>` : html;

// ---------- family: history ----------
let famView = 'home';    // 'home' or 'history': live updates re-draw whichever is open
const HIST = { range: '30', start: null, end: null, kind: 'all', concerns: false };
const SERIES = { s: { name: 'Systolic', color: '#245B55' }, d: { name: 'Diastolic', color: '#5B5BB8' }, v: { name: 'Sugar', color: '#245B55' } };
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayName = iso => new Date(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const shortDay = d => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

function presetRange(n) {
  const end = new Date(), start = new Date(); start.setDate(end.getDate() - (n - 1));
  return [ymd(start), ymd(end)];
}

async function historyScreen(e) {
  famView = 'history';
  const L = e.family_label, y = $('.history') ? scrolledY() : 0;
  if (HIST.range !== 'custom') [HIST.start, HIST.end] = presetRange(+HIST.range);
  const q = new URLSearchParams({ start: HIST.start, end: HIST.end, kind: HIST.kind, concerns: HIST.concerns });
  let h;
  try { h = await api('/api/history?' + q); }
  catch (ex) { toast(ex.message); if (!$('.history')) return goHome(); h = null; }
  if (!h) return;
  show('t-history');
  tab = 'history'; tabs('family');
  $('#histBack').hidden = true;
  $('#histHi').textContent = `${L}'s check-ins`;
  $('#histBack').onclick = goHome;

  // filters: one row of chips each, current choice pressed
  const nothing = !h.calls.length && !h.points.length && HIST.kind === 'all' && !HIST.concerns;
  app.querySelectorAll('[data-range]').forEach(b => {
    b.setAttribute('aria-pressed', b.dataset.range === HIST.range);
    b.onclick = () => { HIST.range = b.dataset.range; historyScreen(e); };
  });
  app.querySelectorAll('[data-kind]').forEach(b => {
    b.setAttribute('aria-pressed', b.dataset.kind === HIST.kind);
    b.onclick = () => { HIST.kind = b.dataset.kind; historyScreen(e); };
  });
  const cb = $('[data-concerns]'); cb.setAttribute('aria-pressed', HIST.concerns);
  cb.onclick = () => { HIST.concerns = !HIST.concerns; historyScreen(e); };
  $('#customDates').hidden = HIST.range !== 'custom';
  const today = ymd(new Date());
  [['#dFrom', 'start'], ['#dTo', 'end']].forEach(([sel, k]) => {
    const i = $(sel); i.value = HIST[k]; i.max = today;
    i.onchange = () => {
      if (!i.value) return;
      const next = { ...HIST, [k]: i.value };
      if (next.start > next.end) return toast('The start date is after the end date');
      HIST[k] = i.value; historyScreen(e);
    };
  });

  // sharing off: only the messages the elder chose to send
  $('#histSharingOff').hidden = h.shared;
  $('#histSharingOffText').textContent = `${L} has turned off sharing. Charts and the doctor summary are hidden; you only see messages ${L} chose to send.`;
  ['#bpCard', '#sugarCard', '#doctorCard', '#histStats'].forEach(s => $(s).hidden = !h.shared);

  if (h.shared) {
    const range = `${shortDay(new Date(h.start))} to ${shortDay(new Date(h.end))}`;
    $('#histStats').textContent = `${range}. Charts and the summary cover every check-in in these dates; the filters change the timeline only.`;
    const bp = h.points.filter(p => p.type === 'bp'), sugar = h.points.filter(p => p.type === 'sugar');
    const Lm = h.limits;
    $('#bpLegend').innerHTML = ['s', 'd'].map(k => `<span><i style="background:${SERIES[k].color}"></i>${SERIES[k].name}</span>`).join('')
      + `<span><i class="dash"></i>Set limits</span>`;
    drawChart($('#bpChart'), h, bp, ['s', 'd'], [{ y: Lm.sys_hi, label: `${Lm.sys_hi}` }, { y: Lm.dia_hi, label: `${Lm.dia_hi}` }], 'BP');
    drawChart($('#sugarChart'), h, sugar, ['v'], [{ y: Lm.sugar_hi, label: `${Lm.sugar_hi}` }, { y: Lm.sugar_lo, label: `${Lm.sugar_lo}` }], 'Sugar');
    $('#bpTable').innerHTML = readingTable(bp, Lm, 'bp');
    $('#sugarTable').innerHTML = readingTable(sugar, Lm, 'sugar');
    $('#summaryView').innerHTML = summaryHtml(h.doctor_summary);
    $('#copySummary').onclick = () => copyText(h.doctor_summary);
    $('#excelReport').onclick = ev => excelReport(ev.currentTarget, h.start, h.end);
    const pv = $('#xlPreview');
    pv.ontoggle = () => { if (pv.open) excelPreview(h.start, h.end); };
    if (pv.open) excelPreview(h.start, h.end);
  }

  // timeline, newest day first
  const notesFor = id => h.notes.filter(n => n.call_id === id).map(n => `<p class="inote">📝 <b>${esc(n.author)}:</b> ${esc(n.text)}</p>`).join('');
  const days = [];
  for (const c of h.calls) {
    const d = new Date(c.started_at).toDateString();
    if (days.at(-1)?.d !== d) days.push({ d, iso: c.started_at, items: [] });
    days.at(-1).items.push(c);
  }
  $('#timeline').innerHTML = days.length ? days.map(g => `
    <div class="tday"><h3>${isToday(g.iso) ? 'Today' : dayName(g.iso)}</h3>
      ${g.items.map(c => `<div class="titem">${timelineItem(c, L)}${notesFor(c.id)}</div>`).join('')}
    </div>`).join('')
    : `<p class="empty">Nothing for these dates${HIST.kind !== 'all' || HIST.concerns ? ' and filters' : ''}.</p>`;
  const has = type => h.shared && h.points.some(p => p.type === type);
  $('#bpCard').hidden = !has('bp');
  $('#sugarCard').hidden = !has('sugar');
  $('#doctorCard').hidden = !h.shared || nothing;
  $('#timeline').closest('.card').hidden = !h.calls.length && HIST.kind === 'all' && !HIST.concerns;
  const waiting = !e.accepted;
  $('#histSharingOff').hidden = h.shared || waiting;
  $('#histStats').hidden = !h.shared || nothing;
  $('.history .filters').hidden = waiting;
  $('#histEmpty').hidden = !(waiting || nothing);
  $('#histEmptyTitle').textContent = waiting ? `Waiting for ${L} to sign in` : 'No check-ins in these dates';
  $('#histEmptyText').textContent = waiting ? `Check-ins, readings and the doctor summary appear here after ${L}'s first call.`
    : `They appear here after ${L}'s next call.`;
  paintTab('family');   // the rows follow what is on the page
  if (y) scrollToY(y);
}

function goHome() { famView = 'home'; familyRefresh(); }

// "13th Dec, 2026 (Sun)"
const longDay = d => {
  const n = d.getDate(), th = n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th';
  return `${n}${th} ${d.toLocaleDateString('en-IN', { month: 'short' })}, ${d.getFullYear()} (${d.toLocaleDateString('en-IN', { weekday: 'short' })})`;
};
const PLAY = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';

// Shown in red: a message, or a check-in that needs attention.
const isAlert = c => c.kind === 'help' || c.concern || c.summary.level === 'attention' || c.summary.level === 'urgent';

// One check-in or message on the picked day: the time (with the voice button beside it), then the details.
function dayEntry(c, L) {
  const s = c.summary;
  const voice = c.has_voice ? `<button type="button" class="vn" data-voice="${c.id}" aria-label="Listen to ${esc(L)}'s voice">${PLAY}</button>` : '';
  const badge = (label, cls) => `<span class="badge ${cls}">${label}</span>`;
  const rows = list => `<dl class="daylist">${list.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  let tag, body;
  if (c.kind === 'help') {
    tag = badge('💬 Message', 'warn');
    body = fold(c, `<p class="quote small">“${esc(s.help_msg)}”</p>`);
  } else if (c.status === 'ok') {
    tag = badge('👍 All fine', 'ok');
    body = `<p class="meta">Tapped "I'm OK today" instead of a call. No readings.</p>`;
  } else if (['declined', 'unanswered', 'missed'].includes(c.status)) {
    tag = badge('Not completed', 'unknown');
    body = `<p class="meta">${c.status === 'missed' ? esc(s.reasons[0]) : c.status === 'declined' ? 'Tapped "Not now"' : 'No answer during the call'}. Not a sign that something is wrong, or that all is fine.</p>`;
  } else {
    const [lvl, cls] = LEVEL[s.level] || LEVEL.unknown, said = s.symptoms.filter(x => !x.startsWith('Since: '));
    tag = badge(lvl, cls);
    body = rows([
      ['Feeling', said.length ? (c.has_voice ? 'Not feeling well' : said.map(x => `“${esc(x)}”`).join('<br>')) : s.feel === 'fine' ? 'Fine' : 'Not clear'],
      ['Medicine', s.med === 'missed' ? `<span class="bad">${MED[s.med]}</span>` : MED[s.med]],
      ...s.readings.map(r => [r.type === 'bp' ? 'BP' : 'Sugar', r.out_of_range ? `<span class="bad">${r.type === 'bp' ? `${r.s}/${r.d}` : r.v} ⚠️</span>` : r.type === 'bp' ? `${r.s}/${r.d}` : `${r.v}`]),
    ]) + endNotes(s, c);
  }
  const rev = c.review ? `<p class="reviewed">✔ ${c.review.action === 'contacted' ? `${esc(c.review.by)} contacted ${esc(L)}` : `Reviewed by ${esc(c.review.by)}`}</p>`
    : c.concern ? '<p class="meta open">Open: not reviewed yet</p>' : '';
  return `<article class="dayitem${isAlert(c) ? ' alert' : ''}"><header><div class="daytime"><b>${clock(c.started_at)}</b>${tag}</div>${voice}</header>${body}${rev}</article>`;
}

// "This week": one day at a time, today unless the family picks another from the week strip or the calendar.
let weekDay = null, weekFor = null;   // the picked day ("2026-12-14"), and whose it is
const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
async function weekCard(e, week) {
  const card = $('#weekCard'); if (!card) return;
  card.hidden = !e.accepted || !e.consent.share;
  if (card.hidden) return;
  if (weekFor !== store.token('family')) { weekFor = store.token('family'); weekDay = null; }
  const L = e.family_label, today = isoDay(new Date()), sel = weekDay || today, picked = new Date(sel + 'T12:00');
  const monday = new Date(picked); monday.setDate(picked.getDate() - (picked.getDay() + 6) % 7);
  const days = [...Array(7)].map((_, i) => { const d = new Date(monday); d.setDate(monday.getDate() + i); return d; });
  const word = (d, o) => d.toLocaleDateString('en-IN', o);
  const range = await api(`/api/history?start=${isoDay(days[0])}&end=${isoDay(days[6])}`).catch(() => null);
  if (store.role !== 'family' || !card.isConnected || (weekDay || today) !== sel) return;   // they have moved on
  const calls = range?.calls || [], on = iso => calls.filter(c => isoDay(new Date(c.started_at)) === iso);
  const mine = on(sel);
  card.innerHTML = `<h2>🗓️ This week <span class="meta">${word(days[0], { day: 'numeric', month: 'short' })} to ${word(days[6], { day: 'numeric', month: 'short' })}</span></h2>
    <label class="datepick"><span>Pick a date</span><input type="date" id="weekDate" max="${today}" value="${sel}"></label>
    <div class="daystrip">${days.map(d => { const iso = isoDay(d);
      return `<button type="button" data-day="${iso}" aria-pressed="${iso === sel}" class="${on(iso).length ? 'has' : ''}${on(iso).some(isAlert) ? ' alert' : ''}"${iso > today ? ' disabled' : ''}><small>${word(d, { weekday: 'narrow' })}</small><b>${d.getDate()}</b></button>`; }).join('')}</div>
    <h3 class="daytitle">${longDay(picked)}${sel === today ? '<span class="todaychip">Today</span>' : ''}</h3>
    <div class="dayitems">${!range ? '<p>Could not load this day. Try again.</p>' : mine.length ? mine.map(c => dayEntry(c, L)).join('')
      : `<p>${sel === today ? 'Nothing yet today.' : 'No check-in on this day.'}</p>`}</div>
    ${week && isoDay(days[0]) === week.start ? `<details class="weeksum"><summary>Compare with last week</summary>
      <ul class="weekrows">${week.rows.map(r => `<li class="${r.tone}"><span>${esc(r.label)}</span><b>${r.value.split(' · ').map(esc).join('<br>')}</b></li>`).join('')}</ul></details>` : ''}`;
  const pick = iso => { if (iso && iso <= today) { weekDay = iso === today ? null : iso; weekCard(e, week); } };
  card.querySelectorAll('[data-day]').forEach(b => b.onclick = () => pick(b.dataset.day));
  $('#weekDate').onchange = ev => pick(ev.target.value);
}

function timelineItem(c, L) {
  const s = c.summary, t = `<span class="meta">${clock(c.started_at)}</span>`;
  const rev = c.review ? `<p class="reviewed">✔ ${c.review.action === 'contacted' ? `${esc(c.review.by)} contacted ${esc(L)}` : `Reviewed by ${esc(c.review.by)}`}</p>`
    : c.concern ? `<p class="meta open">Open: not reviewed yet</p>` : '';
  if (c.kind === 'help') return `<p>💬 <b>Message</b> ${t}</p>${listenBtn(c, L)}${fold(c, `<p class="quote small">“${esc(s.help_msg)}”</p>`)}${rev}`;
  if (c.status === 'ok') return `<p><span class="badge ok">👍 All fine</span> ${t}</p><p class="meta">Tapped "I'm OK today" instead of a call. No readings.</p>`;
  if (['declined', 'unanswered', 'missed'].includes(c.status))
    return `<p><span class="badge unknown">Not completed</span> ${t}</p><p class="meta">${c.status === 'missed' ? esc(s.reasons[0]) : c.status === 'declined' ? 'Tapped "Not now"' : 'No answer during the call'}. Not a sign that something is wrong, or that all is fine.</p>${rev}`;
  const [lvl, cls] = LEVEL[s.level] || LEVEL.unknown;
  const said = s.symptoms.filter(x => !x.startsWith('Since: '));
  const bits = [
    said.length ? (c.has_voice ? 'Not feeling well' : said.map(x => `“${esc(x)}”`).join(', ')) : s.feel === 'fine' ? 'Feeling fine' : 'Feeling not clear',
    `Medicine ${MED[s.med].toLowerCase()}`,
    ...s.readings.map(r => fmtReading(r) + (r.out_of_range ? ' ⚠️' : '')),
  ];
  return `<p><span class="badge ${cls}">${lvl}</span> ${t}${c.status === 'ended_early' ? ' <span class="meta">· ended early</span>' : ''}</p><p>${bits.join(' · ')}</p>${endNotes(s, c)}${listenBtn(c, L)}${rev}`;
}

// The Excel report: the iPhone app opens its share sheet (Files, WhatsApp, email); a browser downloads it.
async function excelReport(btn, start, end) {
  if (navigator.userAgent.includes('SaathiApp') && !window.SaathiShare) return toast('Please update the Saathi app to get the report.');
  btn.disabled = true;
  try {
    const res = await fetch(`/api/report.xlsx?start=${start}&end=${end}`, { headers: { Authorization: 'Bearer ' + store.token('family') } });
    if (!res.ok) throw new Error();
    const blob = await res.blob(), name = `saathi-report-${start}-to-${end}.xlsx`;
    if (window.SaathiShare) {
      const r = new FileReader();
      r.onload = () => window.SaathiShare(name, r.result.split(',')[1]);
      r.readAsDataURL(blob);
    } else {
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }
  } catch { toast("Couldn't make the report. Please try again."); }
  btn.disabled = false;
}

// The report's sheets on screen, one tab each, so the family sees it before sending it.
async function excelPreview(start, end) {
  const tabsEl = $('#xlTabs'), box = $('#xlSheet');
  let r;
  try { r = await api(`/api/report?start=${start}&end=${end}`); }
  catch (ex) { return toast(ex.message); }
  const draw = n => {
    const s = r.sheets[n];
    tabsEl.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', i === n));
    // On a phone the date and weekday share one cell, so the important columns fit.
    const join = s.headings[1] === 'Day';
    const order = s.headings.map((_, i) => i).filter(i => !(join && i === 1));
    const t = s.headings.indexOf('Time');     // least needed at a glance: last
    if (t >= 0) order.push(...order.splice(order.indexOf(t), 1));
    const fit = cells => order.map(i => join && i === 0 ? `${cells[0]}${cells[1] ? '\n' + cells[1] : ''}` : cells[i]);
    const head = order.map(i => s.headings[i]);
    box.innerHTML = `<table class="${n ? '' : 'xlfacts'}">${n ? `<thead><tr>${head.map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead>` : ''}
      <tbody>${s.rows.map(row => `<tr class="${row.red ? 'out' : ''}">${fit(row.cells).map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    box.scrollLeft = box.scrollTop = 0;
  };
  tabsEl.innerHTML = r.sheets.map(s => `<button type="button" data-raw>${esc(s.name)}</button>`).join('');
  tabsEl.querySelectorAll('button').forEach((b, i) => b.onclick = () => draw(i));
  draw(0);
}

// The plain-text doctor summary, laid out for reading. Copying still sends the plain text.
function summaryHtml(text) {
  let out = '', list = [];
  const flush = () => { if (list.length) out += `<ul>${list.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`; list = []; };
  for (const line of text.split('\n')) {
    if (line.startsWith('- ')) { list.push(line.slice(2)); continue; }
    flush();
    const fact = line.match(/^(Check-ins completed|Medicine|Blood pressure|Sugar): (.*)$/);
    if (!line.trim()) continue;
    else if (line.startsWith('SAMPLE DATA')) out += `<p class="s-warn">${esc(line)}</p>`;
    else if (line.startsWith('Saathi summary for ')) out += `<p class="s-title">${esc(line)}</p>`;
    else if (fact) out += `<div class="s-fact"><small>${esc(fact[1])}</small><p>${esc(fact[2][0].toUpperCase() + fact[2].slice(1))}</p></div>`;
    else if (line.startsWith('  ')) out += `<p class="s-out">${esc(line.trim())}</p>`;
    else if (line.endsWith(':')) out += `<h4>${esc(line.slice(0, -1))}</h4>`;
    else out += `<p class="s-note">${esc(line)}</p>`;
  }
  flush();
  return out;
}

// The same readings as a list, newest first: date, value, and whether it is inside the set limits.
function readingTable(pts, limits, kind) {
  if (!pts.length) return '<p class="meta">No readings in these dates.</p>';
  const row = p => {
    const at = new Date(p.at), high = kind === 'bp' ? p.s > limits.sys_hi || p.d > limits.dia_hi : p.v > limits.sugar_hi;
    const flag = p.out_of_range ? (high ? 'High' : 'Low') : 'In range';
    return `<tr class="${p.out_of_range ? 'out' : ''}"><td><b>${at.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</b><small>${at.toLocaleDateString('en-IN', { weekday: 'short' })}</small></td>
      <td class="val">${kind === 'bp' ? `${p.s}/${p.d}` : p.v}</td><td><span class="flag">${flag}</span></td></tr>`;
  };
  return `<table class="readings"><thead><tr><th>Date</th><th>${kind === 'bp' ? 'BP' : 'Sugar'}</th><th>Status</th></tr></thead><tbody>${[...pts].reverse().map(row).join('')}</tbody></table>`;
}

// A small line chart: time on x (the chosen dates), one y-axis, dashed limit lines,
// 2px lines, 8px dots with a surface ring, a red ring + ⚠️ in the tooltip when outside the limits.
function drawChart(el, h, pts, keys, limits, title) {
  if (!pts.length) { el.innerHTML = `<p class="meta">No ${title === 'BP' ? 'BP' : 'sugar'} readings in these dates.</p>`; return; }
  const W = Math.max(el.clientWidth || 320, 260), H = 190, m = { t: 12, r: 72, b: 26, l: 36 };
  const t0 = new Date(h.start + 'T00:00').getTime(), t1 = new Date(h.end + 'T23:59').getTime();
  const vals = pts.flatMap(p => keys.map(k => p[k])).concat(limits.map(x => x.y));
  let lo = Math.min(...vals), hi = Math.max(...vals); const pad = (hi - lo) * 0.12 || 10; lo -= pad; hi += pad;
  const X = t => m.l + (t - t0) / (t1 - t0) * (W - m.l - m.r), Y = v => m.t + (hi - v) / (hi - lo) * (H - m.t - m.b);
  const step = [10, 20, 25, 50, 100].find(s => (hi - lo) / s <= 5) || 100;
  const grid = []; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) grid.push(v);
  const ticks = [t0, (t0 + t1) / 2, t1 - 60000];
  const line = k => pts.map((p, i) => `${i ? 'L' : 'M'}${X(new Date(p.at)).toFixed(1)},${Y(p[k]).toFixed(1)}`).join('');
  const last = pts.at(-1);
  // direct labels at the line ends, nudged apart if they would overlap
  const ends = keys.map(k => ({ k, y: Y(last[k]) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
  el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${title} readings over the chosen dates. A table view is below.">
    ${grid.map(v => `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}"/><text class="axis" x="${m.l - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
    ${limits.map(x => `<line class="limit" x1="${m.l}" x2="${W - m.r}" y1="${Y(x.y)}" y2="${Y(x.y)}"/><text class="axis" x="${m.l + 4}" y="${Y(x.y) - 4}">limit ${x.label}</text>`).join('')}
    ${ticks.map((t, i) => `<text class="axis" x="${X(t)}" y="${H - 6}" text-anchor="${['start', 'middle', 'end'][i]}">${shortDay(new Date(t))}</text>`).join('')}
    ${keys.map(k => `<path d="${line(k)}" fill="none" stroke="${SERIES[k].color}" stroke-width="2" stroke-linejoin="round"/>`).join('')}
    ${keys.map(k => pts.map(p => `<circle cx="${X(new Date(p.at))}" cy="${Y(p[k])}" r="4" fill="${SERIES[k].color}" stroke="${p.out_of_range ? 'var(--red)' : 'var(--card)'}" stroke-width="2"/>`).join('')).join('')}
    ${keys.length > 1 ? ends.map(({ k, y }) => `<text class="dlabel" x="${X(new Date(last.at)) + 8}" y="${y + 4}">${SERIES[k].name}</text>`).join('') : ''}
    <line class="cross" id="cross" y1="${m.t}" y2="${H - m.b}" visibility="hidden"/>
    <rect x="${m.l}" y="0" width="${W - m.l - m.r}" height="${H}" fill="transparent" class="hit"/>
  </svg><div class="tip" hidden></div>`;
  const svg = el.querySelector('svg'), tip = el.querySelector('.tip'), cross = svg.querySelector('#cross');
  const at = ev => {
    const x = ev.clientX - svg.getBoundingClientRect().left;
    const p = pts.reduce((a, b) => Math.abs(X(new Date(b.at)) - x) < Math.abs(X(new Date(a.at)) - x) ? b : a);
    const px = X(new Date(p.at));
    cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.setAttribute('visibility', 'visible');
    tip.innerHTML = `<b>${dayName(p.at)}</b><br>${keys.map(k => `<i style="background:${SERIES[k].color}"></i>${SERIES[k].name} ${p[k]}`).join('<br>')}${p.out_of_range ? '<br>⚠️ Outside the set limits' : ''}`;
    tip.hidden = false;
    tip.style.left = Math.min(Math.max(px - 70, 0), W - 150) + 'px';
  };
  svg.querySelector('.hit').onpointermove = at;
  svg.querySelector('.hit').onpointerdown = at;
  svg.querySelector('.hit').onpointerleave = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); };
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); }
  catch { // phones on plain http (another device on the Wi-Fi) have no clipboard API
    const t = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
    t.style.cssText = 'position:fixed;opacity:0';
    document.body.append(t); t.focus(); t.select(); t.setSelectionRange(0, text.length);
    const done = document.execCommand('copy'); t.remove();
    if (!done) return toast("Couldn't copy. Please try the Excel report.");
  }
  toast('Copied. Paste it into a message to the doctor.');
}
window.addEventListener('resize', () => { clearTimeout(window.rz); window.rz = setTimeout(() => famView === 'history' && FAM && historyScreen(FAM.e), 250); });

// ---------- the call (elder's phone) ----------
// The server decides every line (call_engine.py). This side only speaks, listens and shows text.
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let VOICE = null, VOICE_EN = null;
// Without an ElevenLabs key Saathi uses the browser's voice: the most natural one it has.
// Microsoft Edge has free neural voices ("Madhur Online (Natural)", Hindi) that sound close to a real person;
// they beat Google's, which beat the older system voices (Apple's Lekha). Saathi speaks as a man
// ("main sun raha hoon"), so the male voices (Madhur, Prabhat) come first.
function pickVoice() {
  const vs = speechSynthesis.getVoices();
  const rank = v => (/natural|neural/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 2 : 0) + (/madhur|prabhat/i.test(v.name) ? 1 : 0);
  const best = re => vs.filter(v => re.test(v.lang)).sort((a, b) => rank(b) - rank(a))[0] || null;
  VOICE = best(/^hi/i);
  VOICE_EN = best(/^en-IN/i) || best(/^en/i);
}
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }

const call = { id: null, kind: null, step: null, rec: null, silence: null, timer: null, t0: 0, srBlocked: false, sending: false, seq: 0, lang: 'hi-IN' };
const showText = line => en() ? (line.en || line.latin) : hi() ? line.deva : line.latin;

let speakId = 0;
const pace = () => localStorage.getItem('saathi.speed') === 'slow' ? 0.85 : 1;   // how fast Saathi talks
const player = new Audio();   // Saathi's own voice (ElevenLabs mp3s from the server), one part after another
function stopSpeaking() { speakId++; player.pause(); player.onended = player.onerror = null; if ('speechSynthesis' in window) speechSynthesis.cancel(); }

// Play the server's mp3 parts in order. Resolves true when all played, false if any failed (then the browser voice takes over).
function playParts(urls, id) {
  return new Promise(resolve => {
    urls.forEach(u => fetch(u).catch(() => null));   // start loading every part now: no gaps between them
    let i = 0;
    const next = () => {
      if (id !== speakId || i >= urls.length) return resolve(true);
      player.src = urls[i++];
      player.defaultPlaybackRate = player.playbackRate = pace();
      player.onended = next;
      player.onerror = () => resolve(false);
      player.play().catch(() => resolve(false));   // e.g. the browser blocks sound before the first tap
    };
    next();
  });
}

async function speak(line) {
  if (line.audio?.length) {
    stopSpeaking();
    const id = speakId;
    $('#callAvatar')?.classList.add('speaking');
    const ok = await playParts(line.audio, id);
    $('#callAvatar')?.classList.remove('speaking');
    if (ok || id !== speakId) return;
  }
  return speakBrowser(line);
}

function speakBrowser(line) {
  return new Promise(done => {
    if (!('speechSynthesis' in window) || !line.latin) return done();
    stopSpeaking();
    const id = speakId;
    // "नहीं" split as "न-हीं" so the voice says "na-heen", not a short "nai" (same as tts.py)
    const hindi = !!VOICE && !en(), text = en() ? (line.en || line.latin) : hindi ? line.deva.replace(/नहीं|नही(?!ं)/g, 'न-हीं') : line.latin;
    const parts = text.split(/(?<=[.?!।])\s+/).filter(Boolean); // one sentence at a time: Chrome cuts long speech
    let i = 0, finished = false;
    const end = () => { if (!finished) { finished = true; $('#callAvatar')?.classList.remove('speaking'); done(); } };
    const next = () => {
      if (i >= parts.length || id !== speakId) return end();
      const u = new SpeechSynthesisUtterance(parts[i++]);
      u.lang = hindi ? 'hi-IN' : 'en-IN'; u.voice = hindi ? VOICE : VOICE_EN; u.rate = 0.9 * pace();
      u.onend = u.onerror = next;
      speechSynthesis.speak(u);
    };
    $('#callAvatar')?.classList.add('speaking');
    next();
    setTimeout(end, 4000 + text.length * 120); // never let a stuck voice block the call
  });
}

function setMic(text, on) { const m = $('#mic'); if (m) { m.textContent = text; m.classList.toggle('on', !!on); } }

// ---------- the call loop ----------
// Strictly one turn at a time, like a polite phone call:
//   1. Saathi says its whole line (the mic is OFF, so Saathi can never hear itself),
//   2. the mic opens and listens until the elder has finished talking (a quiet moment),
//   3. the answer goes to the server, which decides the next line, and back to 1.
// To interrupt Saathi, the elder taps the mic button: Saathi stops and listens at once.
// Chrome's recognizer stops on its own after a few quiet seconds or a long sentence; it is restarted,
// and everything heard in this turn is kept together, so a long message is never cut into pieces.
const wordsOf = x => (x || '').toLowerCase().split(/[^a-z0-9ऀ-ॣ०-ॿ]+/).filter(Boolean); // "।" splits words
const LONG_STEPS = ['help', 'more', 'more_say', 'detail', 'since'];   // answers in their own words: wait a little longer
const longStep = () => LONG_STEPS.includes(call.step);
const quietMs = () => longStep() ? 2500 : 1300;   // this much quiet after speaking ends the answer
const NO_ANSWER_MS = 12000;                        // nothing said at all: "can you hear me?" (twice ends the call)
const MAX_ANSWER_MS = 90000;                       // one answer never runs longer than this

function stopListening() {
  clearTimeout(call.silence); clearTimeout(call.pause); clearTimeout(call.cap);
  call.listening = false; call.buf = '';
  if (call.rec) { const r = call.rec; call.rec = null; try { r.abort(); } catch { /* ignore */ } }
  dropTurnAudio();
  voiceRec.pause();
}

function listen(lang) {
  stopListening();
  if (!call.id) return;
  if (en()) lang = 'en-IN';   // English speakers: always Indian English recognition
  call.lang = lang; call.listening = true; call.buf = ''; call.started = false; call.restarts = 0;
  voiceRec.resume();
  startTurnAudio();
  call.silence = setTimeout(() => { stopListening(); call.sending = true; turn(api(`/api/calls/${call.id}/silence`, { method: 'POST' })); }, NO_ANSWER_MS);
  if (!SR || call.srBlocked) { setMic(t('micTypeBelow')); return; }
  setMic(t(voiceRec.on() ? 'micRecording' : 'micListening'), true);
  startRecognizer();
}

function startRecognizer() {
  const r = new SR(); call.rec = r; r.text = '';
  r.lang = call.lang; r.interimResults = true; r.continuous = true; r.maxAlternatives = 1;
  r.onresult = ev => {
    if (call.rec !== r || !call.listening) return;
    r.text = [...ev.results].map(x => x[0].transcript).join(' ').trim();
    const text = heardText();
    if (!text) return;
    if (!call.started) {   // the elder started talking: no "can you hear me?", and a cap on the answer's length
      call.started = true; clearTimeout(call.silence);
      call.cap = setTimeout(finishAnswer, MAX_ANSWER_MS);
    }
    $('#heard').textContent = text + ' …';
    clearTimeout(call.pause);
    const settled = ev.results[ev.results.length - 1].isFinal;
    call.pause = setTimeout(finishAnswer, settled ? quietMs() : quietMs() + 1200);
  };
  r.onerror = ev => {
    if (call.rec !== r) return;
    if (['not-allowed', 'service-not-allowed', 'network', 'audio-capture'].includes(ev.error)) {
      call.srBlocked = true;
      setMic(t(ev.error === 'network' ? 'micNoNet' : 'micBlocked'));
    }
  };
  r.onend = () => {
    if (call.rec !== r) return;
    call.rec = null;
    call.buf = `${call.buf} ${r.text}`.trim();   // keep what this piece heard
    // still this elder's turn: listen on (Chrome stops by itself), but never spin if the mic keeps failing
    if (call.listening && !call.srBlocked && ++call.restarts < 40) startRecognizer();
    else if (call.listening && !call.started && !call.srBlocked) setMic(t('micTapOrType'));
  };
  try { r.start(); } catch { setMic(t('micTapOrType')); }
}

const heardText = () => `${call.buf} ${call.rec?.text || ''}`.trim();

async function finishAnswer() {
  const text = heardText();
  if (!text || !call.listening) return;
  // after Saathi's line the room can still echo it for a moment: 4+ words that are ALL Saathi's own are that echo
  const said = new Set(wordsOf(`${call.lastLine?.latin} ${call.lastLine?.deva} ${call.lastLine?.en}`)), w = wordsOf(text);
  if (w.length >= 4 && w.every(x => said.has(x))) {
    call.buf = ''; if (call.rec) call.rec.text = '';
    try { call.rec?.abort(); } catch { /* restarts in onend */ }
    $('#heard').textContent = '';
    startTurnAudio();   // start this turn's recording again without the echo
    return;
  }
  const audio = takeTurnAudio();
  if (!audio) return send(text, true);
  // the speech-to-text service hears Hindi and Hinglish far better than the browser: use its text, the browser's if it fails
  call.sending = true; stopListening(); setMic(t('micThinking'));
  const id = call.id, better = await betterText(audio, id).catch(() => null);
  call.sending = false;
  if (id !== call.id) return;   // the call ended meanwhile
  send(better || text, true);
}

// ---------- better hearing: each spoken answer is also recorded and transcribed on the server ----------
// Only when the server has a speech-to-text service on (ME.stt: ElevenLabs Scribe or Wispr Flow, see stt.py). Numbers (BP, sugar) stay with the browser: it writes digits.
const NUMBER_STEPS = ['reading', 'confirm'];
function startTurnAudio() {
  dropTurnAudio();
  if (!ME?.stt || !callMic.stream || !window.MediaRecorder || NUMBER_STEPS.includes(call.step)) return;
  const r = new MediaRecorder(callMic.stream); r.chunks = [];
  r.ondataavailable = e => { if (e.data.size) r.chunks.push(e.data); };
  try { r.start(); call.turnRec = r; } catch { /* the browser's text will do */ }
}
function dropTurnAudio() {
  const r = call.turnRec; call.turnRec = null;
  try { r?.stop(); } catch { /* already stopped */ }
}
// the answer is finished: stop this turn's recording and keep it for speech-to-text (a promise of the audio, or null)
function takeTurnAudio() {
  const r = call.turnRec; call.turnRec = null;
  if (!r) return null;
  const audio = new Promise(done => { r.onstop = () => done(new Blob(r.chunks, { type: r.mimeType || 'audio/webm' })); });
  try { r.stop(); } catch { return null; }
  return audio;
}
async function betterText(audioPromise, id) {
  const wav = await toWav16k(await audioPromise);
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const res = await fetch(`/api/calls/${id}/hear?lang=${call.lang === 'en-IN' ? 'en' : 'hi'}`, {
      method: 'POST', body: wav, signal: ctl.signal,
      headers: { 'Content-Type': 'audio/wav', Authorization: 'Bearer ' + store.token('elder') },
    });
    return res.ok ? (await res.json()).text : null;
  } finally { clearTimeout(timer); }
}
// Speech-to-text gets 16 kHz mono 16-bit WAV (what Wispr needs; ElevenLabs takes it too); the browser records webm/opus. Decode, resample, write a WAV header.
async function toWav16k(blob) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const buf = await ctx.decodeAudioData(await blob.arrayBuffer()); ctx.close();
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(buf.duration * 16000)), 16000);
  const src = off.createBufferSource(); src.buffer = buf; src.connect(off.destination); src.start();
  const pcm = (await off.startRendering()).getChannelData(0);
  const v = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const str = (o, x) => [...x].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 16000, true);
  v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) { const x = Math.max(-1, Math.min(1, pcm[i])); v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true); }
  return new Blob([v], { type: 'audio/wav' });
}

async function send(text, spoken = false) {
  text = text.trim();
  if (!text || call.sending || !call.id) return;
  if (spoken) call.voiceUsed = true;
  call.sending = true; call.seq++; call.listening = false; stopListening(); stopSpeaking();
  $('#heard').textContent = text; setMic('…');
  await turn(api(`/api/calls/${call.id}/reply`, { method: 'POST', body: { text } }));
}

async function turn(promise) {
  let res;
  try { res = await promise; } catch (e) { call.sending = false; setMic(e.message); return; }
  call.sending = false;
  const seq = ++call.seq;   // tapping the mic, typing or ending the call moves seq on, and this turn stops
  call.id = res.id; call.step = res.step; call.lastLine = res.say;
  $('#asked').textContent = showText(res.say);
  $('#heard').textContent = '';
  setMic(t('micSpeaking'));
  await speak(res.say);                       // 1. Saathi's whole line, mic off
  if (seq !== call.seq) return;
  if (res.done) return callDone(res.summary, res.id);
  await new Promise(ok => setTimeout(ok, 350));   // let the last sound fade before the mic opens
  if (seq !== call.seq || !call.id) return;
  listen(res.listen);                         // 2. the elder's turn
}

async function startCall(kind) {
  clearTimeout(ring.timer);
  busy = true;
  show('t-call');
  call.t0 = Date.now(); call.srBlocked = false; call.sending = false;
  clearInterval(call.timer);
  call.timer = setInterval(() => { const s = Math.floor((Date.now() - call.t0) / 1000); const t = $('#timer'); if (t) t.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }, 1000);
  // the mic button: interrupt Saathi, or try the mic again
  $('#speak').onclick = () => { call.seq++; stopSpeaking(); call.srBlocked = false; listen(call.lang || 'hi-IN'); };
  $('#speak').hidden = !SR;
  $('#typeBtn').onclick = () => { $('.call').classList.toggle('typing'); if ($('.call.typing')) $('#typedText').focus(); };
  $('#typedText').oninput = () => { clearTimeout(call.silence); clearTimeout(call.pause); }; // typing is an answer in progress
  $('#typed').onsubmit = ev => { ev.preventDefault(); const v = $('#typedText').value; $('#typedText').value = ''; send(v); };
  $('#endCall').onclick = async () => {
    stopListening(); stopSpeaking(); call.seq++;
    const id = call.id;
    if (!id) { voiceRec.stop(false).then(() => callMic.close()); busy = false; return route(); }
    const res = await api(`/api/calls/${id}/end`, { method: 'POST' }).catch(() => null);
    callDone(res?.summary, id);
  };
  call.id = null; call.kind = kind; call.step = null; call.voiceUsed = false; call.lastLine = null;
  // one mic stream for the call: the family's recording and speech-to-text (only if either is on)
  if (ME?.consent?.record || ME?.stt) callMic.open().then(st => voiceRec.start(st));
  try { await turn(api('/api/calls', { method: 'POST', body: { kind } })); }
  catch (e) { toast(e.message); busy = false; route(); }
}

function callDone(s, callId) {
  stopListening(); clearInterval(call.timer); call.id = null;
  const keep = !!callId && call.voiceUsed && (s?.status === 'help' || (s?.kind === 'checkin' && ['answered', 'ended_early'].includes(s.status)));
  voiceRec.stop(keep).then(b => { callMic.close(); return b && uploadVoice(callId, b); })
    .then(ok => { if (ok && $('#doneText')) $('#doneText').textContent += t('dVoiceSent'); });
  show('t-done');
  const reading = r => r.type === 'bp' ? `BP ${r.s}/${r.d}` : `${t('sugar')} ${r.v}`;
  if (!s) { $('#doneTitle').textContent = t('dCallEnded'); $('#doneCard').hidden = true; }
  else if (s.kind === 'help') {
    const sent = s.status === 'help';
    $('#doneIcon').textContent = '💌';
    $('#doneTitle').textContent = t(sent ? 'dSent' : 'dNotSent');
    $('#doneText').textContent = t(sent ? 'dSentText' : 'dNotSentText');
    $('#doneCard').innerHTML = s.help_msg ? `<p class="k">${esc(t('youSaid'))}</p><p>“${esc(s.help_msg)}”</p>` : '';
    $('#doneCard').hidden = !s.help_msg;
  } else if (s.status === 'unanswered') {
    $('#doneIcon').textContent = '📵'; $('#doneTitle').textContent = t('dCallEnded');
    $('#doneText').textContent = t('dNoVoice'); $('#doneCard').hidden = true;
  } else {
    const early = s.status === 'ended_early';
    $('#doneTitle').textContent = t(early ? 'dCallEnded' : 'dCompleted');
    $('#doneText').textContent = early ? t('dEarly') : t('dDone', { first: ME.first_name });
    $('#doneCard').innerHTML = `<dl class="facts">
      <dt>${t('dMed')}</dt><dd>${t('med_' + s.med)}</dd>
      <dt>${t('dReadings')}</dt><dd>${s.readings.length ? s.readings.map(reading).join(', ') : t('dNone')}</dd>
      <dt>${t('dFamily')}</dt><dd>${t(ME.consent.share ? 'dShared' : 'dNotShared')}</dd></dl>`;
  }
  $('#home').onclick = () => { busy = false; route(); };
}

// The server rings at the call time and tries again (see tick_calls in main.py).
// A real launch phones the elder; here the elder's open Saathi screen rings.
function ring(td, local = false) {
  busy = true; guiding = false; ring.local = local;   // local: the keypad phone's green key asked for this call
  endSplash();   // a ringing call must not wait behind the opening screen
  show('t-ring');
  const n = td?.tries?.length || 1;
  $('#ringTry').textContent = n > 1 ? t('ringTry', { n, of: td.max_tries }) : '';
  navigator.vibrate?.([400, 200, 400, 200, 400]);
  clearTimeout(ring.timer);
  ring.timer = setTimeout(() => { if ($('#answer')) { busy = false; route(); } }, ((td?.ring_secs || 60) + 3) * 1000);
  $('#answer').onclick = () => { clearTimeout(ring.timer); startCall('checkin'); };
  $('#ringOk').onclick = () => imOk($('#ringOk'));
  $('#decline').onclick = async () => { clearTimeout(ring.timer); if (ring.local) { busy = false; return route(); } await api('/api/calls/declined', { method: 'POST' }).catch(() => null); busy = false; route(); };
}

// "I'm OK today": a check-in without a conversation. Stops today's rings; the family sees "all fine".
async function imOk(btn) {
  btn.disabled = true; clearTimeout(ring.timer);
  try { await api('/api/calls/ok', { method: 'POST' }); toast(t('imOkSent')); }
  catch (ex) { toast(ex.message); }
  busy = false; route();
}

// ---------- the elder's voice, for the family ----------
// With "Record my voice" on, the mic is recorded during the elder's turns only (paused while Saathi speaks),
// so the family hears the elder's own answers and messages. Kept only if something was spoken, not typed.
// The call's mic stream, opened once and shared by the family recording and speech-to-text. Plain http on a phone has none.
const callMic = {
  stream: null, gen: 0,
  async open() {
    this.close();
    const my = ++this.gen;
    if (!navigator.mediaDevices?.getUserMedia) return null;
    try {
      const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (my !== this.gen) { st.getTracks().forEach(x => x.stop()); return null; }   // the call already ended
      return (this.stream = st);
    } catch { return null; }
  },
  close() { this.gen++; this.stream?.getTracks().forEach(x => x.stop()); this.stream = null; },
};

const voiceRec = {
  r: null,
  on() { return !!this.r; },
  start(stream) {
    if (!ME?.consent?.record || this.r) return;
    if (window.SaathiRecorder) { this.r = 'app'; window.SaathiRecorder.start(); return; }   // the iPhone app records itself
    if (!stream || !window.MediaRecorder) return;
    const r = new MediaRecorder(stream); r.chunks = [];
    r.ondataavailable = e => { if (e.data.size) r.chunks.push(e.data); };
    this.r = r;
    r.start(1000);
    if (!call.listening) r.pause();
  },
  pause() { if (this.r?.state === 'recording') this.r.pause(); },
  resume() { if (this.r?.state === 'paused') this.r.resume(); },
  stop(keep) {
    const r = this.r; this.r = null;
    if (!r) return Promise.resolve(null);
    if (r === 'app') return window.SaathiRecorder.stop(keep);
    return new Promise(done => {
      r.onstop = () => done(keep ? new Blob(r.chunks, { type: r.mimeType || 'audio/webm' }) : null);
      try { r.stop(); } catch { done(null); }
    });
  },
};
async function uploadVoice(callId, b) {
  if (!b || b.size < 1000) return false; // nothing useful was recorded
  const res = await fetch(`/api/calls/${callId}/voice`, {
    method: 'POST', body: b,
    headers: { 'Content-Type': (b.type || 'audio/webm').split(';')[0], Authorization: 'Bearer ' + store.token('elder') },
  }).catch(() => null);
  return !!res?.ok;
}

// Family: "Listen" fetches the recording with this device's token, then plays it.
const listenBtn = (c, L) => c.has_voice ? `<button class="listen" data-voice="${c.id}">▶ Listen to ${esc(L)}'s voice</button>` : '';
document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-voice]'); if (!b) return;
  const small = b.classList.contains('vn');   // the round play button on "This week"
  b.disabled = true; if (!small) b.textContent = 'Loading…';
  try {
    const res = await fetch(`/api/calls/${b.dataset.voice}/voice`, { headers: { Authorization: 'Bearer ' + store.token(store.role) } });
    if (!res.ok) throw new Error();
    const a = document.createElement('audio');
    a.controls = true; a.className = 'voice'; a.src = URL.createObjectURL(await res.blob());
    if (small) { b.closest('header').after(a); b.hidden = true; } else b.replaceWith(a);
    a.play().catch(() => {});
  } catch {
    b.disabled = false;
    if (small) toast("Couldn't load the recording. Tap to try again");
    else b.textContent = "Couldn't load the recording. Tap to try again";
  }
});

// A recording stops as soon as it is no longer on screen (another tab or page, a redraw) or the app is left.
const playing = new Set();
const stopHidden = () => playing.forEach(a => { if (!a.isConnected || !a.getClientRects().length || document.hidden) { a.pause(); playing.delete(a); } });
document.addEventListener('play', ev => { if (ev.target.matches?.('audio.voice')) playing.add(ev.target); }, true);
document.addEventListener('visibilitychange', stopHidden);
new MutationObserver(() => playing.size && stopHidden()).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'open'] });

// ---------- install + phone notifications ----------
// The service worker (/sw.js) shows notifications the server sends, even when Saathi is closed.
// Needs a secure page: localhost or https (not http://<wifi-ip>).
const pushOK = () => 'serviceWorker' in navigator && 'PushManager' in window && window.isSecureContext;
const swReady = pushOK() ? navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).catch(() => null) : Promise.resolve(null);
navigator.serviceWorker?.addEventListener('message', ev => { if (ev.data?.type === 'refresh' && !busy) route(); });
let installEvent = null;
window.addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); installEvent = ev; $('#installBtn') && notifyCard(FAM?.e?.family_label); });
window.addEventListener('appinstalled', () => { installEvent = null; toast('Saathi is on your home screen 📲'); });

async function notifyCard(L) {
  const card = $('#notifyCard'); if (!card) return;
  if (navigator.userAgent.includes('SaathiApp')) return card.hidden = true;   // the iPhone app: no browser install or web push
  const elder = store.role === 'elder';
  if (!elder) card.hidden = false;
  const say = (k, en) => elder ? t(k) : en;
  $('#notifyTitle').textContent = say('notifyTitle', '🔔 Phone notifications');
  const text = $('#notifyText'), btn = $('#notifyBtn'), inst = $('#installBtn');
  // install button: Chrome/Android offers a prompt; iPhone needs Share → Add to Home Screen
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = /iPhone|iPad/.test(navigator.userAgent);
  inst.hidden = standalone || !(installEvent || ios);
  inst.textContent = say('install', '📲 Install Saathi');
  inst.onclick = async () => {
    if (installEvent) { installEvent.prompt(); await installEvent.userChoice.catch(() => null); installEvent = null; inst.hidden = true; }
    else toast(say('installIos', 'On iPhone: tap Share ⬆️, then "Add to Home Screen".'));
  };
  if (!pushOK()) {
    text.textContent = say('notifyNo', "This browser can't show Saathi notifications here. Open Saathi on localhost or an https address.");
    btn.hidden = true; if (elder) card.hidden = true; return;
  }
  const reg = await swReady;
  const sub = reg && await reg.pushManager.getSubscription();
  const on = !!sub && localStorage.getItem('saathi.push.' + store.role) === sub.endpoint;
  if (elder) card.hidden = on || Notification.permission === 'denied';
  if (Notification.permission === 'denied') {
    text.textContent = say('notifyBlocked', 'Notifications are blocked for this site. Allow them in the browser settings.'); btn.hidden = true; return;
  }
  text.textContent = on
    ? say('notifyIsOn', `✔ On. You'll get a notification when ${L} sends a message, when a check-in needs attention, and when Saathi can't reach ${L}.`)
    : say('notifyText', `Get a notification on this phone when ${L} sends a message, when a check-in needs attention, or when Saathi can't reach ${L}, even when the app is closed.`);
  btn.hidden = false;
  btn.className = on ? 'ghost' : 'primary';
  btn.textContent = on ? say('notifyOff', 'Turn off') : say('notifyOn', '🔔 Turn on');
  btn.onclick = async () => {
    btn.disabled = true;
    try {
      if (on) {
        for (const token of pushTokens()) await api('/api/push/unsubscribe', { method: 'POST', body: { endpoint: sub.endpoint }, token });
        localStorage.removeItem('saathi.push.' + store.role);
        const other = store.role === 'elder' ? 'family' : 'elder';
        if (localStorage.getItem('saathi.push.' + other) !== sub.endpoint) await sub.unsubscribe();
      } else {
        if (await Notification.requestPermission() !== 'granted') throw new Error(say('notifyBlocked', 'Notifications were not allowed.'));
        const { key } = await api('/api/push/key');
        const s = sub || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), ch => ch.charCodeAt(0)) });
        for (const token of pushTokens()) await api('/api/push/subscribe', { method: 'POST', body: s.toJSON(), token });
        localStorage.setItem('saathi.push.' + store.role, s.endpoint);
      }
    } catch (ex) { toast(ex.message); }
    btn.disabled = false;
    notifyCard(L);
  };
}

function pushTokens() { return store.role === 'family' ? famList().map(f => f.token) : [store.token('elder')]; }
async function pushForNewElder(token) {
  // notifications already on for this phone: add the new elder too
  const reg = pushOK() && localStorage.getItem('saathi.push.family') && await swReady;
  const sub = reg && await reg.pushManager.getSubscription();
  if (sub) await api('/api/push/subscribe', { method: 'POST', body: sub.toJSON(), token }).catch(() => null);
}


// ---------- live updates ----------
let live = null, liveRetry = null, others = [];
const wsURL = t => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?token=${encodeURIComponent(t)}`;
function openOthers() {
  // the other elders this family phone follows: just a toast and the badge in the switcher
  if (store.role !== 'family') return;
  const cur = store.token('family');
  for (const f of famList()) if (f.token !== cur) {
    const ws = new WebSocket(wsURL(f.token));
    ws.onmessage = m => {
      const ev = JSON.parse(m.data);
      if (ev.type === 'call_done' && ev.kind === 'help') toast(`🚨 ${f.label} sent a message. Tap ${f.label} at the top to see it.`);
      if (['call_done', 'reviewed', 'dose', 'voice'].includes(ev.type)) renderSwitch();
    };
    ws.ping = setInterval(() => ws.readyState === 1 && ws.send('ping'), 25000);
    others.push(ws);
  }
}
function openLive() {
  closeLive();
  openOthers();
  const role = store.role, token = store.token(role);
  if (!token) return;
  const ws = new WebSocket(wsURL(token));
  live = ws;
  ws.onmessage = async m => {
    const ev = JSON.parse(m.data);
    if (ev.type === 'removed') { if (role === 'elder') return elderGone(); toast('This account was removed'); return route(); }
    if (ev.type === 'data_deleted') toast(role === 'elder' ? t('deleted') : 'The history was deleted');
    if (ev.type === 'delete_refused' && role === 'family') toast(`${FAM?.e?.family_label || 'Your elder'} chose to keep the data`);
    if (ev.type === 'family_linked' && role === 'elder') toast(t('justLinked', { name: ev.name }));
    if (ev.type === 'elder_updated' && role === 'family') toast('Settings were updated');
    if (ev.type === 'reviewed' && role === 'family' && ev.by !== FAM?.myName) toast(`${ev.by} marked it ${ev.action}`);
    if (ev.type === 'note' && role === 'family' && ev.by !== FAM?.myName) toast(`📝 New note from ${ev.by}`);
    const L = FAM?.e?.family_label || '';
    if (ev.type === 'call_done' && role === 'family') toast(ev.kind === 'help' ? '🚨 New message' : ev.missed ? `📵 Saathi couldn't reach ${L} today` : 'New check-in');
    if (ev.type === 'dose' && role === 'family') toast(ev.status === 'taken' ? `💊 ${L} took ${ev.label}` : ev.status === 'missed' ? `💊 ${L} hasn't confirmed ${ev.label}` : `💊 ${L} snoozed ${ev.label}`);
    if (ev.type === 'voice' && role === 'family') toast(`🎙️ ${L}'s voice message is ready to play`);
    if (ev.type === 'contacts' && role === 'elder') toast(t('sosTitle'));
    if (ev.type === 'contacts' && role === 'family' && ev.by !== FAM?.myName) toast(`🆘 People nearby updated by ${ev.by}`);
    if (ev.type === 'reminders' && ev.by && ev.by !== FAM?.myName) toast(`💊 Reminders updated by ${ev.by}`);
    // the daily call wins over a medicine reminder: the reminder stays due and shows again after the call
    const canRing = () => !busy || $('#remTaken');
    if (role === 'elder' && ev.type === 'ring' && canRing()) { const me = await api('/api/me').catch(() => null); if (me && canRing()) { stopSpeaking(); ring(me.elder.today); } return; }
    if (role === 'elder' && ev.type === 'ring_end' && $('#answer')) { clearTimeout(ring.timer); busy = false; return route(); }
    if (role === 'elder' && !busy && ev.type === 'reminder') return reminderScreen(ev.id, ev.label);
    if (busy) return; // don't pull the elder out of a call
    if (guiding) return; // reading the guide: the home screen refreshes when it's done
    const me = await api('/api/me').catch(() => null);
    if (me && store.role === role) role === 'elder' ? elderHome(me.elder) : famView === 'history' ? (FAM.e = me.elder, historyScreen(me.elder)) : familyHome(me.elder, me.name);
  };
  ws.onclose = () => { if (live === ws) liveRetry = setTimeout(openLive, 3000); };
  ws.ping = setInterval(() => ws.readyState === 1 && ws.send('ping'), 25000);
}
function closeLive() {
  clearTimeout(liveRetry);
  others.forEach(ws => { clearInterval(ws.ping); ws.onclose = null; ws.close(); }); others = [];
  if (live) { const ws = live; live = null; clearInterval(ws.ping); ws.close(); }
}


// In the phone frame, scrolling anywhere on the page (the dark area too) or with the keyboard scrolls the phone.
(() => {
  const s = document.getElementById('screen');
  const framed = () => s && getComputedStyle(s).overflowY === 'auto';
  window.addEventListener('wheel', e => {
    if (framed() && !s.contains(e.target)) s.scrollBy(0, e.deltaY);
  }, { passive: true });
  const KEYS = { ArrowDown: 60, ArrowUp: -60, PageDown: .9, PageUp: -.9, ' ': .9, End: 1e6, Home: -1e6 };
  window.addEventListener('keydown', e => {
    if (!framed() || !(e.key in KEYS) || e.target.closest?.('input, textarea, select, button, [contenteditable], summary')) return;
    let d = KEYS[e.key]; if (Math.abs(d) < 1) d *= s.clientHeight;
    if (e.key === ' ' && e.shiftKey) d = -d;
    e.preventDefault(); s.scrollBy({ top: d, behavior: Math.abs(d) > 1e5 ? 'auto' : 'smooth' });
  });
})();

// ---------- keypad phone ----------
// Many elders have a keypad phone: no app, only Saathi's call. On a computer, the elder's side can be shown as one.
// The same call runs; the green key answers (and, in the call, lets the elder speak), the red key declines or ends.
// In the call, 1 answers "haan" and 2 "nahi", for elders who would rather press than speak.
const kp = () => document.body.classList.contains('kp');
const FRAMED = matchMedia('(min-width: 600px) and (min-height: 600px)');
FRAMED.addEventListener('change', () => { setDevice(); if (!busy) route(); });
function setDevice() {
  const elder = store.role === 'elder' && !!store.token('elder');
  const want = localStorage.getItem('saathi.device') === 'keypad' && FRAMED.matches;   // only in the computer's phone frame
  document.body.classList.toggle('kp', elder && want);
  $('#keys').hidden = !(elder && want);
  const sw = $('#devSwitch');
  sw.hidden = !elder;
  sw.querySelectorAll('[data-dev]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.dev === 'keypad') === want)));
}
$('#devSwitch').querySelectorAll('[data-dev]').forEach(b => b.onclick = () => {
  localStorage.setItem('saathi.device', b.dataset.dev);
  setDevice();
  if (!busy) route();   // a call or ring on screen keeps going: the same screen, in the other phone
});

function kpIdle(e) {
  show('t-kpidle');
  kpClock();
  $('#kpWhen').textContent = everyDay(e.call_days) ? t('kpWhen', { time: sayHHMM(e.call_time) })
    : t('kpWhenDays', { days: dayList(e.call_days), time: sayHHMM(e.call_time) });
}
function kpClock() {
  const c = $('#kpClock'); if (!c) return;
  const now = new Date();
  c.textContent = now.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();
  $('#kpDate').textContent = now.toLocaleDateString(hi() ? 'hi-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
}
setInterval(kpClock, 20000);

function kpKey(k) {
  if (!kp()) return;
  const click = sel => { const b = $(sel); if (b && !b.disabled) { b.click(); return true; } return false; };
  if ($('#home')) return click('#home');                                     // after the call: any key goes back
  if ((k === '1' || k === '2') && $('#endCall') && call.id) return send(t(k === '1' ? 'kpYes' : 'kpNo'));   // 1 = haan, 2 = nahi
  if (k === 'green') return click('#answer') || click('#speak') || ($('.kpidle') && ring(null, true));
  if (k === 'red') return click('#decline') || click('#endCall');
}
$('#keys').addEventListener('click', ev => {
  const b = ev.target.closest('[data-key]'); if (!b) return;
  b.classList.add('pressed'); setTimeout(() => b.classList.remove('pressed'), 150);
  kpKey(b.dataset.key);
});
// On the computer: Enter is the green key, Escape the red one
window.addEventListener('keydown', ev => {
  if (!kp() || ev.target.closest?.('input, textarea, select, button')) return;
  if (ev.key === 'Enter') { ev.preventDefault(); kpKey('green'); }
  else if (ev.key === 'Escape') { ev.preventDefault(); kpKey('red'); }
  else if (ev.key === '1' || ev.key === '2') kpKey(ev.key);
});

// Someone already signed in sees the opening screen too, over their own screen, each time the app opens.
let endSplash = () => {};
function splash() {
  const el = $('#t-welcome').content.querySelector('.hero').cloneNode(true);
  el.id = 'splash';
  el.querySelector('button').removeAttribute('id');
  document.body.appendChild(el);
  document.body.classList.add('splashing');
  applyT(el);
  endSplash = () => {
    clearTimeout(heroTimer); heroWait = () => {}; endSplash = () => {};
    el.remove(); document.body.classList.remove('splashing');
  };
  el.querySelector('button').onclick = () => endSplash();
  heroWait = () => { clearTimeout(heroTimer); heroTimer = setTimeout(() => endSplash(), HERO_MS); };
  heroWait();
}

if (store.role && store.token(store.role)) splash();
route();

// Back in the app (for example from the call notification): show what is due now, such as a ringing call
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || store.role !== 'elder' || !live || busy || guiding) return;
  const me = await api('/api/me').catch(() => null);
  if (me && !busy && store.role === 'elder') elderHome(me.elder);
});

// ---------- swiping between pages ----------
// Swipe right to go back, left to go on. Only on the family's side: an elder's finger can slip, and a page that moves
// without a tap is confusing. A swipe only presses a button already on the screen, and never one that starts a call,
// gives consent or creates an account.
const SWIPE_SCREENS = ['t-welcome', 't-elderlogin', 't-start', 't-setup', 't-link', 't-onboard', 't-guide', 't-elder', 't-family', 't-history'];
const onScreen = sel => [...document.querySelectorAll(sel)].find(el => el.getClientRects().length);
const BACK_BUTTONS = '.pagenav .back, #gBack, #obBack, #obArrow, #back, #whoBack, #startBack, #linkBack, #app [data-switch].link';

// forward = true for a swipe to the left. Returns true when it moved.
function swipePage(forward) {
  if (store.role !== 'family') return false;
  if (!SHEET.hidden || !$('#langMenu').hidden || $('#videoBox')) return false;
  const press = el => { el.click(); return true; };
  const opening = onScreen('#splash button, #getStarted');
  if (opening) return forward && press(opening);
  if (!SWIPE_SCREENS.includes(document.body.dataset.screen)) return false;
  // the last setup step's button creates the account, so that one has to be tapped
  const onward = forward && onScreen(onScreen('#setup fieldset[data-step="3"]') ? '#gNext, #obNext' : '#gNext, #obNext, #next');
  if (onward) return press(onward);
  const back = !forward && onScreen(BACK_BUTTONS);
  if (back) return press(back);
  if (onScreen('.pagenav .back')) return false;   // inside one part of a tab: only back
  const tabButtons = [...document.querySelectorAll('.tabs button')];
  const next = tabButtons[tabButtons.findIndex(b => b.hasAttribute('aria-current')) + (forward ? 1 : -1)];
  return next && tabButtons.some(b => b.hasAttribute('aria-current')) ? press(next) : false;
}

// things that are themselves dragged sideways
const dragsSideways = el => {
  // a text box only while they are typing in it: an empty box is a large thing to start a swipe on
  if (el.closest('input[type=range], select, video[controls], .sheetback, .chart') || (el === document.activeElement && el.matches('input, textarea'))) return true;
  for (; el && el !== document.body; el = el.parentElement) {
    if (el.scrollWidth > el.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
  }
  return false;
};
let swipeFrom = null;
document.addEventListener('touchstart', ev => {
  const p = ev.touches[0];
  swipeFrom = ev.touches.length === 1 && !dragsSideways(ev.target) ? { x: p.clientX, y: p.clientY, at: Date.now() } : null;
}, { passive: true });
document.addEventListener('touchend', ev => {
  const from = swipeFrom; swipeFrom = null;
  if (!from) return;
  const p = ev.changedTouches[0], dx = p.clientX - from.x, dy = p.clientY - from.y;
  if (Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy) || Date.now() - from.at > 800) return;   // a scroll or a tap
  const forward = dx < 0;
  if (!swipePage(forward)) return;
  setTimeout(() => {   // the new page slides in from the side it came from
    const page = app.querySelector('.screen'); if (!page) return;
    const cls = forward ? 'slide-next' : 'slide-back';
    page.classList.remove('slide-next', 'slide-back'); void page.offsetWidth;
    page.classList.add(cls);
    page.addEventListener('animationend', () => page.classList.remove(cls), { once: true });
  }, 30);
}, { passive: true });
