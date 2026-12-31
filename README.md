<div align="center">

# Saathi

### A daily voice check-in for elders. The family knows how they really are.

Elders just talk, in **Hindi, Hinglish or English**. No forms, no typing.<br>
Saathi asks about health and medicines, and tells the family when something is wrong.

![Python](https://img.shields.io/badge/Python-FastAPI-009688?style=flat-square)
![SwiftUI](https://img.shields.io/badge/iPhone-SwiftUI-F05138?style=flat-square)
![Tests](https://img.shields.io/badge/tests-245%20passing-2ea44f?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-blue?style=flat-square)

Built **solo**. Reached the finale of **Scaler × Wispr · India Runs on Voice**.
<br>

<img src="docs/demo.gif" width="380" alt="Demo: the elder home and call screens, then the family alert, the day view, charts and the shareable health report">

<sub>Elder screens, then the family's alert, charts and the shareable health report. All names and readings are made-up sample data.</sub>

</div>

---

## 🔍 The problem

On a phone call, elders often say *"sab theek hai"*. Meanwhile a medicine is missed or BP goes up, and nobody notices. Many elders will not fill in a health app, but they will talk.

- **14.9 crore** people in India are aged 60 or above, and **1 in 5** live alone or only with a spouse ([UNFPA India Ageing Report 2023](https://india.unfpa.org/sites/default/files/pub-pdf/20230926_india_ageing_report_2023_web_version_.pdf)).
- One study of 2,840 patients found an average medicine adherence of just **51%** ([Tolley et al., 2023](https://doi.org/10.3389/fphar.2023.1183818)). This is one study, not a rule for all elders.

## 🎙️ What Saathi does

| | |
|---|---|
| 📅 **Checks in every day** | In Hindi, Hinglish or English |
| 💬 **Asks simple things** | How are you? Medicine taken? BP or sugar? |
| 🔁 **Reads numbers back** | BP and sugar are saved only after the elder says "haan" |
| 🧠 **Remembers** | Yesterday's headache is asked about today |
| 🚩 **Flags worries** | Chest pain, numb face or arm, slurred speech |
| 👨‍👩‍👧 **Tells the family** | Red alerts, history, charts and the elder's own voice |
| 📤 **Easy to share** | A clean Excel health report to share with a doctor |

<details>
<summary><b>📱 See all screens</b></summary>

<br>

*All names and readings are made-up sample data.*

<table>
<tr><th>Elder: home</th><th>Elder: on a call</th></tr>
<tr><td><img src="docs/screenshots/elder-home.jpg" width="240" alt="Elder home screen with a large call button"></td><td><img src="docs/screenshots/elder-call.jpg" width="240" alt="Saathi asking how the elder is feeling"></td></tr>
</table>

<table>
<tr><th>Family: home</th><th>This week</th><th>Charts</th><th>To share</th></tr>
<tr><td><img src="docs/screenshots/family-home.jpg" width="200" alt="Family home with a needs-attention alert"></td><td><img src="docs/screenshots/this-week.jpg" width="200" alt="One day's check-in with a high BP reading"></td><td><img src="docs/screenshots/charts.jpg" width="200" alt="Blood pressure and blood sugar charts"></td><td><img src="docs/screenshots/doctor-report.jpg" width="200" alt="Shareable Excel health report and a short message"></td></tr>
</table>

</details>

## ✨ What makes it different

- **Rules, not AI, run the call.** `call_engine.py` decides every line, so Saathi never invents health advice.
- **Real Indian speech.** Numbers said in words ("एक सौ पचास") are understood, and "no pain" is not treated as pain.
- **Consent first.** The elder decides what the family sees, and can delete their data.
- **Tested.** 245 automated tests cover the call rules, Hindi number words, consent, missed calls and the health report.

## 🔄 How one call works

```mermaid
flowchart LR
    E["Elder<br>iPhone or web app"] -->|voice| S["Speech to text<br>Apple / ElevenLabs"]
    S -->|words| C["call_engine.py<br>rules"]
    C -->|next question| E
    C --> D[("FastAPI + SQLite")]
    D -->|live updates, with consent| F["Family dashboard<br>and health report"]
```

## 🧰 Tech stack

| Part | Tools |
|---|---|
| Server | Python, FastAPI, SQLite, WebSockets |
| Web app | HTML, CSS, JavaScript |
| iPhone app | SwiftUI |
| Speech to text | Apple speech (iPhone), ElevenLabs Scribe (web) |
| Saathi's voice | ElevenLabs, with a browser voice as backup |
| Health report | openpyxl (Excel) |
| Alerts | Web Push |
| Tests | pytest |

## 🚀 Run it

```bash
git clone https://github.com/disha-jais/Saathi.git
cd Saathi
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000
```

1. Open **http://localhost:8000** and tap **Let's Begin**. Choose **family** and set up.
2. Open a **second tab** at **http://127.0.0.1:8000**, choose **elder** and enter the sign-in code from step 1. (A different address keeps the two roles apart. On the same address they would overwrite each other.)
3. On the elder tab, agree to sharing. Then, on the family tab, tap **Show sample data** to fill the screens.

No keys are needed to try it. For a better voice, put `ELEVENLABS_API_KEY=your_key` in a `.env` file (never commit it).

Run the tests:

```bash
python -m pytest
```

More detail: [docs/DETAILS.md](docs/DETAILS.md)

## 🗺️ Roadmap

**✅ Built**
- [x] Daily in-app voice call in 3 languages
- [x] Family dashboard, alerts, charts, history
- [x] Shareable Excel health report
- [x] Native iPhone app
- [x] Consent, data deletion, 245 tests

**⏭️ Next**
- [ ] Test with real elders and families
- [ ] Real phone calls (the Twilio code is written, not set up yet)
- [ ] Family can set their own BP and sugar alert limits (now fixed for everyone)
- [ ] Online hosting with https

**🔭 Later**
- [ ] Wispr Flow speech (written, not tested yet)
- [ ] Privacy review before a pilot

## 📁 Project layout

| Path | What is inside |
|---|---|
| `main.py` | Server and API |
| `call_engine.py` | The rules that run each call |
| `report.py`, `history.py`, `trends.py` | Health report, history and alerts |
| `stt.py`, `tts.py`, `phone.py`, `push.py` | Speech, voice, phone calls, notifications |
| `static/` | Elder and family screens |
| `ios/` | iPhone app |
| `tests/` | Automated tests |
| `docs/` | Screenshots and detailed notes |
| `video/` | Scripts that make the guide videos |
| `round2-prototype/` | Earlier version (this app is the rebuild) |

## 🔒 Privacy and limits

- The elder decides about sharing and recording, and can delete their data.
- Saathi is **not an emergency service** and gives **no medical advice**. In an emergency call **112**.
- It is a prototype. It needs **https** and a privacy review before real users.
- The AI health-pattern note is optional, uses de-identified data, and only runs when both elder and family agree (`patterns.py`).

## 📄 License

[MIT](LICENSE) · Made by [Disha Jaiswal](https://github.com/disha-jais)
