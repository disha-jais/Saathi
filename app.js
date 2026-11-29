'use strict';
// Saathi prototype: simulated call, browser speech only, no keys, no backend.
const KEY = 'saathi-demo-v1';
const $ = id => document.getElementById(id);
const LIMITS = { sysHi: 160, diaHi: 100, sysLo: 90, diaLo: 60, sugarHi: 250, sugarLo: 70 }; // illustrative, not medical advice
const URGENT = ['chest', 'seene', 'seena', 'sine', 'saans', 'breath', 'behosh', 'gir gaya', 'सीने', 'सांस', 'बेहोश'];
const ATTN = ['chakkar', 'dard', 'kamzori', 'ulti', 'bukhar', 'dizzy', 'pain', 'weak', 'चक्कर', 'दर्द', 'कमज़ोरी', 'बुखार'];
const YES = ['haan', 'han', 'ha', 'yes', 'li', 'le', 'sahi', 'theek', 'हाँ', 'हां', 'ली', 'सही', 'ठीक'];
const NO = ['nahi', 'nahin', 'no', 'bhool', 'nai', 'नहीं', 'भूल'];
let LANG = 'hi-IN';
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

let S = load() || { consent: { calls: false, share: false }, records: [], alert: null };
let call = null, rec = null, silenceTimer = null;
S.prefs = S.prefs || { size: 'normal', slow: false };

function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage unavailable: demo still works */ } }
const words = t => t.toLowerCase().split(/[^a-z0-9\u0900-\u097f]+/).filter(Boolean);
const yes = t => /\b(haan|han|haa|yes|yeah|ok|okay|sahi|theek|thik|ji|le li|li hai|liya|le liya)\b/.test(t) || /हाँ|हां|हा |ले ली|ली है|लिया|सही|ठीक|जी/.test(t);
const no = t => /\b(nahi|nahin|nai|no|nope|bhool)\b/.test(t) || /नहीं|नही|नहि|भूल/.test(t);
const hasAny = (t, list) => list.some(k => t.includes(k));
const hasWord = (t, list) => words(t).some(w => list.includes(w));
const clock = ts => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

// ---------- parsing ----------
function parseReading(t) {
  t = t.replace(/[०-९]/g, d => '०१२३४५६७८९'.indexOf(d));
  const nums = (t.match(/\d{2,3}/g) || []).map(Number);
  if (/sugar|शुगर|glucose/i.test(t) && nums.length) {
    const v = nums[0];
    return v >= 20 && v <= 600 ? { type: 'sugar', v } : { type: 'invalid' };
  }
  if (nums.length >= 2) {
    const [s, d] = nums;
    return s >= 60 && s <= 300 && d >= 30 && d <= 200 && s > d ? { type: 'bp', s, d } : { type: 'invalid' };
  }
  return null;
}
const fmt = r => r.type === 'bp' ? `${r.s} over ${r.d}` : `sugar ${r.v} mg/dL`;
function outOfRange(r) {
  if (r.type === 'bp') return r.s > LIMITS.sysHi || r.d > LIMITS.diaHi || r.s < LIMITS.sysLo || r.d < LIMITS.diaLo;
  return r.v > LIMITS.sugarHi || r.v < LIMITS.sugarLo;
}

