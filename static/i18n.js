// Words on the elder's screens, in the elder's language (chosen at setup, changed with the switch on the home screen).
// [Hinglish (Roman script), Hindi (Devanagari), English]. Family screens stay in English.
// {name} style placeholders are filled by t(key, {name: ...}).
const T = {
  // welcome ("who are you?"), before anyone has set up: uses the language picked right there
  wWho: ['Namaste! Aap kaun hain?', 'नमस्ते! आप कौन हैं?', 'Namaste! Who are you?'],
  wElder: ["👴 Main buzurg hoon", '👴 मैं बुज़ुर्ग हूँ', "👴 I'm an elder"],
  wElderSub: ['Saathi mujhe roz call karega', 'साथी मुझे रोज़ कॉल करेगा', 'Saathi will call me every day'],
  wFamily: ['👪 Main parivaar se hoon', '👪 मैं परिवार से हूँ', "👪 I'm family"],
  wFamilySub: ['Mujhe apne maa-baap ya daada-daadi ki khabar chahiye', 'मुझे अपने माता-पिता या दादा-दादी की ख़बर चाहिए', 'I want updates about my parent or grandparent'],
  wDemo: ['▶ Ek namoona parivaar ke saath demo dekhein', '▶ एक नमूना परिवार के साथ डेमो देखें', '▶ Try a demo with a sample family'],
  hello: ['Namaste {first} ji 🙏', 'नमस्ते {first} जी 🙏', "Namaste {first} ji 🙏"],
  daily: ['Saathi har din {time} aapko call karega.', 'साथी हर दिन {time} आपको कॉल करेगा।', "Saathi will call you every day at {time}."],
  waiting: ['Saathi aaj {time} call karega.', 'साथी आज {time} कॉल करेगा।', "Saathi will call you today at {time}."],
  retrying: ['Saathi {time} phir call karega.', 'साथी {time} फिर कॉल करेगा।', "Saathi will call again at {time}."],
  missed: ['Aaj Saathi aapse baat nahi kar paaya. Aap khud call shuru kar sakte hain.', 'आज साथी आपसे बात नहीं कर पाया। आप ख़ुद कॉल शुरू कर सकते हैं।', "Saathi couldn't reach you today. You can start the call yourself."],
  callsOff: ['Roz ki call band hai. Neeche se kabhi bhi chalu kar sakte hain.', 'रोज़ की कॉल बंद है। नीचे से कभी भी चालू कर सकते हैं।', "Daily calls are off. You can turn them on below at any time."],
  startCall: ["📞 Aaj ki baat shuru karein", '📞 आज की बात शुरू करें', "📞 Start today's talk"],
  talkAgain: ['📞 Phir se baat karein', '📞 फिर से बात करें', "📞 Talk again"],
  doneToday: ['✅ <b>Aaj ki baat ho gayi</b> ({time}). Shabash!', '✅ <b>आज की बात हो गई</b> ({time})। शाबाश!', "✅ <b>Today's talk is done</b> ({time}). Well done!"],
  okToday: ['👍 <b>Aapne bataya ki aaj sab theek hai</b> ({time}).', '👍 <b>आपने बताया कि आज सब ठीक है</b> ({time})।', "👍 <b>You said all is fine today</b> ({time})."],
  unfinished: ['⏳ <b>Aaj ki baat poori nahi hui.</b> Jab chahein phir shuru karein.', '⏳ <b>आज की बात पूरी नहीं हुई।</b> जब चाहें फिर शुरू करें।', "⏳ <b>Today's talk wasn't finished.</b> Start again whenever you like."],
  imOk: ["👍 Aaj sab theek hai", '👍 आज सब ठीक है', "👍 I'm OK today"],
  imOkHint: ['Aaj baat karne ka mann nahi? Bas yeh dabaiye, parivaar ko pata chal jayega.', 'आज बात करने का मन नहीं? बस यह दबाइए, परिवार को पता चल जाएगा।', "Don't feel like talking today? Just tap this and your family will know."],
  imOkSent: ['Shabash! Parivaar ko bata diya ki aaj sab theek hai.', 'शाबाश! परिवार को बता दिया कि आज सब ठीक है।', "Well done! Your family knows all is fine today."],
  helpTitle: ['💬 Ghar walon ko kuch batana hai?', '💬 घर वालों को कुछ बताना है?', "💬 Something to tell your family?"],
  helpBtn: ['🗣️ Saathi se boliye', '🗣️ साथी से बोलिए', "🗣️ Talk to Saathi"],
  remTitle: ['💊 Dawai ki yaad', '💊 दवाई की याद', "💊 Medicine reminders"],
  remPlaceholder: ['Jaise: BP ki goli', 'जैसे: बीपी की गोली', "For example: BP tablet"],
  remAdd: ['Jodein', 'जोड़ें', "Add"],
  remHint: ['Saathi in samay par yaad dilayega. Dawai lene ke baad "Le li" dabaiye.', 'साथी इन समय पर याद दिलाएगा। दवाई लेने के बाद "ले ली" दबाइए।', "Saathi will remind you at these times. Tap \"Taken\" after you take the medicine."],
  remEmpty: ['Abhi koi yaad nahi.', 'अभी कोई याद नहीं।', "No reminders yet."],
  remNeedName: ['Dawai ka naam likhiye, jaise BP ki goli', 'दवाई का नाम लिखिए, जैसे बीपी की गोली', "Write the medicine name, for example BP tablet"],
  remAdded: ['{time} ki yaad jod di', '{time} की याद जोड़ दी', "Reminder added for {time}"],
  remRemove: ['Yeh yaad hata dein?', 'यह याद हटा दें?', "Remove this reminder?"],
  dose_due: ['⏰ Abhi leni hai', '⏰ अभी लेनी है', "⏰ Take it now"],
  dose_snoozed: ['⏰ Thodi der mein', '⏰ थोड़ी देर में', "⏰ In a little while"],
  dose_taken: ['✔ Le li', '✔ ले ली', "✔ Taken"],
  dose_missed: ['Pata nahi chala', 'पता नहीं चला', "Not confirmed"],
  sosTitle: ['🆘 Zaroorat ho to', '🆘 ज़रूरत हो तो', "🆘 If you need help"],
  sosHint: ['Inhe ek baar dabakar call karein.', 'इन्हें एक बार दबाकर कॉल करें।', "Tap once to call."],
  sosEmpty: ['Parivaar yahan padosi ya rishtedaar ka number jod sakta hai.', 'परिवार यहाँ पड़ोसी या रिश्तेदार का नंबर जोड़ सकता है।', "Your family can add a neighbour or relative here."],
  sos112: ['📞 112 Emergency', '📞 112 आपातकाल', "📞 112 Emergency"],
  linkTitle: ['Parivaar ko jodein', 'परिवार को जोड़ें', "Connect your family"],
  linkText: ['Yeh code apne ghar walon ko bataiye. Woh ise apne Saathi app mein likhenge.', 'यह कोड अपने घर वालों को बताइए। वे इसे अपने साथी ऐप में लिखेंगे।', "Tell this code to your family. They will type it in their Saathi app."],
  linked: ['✅ {name} jud gaye', '✅ {name} जुड़ गए', "✅ {name} is connected"],
  noneLinked: ['Abhi koi nahi juda.', 'अभी कोई नहीं जुड़ा।', "No one connected yet."],
  justLinked: ['{name} jud gaye 🎉', '{name} जुड़ गए 🎉', "{name} is connected 🎉"],
  choices: ['Aapki pasand', 'आपकी पसंद', "Your choices"],
  c_calls: ['Roz ki call', 'रोज़ की कॉल', "Daily call"],
  c_share: ['Parivaar ko batana', 'परिवार को बताना', "Tell my family"],
  c_record: ['Meri awaaz record karna', 'मेरी आवाज़ रिकॉर्ड करना', "Record my voice"],
  note112: ['Saathi emergency seva nahi hai. Turant madad ke liye 112 par call karein.', 'साथी आपातकालीन सेवा नहीं है। तुरंत मदद के लिए 112 पर कॉल करें।', "Saathi is not an emergency service. For urgent help, call 112."],
  switchRole: ['Role badlein', 'भूमिका बदलें', "Switch role"],
  textSize: ['Akshar ka size', 'अक्षर का आकार', "Text size"],
  // ring
  ringTitle: ['Saathi call kar raha hai…', 'साथी कॉल कर रहा है…', "Saathi is calling…"],
  ringLead: ['Aapki roz ki baat', 'आपकी रोज़ की बात', "Your daily talk"],
  ringTry: ['Koshish {n} / {of}', 'कोशिश {n} / {of}', "Try {n} of {of}"],
  decline: ['✕ Abhi nahi', '✕ अभी नहीं', "✕ Not now"],
  declineSub: ['Baad mein', 'बाद में', "Later"],
  answer: ['✆ Uthaiye', '✆ उठाइए', "✆ Answer"],
  // reminder
  remTime: ['Dawai ka samay', 'दवाई का समय', "Medicine time"],
  remSnooze: ['⏰ 10 min baad', '⏰ 10 मिनट बाद', "⏰ In 10 min"],
  remSnoozeSub: ['Thodi der mein yaad dilayein', 'थोड़ी देर में याद दिलाएँ', "Remind me in a little while"],
  remTaken: ['✔ Le li', '✔ ले ली', "✔ Taken"],
  remTakenSub: ['Maine le li', 'मैंने ले ली', "I took it"],
  remTakenToast: ['Shabash! 👍', 'शाबाश! 👍', "Well done! 👍"],
  remSnoozeToast: ['Saathi 10 minute mein phir yaad dilayega.', 'साथी 10 मिनट में फिर याद दिलाएगा।', "Saathi will remind you again in 10 minutes."],
  // call
  asked: ['Saathi ne poocha', 'साथी ने पूछा', "Saathi asked"],
  youSaid: ['Aapne kaha', 'आपने कहा', "You said"],
  micOff: ['Sunna band hai', 'सुनना बंद है', "Not listening"],
  micSpeakingBarge: ['Saathi bol raha hai… aap beech mein bhi bol sakte hain', 'साथी बोल रहा है… आप बीच में भी बोल सकते हैं', 'Saathi is speaking… you can talk any time'],
  micSpeaking: ['Saathi bol raha hai…', 'साथी बोल रहा है…', "Saathi is speaking…"],
  micListening: ['Sun raha hoon… boliye', 'सुन रहा हूँ… बोलिए', "Listening… please speak"],
  micRecording: ['Sun raha hoon… 🔴 aapki awaaz parivaar ke liye record ho rahi hai', 'सुन रहा हूँ… 🔴 आपकी आवाज़ परिवार के लिए रिकॉर्ड हो रही है', "Listening… 🔴 recording your voice for your family"],
  micTapOrType: ['Bolne ke liye button dabaiye, ya neeche likhiye', 'बोलने के लिए बटन दबाइए, या नीचे लिखिए', "Tap the button to speak, or type below"],
  micTypeBelow: ['Neeche likhiye', 'नीचे लिखिए', "Type below"],
  micBlocked: ['Mic band hai. Neeche likhiye.', 'माइक बंद है। नीचे लिखिए।', "The mic is off. Type below."],
  micNoNet: ['Sunne ke liye internet chahiye. Neeche likhiye.', 'सुनने के लिए इंटरनेट चाहिए। नीचे लिखिए।', "Listening needs the internet. Type below."],
  speakBtn: ['🎤 Boliye', '🎤 बोलिए', "🎤 Speak"],
  typePlaceholder: ['Ya yahan likhiye', 'या यहाँ लिखिए', "Or type here"],
  send: ['Bhejein', 'भेजें', "Send"],
  endCall: ['📵 Call khatam karein', '📵 कॉल ख़त्म करें', "📵 End call"],
  // after the call
  dCallEnded: ['Call khatam', 'कॉल ख़त्म', "Call ended"],
  dCompleted: ['Ho gaya', 'हो गया', "Done"],
  dSent: ['Sandesh bhej diya', 'संदेश भेज दिया', "Message sent"],
  dNotSent: ['Sandesh nahi bheja', 'संदेश नहीं भेजा', "Message not sent"],
  dSentText: ['Aapka sandesh ghar walon ko bhej diya gaya.', 'आपका संदेश घर वालों को भेज दिया गया।', "Your message was sent to your family."],
  dNotSentText: ['Kuch nahi bheja gaya. Kabhi bhi phir koshish karein.', 'कुछ नहीं भेजा गया। कभी भी फिर कोशिश करें।', "Nothing was sent. Try again any time."],
  dVoiceSent: [' 🎙️ Aapki awaaz bhi bhej di gayi.', ' 🎙️ आपकी आवाज़ भी भेज दी गई।', " 🎙️ Your voice was sent too."],
  dNoVoice: ['Aapki awaaz nahi aayi. Kabhi bhi phir call shuru karein.', 'आपकी आवाज़ नहीं आई। कभी भी फिर कॉल शुरू करें।', "We couldn't hear you. Start the call again any time."],
  dEarly: ['Jo aapne bataya, wo save ho gaya.', 'जो आपने बताया, वह सेव हो गया।', "What you said has been saved."],
  dDone: ['Shabash, {first} ji! Aaj ki baat-cheet poori ho gayi.', 'शाबाश, {first} जी! आज की बातचीत पूरी हो गई।', "Well done, {first} ji! Today's talk is complete."],
  dMed: ['💊 Dawai', '💊 दवाई', "💊 Medicine"],
  dReadings: ['❤️ Jaanch', '❤️ जाँच', "❤️ Checks"],
  dFamily: ['👪 Parivaar', '👪 परिवार', "👪 Family"],
  dShared: ['Parivaar ko bhej diya', 'परिवार को भेज दिया', "Sent to your family"],
  dNotShared: ['Nahi bheja (batana band hai)', 'नहीं भेजा (बताना बंद है)', "Not sent (sharing is off)"],
  dNone: ['Koi nahi', 'कोई नहीं', "None"],
  dNote: ['Aapne khud bataya. Saathi emergency seva nahi hai. Turant madad ke liye 112.', 'आपने ख़ुद बताया। साथी आपातकालीन सेवा नहीं है। तुरंत मदद के लिए 112।', "Self-reported. Saathi is not an emergency service. For urgent help, call 112."],
  home: ['🏠 Wapas', '🏠 वापस', "🏠 Home"],
  med_taken: ['Le li', 'ले ली', "Taken"],
  med_missed: ['Nahi li', 'नहीं ली', "Not taken"],
  med_null: ['Nahi bataya', 'नहीं बताया', "Not said"],
  sugar: ['Sugar', 'शुगर', "Sugar"],
  notifyTitle: ['🔔 Phone par suchna', '🔔 फ़ोन पर सूचना', "🔔 Phone notifications"],
  notifyText: ['App band ho tab bhi Saathi ki call aur dawai ki yaad phone par aayegi.', 'ऐप बंद हो तब भी साथी की कॉल और दवाई की याद फ़ोन पर आएगी।', "Saathi's call and medicine reminders will reach your phone even when the app is closed."],
  notifyOn: ['🔔 Chalu karein', '🔔 चालू करें', "🔔 Turn on"],
  notifyIsOn: ['✔ Suchna chalu hai.', '✔ सूचना चालू है।', "✔ Notifications are on."],
  notifyOff: ['Band karein', 'बंद करें', "Turn off"],
  notifyBlocked: ['Is phone par suchna band hai. Browser ki settings mein chalu karein.', 'इस फ़ोन पर सूचना बंद है। ब्राउज़र की सेटिंग में चालू करें।', "Notifications are off for this phone. Turn them on in the browser settings."],
  notifyNo: ['Yeh browser suchna nahi dikha sakta.', 'यह ब्राउज़र सूचना नहीं दिखा सकता।', "This browser can't show notifications."],
  install: ['📲 Saathi ko phone par rakhein', '📲 साथी को फ़ोन पर रखें', "📲 Keep Saathi on your phone"],
  installIos: ['iPhone par: Share ⬆️ dabaiye, phir "Add to Home Screen".', 'iPhone पर: Share ⬆️ दबाइए, फिर "Add to Home Screen"।', "On iPhone: tap Share ⬆️, then \"Add to Home Screen\"."],
};

