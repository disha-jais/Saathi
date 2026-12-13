// The family's screens are written in English. When a son or daughter picks Hindi or Hinglish, this puts
// each line into that language as it appears, without changing the parent's language.
// Each row is [English, Hinglish, Hindi]. {x} stands for a name, number or time.
// Names, notes, the parent's own words and the doctor summary are left exactly as written.
const F = [
  // setting up
  ['For my family', 'Apne parivaar ke liye', 'अपने परिवार के लिए'],
  ['Add another elder', 'Ek aur bujurg jodein', 'एक और बुज़ुर्ग जोड़ें'],
  ['You set Saathi up; they only type a code.', 'Saathi aap set karte hain; unhe sirf code likhna hai.', 'साथी आप सेट करते हैं; उन्हें सिर्फ़ कोड लिखना है।'],
  ['➕ Set up for my parent', '➕ Apne parent ke liye set karein', '➕ अपने माता-पिता के लिए सेट करें'],
  ['Add their name, number and call time', 'Unka naam, number aur call ka samay jodein', 'उनका नाम, नंबर और कॉल का समय जोड़ें'],
  ['🔗 I have a family code', '🔗 Mere paas family code hai', '🔗 मेरे पास परिवार का कोड है'],
  ['Someone else in the family already set it up', 'Parivaar mein kisi aur ne pehle hi set kiya hai', 'परिवार में किसी और ने पहले ही सेट किया है'],
  ['← Back', '← Wapas', '← वापस'], ['Back', 'Wapas', 'वापस'], ['Next', 'Aage', 'आगे'], ['Next →', 'Aage →', 'आगे →'], ['Finish', 'Poora karein', 'पूरा करें'], ['Save', 'Save karein', 'सेव करें'],
  ['Set up Saathi for your parent', 'Apne parent ke liye Saathi set karein', 'अपने माता-पिता के लिए साथी सेट करें'],
  ['Your name', 'Aapka naam', 'आपका नाम'], ['Their full name', 'Unka poora naam', 'उनका पूरा नाम'],
  ['For example, Priya', 'Jaise, Priya', 'जैसे, Priya'], ['For example, Sunita Sharma', 'Jaise, Sunita Sharma', 'जैसे, Sunita Sharma'],
  ['Saathi will greet them by name.', 'Saathi unhe naam se namaste karega.', 'साथी उन्हें नाम से नमस्ते करेगा।'],
  ['Saathi will greet them as "Namaste {x} ji".', 'Saathi kahega "Namaste {x} ji".', 'साथी कहेगा "नमस्ते {x} जी"।'],
  ['What do you call them?', 'Aap unhe kya bulate hain?', 'आप उन्हें क्या बुलाते हैं?'],
  ['Other', 'Kuch aur', 'कुछ और'], ['Or type it, for example Badi Mummy', 'Ya likhiye, jaise Badi Mummy', 'या लिखिए, जैसे बड़ी मम्मी'],
  ['Your screens will use this name, for example "Mummy today".', 'Aapki screen par yahi naam dikhega, jaise "Mummy aaj".', 'आपकी स्क्रीन पर यही नाम दिखेगा, जैसे "मम्मी आज"।'],
  ['When should Saathi call them?', 'Saathi unhe kab call kare?', 'साथी उन्हें कब कॉल करे?'],
  ['Their mobile number', 'Unka mobile number', 'उनका मोबाइल नंबर'], ['Call time', 'Call ka samay', 'कॉल का समय'],
  ['Which days?', 'Kaunse din?', 'कौन से दिन?'], ['Every day', 'Har din', 'हर दिन'], ['every day', 'har din', 'हर दिन'], ['Selected days', 'Chune hue din', 'चुने हुए दिन'],
  ['Language they speak', 'Wo kaunsi bhasha bolte hain', 'वे कौन सी भाषा बोलते हैं'],
  ['Please type your name.', 'Apna naam likhiye.', 'अपना नाम लिखिए।'], ['Please type your name', 'Apna naam likhiye', 'अपना नाम लिखिए'],
  ['Please type their name.', 'Unka naam likhiye.', 'उनका नाम लिखिए।'],
  ['Choose what you call them, or type it.', 'Chuniye aap unhe kya bulate hain, ya likhiye.', 'चुनिए आप उन्हें क्या बुलाते हैं, या लिखिए।'],
  ['Enter a 10-digit mobile number.', '10 ank ka mobile number daaliye.', '10 अंकों का मोबाइल नंबर डालिए।'],
  ['Choose a call time.', 'Call ka samay chuniye.', 'कॉल का समय चुनिए।'],
  ['Choose at least one day for the call.', 'Call ke liye kam se kam ek din chuniye.', 'कॉल के लिए कम से कम एक दिन चुनिए।'],
  ["Change {x}'s details", '{x} ki details badlein', '{x} की जानकारी बदलें'],
  ['Link to your elder', 'Apne bujurg se judein', 'अपने बुज़ुर्ग से जुड़ें'], ['Follow another elder', 'Ek aur bujurg se judein', 'एक और बुज़ुर्ग से जुड़ें'],
  ['Ask them for the 6-letter code on their Saathi screen.', 'Unki Saathi screen par likha 6 akshar ka code puchhiye.', 'उनकी साथी स्क्रीन पर लिखा 6 अक्षर का कोड पूछिए।'],
  ["Ask them for the 6-letter code on their Saathi screen. You'll switch between them at the top of your dashboard.", 'Unki Saathi screen par likha 6 akshar ka code puchhiye. Aap upar se dono ke beech badal sakte hain.', 'उनकी साथी स्क्रीन पर लिखा 6 अक्षर का कोड पूछिए। आप ऊपर से दोनों के बीच बदल सकते हैं।'],
  ['Code', 'Code', 'कोड'], ['Link', 'Jodein', 'जोड़ें'], ['The code has 6 letters and numbers.', 'Code mein 6 akshar aur ank hote hain.', 'कोड में 6 अक्षर और अंक होते हैं।'],

  // home
  ['No check-ins yet. See how Saathi looks with a month of made-up ones.', 'Abhi koi check-in nahi. Ek mahine ke namoona data se dekhiye Saathi kaisa dikhta hai.', 'अभी कोई चेक-इन नहीं। एक महीने के नमूना डेटा से देखिए साथी कैसा दिखता है।'],
  ['These include made-up sample check-ins, not real ones.', 'Inmein namoona check-in hain, asli nahi.', 'इनमें नमूना चेक-इन हैं, असली नहीं।'],
  ['Blood pressure readings', 'Blood pressure readings', 'ब्लड प्रेशर रीडिंग'], ['Blood sugar readings', 'Blood sugar readings', 'ब्लड शुगर रीडिंग'],
  ['Blood pressure and blood sugar', 'Blood pressure aur blood sugar', 'ब्लड प्रेशर और ब्लड शुगर'],
  ['For the dates chosen above.', 'Upar chuni gayi tareekhon ke liye.', 'ऊपर चुनी गई तारीख़ों के लिए।'], ['Excel report', 'Excel report', 'एक्सेल रिपोर्ट'],
  ['Short message', 'Chhota message', 'छोटा संदेश'], ['Copy it and paste it into a message to the doctor.', 'Copy karke doctor ko message mein bhejein.', 'कॉपी करके डॉक्टर को संदेश में भेजें।'],
  ['Preview summary', 'Summary dekhein', 'सार देखें'],
  ['Charts and tables', 'Charts aur tables', 'चार्ट और टेबल'], ['Excel report and short message', 'Excel report aur chhota message', 'एक्सेल रिपोर्ट और छोटा संदेश'],
  ['Every day, newest first', 'Har din, naya pehle', 'हर दिन, नया पहले'],
  ['Name, call time and code', 'Naam, call ka time aur code', 'नाम, कॉल का समय और कोड'], ['Daily medicines and their time', 'Roz ki dawaiyan aur time', 'रोज़ की दवाइयाँ और समय'],
  ['Neighbours and relatives close by', 'Paas ke padosi aur rishtedaar', 'पास के पड़ोसी और रिश्तेदार'], ['Alerts on this phone', 'Is phone par alerts', 'इस फ़ोन पर अलर्ट'],
  ['Things that keep coming back', 'Jo baatein baar baar aati hain', 'जो बातें बार-बार आती हैं'], ['Sample data and deleting', 'Sample data aur delete', 'सैंपल डेटा और हटाना'],
  ['Preview Excel report', 'Excel report dekhein', 'एक्सेल रिपोर्ट देखें'], ['Preview summary text', 'Summary text dekhein', 'सार का टेक्स्ट देखें'],
  ['Sheets: Summary, Medicines, Problems, BP and sugar, Daily log.', 'Sheets: Summary, Medicines, Problems, BP aur sugar, Daily log.', 'शीट: सारांश, दवाइयाँ, परेशानियाँ, बीपी और शुगर, रोज़ का रिकॉर्ड।'],
  ['📊 Download Excel report', '📊 Excel report download karein', '📊 एक्सेल रिपोर्ट डाउनलोड करें'],
  ['Status', 'Haal', 'हाल'], ['High', 'Zyada', 'ज़्यादा'], ['Low', 'Kam', 'कम'], ['In range', 'Theek', 'सीमा में'],
  ['Pick a date', 'Tareekh chunein', 'तारीख़ चुनें'], ['Nothing yet today.', 'Aaj abhi kuch nahi.', 'आज अभी कुछ नहीं।'],
  ['No check-in on this day.', 'Is din koi check-in nahi.', 'इस दिन कोई चेक-इन नहीं।'], ['Compare with last week', 'Pichhle hafte se tulna', 'पिछले हफ़्ते से तुलना'],
  ['Could not load this day. Try again.', 'Yeh din load nahi hua. Dobara koshish karein.', 'यह दिन लोड नहीं हुआ। दोबारा कोशिश करें।'],
  ['Show sample data', 'Namoona data dekhein', 'नमूना डेटा देखें'], ['🧹 Remove sample data', '🧹 Namoona data hatayein', '🧹 नमूना डेटा हटाएँ'],
  ['Sample data added', 'Namoona data jud gaya', 'नमूना डेटा जुड़ गया'], ['Sample data removed', 'Namoona data hat gaya', 'नमूना डेटा हट गया'],
  ['Remove the made-up sample check-ins? Real check-ins stay.', 'Namoona check-in hatayein? Asli check-in rahenge.', 'नमूना चेक-इन हटाएँ? असली चेक-इन रहेंगे।'],
  ['Good morning, {x}! ☀️', 'Suprabhat, {x}! ☀️', 'सुप्रभात, {x}! ☀️'], ['Good afternoon, {x}! ☀️', 'Namaste, {x}! ☀️', 'नमस्ते, {x}! ☀️'], ['Good evening, {x}! 🌙', 'Shubh sandhya, {x}! 🌙', 'शुभ संध्या, {x}! 🌙'], ['Today\'s updates.', 'Aaj ki khabar.', 'आज की ख़बर।'],
  ['{x} today', '{x} aaj', '{x} आज'], ['Hi {x} · Family', 'Namaste {x} · Parivaar', 'नमस्ते {x} · परिवार'], ['Call {x}', '{x} ko call karein', '{x} को कॉल करें'], ['📞 Call {x}', '📞 {x} ko call karein', '📞 {x} को कॉल करें'],
  ['Home', 'Home', 'होम'], ['History', 'History', 'इतिहास'], ['Alerts', 'Alerts', 'अलर्ट'], ['Settings', 'Settings', 'सेटिंग'], ['Details', 'Details', 'जानकारी'],
  ["Today's check-in", 'Aaj ki baat', 'आज की बात'], ['This week', 'Is hafte', 'इस हफ़्ते'], ['Family notes', 'Parivaar ke notes', 'परिवार के नोट्स'], ['📝 Family notes', '📝 Parivaar ke notes', '📝 परिवार के नोट्स'],
  ['Details and sign-in code', 'Details aur sign-in code', 'जानकारी और साइन-इन कोड'], ['Medicine reminders', 'Dawai ki yaad', 'दवाई की याद'], ['💊 Medicine reminders', '💊 Dawai ki yaad', '💊 दवाई की याद'],
  ['People nearby', 'Paas ke log', 'पास के लोग'], ['🆘 People nearby', '🆘 Paas ke log', '🆘 पास के लोग'], ['Health patterns', 'Sehat ke pattern', 'सेहत के पैटर्न'],
  ['Health patterns · last 3 months', 'Sehat ke pattern · pichhle 3 mahine', 'सेहत के पैटर्न · पिछले 3 महीने'], ['Privacy and data', 'Privacy aur data', 'निजता और डेटा'],
  ['Blood pressure and sugar', 'BP aur sugar', 'बी पी और शुगर'], ['Summary for the doctor', 'Doctor ke liye summary', 'डॉक्टर के लिए सार'], ['🩺 Summary for the doctor', '🩺 Doctor ke liye summary', '🩺 डॉक्टर के लिए सार'],
  ['Notifications', 'Notifications', 'सूचनाएँ'], ['Still open', 'Abhi baaki', 'अभी बाकी'], ['Still open ({x})', 'Abhi baaki ({x})', 'अभी बाकी ({x})'],
  ['These stay until someone in the family reviews them, even if a later call went well.', 'Jab tak parivaar mein koi dekh na le, ye yahan rahenge, chahe baad ki call theek rahi ho.', 'जब तक परिवार में कोई देख न ले, ये यहाँ रहेंगे, चाहे बाद की कॉल ठीक रही हो।'],
  ['Nothing needs your attention right now.', 'Abhi aapke dhyan ki koi baat nahi.', 'अभी आपके ध्यान की कोई बात नहीं।'], ['Sharing is off', 'Sharing band hai', 'साझा करना बंद है'],
  ['📅 History, charts and doctor summary', '📅 History, chart aur doctor summary', '📅 इतिहास, चार्ट और डॉक्टर का सार'],
  ['{x} has turned off sharing, so you\'ll only see messages {x} chooses to send you.', '{x} ne sharing band ki hai, isliye aapko sirf {x} ke bheje sandesh dikhenge.', '{x} ने साझा करना बंद किया है, इसलिए आपको सिर्फ़ {x} के भेजे संदेश दिखेंगे।'],
  ['One step left: {x} signs in', 'Ek kadam baaki: {x} sign in karein', 'एक कदम बाकी: {x} साइन इन करें'],
  ['On {x}\'s phone, open Saathi, choose "Saathi for myself" and type this code. It works once, for 7 days.', '{x} ke phone par Saathi kholiye, "Khud ke liye Saathi" chuniye aur ye code likhiye. Ye ek baar, 7 din tak chalega.', '{x} के फ़ोन पर साथी खोलिए, "अपने लिए Saathi" चुनिए और यह कोड लिखिए। यह एक बार, 7 दिन तक चलेगा।'],
  ['Code used or expired', 'Code use ho gaya ya purana hai', 'कोड इस्तेमाल हो चुका या पुराना है'], ['Make a new code', 'Naya code banayein', 'नया कोड बनाएँ'], ['🔑 New sign-in code', '🔑 Naya sign-in code', '🔑 नया साइन-इन कोड'],
  ['Make a new code? Using it signs {x} in on that phone and signs out the old one.', 'Naya code banayein? Isse {x} us phone par sign in honge aur purane se sign out.', 'नया कोड बनाएँ? इससे {x} उस फ़ोन पर साइन इन होंगे और पुराने से साइन आउट।'],

  // today, concerns, messages
  ['All okay', 'Sab theek', 'सब ठीक'], ['Needs attention', 'Dhyan dein', 'ध्यान दें'], ['Urgent', 'Turant', 'तुरंत'], ['Unclear', 'Saaf nahi', 'साफ़ नहीं'], ['Not completed', 'Poori nahi hui', 'पूरी नहीं हुई'],
  ['Taken', 'Le li', 'ले ली'], ['Missed', 'Chhoot gayi', 'छूट गई'], ['Not reported', 'Bataya nahi', 'बताया नहीं'],
  ['Feeling', 'Tabiyat', 'तबीयत'], ['Medicine', 'Dawai', 'दवाई'], ['Readings', 'Readings', 'रीडिंग'], ['Said they are fine', 'Kaha ki theek hain', 'कहा कि ठीक हैं'], ['Not clear', 'Saaf nahi', 'साफ़ नहीं'],
  ['None given', 'Koi nahi batayi', 'कोई नहीं बताई'], ['(confirmed)', '(pakki)', '(पक्की)'], ['Why:', 'Kyon:', 'क्यों:'], ['Also said:', 'Ye bhi kaha:', 'यह भी कहा:'],
  ['Also said something at the end', 'Aakhir mein kuch aur bhi kaha', 'आख़िर में कुछ और भी कहा'], ['· in the recording', '· recording mein', '· रिकॉर्डिंग में'], ['Not feeling well', 'Tabiyat theek nahi', 'तबीयत ठीक नहीं'],
  ['Read what Saathi heard (may have mistakes)', 'Saathi ne jo suna wo padhein (galti ho sakti hai)', 'साथी ने जो सुना वह पढ़ें (गलती हो सकती है)'],
  ['Suggested next step:', 'Aage kya karein:', 'आगे क्या करें:'], ['· call ended early', '· call jaldi band hui', '· कॉल जल्दी बंद हुई'],
  ['Call {x} now. If you can\'t reach {x}, ask a neighbour or someone nearby to check, or call 112.', '{x} ko abhi call karein. Baat na ho to kisi padosi se dekhne ko kahein, ya 112 par call karein.', '{x} को अभी कॉल करें। बात न हो तो किसी पड़ोसी से देखने को कहें, या 112 पर कॉल करें।'],
  ['Call {x} soon to understand what {x} needs.', '{x} ko jaldi call karke samjhein ki unhe kya chahiye.', '{x} को जल्दी कॉल करके समझें कि उन्हें क्या चाहिए।'],
  ['Call {x} to check in. A missed call doesn\'t mean something is wrong, but it\'s good to hear {x}\'s voice today.', '{x} ko call karke haal puchhiye. Call chhootne ka matlab gadbad nahi, par aaj unki awaaz sunna achha rahega.', '{x} को कॉल करके हाल पूछिए। कॉल छूटने का मतलब गड़बड़ नहीं, पर आज उनकी आवाज़ सुनना अच्छा रहेगा।'],
  ['Ask {x} to check the reading again later. If it stays outside the limits, plan a doctor visit.', '{x} se thodi der baad reading dobara lene ko kahein. Phir bhi seema se bahar rahe to doctor ko dikhayein.', '{x} से थोड़ी देर बाद रीडिंग दोबारा लेने को कहें। फिर भी सीमा से बाहर रहे तो डॉक्टर को दिखाएँ।'],
  ['Remind {x} about the medicine, and check there\'s enough at home.', '{x} ko dawai yaad dilayein, aur dekhein ki ghar mein kaafi hai.', '{x} को दवाई याद दिलाएँ, और देखें कि घर में काफ़ी है।'],
  ['Call {x} to ask how {x} is feeling. If it doesn\'t get better, plan a doctor visit.', '{x} ko call karke haal puchhiye. Aaram na ho to doctor ko dikhayein.', '{x} को कॉल करके हाल पूछिए। आराम न हो तो डॉक्टर को दिखाएँ।'],
  ['Said: "{x}"', 'Kaha: "{x}"', 'कहा: "{x}"'], ['Sent a message: "{x}"', 'Sandesh bheja: "{x}"', 'संदेश भेजा: "{x}"'], ['Medicine reported as missed', 'Dawai chhootne ki baat kahi', 'दवाई छूटने की बात कही'],
  ['{x} is outside the set limits', '{x} tay seema se bahar hai', '{x} तय सीमा से बाहर है'], ['Some answers were unclear', 'Kuch jawab saaf nahi the', 'कुछ जवाब साफ़ नहीं थे'], ['Call ended early', 'Call jaldi band hui', 'कॉल जल्दी बंद हुई'],
  ['No response during the call', 'Call mein koi jawab nahi', 'कॉल में कोई जवाब नहीं'], ['Tapped "Not now" when Saathi called', 'Saathi ki call par "Abhi nahi" dabaya', 'साथी की कॉल पर "अभी नहीं" दबाया'],
  ['Tapped "I\'m OK today" instead of a call', 'Call ki jagah "Aaj sab theek hai" dabaya', 'कॉल की जगह "आज सब ठीक है" दबाया'], ['Saathi couldn\'t reach them today', 'Aaj Saathi ki unse baat nahi ho payi', 'आज साथी की उनसे बात नहीं हो पाई'],
  ['Talked about how they feel (listen to the recording)', 'Apni tabiyat ke baare mein bataya (recording suniye)', 'अपनी तबीयत के बारे में बताया (रिकॉर्डिंग सुनिए)'], ['Left a voice message', 'Awaaz mein sandesh chhoda', 'आवाज़ में संदेश छोड़ा'],
  ['{x} has paused daily calls.', '{x} ne roz ki call roki hai.', '{x} ने रोज़ की कॉल रोकी है।'], ['📞 Saathi is calling {x} now.', '📞 Saathi abhi {x} ko call kar raha hai.', '📞 साथी अभी {x} को कॉल कर रहा है।'],
  ['Nothing yet today. {x}\'s call is at {y}.', 'Aaj abhi kuch nahi. {x} ki call {y} par hai.', 'आज अभी कुछ नहीं। {x} की कॉल {y} पर है।'],
  ['Saathi didn\'t call at {x} today. {y} can still start the call from the app.', 'Aaj {x} par Saathi ne call nahi ki. {y} app se call shuru kar sakte hain.', 'आज {x} पर साथी ने कॉल नहीं की। {y} ऐप से कॉल शुरू कर सकते हैं।'],
  ['No call today: Saathi calls {x} on {y}. Next call: {z}.', 'Aaj call nahi: Saathi {x} ko {y} ko call karta hai. Agli call: {z}.', 'आज कॉल नहीं: साथी {x} को {y} को कॉल करता है। अगली कॉल: {z}।'],
  ['{x} tapped "Not now" at {y}.', '{x} ne {y} par "Abhi nahi" dabaya.', '{x} ने {y} पर "अभी नहीं" दबाया।'], ['{x} didn\'t respond during the call at {y}.', '{x} ne {y} ki call mein jawab nahi diya.', '{x} ने {y} की कॉल में जवाब नहीं दिया।'],
  ['This doesn\'t mean something is wrong, and it doesn\'t mean everything is fine.', 'Iska matlab ye nahi ki kuch gadbad hai, na ye ki sab theek hai.', 'इसका मतलब यह नहीं कि कुछ गड़बड़ है, न यह कि सब ठीक है।'],
  ['Self-reported by {x}. Not a medical assessment.', '{x} ne khud bataya. Ye medical jaanch nahi hai.', '{x} ने खुद बताया। यह मेडिकल जाँच नहीं है।'],
  ['💬 Message', '💬 Sandesh', '💬 संदेश'], ['Message', 'Sandesh', 'संदेश'], ['🚨 Message from {x}', '🚨 {x} ka sandesh', '🚨 {x} का संदेश'],
  ['I contacted {x}', 'Maine {x} se baat ki', 'मैंने {x} से बात की'], ['✓ I contacted {x}', '✓ Maine {x} se baat ki', '✓ मैंने {x} से बात की'], ['Mark reviewed', 'Dekh liya', 'देख लिया'], ['Add a note', 'Note jodein', 'नोट जोड़ें'],
  ['Open: not reviewed yet', 'Khula: abhi kisi ne nahi dekha', 'खुला: अभी किसी ने नहीं देखा'], ['▶ Listen to {x}\'s voice', '▶ {x} ki awaaz suniye', '▶ {x} की आवाज़ सुनिए'], ['Loading…', 'Aa raha hai…', 'आ रहा है…'],
  ["Couldn't load the recording. Tap to try again", 'Recording nahi chali. Phir dabaiye', 'रिकॉर्डिंग नहीं चली। फिर दबाइए'],

  // this week and trends
  ['Check-ins', 'Check-ins', 'चेक-इन'], ['Blood pressure', 'Blood pressure', 'ब्लड प्रेशर'], ['Sugar', 'Sugar', 'शुगर'], ['BP', 'BP', 'बी पी'], ['Messages sent', 'Bheje sandesh', 'भेजे संदेश'], ['Medicine today', 'Aaj ki dawai', 'आज की दवाई'],
  ['{x} of {y} days', '{y} mein se {x} din', '{y} में से {x} दिन'], ['No readings', 'Koi reading nahi', 'कोई रीडिंग नहीं'], ['Average {x}', 'Ausat {x}', 'औसत {x}'],
  ['going up', 'badh raha', 'बढ़ रहा'], ['going down', 'ghat raha', 'घट रहा'], ['steady', 'barabar', 'बराबर'], ['{x} outside limits', '{x} seema se bahar', '{x} सीमा से बाहर'],
  ['Not missed', 'Nahi chhooti', 'नहीं छूटी'], ['Missed {x} times', '{x} baar chhooti', '{x} बार छूटी'], ['Missed 1 time', '1 baar chhooti', '1 बार छूटी'], ['Not yet', 'Abhi nahi', 'अभी नहीं'],
  ['BP outside the limits 3 times in a row', 'BP lagatar 3 baar seema se bahar', 'बी पी लगातार 3 बार सीमा से बाहर'], ['BP has been going up', 'BP badh raha hai', 'बी पी बढ़ रहा है'],
  ['Sugar outside the limits 3 times in a row', 'Sugar lagatar 3 baar seema se bahar', 'शुगर लगातार 3 बार सीमा से बाहर'], ['Sugar has been going up', 'Sugar badh rahi hai', 'शुगर बढ़ रही है'],
  ['Medicine missed several times this week', 'Is hafte dawai kai baar chhooti', 'इस हफ़्ते दवाई कई बार छूटी'], ['Last 3 readings: {x}', 'Pichhli 3 readings: {x}', 'पिछली 3 रीडिंग: {x}'],
  ['Ask {x} to check again. If it stays outside the limits, talk to the doctor soon.', '{x} se dobara check karne ko kahein. Phir bhi bahar rahe to jaldi doctor se baat karein.', '{x} से दोबारा जाँचने को कहें। फिर भी बाहर रहे तो जल्दी डॉक्टर से बात करें।'],
  ['🔍 Pattern noticed', '🔍 Ek pattern dikha', '🔍 एक पैटर्न दिखा'], ['Worth telling the doctor. This is not a diagnosis.', 'Doctor ko batana achha rahega. Ye bimari ki pehchan nahi hai.', 'डॉक्टर को बताना अच्छा रहेगा। यह बीमारी की पहचान नहीं है।'],
  ['Nothing has kept coming back.', 'Koi baat baar-baar nahi aayi.', 'कोई बात बार-बार नहीं आई।'], ['Counted from what was said in check-ins. Not a diagnosis.', 'Check-in mein kahi baaton se gina gaya. Ye jaanch nahi hai.', 'चेक-इन में कही बातों से गिना गया। यह जाँच नहीं है।'],
  ["On. Saathi looks for things that keep coming back in {x}'s check-ins.", 'Chalu. Saathi {x} ke check-in mein baar-baar aane wali baatein dhoondhta hai.', 'चालू। साथी {x} के चेक-इन में बार-बार आने वाली बातें ढूँढता है।'],
  ['⏳ Waiting for {x} to agree on their own phone.', '⏳ {x} ke apne phone par haan karne ka intezaar.', '⏳ {x} के अपने फ़ोन पर हाँ करने का इंतज़ार।'],
  ['Off. Saathi can look for things that keep coming back over months. {x} must agree too.', 'Band. Saathi mahino mein baar-baar aane wali baatein dhoondh sakta hai. {x} ki haan bhi chahiye.', 'बंद। साथी महीनों में बार-बार आने वाली बातें ढूँढ सकता है। {x} की हाँ भी चाहिए।'],
  ['Turn off', 'Band karein', 'बंद करें'], ['Ask {x}', '{x} se puchhein', '{x} से पूछें'], ['✨ Ask AI to look closer', '✨ AI se gehrai se dekhne ko kahein', '✨ AI से गहराई से देखने को कहें'], ['Looking…', 'Dekh rahe hain…', 'देख रहे हैं…'],
  ['The AI only reads made-up sample check-ins, never real ones.', 'AI sirf banaye hue sample check-in padhta hai, asli kabhi nahi.', 'AI सिर्फ़ बनाए हुए नमूना चेक-इन पढ़ता है, असली कभी नहीं।'], ['AI is not set up on the server.', 'Server par AI set nahi hai.', 'सर्वर पर AI सेट नहीं है।'],
  ['AI noticed, in {x} sample check-ins', 'AI ko {x} sample check-in mein ye dikha', 'AI को {x} नमूना चेक-इन में यह दिखा'], ['Nothing stood out.', 'Kuch khaas nahi dikha.', 'कुछ ख़ास नहीं दिखा।'],

  // notes, contacts, reminders
  ['Write a note for the family', 'Parivaar ke liye note likhiye', 'परिवार के लिए नोट लिखिए'], ['Add note', 'Note jodein', 'नोट जोड़ें'],
  ["No notes yet. Let the family know when you've spoken to {x}.", 'Abhi koi note nahi. {x} se baat ho to parivaar ko batayein.', 'अभी कोई नोट नहीं। {x} से बात हो तो परिवार को बताएँ।'],
  ['For example: "I spoke to {x} at 2 pm, all fine"', 'Jaise: "2 baje {x} se baat hui, sab theek"', 'जैसे: "2 बजे {x} से बात हुई, सब ठीक"'],
  ['Name', 'Naam', 'नाम'], ['e.g. Neighbour', 'jaise Padosi', 'जैसे पड़ोसी'], ['Relation', 'Rishta', 'रिश्ता'], ['Mobile number', 'Mobile number', 'मोबाइल नंबर'], ['Add', 'Jodein', 'जोड़ें'], ['Remove', 'Hatayein', 'हटाएँ'],
  ['Someone who can check on {x} quickly, like a neighbour or a relative close by. They show as call buttons on {x}\'s phone, and next to urgent messages here.', 'Koi jo {x} ko jaldi dekh sake, jaise padosi ya paas ka rishtedar. {x} ke phone par ye call button banenge.', 'कोई जो {x} को जल्दी देख सके, जैसे पड़ोसी या पास का रिश्तेदार। {x} के फ़ोन पर ये कॉल बटन बनेंगे।'],
  ['No one added yet. Add a neighbour or relative who lives close to {x}.', 'Abhi koi nahi. {x} ke paas rehne wale padosi ya rishtedar ko jodein.', 'अभी कोई नहीं। {x} के पास रहने वाले पड़ोसी या रिश्तेदार को जोड़ें।'],
  ['Remove this contact?', 'Ye contact hatayein?', 'यह संपर्क हटाएँ?'], ['Please fill in name, who they are, and the number', 'Naam, rishta aur number bhariye', 'नाम, रिश्ता और नंबर भरिए'], ['Added {x}', '{x} jud gaye', '{x} जुड़ गए'],
  ['For example, BP ki goli', 'Jaise, BP ki goli', 'जैसे, बी पी की गोली'], ['Time', 'Samay', 'समय'], ['No reminders yet.', 'Abhi koi reminder nahi.', 'अभी कोई रिमाइंडर नहीं।'],
  ['Saathi reminds {x} on the phone at these times. If {x} doesn\'t tap "Le li" within an hour, it shows here as not confirmed.', 'Saathi in samay par {x} ko phone par yaad dilata hai. Ek ghante mein "Le li" na dabayein to yahan "confirm nahi" dikhega.', 'साथी इन समय पर {x} को फ़ोन पर याद दिलाता है। एक घंटे में "ले ली" न दबाएँ तो यहाँ "पक्का नहीं" दिखेगा।'],
  ['Remove this reminder?', 'Ye reminder hatayein?', 'यह रिमाइंडर हटाएँ?'], ['Write the medicine name, for example BP ki goli', 'Dawai ka naam likhiye, jaise BP ki goli', 'दवाई का नाम लिखिए, जैसे बी पी की गोली'], ['Reminder added for {x}', '{x} ka reminder jud gaya', '{x} का रिमाइंडर जुड़ गया'],
  ['⏰ Due now', '⏰ Abhi lena hai', '⏰ अभी लेनी है'], ['⏰ Snoozed', '⏰ Thodi der mein', '⏰ थोड़ी देर में'], ['✔ Taken', '✔ Le li', '✔ ले ली'], ['Not confirmed', 'Confirm nahi', 'पक्का नहीं'], ['Due now', 'Abhi lena hai', 'अभी लेनी है'],

  // details and privacy
  ['Call', 'Call', 'कॉल'], ['Calls', 'Calls', 'कॉल'], ['Voice recordings', 'Awaaz ki recording', 'आवाज़ की रिकॉर्डिंग'], ['Family linked', 'Jude hue log', 'जुड़े हुए लोग'], ['Phone', 'Phone', 'फ़ोन'], ['Language', 'Bhasha', 'भाषा'], ['Voice', 'Awaaz', 'आवाज़'],
  ['On', 'Chalu', 'चालू'], ['Off', 'Band', 'बंद'], ['Paused', 'Ruka hua', 'रुका हुआ'],
  ['{x} at {y}, once {z} signs in', '{z} ke sign in karne ke baad, {x} {y} par', '{z} के साइन इन करने के बाद, {x} {y} पर'], ['{x} at {y}, in the app', '{x} {y} par, app mein', '{x} {y} पर, ऐप में'], ['{x} at {y}, phone call and app', '{x} {y} par, phone call aur app', '{x} {y} पर, फ़ोन कॉल और ऐप'],
  ['✏️ Change details', '✏️ Details badlein', '✏️ जानकारी बदलें'], ['▶ Show the welcome steps again', '▶ Shuruaati kadam phir dikhayein', '▶ शुरुआती कदम फिर दिखाएँ'],
  ['Delete history', 'History mitayein', 'इतिहास मिटाएँ'], ['Remove from Saathi', 'Saathi se hatayein', 'साथी से हटाएँ'], ['Remove {x} from Saathi', '{x} ko Saathi se hatayein', '{x} को साथी से हटाएँ'],
  ['{x} must agree on their own phone. Nothing is deleted until then.', '{x} ko apne phone par haan karni hogi. Tab tak kuch nahi mitega.', '{x} को अपने फ़ोन पर हाँ करनी होगी। तब तक कुछ नहीं मिटेगा।'],
  ["{x} hasn't signed in yet, so you can remove this at once.", '{x} ne abhi sign in nahi kiya, isliye aap ise turant hata sakte hain.', '{x} ने अभी साइन इन नहीं किया, इसलिए आप इसे तुरंत हटा सकते हैं।'],
  ['Asked {x}. Nothing is deleted until they agree.', '{x} se pucha gaya. Unki haan tak kuch nahi mitega.', '{x} से पूछा गया। उनकी हाँ तक कुछ नहीं मिटेगा।'],
  ['Ask {x} to delete all check-ins, recordings and notes? This cannot be undone once they agree.', '{x} se saare check-in, recording aur note mitane ko puchhein? Unki haan ke baad wapas nahi aayenge.', '{x} से सारे चेक-इन, रिकॉर्डिंग और नोट मिटाने को पूछें? उनकी हाँ के बाद वापस नहीं आएँगे।'],
  ['Ask {x} to remove their account and everything in it? This cannot be undone once they agree.', '{x} se unka account aur sab kuch hatane ko puchhein? Unki haan ke baad wapas nahi aayega.', '{x} से उनका खाता और सब कुछ हटाने को पूछें? उनकी हाँ के बाद वापस नहीं आएगा।'],
  ['➕ Follow another elder (e.g. Nani)', '➕ Ek aur bujurg jodein (jaise Nani)', '➕ एक और बुज़ुर्ग जोड़ें (जैसे नानी)'], ['❓ How to use Saathi', '❓ Saathi kaise use karein', '❓ साथी कैसे इस्तेमाल करें'],
  ['Self-reported information only. Saathi gives no medical advice and cannot detect a fall or emergency if the elder cannot answer.', 'Ye sirf khud batayi jaankari hai. Saathi ilaaj ki salah nahi deta aur jawab na mil paye to girna ya emergency nahi pehchan sakta.', 'यह सिर्फ़ खुद बताई जानकारी है। साथी इलाज की सलाह नहीं देता और जवाब न मिले तो गिरना या इमरजेंसी नहीं पहचान सकता।'],
  ['Self-reported information only. Saathi gives no medical advice.', 'Ye sirf khud batayi jaankari hai. Saathi ilaaj ki salah nahi deta.', 'यह सिर्फ़ खुद बताई जानकारी है। साथी इलाज की सलाह नहीं देता।'],
  ['Log out', 'Log out', 'लॉग आउट'],
  ['Log out? To sign in again you will need a family code from your parent\'s phone.', 'Log out karein? Dobara aane ke liye parent ke phone se family code chahiye.', 'लॉग आउट करें? दोबारा आने के लिए माता-पिता के फ़ोन से परिवार का कोड चाहिए।'],
  ['Your parent has not signed in yet. If you log out now you cannot get back to this setup. Log out anyway?', 'Aapke parent ne abhi sign in nahi kiya. Abhi log out kiya to is setup par wapas nahi aa sakte. Phir bhi log out karein?', 'आपके माता-पिता ने अभी साइन इन नहीं किया। अभी लॉग आउट किया तो इस सेटअप पर वापस नहीं आ सकते। फिर भी लॉग आउट करें?'],

  // history
  ["{x}'s check-ins", '{x} ke check-in', '{x} के चेक-इन'], ['Dates', 'Tareekh', 'तारीख़'], ['7 days', '7 din', '7 दिन'], ['30 days', '30 din', '30 दिन'], ['90 days', '90 din', '90 दिन'], ['Choose dates', 'Tareekh chunein', 'तारीख़ चुनें'],
  ['From', 'Se', 'से'], ['To', 'Tak', 'तक'], ['Show', 'Dikhayein', 'दिखाएँ'], ['Everything', 'Sab', 'सब'], ['Messages', 'Sandesh', 'संदेश'], ['⚠️ Concerns only', '⚠️ Sirf chinta wali', '⚠️ सिर्फ़ चिंता वाली'],
  ['Show as a table', 'Table mein dikhayein', 'तालिका में दिखाएँ'], ['For the dates above. Copy it and paste it into a message or show it at the visit.', 'Upar ki tareekhon ke liye. Copy karke message mein bhejein ya doctor ko dikhayein.', 'ऊपर की तारीख़ों के लिए। कॉपी करके संदेश में भेजें या डॉक्टर को दिखाएँ।'],
  ['📋 Copy summary for doctor', '📋 Doctor ki summary copy karein', '📋 डॉक्टर का सार कॉपी करें'], ['Preview', 'Dekhein', 'देखें'], ['Timeline', 'Din-ba-din', 'दिन-ब-दिन'],
  ['Self-reported by the elder in Saathi calls. Not a medical record.', 'Bujurg ne Saathi call mein khud bataya. Ye medical record nahi hai.', 'बुज़ुर्ग ने साथी कॉल में खुद बताया। यह मेडिकल रिकॉर्ड नहीं है।'],
  ['The start date is after the end date', 'Shuru ki tareekh aakhri tareekh ke baad hai', 'शुरू की तारीख़ आख़िरी तारीख़ के बाद है'], ['Set limits', 'Tay seema', 'तय सीमा'], ['⚠️ Outside the set limits', '⚠️ Tay seema se bahar', '⚠️ तय सीमा से बाहर'],
  ['{x}. Charts and the summary cover every check-in in these dates; the filters change the timeline only.', '{x}. Chart aur summary mein in tareekhon ke sab check-in hain; filter sirf neeche ki list badalte hain.', '{x}। चार्ट और सार में इन तारीख़ों के सब चेक-इन हैं; फ़िल्टर सिर्फ़ नीचे की सूची बदलते हैं।'],
  ["{x} has turned off sharing. Charts and the doctor summary are hidden; you only see messages {x} chose to send.", '{x} ne sharing band ki hai. Chart aur summary chhupi hain; sirf {x} ke bheje sandesh dikhte hain.', '{x} ने साझा करना बंद किया है। चार्ट और सार छुपे हैं; सिर्फ़ {x} के भेजे संदेश दिखते हैं।'],
  ['Waiting for {x} to sign in', '{x} ke sign in karne ka intezaar', '{x} के साइन इन करने का इंतज़ार'], ['No check-ins in these dates', 'In tareekhon mein koi check-in nahi', 'इन तारीख़ों में कोई चेक-इन नहीं'],
  ["Check-ins, readings and the doctor summary appear here after {x}'s first call.", '{x} ki pehli call ke baad check-in, reading aur doctor summary yahan dikhenge.', '{x} की पहली कॉल के बाद चेक-इन, रीडिंग और डॉक्टर का सार यहाँ दिखेंगे।'],
  ["They appear here after {x}'s next call.", '{x} ki agli call ke baad yahan dikhenge.', '{x} की अगली कॉल के बाद यहाँ दिखेंगे।'],
  ['Nothing for these dates.', 'In tareekhon mein kuch nahi.', 'इन तारीख़ों में कुछ नहीं।'], ['Nothing for these dates and filters.', 'In tareekhon aur filter mein kuch nahi.', 'इन तारीख़ों और फ़िल्टर में कुछ नहीं।'],
  ['👍 All fine', '👍 Sab theek', '👍 सब ठीक'], ['Tapped "I\'m OK today" instead of a call. No readings.', 'Call ki jagah "Aaj sab theek hai" dabaya. Koi reading nahi.', 'कॉल की जगह "आज सब ठीक है" दबाया। कोई रीडिंग नहीं।'], ['Tapped "Not now"', '"Abhi nahi" dabaya', '"अभी नहीं" दबाया'],
  ['Feeling fine', 'Tabiyat theek', 'तबीयत ठीक'], ['Feeling not clear', 'Tabiyat saaf nahi', 'तबीयत साफ़ नहीं'], ['Medicine taken', 'Dawai le li', 'दवाई ले ली'], ['Medicine missed', 'Dawai chhooti', 'दवाई छूटी'], ['Medicine not reported', 'Dawai ka bataya nahi', 'दवाई का बताया नहीं'],
  ['No readings in these dates.', 'In tareekhon mein koi reading nahi.', 'इन तारीख़ों में कोई रीडिंग नहीं।'], ['No BP readings in these dates.', 'In tareekhon mein BP reading nahi.', 'इन तारीख़ों में बी पी रीडिंग नहीं।'], ['No sugar readings in these dates.', 'In tareekhon mein sugar reading nahi.', 'इन तारीख़ों में शुगर रीडिंग नहीं।'],
  ['Select the text below and copy it', 'Neeche ka text chunkar copy karein', 'नीचे का टेक्स्ट चुनकर कॉपी करें'], ['Copied. Paste it into a message to the doctor.', 'Copy ho gaya. Doctor ko message mein bhejein.', 'कॉपी हो गया। डॉक्टर को संदेश में भेजें।'],

  // guide and messages that pop up
  ["You're linked to {x}", 'Aap {x} se jud gaye', 'आप {x} से जुड़ गए'], ['Stay close, every day', 'Har din paas rahiye', 'हर दिन पास रहिए'], ['Red cards come first', 'Laal card sabse pehle', 'लाल कार्ड सबसे पहले'], ['See the pattern', 'Pattern dekhiye', 'पैटर्न देखिए'],
  ['Set things up for {x}', '{x} ke liye taiyari karein', '{x} के लिए तैयारी करें'], ["Don't miss anything", 'Kuch na chhootne dein', 'कुछ न छूटने दें'], ['{x} decides', '{x} tay karte hain', '{x} तय करते हैं'], ['Your elder decides', 'Aapke bujurg tay karte hain', 'आपके बुज़ुर्ग तय करते हैं'],
  ["After each daily check-in you'll see how {x} is feeling, medicine, and any BP or sugar reading {x} gave. It's what {x} said, not a medical assessment.", 'Har check-in ke baad aap dekhenge {x} ki tabiyat, dawai aur BP ya sugar. Ye {x} ki kahi baat hai, medical jaanch nahi.', 'हर चेक-इन के बाद आप देखेंगे {x} की तबीयत, दवाई और बी पी या शुगर। यह {x} की कही बात है, मेडिकल जाँच नहीं।'],
  ["Next you add your parent's name, number and call time, and give them a short code. Then, after each daily check-in, you'll see how they are feeling, medicine, and any BP or sugar reading they gave. It's what they said, not a medical assessment.", 'Aage aap parent ka naam, number aur call ka samay jodenge aur unhe ek chhota code denge. Phir har check-in ke baad unki tabiyat, dawai aur reading dikhegi. Ye unki kahi baat hai, medical jaanch nahi.', 'आगे आप माता-पिता का नाम, नंबर और कॉल का समय जोड़ेंगे और उन्हें एक छोटा कोड देंगे। फिर हर चेक-इन के बाद उनकी तबीयत, दवाई और रीडिंग दिखेगी। यह उनकी कही बात है, मेडिकल जाँच नहीं।'],
  ['A message from {x}, or a check-in that needs attention, shows at the top in red with a suggested next step. Tap "I contacted {x}" or "Mark reviewed" so the rest of the family knows it\'s handled.', '{x} ka sandesh ya dhyan wali check-in sabse upar laal mein dikhti hai. "Maine {x} se baat ki" ya "Dekh liya" dabayein taaki baaki parivaar ko pata ho.', '{x} का संदेश या ध्यान वाली चेक-इन सबसे ऊपर लाल में दिखती है। "मैंने {x} से बात की" या "देख लिया" दबाएँ ताकि बाकी परिवार को पता हो।'],
  ['"This week" and the trend cards show changes over several days. History has charts and "Copy summary for doctor" for the next visit.', '"Is hafte" aur trend card kai dinon ka badlav dikhate hain. History mein chart aur doctor ki summary hai.', '"इस हफ़्ते" और ट्रेंड कार्ड कई दिनों का बदलाव दिखाते हैं। इतिहास में चार्ट और डॉक्टर का सार है।'],
  ["Add medicine reminders and people nearby (a neighbour or a relative close by). They appear on {x}'s phone as reminders and one-tap call buttons.", 'Dawai ki yaad aur paas ke log jodein. Ye {x} ke phone par reminder aur ek-tap call button bante hain.', 'दवाई की याद और पास के लोग जोड़ें। ये {x} के फ़ोन पर रिमाइंडर और एक-टैप कॉल बटन बनते हैं।'],
  ['Turn on notifications to hear about messages even when Saathi is closed. If you look after more than one person, use "➕ Follow another elder".', 'Notification chalu karein taaki Saathi band ho tab bhi sandesh pata chale. Ek se zyada logon ke liye "➕ Ek aur bujurg jodein" use karein.', 'सूचनाएँ चालू करें ताकि साथी बंद हो तब भी संदेश पता चले। एक से ज़्यादा लोगों के लिए "➕ एक और बुज़ुर्ग जोड़ें" इस्तेमाल करें।'],
  ["{x} can turn sharing off at any time. Then you'll only see the messages {x} chooses to send.", '{x} kabhi bhi sharing band kar sakte hain. Tab aapko sirf {x} ke bheje sandesh dikhenge.', '{x} कभी भी साझा करना बंद कर सकते हैं। तब आपको सिर्फ़ {x} के भेजे संदेश दिखेंगे।'],
  ["Let's start ✓", 'Shuru karein ✓', 'शुरू करें ✓'], ['Skip', 'Chhodein', 'छोड़ें'], ['{x} of {y}', '{y} mein se {x}', '{y} में से {x}'],
  ['Settings were updated', 'Settings badal gayi', 'सेटिंग बदल गई'], ['This account was removed', 'Ye account hata diya gaya', 'यह खाता हटा दिया गया'], ['The history was deleted', 'History mita di gayi', 'इतिहास मिटा दिया गया'],
  ['🚨 New message', '🚨 Naya sandesh', '🚨 नया संदेश'], ['New check-in', 'Nayi check-in', 'नई चेक-इन'], ['{x} marked it {y}', '{x} ne ise {y} mark kiya', '{x} ने इसे {y} मार्क किया'], ['📝 New note from {x}', '📝 {x} ka naya note', '📝 {x} का नया नोट'],
  ['Something went wrong. Please try again.', 'Kuch gadbad hui. Phir koshish karein.', 'कुछ गड़बड़ हुई। फिर कोशिश करें।'],

  // more lines from the server and cards
  ['Compared with the week before. Self-reported, not a medical assessment.', 'Pichhle hafte se tulna. Khud bataya hua, medical jaanch nahi.', 'पिछले हफ़्ते से तुलना। खुद बताया हुआ, मेडिकल जाँच नहीं।'],
  ['Systolic', 'Upar wala', 'ऊपर वाला'], ['Diastolic', 'Neeche wala', 'नीचे वाला'], ['Date', 'Tareekh', 'तारीख़'],
  ['· ended early', '· jaldi band hui', '· जल्दी बंद हुई'], ['Allowed', 'Ijaazat hai', 'इजाज़त है'],
  ['Added by {x}', '{x} ne joda', '{x} ने जोड़ा'], ['Reviewed by {x}', '{x} ne dekha', '{x} ने देखा'], ['{x} contacted {y}', '{x} ne {y} se baat ki', '{x} ने {y} से बात की'],
  ['Saathi tried {x} times ({y}): {z}', 'Saathi ne {x} baar koshish ki ({y}): {z}', 'साथी ने {x} बार कोशिश की ({y}): {z}'],
  ['no answer {x} times', '{x} baar jawab nahi', '{x} बार जवाब नहीं'], ['no answer 1 time', '1 baar jawab nahi', '1 बार जवाब नहीं'],
  ['"Not now" {x} times', '{x} baar "Abhi nahi"', '{x} बार "अभी नहीं"'], ['"Not now" 1 time', '1 baar "Abhi nahi"', '1 बार "अभी नहीं"'],
  ['Not a sign that something is wrong, or that all is fine.', 'Iska matlab na gadbad hai, na sab theek.', 'इसका मतलब न गड़बड़ है, न सब ठीक।'],
  ['The last 3 readings average {x}, up from {y} for the 3 before.', 'Pichhli 3 readings ka ausat {x}, pehle 3 ka {y} tha.', 'पिछली 3 रीडिंग का औसत {x}, पहले 3 का {y} था।'],
  ['In the last 7 days: {x}.', 'Pichhle 7 din mein: {x}.', 'पिछले 7 दिन में: {x}।'],
  ['said medicine was missed in {x} check-ins', '{x} check-in mein dawai chhootne ki baat', '{x} चेक-इन में दवाई छूटने की बात'], ['said medicine was missed in 1 check-in', '1 check-in mein dawai chhootne ki baat', '1 चेक-इन में दवाई छूटने की बात'],
  ['{x} reminders not confirmed', '{x} reminder confirm nahi', '{x} रिमाइंडर पक्के नहीं'], ['1 reminder not confirmed', '1 reminder confirm nahi', '1 रिमाइंडर पक्का नहीं'],
  ['Ask {x} if something makes the medicine hard to take (running out, side effects, forgetting). A reminder at a better time may help.', '{x} se puchhein ki dawai lene mein kya dikkat hai (khatam hona, asar, bhoolna). Sahi samay ka reminder madad kar sakta hai.', '{x} से पूछें कि दवाई लेने में क्या दिक्कत है (ख़त्म होना, असर, भूलना)। सही समय का रिमाइंडर मदद कर सकता है।'],
  ['Mentioned {x} on {y} days this week', 'Is hafte {y} din {x} ki baat ki', 'इस हफ़्ते {y} दिन {x} की बात की'], ['Days: {x}', 'Din: {x}', 'दिन: {x}'],
  ['dizziness', 'chakkar', 'चक्कर'], ['pain', 'dard', 'दर्द'], ['weakness', 'kamzori', 'कमज़ोरी'], ['fever', 'bukhar', 'बुख़ार'], ['vomiting', 'ulti', 'उल्टी'], ['cough', 'khansi', 'खाँसी'],
  ['your elder', 'aapke bujurg', 'आपके बुज़ुर्ग'], ['them', 'unse', 'उनसे'],
  ['⏳ Waiting for {x} to agree to being removed (asked by {y}).', '⏳ Hatane ke liye {x} ki haan ka intezaar ({y} ne pucha).', '⏳ हटाने के लिए {x} की हाँ का इंतज़ार ({y} ने पूछा)।'],
  ['⏳ Waiting for {x} to agree to deleting the history (asked by {y}).', '⏳ History mitane ke liye {x} ki haan ka intezaar ({y} ne pucha).', '⏳ इतिहास मिटाने के लिए {x} की हाँ का इंतज़ार ({y} ने पूछा)।'],
  ['🆘 People nearby updated by {x}', '🆘 {x} ne paas ke log badle', '🆘 {x} ने पास के लोग बदले'], ['💊 Reminders updated by {x}', '💊 {x} ne reminders badle', '💊 {x} ने रिमाइंडर बदले'],
  ['{x} chose to keep the data', '{x} ne data rakhna chuna', '{x} ने डेटा रखना चुना'],

  ['call ended early', 'call jaldi band hui', 'कॉल जल्दी बंद हुई'], ['ended early', 'jaldi band hui', 'जल्दी बंद हुई'], ['self-reported', 'khud bataya', 'खुद बताया'],
  ["Your elder can turn sharing off at any time. Then you'll only see the messages your elder chooses to send.", 'Aapke bujurg kabhi bhi sharing band kar sakte hain. Tab aapko sirf unke bheje sandesh dikhenge.', 'आपके बुज़ुर्ग कभी भी साझा करना बंद कर सकते हैं। तब आपको सिर्फ़ उनके भेजे संदेश दिखेंगे।'],

  // phone notifications card
  ['🔔 Phone notifications', '🔔 Phone notifications', '🔔 फ़ोन सूचनाएँ'], ['📲 Install Saathi', '📲 Saathi install karein', '📲 साथी इंस्टॉल करें'],
  ['On iPhone: tap Share ⬆️, then "Add to Home Screen".', 'iPhone par: Share ⬆️ dabayein, phir "Add to Home Screen".', 'iPhone पर: Share ⬆️ दबाएँ, फिर "Add to Home Screen"।'],
  ["This browser can't show Saathi notifications here. Open Saathi on localhost or an https address.", 'Ye browser yahan Saathi ke notification nahi dikha sakta.', 'यह ब्राउज़र यहाँ साथी की सूचनाएँ नहीं दिखा सकता।'],
  ['Notifications are blocked for this site. Allow them in the browser settings.', 'Is site ke notification band hain. Browser settings mein chalu karein.', 'इस साइट की सूचनाएँ बंद हैं। ब्राउज़र सेटिंग में चालू करें।'],
  ["✔ On. You'll get a notification when {x} sends a message, when a check-in needs attention, and when Saathi can't reach {x}.", '✔ Chalu. {x} sandesh bhejein, check-in dhyan wali ho, ya Saathi ki {x} se baat na ho, to notification aayega.', '✔ चालू। {x} संदेश भेजें, चेक-इन ध्यान वाली हो, या साथी की {x} से बात न हो, तो सूचना आएगी।'],
  ["Get a notification on this phone when {x} sends a message, when a check-in needs attention, or when Saathi can't reach {x}, even when the app is closed.", '{x} sandesh bhejein, check-in dhyan wali ho, ya Saathi ki {x} se baat na ho, to is phone par notification paayein, app band ho tab bhi.', '{x} संदेश भेजें, चेक-इन ध्यान वाली हो, या साथी की {x} से बात न हो, तो इस फ़ोन पर सूचना पाएँ, ऐप बंद हो तब भी।'],
  ['🔔 Turn on', '🔔 Chalu karein', '🔔 चालू करें'],

  ['Asked to speak to the family: please call', 'Parivaar se baat karni hai: call karein', 'परिवार से बात करनी है: कॉल करें'],
  ['Not sure what they meant: {x}', 'Matlab samajh nahi aaya: {x}', 'मतलब समझ नहीं आया: {x}'],
  ['Will take the medicine later', 'Dawai baad mein lenge', 'दवाई बाद में लेंगे'], ['Not sure about the medicine', 'Dawai ka pakka nahi', 'दवाई का पक्का नहीं'],

  // days and small words
  ['Today', 'Aaj', 'आज'], ['today', 'aaj', 'आज'], ['message', 'sandesh', 'संदेश'], ['check-in', 'check-in', 'चेक-इन'],
  ['Mon', 'Som', 'सोम'], ['Tue', 'Mangal', 'मंगल'], ['Wed', 'Budh', 'बुध'], ['Thu', 'Guru', 'गुरु'], ['Fri', 'Shukra', 'शुक्र'], ['Sat', 'Shani', 'शनि'], ['Sun', 'Ravi', 'रवि'],
  ['Monday', 'Somvaar', 'सोमवार'], ['Tuesday', 'Mangalvaar', 'मंगलवार'], ['Wednesday', 'Budhvaar', 'बुधवार'], ['Thursday', 'Guruvaar', 'गुरुवार'], ['Friday', 'Shukravaar', 'शुक्रवार'], ['Saturday', 'Shanivaar', 'शनिवार'], ['Sunday', 'Ravivaar', 'रविवार'],
];