// ---------- speech ----------
let VOICE = null;
function pickVoice() {
  if (!('speechSynthesis' in window)) return;
  const vs = speechSynthesis.getVoices().filter(v => /^hi/i.test(v.lang));
  VOICE = vs.find(v => /swara|lekha|kalpana|neerja|google/i.test(v.name)) || vs[0] || null;
}
if ('speechSynthesis' in window) { speechSynthesis.onvoiceschanged = pickVoice; pickVoice(); }
const DEVA = {
  'Namaste Sharma ji!': 'नमस्ते शर्मा जी!', 'Main hoon Saathi.': 'मैं हूँ साथी।',
  'Aaj aapka din kaisa raha?': 'आज आपका दिन कैसा रहा?', 'Aapne dawai li?': 'आपने दवाई ली?',
  'Tabiyat kaisi hai?': 'तबीयत कैसी है?', 'Maaf kijiye, phir se boliye.': 'माफ़ कीजिए, फिर से बोलिए।',
  'Mujhe samajh nahi aaya.': 'मुझे समझ नहीं आया।', 'Ghar walon ko bata diya jayega.': 'घर वालों को बता दिया जाएगा।',
  'Sharma ji, aap sun pa rahe hain?': 'शर्मा जी, आप सुन पा रहे हैं?', 'Ye doctor se poochhna theek rahega.': 'ये डॉक्टर से पूछना ठीक रहेगा।',
  'Ab batayiye.': 'अब बताइए।', 'Kal phir baat karenge.': 'कल फिर बात करेंगे।', 'Apna khayal rakhiye.': 'अपना ख़याल रखिए।',
  'Theek hai, aap jab chahein baat kar sakte hain.': 'ठीक है, आप जब चाहें बात कर सकते हैं।',
  'Ye number theek nahi lag raha.': 'ये नंबर ठीक नहीं लग रहा।', 'Phir se boliye.': 'फिर से बोलिए।',
  'Theek hai, sahi reading phir se bataiye.': 'ठीक है, सही रीडिंग फिर से बताइए।', 'Sahi hai?': 'सही है?',
  'Please turant doctor ko dikhaiye, zaroorat ho to 112 par call kijiye.': 'कृपया तुरंत डॉक्टर को दिखाइए, ज़रूरत हो तो 112 पर कॉल कीजिए।',
  'Aaj BP ya sugar check kiya?': 'आज बी पी या शुगर चेक किया?', 'Reading bataiye, jaise 150 over 95, ya nahi boliye.': 'रीडिंग बताइए, जैसे 150 ओवर 95, या नहीं बोलिए।'
};
function toDeva(p) {
  const m = p.match(/^Maine (.+) suna\.$/);
  if (m) return 'मैंने ' + m[1].replace(/over/g, 'ओवर').replace(/sugar/g, 'शुगर').replace(/mg\/dL/g, 'एम जी') + ' सुना।';
  return DEVA[p] || p; // Devanagari is read far more naturally by Hindi voices
}
function speak(text) {
  addMsg('s', text); setMic('Saathi is speaking...', false);
  return new Promise(res => {
    if (!('speechSynthesis' in window)) return res();
    const av = $('avatar');
    const done = () => { av.classList.remove('speaking'); $('wave').classList.remove('speaking'); res(); };
    try {
      speechSynthesis.cancel(); av.classList.add('speaking'); $('wave').classList.add('speaking');
      const parts = text.split(/(?<=[.?!])\s+/).map(toDeva);
      setTimeout(done, Math.min(15000, 2500 + text.length * 70)); // never block the demo
      parts.forEach((p, i) => {
        const u = new SpeechSynthesisUtterance(p);
        u.lang = 'hi-IN'; u.rate = (S.prefs && S.prefs.slow) ? 0.72 : 0.88; u.pitch = 1.05;
        if (VOICE) u.voice = VOICE;
        if (i === parts.length - 1) { u.onend = done; u.onerror = done; }
        speechSynthesis.speak(u);
      });
    } catch (e) { done(); }
  });
}
function listen() {
  if (!call) return;
  call.waiting = true;
  clearTimeout(silenceTimer); silenceTimer = setTimeout(onSilence, 8000);
  if (!SR) return setMic('Speech recognition is not supported here. Please type below.', false);
  startRec();
}
function startRec() {
  if (!call || !call.waiting || call.blocked) return;
  try { rec && rec.abort(); } catch (e) { /* ignore */ }
  const me = rec = new SR();
  me.lang = (call && (call.step === 'reading' || call.step === 'confirm')) ? 'en-IN' : LANG; me.interimResults = true; me.maxAlternatives = 1;
  me.onresult = e => {
    if (!call) return;
    const r = e.results[e.results.length - 1], t = r[0].transcript;
    $('said').textContent = t + (r.isFinal ? '' : ' ...');
    if (r.isFinal) { call.waiting = false; clearTimeout(silenceTimer); handle(t); }
  };
  me.onerror = e => {
    if (!call) return;
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { call.blocked = true; setMic('Microphone blocked. Allow it in the browser, or type below.', false); }
    if (e.error === 'language-not-supported' && LANG !== 'en-IN') { LANG = 'en-IN'; setMic('Hindi not supported here, using English. Speak again.', true); }
    else if (!['no-speech', 'aborted', 'not-allowed', 'service-not-allowed', 'network'].includes(e.error)) setMic('Microphone problem: ' + e.error + '. Tap to speak, or type below.', false);
    if (e.error === 'network') { call.blocked = true; setMic('Chrome speech needs internet. Please type below.', false); }
  };
  me.onend = () => { // Chrome ends recognition after a few quiet seconds, so restart while we wait for a reply
    if (me !== rec) return;
    if (call && call.waiting && !call.blocked) setTimeout(startRec, 250); else if (!call || !call.blocked) setMic('Waiting', false);
  };
  try { me.start(); setMic('Listening... speak now', true); } catch (e) { setMic('Could not start the microphone. Tap to speak, or type below.', false); }
}
function stopListening() {
  clearTimeout(silenceTimer);
  if (call) call.waiting = false;
  const old = rec; rec = null;
  try { old && old.abort(); } catch (e) { /* ignore */ }
  setMic('Listening is off', false);
}
function setMic(msg, on) { $('mic').textContent = msg; $('mic').classList.toggle('on', on); $('wave').classList.toggle('listening', on); }
function addMsg(who, text) { $(who === 's' ? 'asked' : 'said').textContent = text; }

