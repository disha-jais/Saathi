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
S.sched = S.sched || { main: '09:00', eve: { on: false, t: '19:00' }, bed: { on: false, t: '21:30' }, fired: {} };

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
function ago(ts) {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return m + ' min ago';
  const h = Math.round(m / 60);
  return h < 24 ? h + ' h ago' : Math.round(h / 24) + ' d ago';
}
function glance(r) { // the 5-second view: what Papa reported, when he last spoke, does anyone need to respond
  const last = S.records.find(x => x.status === 'Answered'), open = S.alert && !S.alert.resolvedAt;
  let said = 'Nothing reported yet';
  if (last) {
    const p = [], real = last.symptoms.filter(x => x !== 'No concern reported');
    if (/taken/.test(last.med)) p.push('medicine taken'); else if (/missed/.test(last.med)) p.push('medicine missed');
    if (real.length) p.push(real.join('; ')); else if (last.symptoms.length) p.push('no concerns reported');
    if (last.readings.length) p.push(last.readings.map(fmt).join(', ') + ' (confirmed)');
    said = p.join(' · ') || 'Call answered, nothing collected';
  }
  let need = 'No open alert', cls = 'routine';
  if (open) { cls = 'urgent'; need = S.alert.claimedBy ? S.alert.claimedBy + ' is responding' : 'Yes: please check on Papa now'; }
  else if (r.level === 'attention') { cls = 'attention'; need = 'Worth a call: something was reported'; }
  else if (r.status !== 'Answered') { cls = 'none'; need = 'Check-in not completed. Not an alert, but consider calling.'; }
  return `<div class="glance ${cls}"><div class="g"><span class="k">Papa reported</span><span class="gv">${esc(said)} <span class="tag">Self-reported</span></span></div>
    <div class="g"><span class="k">Last spoke</span><span class="gv">${last ? when(last.ts) + ' (' + ago(last.ts) + ')' : 'No completed check-in yet'}</span></div>
    <div class="g"><span class="k">Does anyone need to respond?</span><span class="gv big2">${esc(need)}</span></div></div>`;
}
function renderDash() {
  const hr = new Date().getHours();
  $('h-fam').textContent = `Good ${hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening'}, Priya`;
  $('history').innerHTML = S.records.slice(0, 6).map(x => `<li>${when(x.ts)} · ${esc(x.status)}${x.status === 'Answered' ? ' · ' + LABEL[x.level] : ''}</li>`).join('') || '<li class="note">No activity yet.</li>';
  const r = S.records[0], box = $('dash');
  if (!r) { box.innerHTML = '<div class="status none"><p class="note">No check-in yet. Switch to Elder view and start today\'s call.</p></div>'; return; }
  if (!S.consent.share && r.level !== 'urgent') { box.innerHTML = '<p class="card2">Sharma ji has not agreed to share call details. Sharing is off.</p>'; return; }
  const ok = r.status === 'Answered', today = new Date(r.ts).toDateString() === new Date().toDateString();
  let h = glance(r);
  if (S.alert && !S.alert.resolvedAt) h += alertHtml();
  h += `<div class="status ${r.level}"><div class="k">${today ? "Today's check-in" : 'Latest check-in'}</div><div class="big">${ok ? 'Completed' : 'Not completed'}</div><div class="note">${clock(r.ts)} · Simulated call${today ? '' : ' · ' + when(r.ts)} · ${esc(r.status)}</div><p>${badge(r.level)}</p>`;
  h += ok ? '<p>Papa answered the check-in. This reflects what he reported during the conversation, not an independent health assessment.</p>' + (r.flagged ? '<p>Saathi could not understand some answers. Please call him.</p>' : '')
          : '<p>The check-in was not completed. This is not automatically an emergency, and an unanswered call cannot tell Saathi whether Sharma ji is safe.</p>';
  h += '</div>';
  const med = /missed/.test(r.med) ? 'Missed' : /taken/.test(r.med) ? 'Taken' : 'Not collected';
  const real = r.symptoms.filter(x => x !== 'No concern reported');
  const sym = !r.symptoms.length ? 'Not collected' : real.length ? real.map(esc).join('; ') : 'No symptoms or concerns reported';
  const rd = r.readings.length ? r.readings.map(x => esc(fmt(x))).join(', ') : 'No readings yet';
  h += `<h3>Today's update</h3><div class="grid3">
    <div class="card2"><div class="k">Medicine</div><div class="metric">${med}</div>${med === 'Not collected' ? '' : '<span class="tag">Self-reported</span>'}</div>
    <div class="card2"><div class="k">Symptoms</div><div class="metric">${sym}</div>${r.symptoms.length ? '<span class="tag">Reported by Papa</span>' : ''}</div>
    <div class="card2"><div class="k">Confirmed readings</div><div class="metric">${rd}</div>${r.readings.length ? '' : '<p class="note">No BP or sugar readings have been confirmed.</p>'}</div>
    ${(call && call.pending) ? `<div class="card2"><div class="k">Awaiting confirmation</div><div class="metric">${esc(fmt(call.pending))}</div></div>` : ''}</div>`;
  if (ok && med !== 'Not collected') h += `<details class="card2"><summary>Call summary</summary><p>Papa ne call par baat ki. Goli lene ki jaankari (self-reported): ${med}. ${r.level === 'routine' && r.symptoms.length ? 'Koi dikkat report nahi ki.' : r.level !== 'routine' ? 'Dhyan dene wali baat report hui.' : ''}</p>${r.notes.length ? '<ul>' + r.notes.map(n => '<li>' + esc(n) + '</li>').join('') + '</ul>' : ''}</details>`;
  const wk = S.records.filter(x => Date.now() - x.ts < 7 * 864e5);
  const days = new Set(wk.filter(x => x.status === 'Answered').map(x => new Date(x.ts).toDateString())).size;
  const done = wk.filter(x => x.status === 'Answered').length, dec = wk.filter(x => /declined/.test(x.status)).length;
  const last = S.records.find(x => x.status === 'Answered');
  h += `<h3>This week</h3><div class="card2"><div class="metric">${days} of 7 days with a completed check-in</div><p class="note">${wk.length} attempts: ${done} completed · ${dec} declined · ${wk.length - done - dec} not completed. Several attempts on one day count as one day.</p><p class="note">Last completed check-in: ${last ? when(last.ts) : 'None yet'}</p></div>`;
  const pts = []; S.records.slice().reverse().forEach(x => x.readings.forEach(q => pts.push({ ts: x.ts, q })));
  if (pts.length) h += '<h3>Reading history</h3><div class="card2">' + chart(pts.filter(p => p.q.type === 'bp').slice(-8)) + '<ul>' + pts.slice(-6).reverse().map(p => `<li>${when(p.ts)}: ${esc(fmt(p.q))}${p.q.type === 'bp' ? ' mmHg' : ''}</li>`).join('') + '</ul></div>';
  h += `<h3>Family coordination</h3><div class="card2"><div class="chips"><span class="chip"><b>Priya</b> · Daughter</span><span class="chip"><b>Rohit</b> · Son</span></div>${S.alert ? (S.alert.resolvedAt ? alertHtml() : '<p class="note">Alert open. See the top of this page.</p>') : '<p class="note">No active alert.</p>'}</div>`;
  box.innerHTML = h;
}
function alertHtml() {
  const a = S.alert; let h = '<div class="alertbox"><strong>Urgent alert, raised ' + clock(a.ts) + ' (simulated)</strong><br>Elder was told to seek medical help and call 112. Saathi cannot call an ambulance.';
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
  S.consent.calls = $('c-calls').checked; S.consent.share = $('c-share').checked; save(); if ($('nextcall')) applySched();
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
$('reset').onclick = () => { S = { consent: { calls: false, share: false }, records: [], alert: null, prefs: S.prefs, sched: S.sched }; save(); $('c-calls').checked = $('c-share').checked = false; syncConsent(); };
$('supportNote').textContent = (SR ? 'Speech is available. Hindi works best in Chrome.' : 'Speech recognition is not available here. You can type every reply.') + (VOICE ? ' Voice: ' + VOICE.name + '.' : ' No Hindi voice found on this device, so Saathi will use the default voice.');
if ('speechSynthesis' in window) speechSynthesis.addEventListener('voiceschanged', () => { pickVoice(); });
setInterval(() => { if (S.alert && !S.alert.claimedBy && !S.alert.resolvedAt) renderDash(); }, 5000);
function setView(v) { document.body.dataset.view = v; $('tab-elder').setAttribute('aria-pressed', v === 'elder'); $('tab-family').setAttribute('aria-pressed', v === 'family'); if (v === 'family') renderDash(); }
$('tab-elder').onclick = () => setView('elder'); $('tab-family').onclick = () => setView('family');
function applyPrefs() { document.body.dataset.size = S.prefs.size; $('p-size').value = S.prefs.size; $('p-speed').value = S.prefs.slow ? 'slow' : 'normal'; }
$('p-size').onchange = () => { S.prefs.size = $('p-size').value; save(); applyPrefs(); };
$('p-speed').onchange = () => { S.prefs.slow = $('p-speed').value === 'slow'; save(); };
const times = () => [S.sched.main].concat(S.sched.eve.on ? [S.sched.eve.t] : [], S.sched.bed.on ? [S.sched.bed.t] : []).sort();
const t12 = x => { const [h, m] = x.split(':').map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
function nextCall() {
  const d = new Date(), cur = d.getHours() * 60 + d.getMinutes(), mins = x => +x.slice(0, 2) * 60 + +x.slice(3, 5), t = times();
  const later = t.find(x => mins(x) > cur);
  return later ? 'today at ' + t12(later) : 'tomorrow at ' + t12(t[0]);
}
function applySched() {
  $('t-main').value = S.sched.main; $('x-eve').checked = S.sched.eve.on; $('t-eve').value = S.sched.eve.t; $('x-bed').checked = S.sched.bed.on; $('t-bed').value = S.sched.bed.t;
  const txt = S.consent.calls ? 'Next call: ' + nextCall() : 'Calls are paused';
  $('nextcall').textContent = txt; $('nextline').textContent = txt;
}
function schedChanged() {
  S.sched.main = $('t-main').value || '09:00'; S.sched.eve = { on: $('x-eve').checked, t: $('t-eve').value || '19:00' }; S.sched.bed = { on: $('x-bed').checked, t: $('t-bed').value || '21:30' };
  save(); applySched();
}
['t-main', 'x-eve', 't-eve', 'x-bed', 't-bed'].forEach(id => $(id).onchange = schedChanged);
setInterval(() => { // demo: a scheduled call rings while this page is open and calls are consented
  applySched();
  if (call || !S.consent.calls) return;
  const d = new Date(), hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'), key = d.toDateString() + ' ' + hm;
  if (times().includes(hm) && !S.sched.fired[key]) { S.sched.fired[key] = 1; save(); setView('elder'); show('ring'); }
}, 15000);
applyPrefs(); applySched(); syncConsent(); show('idle'); setView('elder');