const FAMILY_SCREENS = ['t-start', 't-setup', 't-link', 't-family', 't-history', 't-guide', 't-onboard'];
// Written by people, or meant for the doctor: never translated
const F_SKIP = '[data-raw], .langswitch, #doctorPreview, #doctorText, textarea, pre, script, style, video';
const fEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const F_EXACT = new Map(), F_PATTERNS = [];
for (const [from, latin, deva] of F) {
  if (!/\{\w\}/.test(from)) { F_EXACT.set(from, [latin, deva]); continue; }
  const names = [];
  const re = new RegExp('^' + from.split(/(\{\w\})/).map(p => {
    const m = p.match(/^\{(\w)\}$/);
    if (!m) return fEsc(p);
    if (names.includes(m[1])) return `\\${names.indexOf(m[1]) + 1}`;   // the same name again in one line
    names.push(m[1]); return '(.{1,90}?)';
  }).join('') + '$');
  F_PATTERNS.push({ re, names, to: [latin, deva], fixed: from.replace(/\{\w\}/g, '').length });
}
F_PATTERNS.sort((a, b) => b.fixed - a.fixed);   // the most particular pattern first

// "13 Nov" in Hindi writing
const F_MONTHS = { Jan: 'जनवरी', Feb: 'फ़रवरी', Mar: 'मार्च', Apr: 'अप्रैल', May: 'मई', Jun: 'जून', Jul: 'जुलाई', Aug: 'अगस्त', Sep: 'सितंबर', Sept: 'सितंबर', Oct: 'अक्टूबर', Nov: 'नवंबर', Dec: 'दिसंबर' };
const fDate = (s, which) => which === 1 ? s.replace(/(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec)\b/g, (_, d, m) => `${d} ${F_MONTHS[m]}`) : s;