async function ask(text) { stopListening(); await speak(text); listen(); }
function onSilence() {
  if (!call) return;
  call.silence++;
  if (call.silence >= 2) return finish('Unanswered (no response)', true);
  ask('Sharma ji, aap sun pa rahe hain?');
}
$('speakBtn').onclick = () => { if (!call) return; call.blocked = false; call.waiting = true; try { speechSynthesis.cancel(); } catch (e) { /* ignore */ } listen(); };

// ---------- call flow ----------
function startCall() {
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) navigator.mediaDevices.getUserMedia({ audio: true }).then(st => st.getTracks().forEach(t => t.stop())).catch(() => setMic('Microphone blocked. Allow it in the browser, or type below.', false));
  call = { step: 'med', med: null, symptoms: [], readings: [], pending: null, level: 'routine', silence: 0, fails: 0, flagged: false, notes: [] };
  $('asked').textContent = ''; $('said').textContent = ''; show('incall');
  ask('Namaste Sharma ji! Main hoon Saathi. Aaj aapka din kaisa raha? Aapne dawai li?');
}
function fail() {
  call.fails++;
  if (call.fails >= 2) {
    call.flagged = true; call.notes.push('Saathi could not understand twice; family informed');
    return speak('Mujhe samajh nahi aaya. Ghar walon ko bata diya jayega.').then(() => finish('Answered', false));
  }
  ask('Maaf kijiye, phir se boliye.');
}
function handle(raw) {
  if (!call) return;
  clearTimeout(silenceTimer); stopListening(); call.silence = 0;
  const t = raw.toLowerCase();
  addMsg('u', raw);
  if (/doctor|dose|kitni goli|do goli|extra|zyada/.test(t) && call.step !== 'confirm') {
    call.notes.push('Elder asked a medicine question');
    return ask('Ye doctor se poochhna theek rahega. Ghar walon ko bata diya jayega. Ab batayiye.');
  }
  if (call.step === 'med') {
    if (no(t)) call.med = 'missed (self-reported)';
    else if (yes(t)) call.med = 'taken (self-reported)';
    else return fail();
    call.fails = 0; call.step = 'feel';
    return ask('Tabiyat kaisi hai?');
  }
  if (call.step === 'feel') {
    if (hasAny(t, URGENT)) { call.symptoms.push(raw); call.level = 'urgent'; }
    else if (hasAny(t, ATTN)) { call.symptoms.push(raw); if (call.level !== 'urgent') call.level = 'attention'; }
    else call.symptoms.push('No concern reported');
    call.fails = 0; call.step = 'reading';
    const pre = call.level === 'urgent' ? 'Please turant doctor ko dikhaiye, zaroorat ho to 112 par call kijiye. ' : '';
    return ask(pre + 'Aaj BP ya sugar check kiya? Reading bataiye, jaise 150 over 95, ya nahi boliye.');
  }
  if (call.step === 'reading') {
    const r = parseReading(t);
    if (!r && (no(t))) return finish('Answered', false);
    if (!r) return fail();
    if (r.type === 'invalid') return ask('Ye number theek nahi lag raha. Phir se boliye.');
    call.pending = r; call.step = 'confirm'; call.fails = 0;
    renderDash();
    return ask(`Maine ${fmt(r)} suna. Sahi hai?`);
  }
  if (call.step === 'confirm') {
    const r = parseReading(t);
    if (r && r.type === 'invalid') return ask('Ye number theek nahi lag raha. Phir se boliye.');
    if (r) { call.pending = r; return ask(`Maine ${fmt(r)} suna. Sahi hai?`); }
    if (no(t)) return ask('Theek hai, sahi reading phir se bataiye.');
    if (yes(t)) {
      call.readings.push(call.pending); // saved as confirmed only now
      if (outOfRange(call.pending) && call.level === 'routine') call.level = 'attention';
      call.pending = null;
      return finish('Answered', false);
    }
    return fail();
  }
}
async function finish(status, silent) {
  if (!call) return;
  const c = call; call = null; stopListening();
  if (!silent && status === 'Answered') await speak('Kal phir baat karenge. Apna khayal rakhiye.');
  if (c.med === 'missed (self-reported)' && c.level === 'routine') c.level = 'attention';
  record({ ts: Date.now(), status, level: status === 'Answered' ? c.level : 'none', med: c.med || 'not reported',
    symptoms: c.symptoms, readings: c.readings, awaiting: c.pending, flagged: c.flagged, notes: c.notes });
  show('idle');
}
function record(r) {
  S.records.unshift(r); S.records = S.records.slice(0, 30);
  if (r.level === 'urgent') S.alert = { ts: r.ts, claimedBy: null, claimedAt: null, resolvedBy: null, resolvedAt: null, deadline: r.ts + 120000 };
  save(); renderDash();
}

