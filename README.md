# Saathi: a daily voice check-in for elders

Saathi calls an elder every day and asks, in Hindi, Hinglish or English, how they are, whether they took their medicine, and their BP or sugar. They just speak. The family sees what was said, what needs attention, and a report for the doctor.

Built for Scaler × Wispr "India Runs on Voice".

**From Round 2 to the finale:** the Round 2 prototype (29–30 November) is kept in [`round2-prototype/`](round2-prototype/). The app here was built after it, from 7 December; the commit history shows each step.

## What we built on top of the speech APIs

- A rule-based call engine (`call_engine.py`): no AI decides anything in the call. It reads numbers back, understands spoken numbers and negation, flags danger words, and remembers the last complaint.
- A family dashboard with alerts, history, charts, voice playback and an Excel report for the doctor (`report.py`).
- A native SwiftUI iPhone app (`ios/`), consent controls for the elder, and automated tests (`tests/`).

Speech: Apple speech recognition in the iPhone app, ElevenLabs for Saathi's voice and for transcription on the web. A Wispr Flow connection is written but not tested (no API key). An optional health-pattern note uses an outside AI service on de-identified data, only when both elder and family agree (`patterns.py`).

Saathi is not an emergency service and gives no medical advice.

## Tech

FastAPI + SQLite backend, plain HTML/JS frontend, WebSockets for live updates between the elder's phone and the family's phones.

## Run

```bash
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Open http://localhost:8000. To try it on two phones on the same Wi-Fi, open `http://<this computer's IP>:8000` on each.
Testing two roles on one computer: use `localhost:8000` in one tab and `127.0.0.1:8000` in another (they keep separate storage).

Delete `saathi.db` to start fresh.

**Quickest way to see everything:** on the welcome screen tap "🎬 Try a demo". It creates a sample family (Sunita, called Mummy, with Priya and Rohit), 30 days of history, two medicine reminders and a neighbour contact. The 🎬 Demo button at the bottom switches between Mummy's phone and Priya's phone and sets things off now: a ring, a help message, a medicine reminder, a missed day. "End demo" deletes the sample family.

Fast demo timings (retry after 1 minute, ring for 20 seconds, reminder counts as missed after 2 minutes):

```bash
SAATHI_RETRY_MIN=1 SAATHI_RING_SECS=20 SAATHI_DOSE_MIN=2 SAATHI_SNOOZE_MIN=1 uvicorn main:app --host 0.0.0.0 --port 8000
```

Demo data: set up an elder in the app (and link family), then run `python3 seed_demo.py` to add 30 days of past check-ins (`--days 60`, `--elder 2` to choose). It runs the real call engine, so readings, concerns and the doctor summary are real outputs; concerns older than two days are marked as handled by the linked family.

## What works

1. **Welcome:** "I'm an elder" or "I'm family", with an English | हिन्दी | Hinglish switch at the top (English at first). The language picked here is also preselected in elder setup. The device remembers its role; "Switch role" goes back without losing the other role's setup.
2. **Elder setup** (4 steps): name ("Namaste Sunita ji"), what family calls her or him (Papa, Mummy, Dadi, Dada, Nani, Nana, or typed), phone (Indian mobile, stored as +91…), call time, Hindi or Hinglish, and three consent switches (on by default).
3. **Family linking:** the elder's screen shows a 6-character code (no 0/O or 1/I/L). Family types the code and their name. The elder's phone shows "Priya is linked" live.
4. **Live updates:** when the elder changes a consent, linked family phones update at once. With sharing off, family sees "Sharing is off".
5. **The daily call** (`call_engine.py`: fixed rules, no AI):
   - The server rings the elder's screen at the call time (a real launch would phone them; here the elder's open Saathi page rings). See step 7 for retries.
   - Asks how they feel (with a follow-up for a symptom), medicine, then "BP, sugar, both, or none?", asks for each reading and reads it back. A reading is saved only after a yes; a correction replaces it.
   - Worrying words: "see a doctor" and the family is told. Serious words (chest, breath, fainted, fell): 112 advice and level Urgent. Dose questions: "ask your doctor".
   - Silence twice ends the call. "End call" keeps what was said.
   - Speech: the browser's Hindi voice and speech recognition (Chrome), with typing at every step. Numbers are heard in Indian English, which recognises them better.
6. **Help message:** "Talk to Saathi" at any time. Saathi reads it back before sending. Family sees it first, in red, with a Call button.
   - **Voice:** with "Record my voice" on, the elder's phone records only while the message itself is spoken (the screen says "🔴 recording your voice for the family"). It is kept only if the message was spoken, not typed, and only once it is sent. Family gets "▶ Listen to Mummy's voice" on the message card and in History. Turning recording off hides recordings and stops new ones. Needs a secure page (localhost or https), so not on a phone over plain http.