// which: 0 Hinglish, 1 Hindi. Returns the English unchanged when there is no translation.
function fTr(text, which, depth = 0) {
  const s = text.replace(/\s+/g, ' ').trim();
  if (!s || depth > 6 || !/[A-Za-z]/.test(s)) return text;
  const exact = F_EXACT.get(s);
  if (exact) return exact[which];
  // a picture in front of a label: "📞 Check-ins"
  const icon = s.match(/^([^A-Za-z0-9"“(\u0900-\u097F]+\s)(.+)$/u);
  if (icon) { const rest = fTr(icon[2], which, depth + 1); if (rest !== icon[2]) return icon[1] + rest; }
  const reading = s.match(/^(BP|Sugar) (\d.*)$/);   // a number, not a medicine called "BP ki goli"
  if (reading) return `${which ? (reading[1] === 'BP' ? 'बी पी' : 'शुगर') : reading[1]} ${reading[2]}`;
  // several quoted answers in one line: take them one at a time, or the first pattern swallows them all
  if (s.includes('" · ')) return s.split(' · ').map(x => fTr(x, which, depth + 1)).join(' · ');
  for (const p of F_PATTERNS) {
    const m = s.match(p.re);
    if (m) return p.to[which].replace(/\{(\w)\}/g, (_, n) => fTr(m[p.names.indexOf(n) + 1], which, depth + 1));
  }
  const range = s.match(/^(\d{1,2} \w+) to (\d{1,2} \w+)$/);
  if (range) return fDate(`${range[1]} ${which ? 'से' : 'se'} ${range[2]}`, which);
  // lines joined from parts: "All okay · 9:00", "Mon, Wed", two sentences
  for (const [split, join] of [[/ · /, ' · '], [/(?<=[.?!]) (?=[A-Z"📞])/, ' '], [/, /, ', ']]) {
    const parts = s.split(split);
    if (parts.length > 1) {
      const out = parts.map(x => fTr(x, which, depth + 1));
      if (out.some((x, i) => x !== parts[i])) return out.join(join);
    }
  }
  const stop = s.match(/^(.+?)[.]$/);
  if (stop) { const body = fTr(stop[1], which, depth + 1); if (body !== stop[1]) return body + (which ? '।' : '.'); }
  return fDate(text, which);
}

const fLang = () => typeof store !== 'undefined' && store.role === 'family' && FAMILY_SCREENS.includes(document.body.dataset.screen) && li() !== 2 ? li() : null;
// a note's author and words are theirs; only its date line and the "no notes yet" line are ours
const fNote = el => el?.closest('#noteList li:not(.empty)') && !el.closest('.meta');
function fText(node) {
  if (node.parentElement?.closest(F_SKIP) || fNote(node.parentElement)) return;
  if (node.nodeValue !== node.__shown) node.__en = node.nodeValue;   // the app wrote something new here
  const which = fLang(), en = node.__en;
  const out = which === null ? en : (() => {
    const t = fTr(en, which);
    return t === en ? en : en.match(/^\s*/)[0] + t + en.match(/\s*$/)[0];
  })();
  node.__shown = out;
  if (node.nodeValue !== out) node.nodeValue = out;
}
function fAttr(el, name) {
  if (el.closest(F_SKIP.replace('textarea, ', ''))) return;
  const key = `__en_${name}`, shown = `__shown_${name}`, now = el.getAttribute(name);
  if (now === null) return;
  if (now !== el[shown]) el[key] = now;
  const which = fLang(), out = which === null ? el[key] : fTr(el[key], which);
  el[shown] = out;
  if (now !== out) el.setAttribute(name, out);
}
function fWalk(root) {
  if (root.nodeType === 3) return fText(root);
  if (root.nodeType !== 1) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) fText(n);
  for (const name of ['placeholder', 'aria-label']) [root, ...root.querySelectorAll(`[${name}]`)].forEach(el => el.hasAttribute?.(name) && fAttr(el, name));
}
const fRefresh = () => fWalk(document.body);
new MutationObserver(list => {
  for (const m of list) {
    if (m.type === 'characterData') fText(m.target);
    else if (m.type === 'attributes') fAttr(m.target, m.attributeName);
    else m.addedNodes.forEach(fWalk);
  }
}).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'aria-label'] });
const fConfirm = window.confirm.bind(window);
window.confirm = msg => fConfirm(fLang() === null ? msg : fTr(msg, fLang()));