// ---------- dashboard ----------
const ICON = { routine: '✓', attention: '▲', urgent: '!', none: '○' };
const LABEL = { routine: 'Routine', attention: 'Attention', urgent: 'Urgent', none: 'Not completed (not an emergency)' };
function badge(l) { return `<span class="badge ${l}"><span aria-hidden="true">${ICON[l]}</span>${LABEL[l]}</span>`; }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const when = ts => new Date(ts).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
function chart(b) {
  if (b.length < 2) return '';
  const W = 300, H = 90, x = i => 10 + i * (W - 20) / (b.length - 1), y = v => H - 8 - (v - 40) * (H - 16) / 160;
  const line = k => b.map((p, i) => `${x(i)},${y(p.q[k])}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Confirmed blood pressure readings over time" class="chart"><polyline points="${line('s')}" fill="none" stroke="#193b36" stroke-width="2"/><polyline points="${line('d')}" fill="none" stroke="#25bfa9" stroke-width="2"/></svg><p class="note">Dark line: upper number. Teal line: lower number. mmHg. Confirmed readings only.</p>`;
}
function extras() {
  const wk = S.records.filter(x => Date.now() - x.ts < 7 * 864e5);
  const done = wk.filter(x => x.status === 'Answered').length, dec = wk.filter(x => /declined/.test(x.status)).length;
  const last = S.records.find(x => x.status === 'Answered');
  const pts = []; S.records.slice().reverse().forEach(x => x.readings.forEach(q => pts.push({ ts: x.ts, q })));
  const bp = pts.filter(p => p.q.type === 'bp').slice(-8);
  const al = S.alert, open = al && !al.resolvedAt;
  let h = `<h3>This week</h3><p class="card2">${wk.length} check-in attempts: ${done} completed · ${dec} declined · ${wk.length - done - dec} not completed</p>`;
  h += `<h3>Last completed check-in</h3><p class="card2">${last ? when(last.ts) : 'None yet'}</p>`;
  h += `<h3>Family coordination</h3><p class="card2">Priya (daughter) and Rohit (son): ${open ? (al.claimedBy ? al.claimedBy + ' is responding since ' + clock(al.claimedAt) : 'waiting for someone to respond') : 'no active alert'}</p>`;
  h += '<h3>Confirmed readings</h3>' + (pts.length ? chart(bp) + '<ul>' + pts.slice(-6).reverse().map(p => `<li>${when(p.ts)}: ${esc(fmt(p.q))}${p.q.type === 'bp' ? ' mmHg' : ''}</li>`).join('') + '</ul>' : '<p class="note">No confirmed readings yet. Unconfirmed readings are never shown here.</p>');
  return h;
}
function renderDash() {
  const r = S.records[0], box = $('dash');
  if (!r) { box.innerHTML = '<div class="status none"><p class="note">No check-in yet. Switch to Elder view and start today\'s call.</p></div>'; $('history').innerHTML = ''; return; }
  const ok = r.status === 'Answered';
  let h = `<div class="status ${r.level}"><div class="k">Today's check-in</div><div class="big">${ok ? 'Completed' : 'Not completed'}</div>
    <div class="note">${clock(r.ts)} · Simulated call · ${esc(r.status)}</div><p>${badge(r.level)}</p>`;
  h += ok ? (r.flagged ? '<p>Saathi could not understand some answers. Please call him.</p>' : '')
          : '<p>The check-in was not completed. This is not automatically an emergency, and an unanswered call cannot tell Saathi whether Sharma ji is safe.</p>';
  h += '</div>';
  if (!S.consent.share && r.level !== 'urgent') {
    h += '<p class="card2">Sharma ji has not agreed to share call details. Sharing is off.</p>';
  } else {
    const med = r.med === 'not reported' ? 'Not collected' : r.med;
    const sym = r.symptoms.length ? r.symptoms.map(esc).join('; ') : 'Not collected';
    const rd = r.readings.length ? r.readings.map(fmt).join(', ') : (ok ? 'No readings confirmed' : 'Not collected');
    h += `<div class="grid3"><div class="card2"><div class="k">Medicine (self-reported)</div>${esc(med)}</div>
      <div class="card2"><div class="k">Symptoms</div>${sym}</div>
      <div class="card2"><div class="k">Confirmed readings</div>${esc(rd)}</div>
      ${(call && call.pending) ? `<div class="card2"><div class="k">Awaiting confirmation</div>${esc(fmt(call.pending))}</div>` : ''}</div>`;
    if (ok && r.med !== 'not reported') h += `<p><strong>Summary:</strong> Papa ne call par baat ki. Goli lene ki jaankari (self-reported): ${esc(med)}. ${r.level === 'routine' ? (r.symptoms.length ? 'Koi dikkat report nahi ki.' : '') : 'Dhyan dene wali baat report hui.'}</p>`;
  }
  if (S.alert && (r.level === 'urgent' || !S.alert.resolvedAt)) h += alertHtml();
  if (S.consent.share) h += extras();
  box.innerHTML = h;
  $('history').innerHTML = S.records.map(x => `<li>${clock(x.ts)} · ${esc(x.status)} · ${LABEL[x.level]}</li>`).join('');
}
function alertHtml() {
  const a = S.alert; let h = '<div class="alertbox"><strong>Urgent alert sent to emergency contacts (simulated)</strong><br>Elder was told to seek medical help and call 112. Saathi cannot call an ambulance.';
  if (a.resolvedAt) return h + `<br>Resolved by ${a.resolvedBy} at ${clock(a.resolvedAt)}.</div>`;
  if (a.claimedBy) h += `<br>${a.claimedBy} is responding since ${clock(a.claimedAt)}. Acknowledged does not mean resolved.<div class="row wrap"><button data-resolve="1">Mark resolved</button></div>`;
  else {
    h += Date.now() > a.deadline ? '<br>No one claimed it in 2 minutes: backup contact notified (simulated).' : '<br>Waiting for a family member to claim it. Backup is notified after 2 minutes (simulated).';
    h += '<div class="row wrap"><button data-claim="Priya">I\'m responding (Priya)</button><button data-claim="Rohit">I\'m responding (Rohit)</button></div>';
  }
  return h + '</div>';
}
$('dash').addEventListener('click', e => {
  const a = S.alert; if (!a) return;
  if (e.target.dataset.claim && !a.claimedBy) { a.claimedBy = e.target.dataset.claim; a.claimedAt = Date.now(); }
  if (e.target.dataset.resolve && a.claimedBy) { a.resolvedBy = a.claimedBy; a.resolvedAt = Date.now(); }
  save(); renderDash();
});

// ---------- wiring ----------
const SUB = { idle: 'Aapka apna health companion', ring: 'Calling you... (simulated)', incall: 'On call (simulated)' };
function show(which) { ['idle', 'ring', 'incall'].forEach(id => $(id).classList.toggle('hidden', id !== which)); $('callsub').textContent = SUB[which]; }
function syncConsent() {
  S.consent.calls = $('c-calls').checked; S.consent.share = $('c-share').checked; save();
  $('start').disabled = !S.consent.calls; renderDash();
}
$('c-calls').checked = S.consent.calls; $('c-share').checked = S.consent.share;
$('c-calls').onchange = $('c-share').onchange = syncConsent;
$('start').onclick = () => { if (!S.consent.calls) return; show('ring'); };
$('answer').onclick = startCall;
$('decline').onclick = () => { speak('Theek hai, aap jab chahein baat kar sakte hain.'); record({ ts: Date.now(), status: 'Unanswered (declined, simulated)', level: 'none', med: 'not reported', symptoms: [], readings: [], flagged: false, notes: [] }); show('idle'); };
$('end').onclick = () => finish('Answered', true);
$('typed').onsubmit = e => { e.preventDefault(); const v = $('typedText').value.trim(); $('typedText').value = ''; if (v && call) { clearTimeout(silenceTimer); handle(v); } };
document.querySelectorAll('[data-sim]').forEach(b => b.onclick = () => {
  if (!S.consent.calls) return alert('Tick the calls consent first.');
  record({ ts: Date.now(), status: b.dataset.sim, level: 'none', med: 'not reported', symptoms: [], readings: [], flagged: false, notes: [] });
});
$('reset').onclick = () => { S = { consent: { calls: false, share: false }, records: [], alert: null, prefs: S.prefs }; save(); $('c-calls').checked = $('c-share').checked = false; syncConsent(); };
$('supportNote').textContent = (SR ? 'Speech is available. Hindi works best in Chrome.' : 'Speech recognition is not available here. You can type every reply.') + (VOICE ? ' Voice: ' + VOICE.name + '.' : ' No Hindi voice found on this device, so Saathi will use the default voice.');
if ('speechSynthesis' in window) speechSynthesis.addEventListener('voiceschanged', () => { pickVoice(); });
setInterval(() => { if (S.alert && !S.alert.claimedBy && !S.alert.resolvedAt) renderDash(); }, 5000);
function setView(v) { document.body.dataset.view = v; $('tab-elder').setAttribute('aria-pressed', v === 'elder'); $('tab-family').setAttribute('aria-pressed', v === 'family'); if (v === 'family') renderDash(); }
$('tab-elder').onclick = () => setView('elder'); $('tab-family').onclick = () => setView('family');
function applyPrefs() { document.body.dataset.size = S.prefs.size; $('p-size').value = S.prefs.size; $('p-speed').value = S.prefs.slow ? 'slow' : 'normal'; }
$('p-size').onchange = () => { S.prefs.size = $('p-size').value; save(); applyPrefs(); };
$('p-speed').onchange = () => { S.prefs.slow = $('p-speed').value === 'slow'; save(); };
applyPrefs(); syncConsent(); show('idle'); setView('elder');