// The elder's language: 0 Hinglish (Roman script), 1 Hindi (Devanagari), 2 English.
const LANGS = ['hinglish', 'hindi', 'english'];
// Before setup (welcome screen) there is no elder yet: use the language picked on that screen, English at first.
const li = () => {
  const me = typeof ME !== 'undefined' && store.role === 'elder' ? ME?.language : null;
  const i = LANGS.indexOf(me || localStorage.getItem('saathi.lang') || 'english');
  return Math.max(0, i);
};
const hi = () => li() === 1 ? 1 : 0;   // Devanagari or not
const en = () => li() === 2;
function t(key, vars = {}) {
  const s = T[key] ? (T[key][li()] ?? T[key][0]) : key;
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}
// Fill [data-t] text and [data-t-ph] placeholders inside a freshly shown elder screen.
function applyT(root = document) {
  root.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  root.querySelectorAll('[data-t-ph]').forEach(el => { el.placeholder = t(el.dataset.tPh); });
  document.documentElement.lang = hi() ? 'hi' : 'en';
  root.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === LANGS[li()]));
}
// "subah 9:00", "शाम 6:30": time of day the way elders say it.
function sayTime(h, m) {
  if (en()) return `${(h % 12) || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  const part = h >= 4 && h < 12 ? ['subah', 'सुबह'] : h >= 12 && h < 16 ? ['dopahar', 'दोपहर'] : h >= 16 && h < 20 ? ['shaam', 'शाम'] : ['raat', 'रात'];
  return `${part[hi()]} ${(h % 12) || 12}:${String(m).padStart(2, '0')}`;
}
const sayHHMM = hhmm => { const [h, m] = hhmm.split(':').map(Number); return sayTime(h, m); };
const sayISO = iso => { const d = new Date(iso); return sayTime(d.getHours(), d.getMinutes()); };

// Text size: A / A+ / A++. Elders start one step bigger.
const SIZES = [18, 21, 24];
function applySize() {
  const saved = localStorage.getItem('saathi.size');
  const i = saved !== null ? +saved : (localStorage.getItem('saathi.role') === 'elder' ? 1 : 0);
  document.documentElement.style.fontSize = SIZES[i] + 'px';
  document.querySelectorAll('[data-size]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.size === i));
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-size]'); if (!b) return;
  localStorage.setItem('saathi.size', b.dataset.size); applySize();
});
applySize();