7. **Family's today card:** level (All okay, Needs attention, Urgent, Unclear, Not completed), what was said, medicine, confirmed readings, and why.
8. **Family dashboard** (step 5):
   - Open help messages come first, as red cards, each with a suggested next step.
   - A concern (help message, Needs attention, Urgent) stays open until someone taps "I contacted …" or "Mark reviewed", even if a later call went well. Older open ones are listed under "Still open (n)".
   - Suggested next step, by rule: urgent → call now, neighbour, 112; help → call soon; reading outside limits → check again, then a doctor visit; missed medicine → remind and check stock; otherwise → ask how they feel.
   - "Contacted" is never downgraded to "reviewed". Every family phone sees who handled it, live, with a short message.
   - Family notes: shared by everyone in the family (never the elder), optionally linked to a concern, and shown under it.
   - Sharing off: family sees, reviews and adds notes on help messages only.
9. **History** (step 6, family): "📅 History, charts and doctor summary" on the dashboard.
   - Dates: 7, 30 or 90 days, or chosen dates (days are counted in India time). Filters: everything, check-ins, messages, and "Concerns only". Filters change the timeline; the charts and summary cover every check-in in the dates.
   - BP chart (systolic and diastolic on one axis, dashed set limits) and sugar chart. Readings outside the limits get a red ring and ⚠️. Tap or hover for the day's values; "Show as a table" gives the same data as text.
   - Timeline by day: level, what was said, medicine, readings, who reviewed it, and linked notes.
   - "Copy summary for doctor": check-ins completed, medicine taken or missed (with dates), BP and sugar averages, lowest, highest and readings outside the limits, the elder's own words, and messages. Labelled "Self-reported… Not a medical record." On a phone over plain http (no clipboard access) it selects the text instead.
   - Sharing off: no charts or summary, only messages in the timeline.
10. **Missed calls, reminders and trends** (step 7):
   - **Retries:** a scheduler in the server checks every 10 seconds. At the call time it rings; after no answer (60 s) or "Not now" it tries again 15 minutes later, 3 tries in all. Then the family sees a missed call: "Saathi tried 3 times (9:00, 9:15, 9:30 AM): no answer 2 times, "Not now" 1 time. This doesn't mean something is wrong, and it doesn't mean everything is fine," with a next step. It stays open until reviewed. While Saathi is retrying, the family's today card says so. If the server was off at the call time, it doesn't start ringing hours later. Answering or starting the call at any time stops the retries.
   - **Medicine reminders:** the elder or anyone in the family adds one (name and time, up to 8). At the time the elder's phone shows "Dawai ka samay" and says it aloud, with "✔ Le li" and "⏰ 10 min baad". Not confirmed within an hour = "Not confirmed". Family sees each reminder's status today (not with sharing off). The daily call wins if both are due at once; the reminder shows after it.
   - **Trend alerts** (`trends.py`, last 14 days): BP or sugar going up (last 3 readings vs the 3 before), outside the limits 3 times in a row, medicine missed 3+ times in 7 days (check-ins plus unconfirmed reminders), the same symptom on 3+ days this week, no completed check-in 2+ days in a row. Each has a plain next step; they also appear in the doctor summary. None with sharing off.
   - Check-in, missed-call and medicine events don't reach family phones while sharing is off.

