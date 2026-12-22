<div align="center">

# Saathi

**A daily voice check-in for elders**

Elders just talk. Family far away knows how they really are.

Hindi · Hinglish · English

Built for **Scaler × Wispr · India Runs on Voice**

</div>

---

## 💬 The problem

On a phone call, parents often say *"sab theek hai"*. Meanwhile a medicine gets missed, or BP goes up, and nobody notices. Many elders will not fill in a health app, but they will talk.

## ✨ What Saathi does

| Saathi | How |
|---|---|
| **Calls every day** | In **Hindi, Hinglish or English** |
| **Asks simple things** | How are you? Medicine taken? BP or sugar? |
| **Reads numbers back** | BP and sugar are saved only after "haan" |
| **Remembers** | Yesterday's headache is asked about today |
| **Flags worries** | Chest pain, numb face or arm, slurred speech |
| **Tells the family** | Red alerts, history, charts and the elder's voice |
| **Helps the doctor** | A clean Excel report |

## 📱 Screenshots

*All names and readings shown are made-up sample data.*

### Elder side
<table>
<tr><th>Home</th><th>On a call</th></tr>
<tr><td><img src="docs/screenshots/elder-home.jpg" width="240" alt="Elder home screen with a large call button"></td><td><img src="docs/screenshots/elder-call.jpg" width="240" alt="Saathi asking how the elder is feeling"></td></tr>
</table>

### Family side
<table>
<tr><th>Home</th><th>This week</th><th>Charts</th><th>For the doctor</th></tr>
<tr><td><img src="docs/screenshots/family-home.jpg" width="240" alt="Family home with a needs-attention alert"></td><td><img src="docs/screenshots/this-week.jpg" width="240" alt="One day's check-in with a high BP reading"></td><td><img src="docs/screenshots/charts.jpg" width="240" alt="Blood pressure and blood sugar charts"></td><td><img src="docs/screenshots/doctor-report.jpg" width="240" alt="Excel report and short message for the doctor"></td></tr>
</table>

## How one call works

1. Saathi rings the elder, inside the app.
2. The elder speaks.
3. Saathi's own rules decide what to ask next, and confirm numbers.
4. The family sees it live.

```mermaid
flowchart LR
    E["Elder<br>iPhone or web app"] -->|voice| S["Speech to text<br>Apple / ElevenLabs"]
    S -->|words| C["call_engine.py<br>rules"]
    C -->|next question| E
    C --> D[("FastAPI + SQLite")]
    D -->|live updates, with consent| F["Family dashboard<br>and doctor report"]
```

## What we built on top of the speech APIs

- **Call engine** (`call_engine.py`): rules, not AI, decide every line of the call, so it never invents health advice.
- **Real Indian speech:** numbers said in words ("एक सौ पचास"), and "no pain" is not treated as pain.
- **Family dashboard and doctor report** (`report.py`).
- **Native iPhone app** (`ios/`, SwiftUI).
- **Automated tests** (`tests/`).

**Speech:** Apple speech recognition in the iPhone app; ElevenLabs for Saathi's voice and for transcription on the web. A Wispr Flow connection is written but not tested yet (no API key).

**AI:** only for an optional health-pattern note, on de-identified data, when both elder and family agree (`patterns.py`).

## ✅ Tests

```bash
python -m pytest
```

245 tests cover the call rules, Hindi number words, consent and permissions, missed calls, speech and voice handling, and the doctor report. They check the code's logic, not speech accuracy with real elders.

## 🚧 Not built yet

- Real phone calls (the Twilio code is written but not set up)
- Online hosting
- Wispr Flow (written, untested)
- Testing with real elders

## 🚀 Run it

```bash
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000
```

Open **http://localhost:8000** and tap **Let's Begin**.

- Set up as **family**, then enter the sign-in code on the **elder** screen. To try both on one computer, use `localhost:8000` for one and `127.0.0.1:8000` for the other.
- Once the elder agrees, the family can tap **Show sample data** to fill the screens.
- No keys needed to try it. An optional ElevenLabs key gives a better voice.

More detail is in [docs/DETAILS.md](docs/DETAILS.md).

## Project layout

| Path | What is inside |
|---|---|
| `main.py` | Server and API |
| `call_engine.py` | The rules that run each call |
| `report.py`, `history.py`, `trends.py` | Doctor report, history and alerts |
| `stt.py`, `tts.py`, `phone.py`, `push.py` | Speech, voice, phone calls, notifications |
| `static/` | Elder and family screens |
| `ios/` | iPhone app |
| `tests/` | Automated tests |
| `docs/` | Screenshots and detailed notes |
| `video/` | Scripts that make the guide videos |
| `round2-prototype/` | Earlier version |

## 🔒 Privacy and limits

- The elder decides about sharing and recording, and can delete their data.
- Saathi is **not an emergency service** and gives **no medical advice**. In an emergency call **112**.
- It is a prototype: it needs **https** and a privacy review before real users.

## License

[MIT](LICENSE)

## Tech

FastAPI · SQLite · WebSockets · HTML/JS · SwiftUI

## Earlier version

[`round2-prototype/`](round2-prototype/) is the Round 2 prototype. This app is the rebuild.
