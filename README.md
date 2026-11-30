# Saathi

**A voice-first daily wellbeing call for elders, with a calm dashboard for their family.**
Built for the Wispr x Scaler hackathon, Round 2 (theme: Healthcare access).

Sharma ji (65+, lives alone) gets a short, simulated call in Hindi/Hinglish. His daughter Priya and son Rohit see what he *actually said*, what needs attention, and what to do next.

> ⚠️ **Prototype.** The call is simulated in the browser. All data is sample or self-reported. Saathi gives no medical advice, is not an emergency service, and **cannot detect a fall or emergency if the elder cannot answer or speak.** For urgent help, call 112.

## 📸 Screenshots

| Elder View | Message sent | Family View |
|---|---|---|
| ![Elder View](screenshots/1-elder-view.png) | ![Message sent](screenshots/2-message-sent.png) | ![Family View](screenshots/3-family-view.png) |

| History | Health Profile |
|---|---|
| ![History](screenshots/4-history.png) | ![Health Profile](screenshots/5-health-profile.png) |

*Sample data shown: seven days of check-ins, with confirmed blood pressure and blood sugar readings charted in History. Screenshots are taken from the running prototype.*

## 🚀 Run it (one command)

```bash
docker compose up --build
```

Then open **http://localhost:3000**. No API keys, no accounts, no `.env` needed (see `.env.example`).

No Docker? Open `index.html` in Chrome, or serve the folder with any static server.

## 🎬 Try the demo

1. **👴 Elder View** → tick *Daily calls are on* and *Family sharing is on* → **📞 Start today's call** → **Answer**.
2. Speak (🎤 Tap to speak) or type. Try a normal reply, a headache, or a BP such as "150 over 95", then correct it ("nahi, 140 over 90").
3. Tap **🗣️ Talk to Saathi** to leave a free message for the family. Saathi reads it back before sending.
4. Use **Load sample data** (seven days of check-ins with BP and sugar readings) under *Demo controls* if the pages look empty, or **Reset all data** to start clean.
5. Switch to **👪 Family View**, **🕒 History** and **🩺 Health Profile** to see the same records everywhere.

## ✨ What it does

- 🗣️ **Hindi / Hinglish voice call** using the browser's Web Speech API, with a typed fallback at every step
- ✅ **Read-back before saving**: a BP or sugar reading counts only after Sharma ji confirms it
- 🚦 **Rule-based alert levels** (Routine, Attention, Urgent, Unknown): no AI decides these
- 👪 **Family View**: what Papa reported, why it needs attention, suggested next step, Call Papa, Mark as reviewed or contacted, family notes
- 🔁 **Unresolved concerns stay open** until the family reviews them, even if a later call goes well
- 🕒 **History**: timeline, filters, confirmed readings chart, collapsible conversations, copy-for-doctor summary
- 🩺 **Health profile**: conditions, medicines, allergies, doctor, emergency contact, alert limits ("Not set" is never "normal")
- 🔒 **Separate consent** for calls, sharing and voice recording. With sharing off, only Sharma ji's own help message reaches the family
- 📵 **A missed or declined call is never treated as an emergency**

## 🧱 How it is built

Plain HTML, CSS and JavaScript served by nginx. No backend, no database.
Demo data lives in the browser (`localStorage`, recordings in IndexedDB).

| File | Purpose |
|---|---|
| `index.html`, `style.css`, `app.js` | the whole app |
| `Dockerfile`, `docker-compose.yml` | one-command run on port 3000 |

## 🚫 Honest limits

- The call is **simulated**; a real version would place phone calls from a server.
- Speech recognition needs **Chrome** and an internet connection. Voice quality depends on the voices installed on the device.
- Tested for **Hindi and Hinglish** only. Other Indian languages are planned.
- Alert limits are **illustrative**, not medical thresholds. Not a secure health-record system.