11. **Polish and extras:**
   - **How to use (guide):** right after someone answers "who are you?" ("I'm an elder" or "I'm family"), a short step-by-step guide comes before setup or linking. Elder: 6 steps (the daily call, just talk, "I'm OK today", messages to family, medicine reminders, 112 and people nearby) in their language, with 🔊 to hear each step read aloud (and read automatically after "Next"). Family: 6 steps in English (what you see, red cards and reviewing, this week and history, reminders and contacts, notifications, the elder's control over sharing). The welcome screen has "❓ How Saathi works" (3 steps). Every home screen has a "❓ How to use" link to open it again.
   - **English, Hindi or Hinglish** on every elder screen (`static/i18n.js`), chosen at setup and changed any time with the switch at the top of the elder's home screen. The choice is saved to the elder's profile, so Saathi's call (lines, voice, and listening in Indian English), notifications and Twilio calls follow it too. Times are said the Indian way in Hindi and Hinglish ("subah 9:00", "shaam 5:10"). Family screens stay in English. **Text size** A, A+, A++ on the elder and family home screens (elders start at A+).
   - **Install on the home screen** (manifest, icons, service worker) and **phone notifications** (Web Push, `push.py`, no extra service): the elder gets the ring and medicine reminders; family gets help messages, missed calls, check-ins that need attention, missed medicine and "all fine today". Encrypted for the phone (RFC 8291), signed with this server's VAPID key, which is created on first run and kept in the database, not in git. Needs localhost or https.
   - **Emergency contacts ("People nearby"):** family adds up to 5 (name, who they are, mobile). The elder sees them as big call buttons under "🆘 Zaroorat ho to", with 112 always last. On the family dashboard they appear next to urgent messages.
   - **"👍 Aaj sab theek hai":** on the elder's home screen and the ringing screen. Counts as today's check-in (no more rings or retries), is never a concern, and the family gets "Mummy says all is fine today". It has no readings, so the doctor summary lists it separately; it does break a "not reached" streak.
   - **This week card** for family: check-ins on how many days, BP and sugar averages compared with the week before (steady, going up, going down, how many outside limits), medicine missed, messages sent.
   - **Several elders on one family phone:** "➕ Follow another elder" links another code (for example Nani). A switcher at the top shows each elder with a red count of things waiting for review; a message from the elder not on screen shows a toast and updates the count live. Notifications cover all of them.
   - **Real phone calls (Twilio)**, off until configured (below).

## Saathi's voice (recommended)

By default Saathi speaks with the browser's own voice, which differs from phone to phone. With an ElevenLabs key it speaks in one clear, natural voice everywhere (Hindi read from Devanagari, English for English speakers), on the app and on Twilio calls:

Easiest: put the key in a `.env` file next to `main.py` (git ignores it; the server reads it at start). This asks for the key without showing it or saving it in your shell history:

```bash
read -s "k?ElevenLabs key: " && echo "ELEVENLABS_API_KEY=$k" > .env && chmod 600 .env && unset k
```

Or set it in the shell:

```bash
export ELEVENLABS_API_KEY=...            # never commit this
export ELEVENLABS_VOICE_ID=...           # optional; default is the voice chosen for Saathi (see tts.py)
python3 tts.py --warm                    # optional: make every fixed sentence in advance (about 3,000 characters, once)
```

- Each line is split into its parts ("Theek hai, maine note kar liya." + "Aapne aaj ki dawai li?"). Each part becomes one mp3, made once and kept in `tts_cache/` (not in git), so fixed sentences play at once and cost nothing after the first time. Only names, readings and the elder's own message are made during the call.
- `/api/tts/<id>.mp3` needs no login, but the id is an HMAC with a secret only this server has, so nobody can make it speak other text on your account.
- If ElevenLabs can't be reached or the key is wrong, the app quietly uses the browser voice (the backup now picks the most natural voice the browser has).

**Talking over Saathi (barge-in):** the mic is already listening while Saathi speaks. When the elder starts talking, Saathi stops and takes the answer. Words that are all from Saathi's current sentence are treated as its own voice coming back through the speaker and ignored. Barge-in is off only while a help message is being recorded, so the recording holds only the elder's voice.

## Hearing the elder: ElevenLabs Scribe or Wispr Flow (recommended)

Chrome's own speech recognition makes mistakes with Hindi and Hinglish. With a speech-to-text service on,
every spoken answer is also recorded, turned into 16 kHz WAV in the browser and transcribed on the server
(`stt.py`, `POST /api/calls/{id}/hear`), with the elder's name and medicine names as hints. Chrome still
notices when the elder starts and stops talking, and BP/sugar numbers keep Chrome's text (it writes digits).
If the service is off or fails, the call uses Chrome's text, so nothing breaks.

- **ElevenLabs Scribe** (`scribe_v2`): on automatically when `ELEVENLABS_API_KEY` is set, the same key as
  Saathi's voice. About 330 credits per minute of the elder's speech (a call is roughly 30 seconds of it),
  from the same monthly credits as the voice.
- **Wispr Flow**: `WISPR_API_KEY`. Wispr's API is by approval (https://platform.wisprflow.ai).
  Used instead of ElevenLabs when its key is set.
- `SAATHI_STT=elevenlabs`, `wispr` or `off` in `.env` picks one or turns it off.

`/api/me` reports which one is on as `"stt"` for the elder's phone. The answers' audio goes to that service.

## Real phone calls (optional)

With these set, the scheduler also phones the elder at the call time (and on each retry); the app still rings too, and whichever is answered first wins. The elder talks on an ordinary phone: Saathi speaks Hindi (`Polly.Aditi`), Twilio turns the answer into text, and it goes through the same `call_engine.py`, so the family sees the same summary.

```bash
export TWILIO_ACCOUNT_SID=AC...        # Twilio console
export TWILIO_AUTH_TOKEN=...           # never commit this
export TWILIO_FROM=+1...               # a Twilio number allowed to call India
export SAATHI_PUBLIC_URL=https://....ngrok.app   # where Twilio can reach this server, e.g. `ngrok http 8000`
```

- Webhooks: `/twilio/answer` (picked up: starts the check-in), `/twilio/turn` (each answer, or silence), `/twilio/status` (hung up: a check-in still open counts as ended early). Each one checks Twilio's `X-Twilio-Signature` with the auth token and the account SID; anything else gets 403. Without the settings they return 404.
- A Twilio trial account can only call numbers you have verified in the console, and plays a short trial message first.
- Tested with signed fake requests (`tests/test_phone.py`, including Twilio's published signature example); not yet tried against a live Twilio account.

## Tests

```bash
python3 -m pytest -q tests
```

They use a throwaway database, never `saathi.db`.

## API

| Method | Path | Who | What |
|---|---|---|---|
| POST | `/api/elders` | anyone | Elder setup; returns the elder's token and link code |
| PATCH | `/api/elders/me` | elder | Change label, call time, language or consents |
| POST | `/api/link` | anyone | Family links with `{code, name}`; returns a family token |
| GET | `/api/me` | elder or family | Who this device is, the elder's profile (family never sees the link code) and `today`: where today's call stands (waiting, ringing, retrying, done, missed, late, off) |
| POST | `/api/calls` | elder | Start a call: `{kind: "checkin" or "help"}`; returns Saathi's first line |
| POST | `/api/calls/{id}/reply` | elder | `{text}`: the elder's answer; returns Saathi's next line, `done`, and the summary at the end |
| POST | `/api/calls/{id}/silence` | elder | No answer for a while |
| POST | `/api/calls/{id}/end` | elder | Elder hung up |
| POST | `/api/calls/declined` | elder | Elder tapped "Not now": counts as one try; Saathi tries again |
| GET | `/api/calls` | elder or family | Finished calls, newest first (family with sharing off: help messages only) |
| POST | `/api/calls/{id}/review` | family | `{action: "reviewed" or "contacted"}` |
| GET | `/api/history?start=&end=&kind=&concerns=` | elder or family | Timeline, chart readings, limits and the doctor summary for the dates (default: last 30 days) |
| GET | `/api/trends` | elder or family | Trend alerts for the last 14 days |
| GET | `/api/reminders` | elder or family | Medicine reminders with today's status |
| POST | `/api/reminders` | elder or family | `{label, time}` |
| DELETE | `/api/reminders/{id}` | elder or family | Remove a reminder |
| POST | `/api/doses/{id}` | elder | `{action: "taken" or "snooze"}` |
| POST | `/api/calls/{id}/voice` | elder | Raw audio body (`audio/*`, up to 3 MB) for a sent help message |
| GET | `/api/calls/{id}/voice` | elder or family | The recording (only while recording is on) |
| GET | `/api/notes` | family | Family notes, newest first |
| POST | `/api/notes` | family | `{text, call_id?}`: add a note, optionally about a call |
| POST | `/api/calls/ok` | elder | "I'm OK today": today's check-in without a conversation (once a day) |
| GET | `/api/contacts` | elder or family | Emergency contacts ("People nearby"); also in `/api/me` as `elder.contacts` |
| POST | `/api/contacts` | family | `{name, relation, phone}`, up to 5 |
| DELETE | `/api/contacts/{id}` | family | Remove a contact |
| GET | `/api/open` | elder or family | `{label, open}`: how many concerns wait for review (the elder switcher uses it) |
| GET | `/api/push/key` | anyone | The server's VAPID public key |
| POST | `/api/push/subscribe` | elder or family | The browser's push subscription; one per phone, role and elder |
| POST | `/api/push/unsubscribe` | elder or family | `{endpoint}` |
| POST | `/api/demo` | anyone | Create the sample family; returns `elder_token` and `family_token` |
| POST | `/api/demo/ring`, `/help`, `/reminder`, `/missed` | demo elder or family | Set that off now (sample family only) |
| DELETE | `/api/demo` | demo elder or family | Delete the sample family |
| POST | `/twilio/answer`, `/twilio/turn`, `/twilio/status` | Twilio (signed) | Phone call webhooks, see "Real phone calls" |
| WS | `/ws?token=` | elder or family | Live events: `family_linked`, `elder_updated`, `call_done`, `reviewed`, `note`, `ring`, `ring_end`, `reminder`, `dose`, `reminders`, `voice`, `contacts` |

Auth is a random bearer token per device, kept in the browser. Fine for a hackathon; a real launch needs proper login (for example a phone OTP).

## Next steps

- Try the Twilio calls against a live account (trial numbers must be verified first), and add voicemail detection so an answering machine isn't counted as an answer.
- Proper login (phone OTP) instead of a device token.
