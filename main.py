"""Saathi practice build: FastAPI + SQLite.

Run:  uvicorn main:app --reload --host 0.0.0.0 --port 8000
Open: http://localhost:8000  (other phones on the same Wi-Fi: http://<this-mac's-IP>:8000)

Auth is deliberately simple for a hackathon: each device gets a random token
(stored in the browser) that says who it is: the elder, or one family member.
"""
import asyncio
import json
import logging
import os
import re
import secrets
import sqlite3
import sys
from typing import Literal
from contextlib import asynccontextmanager, contextmanager
from contextvars import ContextVar
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path

from fastapi import Depends, FastAPI, Header, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, ValidationError, field_validator

import call_engine
import patterns
import history
import report
import stt
import push
import trends
import tts

ROOT = Path(__file__).parent


def load_dotenv(path=ROOT / ".env"):
    """Keys for the optional extras (ElevenLabs, Twilio) from a private .env file next to this one.
    Git ignores .env. A variable already set in the shell wins. Tests never read it."""
    if "pytest" in sys.modules or not path.exists():
        return
    for line in path.read_text().splitlines():
        k, sep, v = line.strip().partition("=")
        if sep and k and not k.startswith("#"):
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


load_dotenv()
DB = Path(os.environ.get("SAATHI_DB", ROOT / "saathi.db"))  # tests point this at a throwaway file
LABELS = ["Papa", "Mummy", "Dadi", "Dada", "Nani", "Nana"]
CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"  # no 0/O, 1/I/L: easy to read out on the phone

# Daily-call retries and medicine reminders. Env overrides make a demo fast (e.g. SAATHI_RETRY_MIN=1).
RING_SECS = int(os.environ.get("SAATHI_RING_SECS", 60))     # how long the elder's phone rings
RETRY_MIN = int(os.environ.get("SAATHI_RETRY_MIN", 15))     # gap between tries
TRIES = 3                                                    # then the family is told the call was missed
LATE = timedelta(hours=3)          # if the server was off at the time, don't start ringing hours later
DOSE_MIN = int(os.environ.get("SAATHI_DOSE_MIN", 60))       # a reminder not confirmed in this time counts as missed
SNOOZE_MIN = int(os.environ.get("SAATHI_SNOOZE_MIN", 10))
log = logging.getLogger("saathi")


@asynccontextmanager
async def lifespan(_app):
    task = asyncio.create_task(scheduler_loop())
    yield
    task.cancel()


app = FastAPI(title="Saathi", lifespan=lifespan)


@app.middleware("http")
async def no_stale_frontend(request, call_next):
    """Phones must pick up a new app.js at once (no stale screens mid-demo)."""
    response = await call_next(request)
    if request.url.path == "/" or request.url.path.startswith("/static/"):
        response.headers["Cache-Control"] = "no-cache"
    return response


# The elder's chosen voice travels with each request: "2" is the second voice, anything else is Saathi's own.
VOICE_PICK: ContextVar[str | None] = ContextVar("voice_pick", default=None)


@app.middleware("http")
async def pick_voice(request, call_next):
    VOICE_PICK.set(tts.guide_voice() if request.headers.get("x-saathi-voice") == "2" else None)
    return await call_next(request)


# ---------- database ----------
SCHEMA = """
CREATE TABLE IF NOT EXISTS elders (
  id INTEGER PRIMARY KEY,
  token TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  family_label TEXT NOT NULL,
  phone TEXT NOT NULL,
  call_time TEXT NOT NULL,
  language TEXT NOT NULL,
  consent_calls INTEGER NOT NULL DEFAULT 1,
  consent_share INTEGER NOT NULL DEFAULT 1,
  consent_record INTEGER NOT NULL DEFAULT 1,
  link_code TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS calls (
  id INTEGER PRIMARY KEY,
  elder_id INTEGER NOT NULL REFERENCES elders(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,              -- checkin | help
  status TEXT NOT NULL,            -- in_progress | answered | help | unanswered | ended_early | declined
  state TEXT NOT NULL,             -- call_engine state as JSON
  started_at TEXT NOT NULL,
  ended_at TEXT
);
CREATE INDEX IF NOT EXISTS calls_by_elder ON calls(elder_id, id);
CREATE TABLE IF NOT EXISTS reviews (  -- a concern stays open until a family member marks it
  call_id INTEGER PRIMARY KEY REFERENCES calls(id) ON DELETE CASCADE,
  action TEXT NOT NULL,            -- reviewed | contacted
  by_name TEXT NOT NULL,
  at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY,
  elder_id INTEGER NOT NULL REFERENCES elders(id) ON DELETE CASCADE,
  call_id INTEGER REFERENCES calls(id) ON DELETE SET NULL,
  author TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS notes_by_elder ON notes(elder_id, id);
CREATE TABLE IF NOT EXISTS attempts (  -- each time Saathi rang for the daily call
  id INTEGER PRIMARY KEY,
  elder_id INTEGER NOT NULL REFERENCES elders(id) ON DELETE CASCADE,
  day TEXT NOT NULL,               -- India date, YYYY-MM-DD
  n INTEGER NOT NULL,              -- 1, 2, 3
  at TEXT NOT NULL,
  outcome TEXT NOT NULL,           -- ringing | answered | declined | no_answer
  UNIQUE (elder_id, day, n)
);
CREATE TABLE IF NOT EXISTS reminders (
  id INTEGER PRIMARY KEY,
  elder_id INTEGER NOT NULL REFERENCES elders(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  time TEXT NOT NULL,              -- HH:MM, India time
  active INTEGER NOT NULL DEFAULT 1,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS doses (  -- one per reminder per day
  id INTEGER PRIMARY KEY,
  reminder_id INTEGER NOT NULL REFERENCES reminders(id) ON DELETE CASCADE,
  elder_id INTEGER NOT NULL,
  day TEXT NOT NULL,
  status TEXT NOT NULL,            -- due | snoozed | taken | missed
  due_at TEXT NOT NULL,
  snooze_until TEXT,
  done_at TEXT,
  UNIQUE (reminder_id, day)
);
CREATE TABLE IF NOT EXISTS voice (  -- the elder's own voice for a help message (only with consent_record on)
  call_id INTEGER PRIMARY KEY REFERENCES calls(id) ON DELETE CASCADE,
  mime TEXT NOT NULL,
  data BLOB NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (  -- server secrets that must not live in git (the push signing key)
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS push_subs (  -- one per phone, role and elder (a family phone can follow several elders)
  id INTEGER PRIMARY KEY,
  elder_id INTEGER NOT NULL REFERENCES elders(id) ON DELETE CASCADE,
  role TEXT NOT NULL,              -- elder | family
  family_id INTEGER REFERENCES family(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (endpoint, role, elder_id)
);
CREATE TABLE IF NOT EXISTS contacts (  -- people nearby the family can ask to check, in one tap
  id INTEGER PRIMARY KEY,
  elder_id INTEGER NOT NULL REFERENCES elders(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  relation TEXT NOT NULL,
  phone TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tts_parts (  -- what each /api/tts/<id>.mp3 says, so it can be made when first played
  id TEXT PRIMARY KEY,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL,
  voice TEXT
);
CREATE TABLE IF NOT EXISTS family (
  id INTEGER PRIMARY KEY,
  token TEXT UNIQUE NOT NULL,
  elder_id INTEGER NOT NULL REFERENCES elders(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);
"""


@contextmanager
def db():
    con = sqlite3.connect(DB)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys = ON")
    try:
        yield con
        con.commit()
    finally:
        con.close()


# Columns added after the first version: add them to an existing saathi.db without losing data.
MIGRATIONS = [
    ("elders", "demo", "INTEGER NOT NULL DEFAULT 0"),   # sample family from "Try a demo"
    ("elders", "call_days", "TEXT NOT NULL DEFAULT '0123456'"),   # days Saathi calls: 0 Monday ... 6 Sunday
    ("elders", "delete_request", "TEXT"),   # a family member asked to delete; waits for the elder's yes
    ("elders", "quiet_day", "TEXT"),        # history was deleted this day, so don't ring again for it
    ("elders", "ai_family", "INTEGER NOT NULL DEFAULT 0"),   # health patterns: both sides must say yes
    ("elders", "ai_elder", "INTEGER NOT NULL DEFAULT 0"),
    ("calls", "sample", "INTEGER NOT NULL DEFAULT 0"),       # made-up history: the only calls the AI may see
    ("elders", "accepted", "INTEGER NOT NULL DEFAULT 1"),   # 0 until the elder signs in and says yes
    ("elders", "elder_code", "TEXT"),                       # one-time code the family gives the elder
    ("elders", "elder_code_until", "TEXT"),
    ("tts_parts", "voice", "TEXT"),   # a voice other than Saathi's own (the male guide voice); NULL = Saathi
]

def _push_subs_per_elder(c):
    """Older databases allowed one elder per phone; rebuild with the wider UNIQUE (SQLite can't alter a constraint)."""
    sql = (c.execute("SELECT sql FROM sqlite_master WHERE name = 'push_subs'").fetchone() or [""])[0]
    if "UNIQUE (endpoint, role)" in sql:
        c.execute("ALTER TABLE push_subs RENAME TO push_subs_old")
        c.executescript(SCHEMA)
        c.execute("INSERT INTO push_subs SELECT * FROM push_subs_old")
        c.execute("DROP TABLE push_subs_old")


def cap_name(v):
    """'ramesh sharma' -> 'Ramesh Sharma' ('Mehra ji' stays). Only a word typed all in small letters changes; Hindi script is left as it is."""
    return " ".join(w[0].upper() + w[1:] if w.islower() and w[0].isascii() and w not in ("ji", "jee") else w for w in v.split())


with db() as c:
    c.executescript(SCHEMA)
    _push_subs_per_elder(c)
    for table, col, decl in MIGRATIONS:
        if col not in {r["name"] for r in c.execute(f"PRAGMA table_info({table})")}:
            c.execute(f"ALTER TABLE {table} ADD COLUMN {col} {decl}")
    # names saved before they were capitalized ("ramesh" -> "Ramesh")
    for table, col in (("elders", "name"), ("elders", "family_label"), ("family", "name"), ("contacts", "name")):
        for r in c.execute(f"SELECT id, {col} FROM {table}").fetchall():
            if r[1] and cap_name(r[1]) != r[1]:
                c.execute(f"UPDATE {table} SET {col} = ? WHERE id = ?", (cap_name(r[1]), r[0]))
    if not c.execute("SELECT 1 FROM settings WHERE key = 'vapid_pem'").fetchone():
        c.execute("INSERT INTO settings (key, value) VALUES ('vapid_pem', ?)", (push.new_vapid_pem(),))
    VAPID = push.load_key(c.execute("SELECT value FROM settings WHERE key = 'vapid_pem'").fetchone()[0])
    if not c.execute("SELECT 1 FROM settings WHERE key = 'tts_secret'").fetchone():
        c.execute("INSERT INTO settings (key, value) VALUES ('tts_secret', ?)", (secrets.token_hex(32),))
    TTS_SECRET = bytes.fromhex(c.execute("SELECT value FROM settings WHERE key = 'tts_secret'").fetchone()[0])


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def new_code(con):
    while True:
        code = "".join(secrets.choice(CODE_CHARS) for _ in range(6))
        if not con.execute("SELECT 1 FROM elders WHERE link_code = ?", (code,)).fetchone():
            return code


def elder_out(row, con, for_family=False):
    """What a client may see about an elder. Family never sees the elder's token or link code."""
    family = [dict(name=r["name"], linked_at=r["created_at"])
              for r in con.execute("SELECT name, created_at FROM family WHERE elder_id = ? ORDER BY id", (row["id"],))]
    out = dict(
        name=row["name"], first_name=row["name"].split()[0], family_label=row["family_label"],
        phone=row["phone"], call_time=row["call_time"], call_days=row["call_days"], language=row["language"],
        consent=dict(calls=bool(row["consent_calls"]), share=bool(row["consent_share"]), record=bool(row["consent_record"])),
        family=family, demo=bool(row["demo"]), contacts=contacts_out(con, row["id"]),
        patterns=dict(family=bool(row["ai_family"]), elder=bool(row["ai_elder"])),
        delete_request=json.loads(row["delete_request"]) if row["delete_request"] else None,
        accepted=bool(row["accepted"]),
    )
    if not for_family:
        out["link_code"] = row["link_code"]
    elif row["elder_code"] and row["elder_code_until"] > now():
        out["elder_code"] = row["elder_code"]
    return out


# ---------- who is calling ----------
def whoami(authorization: str = Header(default="")):
    token = authorization.removeprefix("Bearer ").strip()
    if not token:
        raise HTTPException(401, "Not signed in")
    with db() as con:
        e = con.execute("SELECT * FROM elders WHERE token = ?", (token,)).fetchone()
        if e:
            return dict(role="elder", elder_id=e["id"])
        f = con.execute("SELECT * FROM family WHERE token = ?", (token,)).fetchone()
        if f:
            return dict(role="family", elder_id=f["elder_id"], family_id=f["id"], name=f["name"])
    raise HTTPException(401, "Unknown device. Please set up again.")


# ---------- live updates ----------
class Hub:
    """One set of open sockets per elder: the elder's phone plus every linked family phone."""

    def __init__(self):
        self.rooms: dict[int, dict[WebSocket, str]] = {}   # socket -> "elder" or "family"

    async def join(self, elder_id, ws, role):
        self.rooms.setdefault(elder_id, {})[ws] = role

    def leave(self, elder_id, ws):
        self.rooms.get(elder_id, {}).pop(ws, None)

    async def send(self, elder_id, event):
        """Events marked private (check-ins, medicine) skip family phones while the elder's sharing is off."""
        event = dict(event)
        family_ok = True
        if event.pop("private", False):
            with db() as con:
                row = con.execute("SELECT consent_share FROM elders WHERE id = ?", (elder_id,)).fetchone()
                family_ok = bool(row and row["consent_share"])
        for ws, role in list(self.rooms.get(elder_id, {}).items()):
            if role == "family" and not family_ok:
                continue
            try:
                await ws.send_json(event)
            except Exception:
                self.leave(elder_id, ws)
        try:
            notify(elder_id, event, family_ok)
        except Exception:  # a notification problem must never break the app
            log.exception("push notify failed")


hub = Hub()


@app.websocket("/ws")
async def ws_endpoint(ws: WebSocket, token: str = ""):
    try:
        me = whoami(f"Bearer {token}")
    except HTTPException:
        await ws.close(code=4401)
        return
    await ws.accept()
    await hub.join(me["elder_id"], ws, me["role"])
    try:
        while True:
            await ws.receive_text()  # keep-alive pings from the client
    except WebSocketDisconnect:
        hub.leave(me["elder_id"], ws)


# ---------- phone notifications (Web Push) ----------
LANGUAGES = ("hindi", "hinglish", "english")


def say3(lang, hinglish, hindi, english):
    """Pick the elder's language for a line Saathi shows or says to the elder."""
    return {"hindi": hindi, "english": english}.get(lang, hinglish)


def push_message(con, elder_id, event, family_ok):
    """Which phones get a notification for this event, and what it says. None = no notification."""
    e = con.execute("SELECT * FROM elders WHERE id = ?", (elder_id,)).fetchone()
    if not e:
        return None
    L, lang = e["family_label"], e["language"]
    kind = event.get("type")
    if kind == "ring":
        return "elder", dict(title=say3(lang, "📞 Saathi call kar raha hai", "📞 साथी कॉल कर रहा है", "📞 Saathi is calling"),
                             body=say3(lang, "Uthane ke liye dabaiye", "उठाने के लिए दबाइए", "Tap to answer"), tag="ring", urgent=True)
    if kind == "reminder":
        lb = event["label"]
        return "elder", dict(title=say3(lang, "💊 Dawai ka samay", "💊 दवाई का समय", "💊 Medicine time"),
                             body=say3(lang, f"{lb} lene ka samay ho gaya hai.", f"{lb} लेने का समय हो गया है।", f"Time to take {lb}."),
                             tag=f"dose-{event['id']}", urgent=True)
    if kind == "dose" and event.get("status") == "missed" and family_ok:
        return "family", dict(title=f"💊 {L} hasn't confirmed {event['label']}", body="Not confirmed within an hour of the reminder.", tag="dose")
    if kind == "call_done" and event.get("id"):
        row = con.execute("SELECT * FROM calls WHERE id = ?", (event["id"],)).fetchone()
        if not row:
            return None
        s = call_engine.summary(json.loads(row["state"]))
        if row["kind"] == "help" and row["status"] == "help":
            return "family", dict(title=f"🚨 {L} left a message", body=f"“{s['help_msg']}”", tag=f"help-{row['id']}",
                                  urgent=s["level"] == "urgent")
        if not family_ok or row["kind"] != "checkin":
            return None
        if row["status"] == "missed":
            return "family", dict(title=f"📵 Saathi couldn't reach {L} today",
                                  body="It tried 3 times. This doesn't mean something is wrong. You may want to call.", tag="missed")
        if row["status"] == "ok":
            return "family", dict(title=f"👍 {L} says all is fine today", body="Tapped \"I'm OK\" instead of a call.", tag="checkin")
        if s["level"] in ("attention", "urgent"):
            return "family", dict(title=f"{'🚨' if s['level'] == 'urgent' else '⚠️'} {L}'s check-in: {'urgent' if s['level'] == 'urgent' else 'needs attention'}",
                                  body=" · ".join(s["reasons"])[:180], tag="checkin", urgent=s["level"] == "urgent")
    return None


def notify(elder_id, event, family_ok=True):
    with db() as con:
        found = push_message(con, elder_id, event, family_ok)
        if not found:
            return
        role, msg = found
        subs = [dict(r) for r in con.execute("SELECT * FROM push_subs WHERE elder_id = ? AND role = ?", (elder_id, role))]
    for sub in subs:
        schedule_push(sub, {**msg, "url": "/"})


def schedule_push(sub, msg):
    """Send in the background (tests replace this to see what would be sent)."""
    asyncio.get_running_loop().create_task(deliver_push(sub, msg))


async def deliver_push(sub, msg):
    try:
        status = await push.send(sub, msg, VAPID, urgent=msg.get("urgent", False))
    except Exception:
        log.warning("push to %s failed", sub["endpoint"][:40])
        return
    if status in (404, 410):  # the phone turned notifications off or the app was removed
        with db() as con:
            con.execute("DELETE FROM push_subs WHERE id = ?", (sub["id"],))


class PushSubIn(BaseModel):
    endpoint: str = Field(min_length=10, max_length=1000)
    keys: dict

    @field_validator("endpoint")
    @classmethod
    def https(cls, v):
        if not v.startswith("https://"):
            raise ValueError("Not a push endpoint")
        return v

    @field_validator("keys")
    @classmethod
    def keys_ok(cls, v):
        if not (isinstance(v.get("p256dh"), str) and isinstance(v.get("auth"), str)):
            raise ValueError("Missing keys")
        return v


class PushOffIn(BaseModel):
    endpoint: str


@app.get("/api/push/key")
def push_key():
    return dict(key=push.b64u(push.raw_public(VAPID)))


@app.post("/api/push/subscribe")
def push_subscribe(body: PushSubIn, me=Depends(whoami)):
    with db() as con:
        con.execute("""INSERT INTO push_subs (elder_id, role, family_id, endpoint, p256dh, auth, created_at) VALUES (?,?,?,?,?,?,?)
                       ON CONFLICT (endpoint, role, elder_id) DO UPDATE SET family_id = excluded.family_id,
                       p256dh = excluded.p256dh, auth = excluded.auth""",
                    (me["elder_id"], me["role"], me.get("family_id"), body.endpoint, body.keys["p256dh"], body.keys["auth"], now()))
    return dict(ok=True)


@app.post("/api/push/unsubscribe")
def push_unsubscribe(body: PushOffIn, me=Depends(whoami)):
    with db() as con:
        con.execute("DELETE FROM push_subs WHERE endpoint = ? AND role = ? AND elder_id = ?", (body.endpoint, me["role"], me["elder_id"]))
    return dict(ok=True)


# ---------- elder setup ----------
ALL_DAYS = "0123456"   # Monday ... Sunday, as Python's weekday()


def is_call_day(e, day):
    return str(day.weekday()) in (e["call_days"] or ALL_DAYS)


def next_call_day(e, day):
    """The first call day after this one."""
    return next(day + timedelta(days=k) for k in range(1, 8) if is_call_day(e, day + timedelta(days=k)))


class ElderIn(BaseModel):
    name: str = Field(min_length=2, max_length=60)
    family_label: str = Field(min_length=1, max_length=20)
    phone: str
    call_time: str
    call_days: str = ALL_DAYS   # every day, or some: "024" is Monday, Wednesday, Friday
    language: str
    consent_calls: bool = True
    consent_share: bool = True
    consent_record: bool = True

    @field_validator("name", "family_label")
    @classmethod
    def strip(cls, v):
        v = cap_name(v)
        if not v:
            raise ValueError("Please fill this in")
        return v

    @field_validator("phone")
    @classmethod
    def indian_mobile(cls, v):
        digits = re.sub(r"\D", "", v)
        if len(digits) == 12 and digits.startswith("91"):
            digits = digits[2:]
        if len(digits) == 11 and digits.startswith("0"):
            digits = digits[1:]
        if not re.fullmatch(r"[6-9]\d{9}", digits):
            raise ValueError("Enter a 10-digit Indian mobile number")
        return "+91" + digits

    @field_validator("call_time")
    @classmethod
    def hhmm(cls, v):
        if not re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", v):
            raise ValueError("Choose a call time")
        return v

    @field_validator("call_days")
    @classmethod
    def days(cls, v):
        v = "".join(sorted(set(ch for ch in v if ch in ALL_DAYS)))
        if not v:
            raise ValueError("Choose at least one day")
        return v

    @field_validator("language")
    @classmethod
    def lang(cls, v):
        if v not in LANGUAGES:
            raise ValueError("Choose Hindi, Hinglish or English")
        return v


class ElderPatch(BaseModel):
    family_label: str | None = None
    call_time: str | None = None
    call_days: str | None = None
    language: str | None = None
    consent_calls: bool | None = None
    consent_share: bool | None = None
    consent_record: bool | None = None


@app.post("/api/elders")
def create_elder(body: ElderIn):
    with db() as con:
        token = secrets.token_urlsafe(24)
        cur = con.execute(
            """INSERT INTO elders (token, name, family_label, phone, call_time, call_days, language,
               consent_calls, consent_share, consent_record, link_code, created_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
            (token, body.name, body.family_label, body.phone, body.call_time, body.call_days, body.language,
             int(body.consent_calls), int(body.consent_share), int(body.consent_record), new_code(con), now()))
        row = con.execute("SELECT * FROM elders WHERE id = ?", (cur.lastrowid,)).fetchone()
        return dict(token=token, role="elder", elder=elder_out(row, con))


@app.patch("/api/elders/me")
async def update_elder(body: ElderPatch, me=Depends(whoami)):
    if me["role"] != "elder":
        raise HTTPException(403, "Only the elder can change these settings")
    changes = body.model_dump(exclude_none=True)
    if not changes:
        raise HTTPException(400, "Nothing to change")
    # reuse the setup validators for the fields that were sent
    with db() as con:
        row = con.execute("SELECT * FROM elders WHERE id = ?", (me["elder_id"],)).fetchone()
        merged = {k: row[k] for k in ElderIn.model_fields} | changes
        try:
            valid = ElderIn(**merged)
        except ValidationError as err:
            raise HTTPException(422, err.errors()[0]["msg"].removeprefix("Value error, "))
        sets = {k: (int(v) if isinstance(v, bool) else v) for k, v in valid.model_dump().items() if k in changes}
        con.execute(f"UPDATE elders SET {', '.join(f'{k} = ?' for k in sets)} WHERE id = ?", (*sets.values(), me["elder_id"]))
        row = con.execute("SELECT * FROM elders WHERE id = ?", (me["elder_id"],)).fetchone()
        out = elder_out(row, con)
    await hub.send(me["elder_id"], dict(type="elder_updated"))
    return dict(elder=out)


# ---------- family linking ----------
class LinkIn(BaseModel):
    code: str
    name: str = Field(min_length=1, max_length=40)

    @field_validator("name")
    @classmethod
    def tidy(cls, v):
        v = cap_name(v)
        if not v:
            raise ValueError("Please fill this in")
        return v

    @field_validator("code")
    @classmethod
    def norm(cls, v):
        return re.sub(r"[\s-]", "", v).upper()


@app.post("/api/link")
async def link_family(body: LinkIn, request: Request):
    who = request.client.host if request.client else ''
    t = guard_codes(who)
    with db() as con:
        e = con.execute("SELECT * FROM elders WHERE link_code = ?", (body.code,)).fetchone()
        if not e:
            BAD_CODES.append((t, who))
            raise HTTPException(404, "That code didn't match. Check it with your family member and try again.")
        token = secrets.token_urlsafe(24)
        con.execute("INSERT INTO family (token, elder_id, name, created_at) VALUES (?,?,?,?)",
                    (token, e["id"], " ".join(body.name.split()), now()))
        out = elder_out(e, con, for_family=True)
    await hub.send(e["id"], dict(type="family_linked", name=body.name.strip()))
    return dict(token=token, role="family", elder=out)


@app.get("/api/me")
def me_endpoint(me=Depends(whoami)):
    with db() as con:
        row = con.execute("SELECT * FROM elders WHERE id = ?", (me["elder_id"],)).fetchone()
        out = elder_out(row, con, for_family=me["role"] == "family")
        out["today"] = today_status(con, row)
        out["phone_calls"] = phone.enabled()
        out["stt"] = stt.provider()   # "elevenlabs" / "wispr": answers are transcribed by that service, not only the browser
        return dict(role=me["role"], name=me.get("name"), elder=out)


@app.get("/api/labels")
def labels():
    return LABELS


# ---------- the daily call ----------
def call_out(row, label="", review=None, has_voice=False):
    st = json.loads(row["state"])
    s = call_engine.summary(st) if st.get("done") else None
    concern = bool(s) and call_engine.is_concern(s)
    return dict(id=row["id"], kind=row["kind"], status=row["status"], started_at=row["started_at"],
                ended_at=row["ended_at"], summary=s, concern=concern,
                next_step=call_engine.next_step(s, label) if concern else None,
                review=dict(action=review["action"], by=review["by_name"], at=review["at"]) if review else None,
                has_voice=has_voice)


def load_call(con, call_id, elder_id):
    row = con.execute("SELECT * FROM calls WHERE id = ? AND elder_id = ?", (call_id, elder_id)).fetchone()
    if not row:
        raise HTTPException(404, "Call not found")
    st = json.loads(row["state"])
    if st.get("done"):
        raise HTTPException(409, "This call has already ended")
    return st


def tts_register(con, text, voice_id=None):
    voice_id = voice_id or VOICE_PICK.get()
    pid = tts.part_id(TTS_SECRET, text, voice_id)
    con.execute("INSERT OR IGNORE INTO tts_parts (id, text, created_at, voice) VALUES (?,?,?,?)", (pid, text, now(), voice_id))
    return pid


def with_audio(con, line, lang):
    """Saathi's line for the client: the text, plus one mp3 URL per part when the ElevenLabs voice is on."""
    parts = line.pop("parts", [])
    line["audio"] = [f"/api/tts/{tts_register(con, tts.spoken_text(p, lang))}.mp3" for p in parts
                     if tts.spoken_text(p, lang).strip()] if tts.enabled() else []
    return line


@app.get("/api/tts/{pid}.mp3")
async def tts_audio(pid: str):
    """No login: the id is an HMAC only this server can make, so it works for the phone and for Twilio."""
    if not re.fullmatch(r"[0-9a-f]{32}", pid):
        raise HTTPException(404, "Not found")
    with db() as con:
        row = con.execute("SELECT text, voice FROM tts_parts WHERE id = ?", (pid,)).fetchone()
    if not row:
        raise HTTPException(404, "Not found")
    path = await tts.make(pid, row["text"], row["voice"])
    if not path:
        raise HTTPException(503, "Voice not available right now")
    return FileResponse(path, media_type="audio/mpeg", headers={"Cache-Control": "public, max-age=31536000, immutable"})


_GUIDE_TEXT: dict = {}


def guide_strings():
    """The guide's fixed words (gw1t..ge6b), read from the same i18n.js the screens use: [Hinglish, Hindi, English]."""
    if not _GUIDE_TEXT:
        import ast
        for line in (ROOT / "static" / "i18n.js").read_text(encoding="utf-8").splitlines():
            m = re.match(r"\s+(g[we][1-6][tb]|tr\d{1,2}): (\[.*\]),\s*$", line)
            if m:
                _GUIDE_TEXT[m.group(1)] = ast.literal_eval(m.group(2))
    return _GUIDE_TEXT


def guide_time(lang, hhmm):
    """'subah 9:00' in the guide's language; without a time, 'at the time you choose'."""
    idx = 2 if lang == "english" else 1
    if not hhmm:
        return ["aapke chune hue samay par", "आपके चुने हुए समय पर", "your chosen time"][idx]
    h, m = (int(x) for x in hhmm.split(":"))
    if idx == 2:
        return f"{(h % 12) or 12}:{m:02d} {'AM' if h < 12 else 'PM'}"
    part = "सुबह" if 4 <= h < 12 else "दोपहर" if 12 <= h < 16 else "शाम" if 16 <= h < 20 else "रात"
    return f"{part} {(h % 12) or 12}:{m:02d}"


@app.get("/api/guide-voice")
async def guide_voice(key: str, lang: str = "hindi", time: str = ""):
    """The male voice for one 'How it works' slide. Only the guide's own fixed texts can be asked for (never free text),
    so nobody can make the server speak other words on the ElevenLabs account."""
    words = guide_strings()
    tour = re.fullmatch(r"tr\d{1,2}", key) and key in words   # a line of the demo tour
    if not (tour or (re.fullmatch(r"g[we][1-6]", key) and key + "t" in words)) or lang not in ("hindi", "english"):
        raise HTTPException(404, "No such guide slide")
    if time and not re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", time):
        raise HTTPException(400, "Time must be HH:MM")
    if not tts.enabled():
        return {"audio": []}
    idx = 2 if lang == "english" else 1
    fill = lambda k: words[k][idx].replace("{time}", guide_time(lang, time))
    if tour:
        text = fill(key)
    else:
        title = re.sub(r"^\S+\s+", "", fill(key + "t")).rstrip("?.")
        text = f"{title}{'.' if idx == 2 else '।'} {fill(key + 'b')}"
    if idx == 1:
        text = re.sub(r"नहीं|नही(?!ं)", "न-हीं", text)
    with db() as con:
        pid = tts_register(con, text, tts.guide_voice())
    return {"audio": [f"/api/tts/{pid}.mp3"]}


@app.get("/api/voice-sample")
async def voice_sample(voice: int = 1, lang: str = "hindi"):
    """One fixed line in either voice, so the elder can hear it before choosing."""
    if voice not in (1, 2) or lang not in ("hindi", "english"):
        raise HTTPException(404, "No such voice")
    if not tts.enabled():
        return {"audio": []}
    text = "Hello! I am Saathi. How are you today?" if lang == "english" else "नमस्ते! मैं साथी हूँ। आज आप कैसे हैं?"
    with db() as con:
        pid = tts_register(con, text, tts.guide_voice() if voice == 2 else tts.voice())
    return {"audio": [f"/api/tts/{pid}.mp3"]}


async def save_turn(con, call_id, elder_id, st, line):
    done = st["done"]
    con.execute("UPDATE calls SET state = ?, status = ?, ended_at = ? WHERE id = ?",
                (json.dumps(st, ensure_ascii=False), st["status"] if done else "in_progress", now() if done else None, call_id))
    con.commit()
    if done:
        await hub.send(elder_id, dict(type="call_done", id=call_id, kind=st["kind"], private=st["kind"] == "checkin"))
    return dict(id=call_id, say=with_audio(con, line, st.get("lang", "hinglish")), step=st["step"], done=done,
                listen="en-IN" if st["step"] in ("reading", "confirm") else "hi-IN",  # numbers are heard better in Indian English
                summary=call_engine.summary(st) if done else None)


def elder_only(me):
    if me["role"] != "elder":
        raise HTTPException(403, "Only the elder's phone can do this")


class CallIn(BaseModel):
    kind: str = "checkin"


class ReplyIn(BaseModel):
    text: str = Field(min_length=1, max_length=500)


@app.post("/api/calls")
async def start_call(body: CallIn, me=Depends(whoami)):
    elder_only(me)
    if body.kind not in ("checkin", "help"):
        raise HTTPException(400, "Unknown call type")
    with db() as con:
        e = con.execute("SELECT * FROM elders WHERE id = ?", (me["elder_id"],)).fetchone()
        if body.kind == "checkin" and not e["consent_calls"]:
            raise HTTPException(409, "Daily calls are off. Turn them on first.")
        return await begin_call(con, e, body.kind)


def last_worry(con, e):
    """What to follow up on: from the last check-in the elder talked in (up to 3 days back), if it had a worry."""
    row = con.execute("SELECT state, started_at FROM calls WHERE elder_id = ? AND kind = 'checkin' "
                      "AND status IN ('answered', 'ended_early') ORDER BY started_at DESC LIMIT 1", (e["id"],)).fetchone()
    if not row:
        return None
    days_ago = (ist_now().date() - parse(row["started_at"]).astimezone(history.IST).date()).days
    return call_engine.remember(json.loads(row["state"]), days_ago)


async def begin_call(con, e, kind):
    """Start a call, from the app or a real phone call (phone.py)."""
    # one call at a time: an older unfinished call counts as ended early
    for old in con.execute("SELECT * FROM calls WHERE elder_id = ? AND status = 'in_progress'", (e["id"],)).fetchall():
        st = call_engine.hang_up(json.loads(old["state"]))
        con.execute("UPDATE calls SET state = ?, status = ?, ended_at = ? WHERE id = ?",
                    (json.dumps(st, ensure_ascii=False), st["status"], now(), old["id"]))
    if kind == "checkin":
        con.execute("UPDATE attempts SET outcome = 'answered' WHERE elder_id = ? AND outcome = 'ringing'", (e["id"],))
    st, line = call_engine.start(kind, e["name"].split()[0], e["language"], last_worry(con, e) if kind == "checkin" else None)
    cur = con.execute("INSERT INTO calls (elder_id, kind, status, state, started_at) VALUES (?,?,?,?,?)",
                      (e["id"], kind, "in_progress", json.dumps(st, ensure_ascii=False), now()))
    return await save_turn(con, cur.lastrowid, e["id"], st, line)


@app.post("/api/calls/{call_id}/reply")
async def call_reply(call_id: int, body: ReplyIn, me=Depends(whoami)):
    elder_only(me)
    with db() as con:
        st = load_call(con, call_id, me["elder_id"])
        st, line = call_engine.reply(st, body.text)
        return await save_turn(con, call_id, me["elder_id"], st, line)


# words the speech-to-text should expect in a Saathi call (hints, not rules)
HEAR_WORDS = ["Saathi", "BP", "sugar", "dawai", "goli", "tablet", "doctor", "beta", "beti", "haan", "nahi",
              "साथी", "बीपी", "शुगर", "दवाई", "गोली", "डॉक्टर", "हाँ", "नहीं"]


@app.post("/api/calls/{call_id}/hear")
async def call_hear(call_id: int, request: Request, lang: str = "hi", me=Depends(whoami)):
    """One spoken answer as 16 kHz WAV: the speech-to-text service's text of it, or null (the phone then uses its own)."""
    elder_only(me)
    if not stt.enabled():
        return dict(text=None)
    if request.headers.get("content-type", "").split(";")[0].strip() != "audio/wav":
        raise HTTPException(415, "Send WAV audio")
    wav = await request.body()
    if len(wav) > stt.MAX_BYTES:
        raise HTTPException(413, "The answer is too long")
    with db() as con:
        load_call(con, call_id, me["elder_id"])   # only a call of this elder's that is still going
        e = con.execute("SELECT name, language FROM elders WHERE id = ?", (me["elder_id"],)).fetchone()
        meds = [r[0] for r in con.execute("SELECT label FROM reminders WHERE elder_id = ? AND active = 1", (me["elder_id"],))]
    words = e["name"].split() + meds + HEAR_WORDS
    return dict(text=await stt.transcribe(wav, "en" if lang == "en" or e["language"] == "english" else "hi", words))


@app.post("/api/calls/{call_id}/silence")
async def call_silence(call_id: int, me=Depends(whoami)):
    elder_only(me)
    with db() as con:
        st = load_call(con, call_id, me["elder_id"])
        st, line = call_engine.silence(st)
        return await save_turn(con, call_id, me["elder_id"], st, line)


@app.post("/api/calls/{call_id}/end")
async def call_end(call_id: int, me=Depends(whoami)):
    elder_only(me)
    with db() as con:
        st = call_engine.hang_up(load_call(con, call_id, me["elder_id"]))
        return await save_turn(con, call_id, me["elder_id"], st, dict(latin="", deva=""))


@app.post("/api/calls/ok")
async def call_ok(me=Depends(whoami)):
    """The elder taps "I'm OK today" instead of talking. Counts as today's check-in: no more rings or retries,
    nothing to review, and the family hears "all is fine" (only if sharing is on)."""
    elder_only(me)
    at = ist_now()
    with db() as con:
        e = con.execute("SELECT * FROM elders WHERE id = ?", (me["elder_id"],)).fetchone()
        a, b = history.utc_bounds(at.date(), at.date())
        if con.execute("SELECT 1 FROM calls WHERE elder_id = ? AND kind = 'checkin' AND status IN ('answered','ok') "
                       "AND started_at >= ? AND started_at < ?", (e["id"], a, b)).fetchone():
            raise HTTPException(409, "Today's check-in is already done")
        st = today_status(con, e, at)
        if st["state"] == "ringing":
            con.execute("UPDATE attempts SET outcome = 'ok' WHERE elder_id = ? AND day = ? AND n = ?",
                        (e["id"], at.date().isoformat(), len(st["tries"])))
        cs, _ = call_engine.start("checkin", e["name"].split()[0])
        cs.update(done=True, status="ok", step="done", transcript=[], feel="fine")
        cur = con.execute("INSERT INTO calls (elder_id, kind, status, state, started_at, ended_at) VALUES (?,?,?,?,?,?)",
                          (e["id"], "checkin", "ok", json.dumps(cs, ensure_ascii=False), iso(at), iso(at)))
        cid = cur.lastrowid
        today = today_status(con, e, at)
    await hub.send(e["id"], dict(type="call_done", id=cid, kind="checkin", private=True))
    return dict(ok=True, id=cid, today=today)


@app.post("/api/calls/declined")
async def call_declined(me=Depends(whoami)):
    """The elder tapped "Not now" ("baad mein"). Saathi tries again later; after the last try the family is told.
    Never an emergency, never assumed fine."""
    elder_only(me)
    at = ist_now()
    with db() as con:
        e = con.execute("SELECT * FROM elders WHERE id = ?", (me["elder_id"],)).fetchone()
        st = today_status(con, e, at)
        day = at.date().isoformat()
        if st["state"] == "ringing":
            con.execute("UPDATE attempts SET outcome = 'declined' WHERE elder_id = ? AND day = ? AND n = ?", (e["id"], day, len(st["tries"])))
        elif st["state"] in ("due", "retrying", "late", "waiting"):
            con.execute("INSERT INTO attempts (elder_id, day, n, at, outcome) VALUES (?,?,?,?,'declined')", (e["id"], day, len(st["tries"]) + 1, iso(at)))
        events = tick_calls(con, e, at)   # after the last try this tells the family at once
        today = today_status(con, e, at)
    for ev in events:
        await hub.send(*ev)
    return dict(ok=True, today=today)


# ---------- the daily schedule: rings, retries, missed calls, medicine reminders ----------
def ist_now():
    return datetime.now(history.IST)


def iso(dt):
    return dt.astimezone(timezone.utc).isoformat(timespec="seconds")


def parse(s):
    return datetime.fromisoformat(s)


def clock(s):
    return parse(s).astimezone(history.IST).strftime("%I:%M %p").lstrip("0")


def at_time(day, hhmm):
    h, m = map(int, hhmm.split(":"))
    return datetime.combine(day, time(h, m), history.IST)


def today_status(con, e, at=None):
    """Where today's daily call stands: waiting, ringing, retrying, done, missed, late, off."""
    at = at or ist_now()
    day = at.astimezone(history.IST).date()
    call_at = at_time(day, e["call_time"])
    a, b = history.utc_bounds(day, day)
    row = con.execute("SELECT status FROM calls WHERE elder_id = ? AND kind = 'checkin' AND started_at >= ? AND started_at < ? "
                      "ORDER BY started_at DESC LIMIT 1", (e["id"], a, b)).fetchone()
    tries = [dict(r) for r in con.execute("SELECT n, at, outcome FROM attempts WHERE elder_id = ? AND day = ? ORDER BY n",
                                          (e["id"], day.isoformat()))]
    out = dict(call_at=iso(call_at), tries=tries, max_tries=TRIES, ring_secs=RING_SECS, next_at=None)
    last = tries[-1] if tries else None
    if row:
        state = "missed" if row["status"] == "missed" else "done"
    elif e["quiet_day"] == day.isoformat():
        state = "done"
    elif not e["consent_calls"]:
        state = "off"
    elif not is_call_day(e, day) and not tries:
        # not one of the chosen days: no call, no retries, nothing missed
        state, out["next_at"] = "rest", iso(at_time(next_call_day(e, day), e["call_time"]))
    elif last and last["outcome"] == "ringing":
        state = "ringing"
    elif len(tries) >= TRIES:
        state = "give_up"   # the scheduler turns this into a missed call at once
    elif last:
        state, out["next_at"] = "retrying", iso(parse(last["at"]) + timedelta(minutes=RETRY_MIN))
    elif at < call_at:
        state, out["next_at"] = "waiting", iso(call_at)
    elif at - call_at > LATE:
        state = "late"
    else:
        state = "due"
    out["state"] = state
    return out


def missed_note(tries):
    no, later = sum(t["outcome"] == "no_answer" for t in tries), sum(t["outcome"] == "declined" for t in tries)
    parts = ([f"no answer {no} time{'s' if no != 1 else ''}"] if no else []) + ([f'"Not now" {later} time{"s" if later != 1 else ""}'] if later else [])
    return f"Saathi tried {len(tries)} times ({', '.join(clock(t['at']) for t in tries)}): {', '.join(parts)}"


def tick_calls(con, e, at):
    """Ring at the call time, try again after a no answer or "Not now", and after the last try tell the family."""
    events = []
    st = today_status(con, e, at)
    day = at.astimezone(history.IST).date().isoformat()
    if st["state"] == "ringing" and at - parse(st["tries"][-1]["at"]) >= timedelta(seconds=RING_SECS):
        con.execute("UPDATE attempts SET outcome = 'no_answer' WHERE elder_id = ? AND day = ? AND n = ?", (e["id"], day, len(st["tries"])))
        events.append((e["id"], dict(type="ring_end")))
        st = today_status(con, e, at)
    if st["state"] == "due" or (st["state"] == "retrying" and at >= parse(st["next_at"])):
        n = len(st["tries"]) + 1
        con.execute("INSERT INTO attempts (elder_id, day, n, at, outcome) VALUES (?,?,?,?,'ringing')", (e["id"], day, n, iso(at)))
        events.append((e["id"], dict(type="ring", n=n, of=TRIES)))
    elif st["state"] == "give_up":
        cs, _ = call_engine.start("checkin", e["name"].split()[0])
        cs.update(done=True, status="missed", step="done", transcript=[], missed_note=missed_note(st["tries"]))
        cur = con.execute("INSERT INTO calls (elder_id, kind, status, state, started_at, ended_at) VALUES (?,?,?,?,?,?)",
                          (e["id"], "checkin", "missed", json.dumps(cs, ensure_ascii=False), st["tries"][0]["at"], iso(at)))
        events.append((e["id"], dict(type="call_done", id=cur.lastrowid, kind="checkin", missed=True, private=True)))
    return events


def tick_doses(con, e, at):
    """Medicine reminders: remind at the time, again after a snooze, and mark missed if never confirmed."""
    events = []
    if not e["accepted"]:
        return events
    day = at.astimezone(history.IST).date()
    for r in con.execute("SELECT * FROM reminders WHERE elder_id = ? AND active = 1", (e["id"],)).fetchall():
        due = at_time(day, r["time"])
        d = con.execute("SELECT * FROM doses WHERE reminder_id = ? AND day = ?", (r["id"], day.isoformat())).fetchone()
        if not d:
            # a reminder added after its time today starts tomorrow
            if due <= at < due + LATE and parse(r["created_at"]) <= due:
                cur = con.execute("INSERT INTO doses (reminder_id, elder_id, day, status, due_at) VALUES (?,?,?,?,?)",
                                  (r["id"], e["id"], day.isoformat(), "due", iso(due)))
                events.append((e["id"], dict(type="reminder", id=cur.lastrowid, label=r["label"])))
        elif d["status"] in ("due", "snoozed"):
            if at - parse(d["due_at"]) >= timedelta(minutes=DOSE_MIN):
                con.execute("UPDATE doses SET status = 'missed' WHERE id = ?", (d["id"],))
                events.append((e["id"], dict(type="dose", status="missed", label=r["label"], time=r["time"], private=True)))
            elif d["status"] == "snoozed" and at >= parse(d["snooze_until"]):
                con.execute("UPDATE doses SET status = 'due' WHERE id = ?", (d["id"],))
                events.append((e["id"], dict(type="reminder", id=d["id"], label=r["label"])))
    return events


def tick_all(at=None):
    at = at or ist_now()
    events = []
    with db() as con:
        for e in con.execute("SELECT * FROM elders").fetchall():
            events += tick_calls(con, e, at) + tick_doses(con, e, at)
    return events


async def ring_phone(elder_id):
    with db() as con:
        e = con.execute("SELECT phone FROM elders WHERE id = ?", (elder_id,)).fetchone()
    if e:
        await phone.place_call(elder_id, e["phone"])


@app.post("/api/phone/call-now")
async def call_my_phone(me=Depends(whoami)):
    """Phone the elder's own number through Twilio right now, without waiting for the call time (for trying it out)."""
    elder_only(me)
    if not phone.enabled():
        raise HTTPException(400, "Phone calls are not set up: the Twilio settings are missing in .env")
    with db() as con:
        e = con.execute("SELECT phone, consent_calls FROM elders WHERE id = ?", (me["elder_id"],)).fetchone()
    if not e["consent_calls"]:
        raise HTTPException(403, "Daily calls are turned off in settings")
    sid = await phone.place_call(me["elder_id"], e["phone"])
    if not sid:
        raise HTTPException(502, "Twilio could not place the call. The server's terminal shows why.")
    return dict(ok=True, phone=e["phone"])


async def scheduler_loop():
    while True:
        try:
            for ev in tick_all():
                await hub.send(*ev)
                if ev[1]["type"] == "ring" and phone.enabled():
                    asyncio.create_task(ring_phone(ev[0]))   # the app rings too; whichever is answered first wins
        except Exception:  # keep ticking; one bad row must not stop every elder's calls
            log.exception("scheduler tick failed")
        await asyncio.sleep(10)


# ---------- medicine reminders ----------
class ReminderIn(BaseModel):
    label: str = Field(min_length=1, max_length=40)
    time: str

    @field_validator("label")
    @classmethod
    def clean(cls, v):
        v = " ".join(v.split())
        if not v:
            raise ValueError("Write what the medicine is, for example BP ki goli")
        return v

    @field_validator("time")
    @classmethod
    def hhmm(cls, v):
        return ElderIn.hhmm(v)


def reminders_out(con, me, e):
    day = ist_now().date().isoformat()
    show_status = me["role"] == "elder" or bool(e["consent_share"])
    out = []
    for r in con.execute("SELECT * FROM reminders WHERE elder_id = ? AND active = 1 ORDER BY time", (e["id"],)):
        d = con.execute("SELECT * FROM doses WHERE reminder_id = ? AND day = ?", (r["id"], day)).fetchone()
        out.append(dict(id=r["id"], label=r["label"], time=r["time"], created_by=r["created_by"],
                        today=dict(id=d["id"], status=d["status"], done_at=d["done_at"]) if d and show_status else None))
    return out


@app.get("/api/reminders")
def list_reminders(me=Depends(whoami)):
    with db() as con:
        e = con.execute("SELECT * FROM elders WHERE id = ?", (me["elder_id"],)).fetchone()
        return dict(reminders=reminders_out(con, me, e))


@app.post("/api/reminders")
async def add_reminder(body: ReminderIn, me=Depends(whoami)):
    """The elder or anyone in the family can set one up (many elders won't type)."""
    with db() as con:
        e = con.execute("SELECT * FROM elders WHERE id = ?", (me["elder_id"],)).fetchone()
        if con.execute("SELECT COUNT(*) FROM reminders WHERE elder_id = ? AND active = 1", (e["id"],)).fetchone()[0] >= 8:
            raise HTTPException(409, "That's 8 reminders already. Remove one first.")
        con.execute("INSERT INTO reminders (elder_id, label, time, created_by, created_at) VALUES (?,?,?,?,?)",
                    (e["id"], body.label, body.time, me.get("name") or e["name"].split()[0], now()))
        out = reminders_out(con, me, e)
    await hub.send(me["elder_id"], dict(type="reminders", by=me.get("name")))
    return dict(reminders=out)


@app.delete("/api/reminders/{rid}")
async def remove_reminder(rid: int, me=Depends(whoami)):
    with db() as con:
        cur = con.execute("UPDATE reminders SET active = 0 WHERE id = ? AND elder_id = ? AND active = 1", (rid, me["elder_id"]))
        if not cur.rowcount:
            raise HTTPException(404, "Reminder not found")
    await hub.send(me["elder_id"], dict(type="reminders", by=me.get("name")))
    return dict(ok=True)


class DoseIn(BaseModel):
    action: str

    @field_validator("action")
    @classmethod
    def ok(cls, v):
        if v not in ("taken", "snooze"):
            raise ValueError("Choose taken or snooze")
        return v


@app.get("/api/doses/{dose_id}/say")
def dose_say(dose_id: int, me=Depends(whoami)):
    """What the reminder screen says aloud, in the elder's language, with the Saathi voice when it's on."""
    elder_only(me)
    with db() as con:
        d = con.execute("SELECT r.label FROM doses d JOIN reminders r ON r.id = d.reminder_id WHERE d.id = ? AND d.elder_id = ?",
                        (dose_id, me["elder_id"])).fetchone()
        e = con.execute("SELECT name, language FROM elders WHERE id = ?", (me["elder_id"],)).fetchone()
        if not d:
            raise HTTPException(404, "Reminder not found")
        first, lb = e["name"].split()[0], d["label"]
        line = call_engine.Line().raw(f"{first} ji, {lb} lene ka samay ho gaya hai.", f"{first} जी, {call_engine.to_deva(lb)} लेने का समय हो गया है।",
                                      f"{first} ji, it's time to take your {lb}.").out()
        return with_audio(con, line, e["language"])


@app.post("/api/doses/{dose_id}")
async def dose_action(dose_id: int, body: DoseIn, me=Depends(whoami)):
    """The elder taps "Le li" (taken, even late) or "10 min baad" (snooze)."""
    elder_only(me)
    at = ist_now()
    with db() as con:
        d = con.execute("SELECT d.*, r.label FROM doses d JOIN reminders r ON r.id = d.reminder_id WHERE d.id = ? AND d.elder_id = ?",
                        (dose_id, me["elder_id"])).fetchone()
        if not d or d["day"] != at.date().isoformat():
            raise HTTPException(404, "Reminder not found")
        if body.action == "taken":
            con.execute("UPDATE doses SET status = 'taken', done_at = ? WHERE id = ?", (iso(at), dose_id))
        elif d["status"] in ("due", "snoozed"):
            con.execute("UPDATE doses SET status = 'snoozed', snooze_until = ? WHERE id = ?", (iso(at + timedelta(minutes=SNOOZE_MIN)), dose_id))
        else:
            raise HTTPException(409, "This reminder is already closed")
    await hub.send(me["elder_id"], dict(type="dose", status="taken" if body.action == "taken" else "snoozed", label=d["label"], private=True))
    return dict(ok=True)


# ---------- emergency contacts ----------
class ContactIn(BaseModel):
    name: str = Field(min_length=1, max_length=40)
    relation: str = Field(min_length=1, max_length=30)
    phone: str

    @field_validator("name", "relation")
    @classmethod
    def clean(cls, v):
        v = cap_name(v)
        if not v:
            raise ValueError("Please fill this in")
        return v

    @field_validator("phone")
    @classmethod
    def mobile(cls, v):
        return ElderIn.indian_mobile(v)


def contacts_out(con, elder_id):
    return [dict(id=r["id"], name=r["name"], relation=r["relation"], phone=r["phone"], created_by=r["created_by"])
            for r in con.execute("SELECT * FROM contacts WHERE elder_id = ? ORDER BY id", (elder_id,))]


@app.get("/api/contacts")
def list_contacts(me=Depends(whoami)):
    with db() as con:
        return dict(contacts=contacts_out(con, me["elder_id"]))


@app.post("/api/contacts")
async def add_contact(body: ContactIn, me=Depends(whoami)):
    """Family sets these up (a neighbour, a relative close by); the elder sees them as call buttons."""
    family_only(me)
    with db() as con:
        if con.execute("SELECT COUNT(*) FROM contacts WHERE elder_id = ?", (me["elder_id"],)).fetchone()[0] >= 5:
            raise HTTPException(409, "That's 5 contacts already. Remove one first.")
        con.execute("INSERT INTO contacts (elder_id, name, relation, phone, created_by, created_at) VALUES (?,?,?,?,?,?)",
                    (me["elder_id"], body.name, body.relation, body.phone, me["name"], now()))
        out = contacts_out(con, me["elder_id"])
    await hub.send(me["elder_id"], dict(type="contacts", by=me["name"]))
    return dict(contacts=out)


@app.delete("/api/contacts/{cid}")
async def remove_contact(cid: int, me=Depends(whoami)):
    family_only(me)
    with db() as con:
        if not con.execute("DELETE FROM contacts WHERE id = ? AND elder_id = ?", (cid, me["elder_id"])).rowcount:
            raise HTTPException(404, "Contact not found")
    await hub.send(me["elder_id"], dict(type="contacts", by=me["name"]))
    return dict(ok=True)


# ---------- trends ----------
def missed_doses(con, elder_id, end_day):
    since = (end_day - timedelta(days=trends.WEEK - 1)).isoformat()
    return con.execute("SELECT COUNT(*) FROM doses WHERE elder_id = ? AND status = 'missed' AND day >= ? AND day <= ?",
                       (elder_id, since, end_day.isoformat())).fetchone()[0]


@app.get("/api/open")
def open_count(me=Depends(whoami)):
    """For the elder switcher on a family phone that follows several elders: label and how many things wait for review."""
    with db() as con:
        e, calls, _ = finished_calls(con, me, limit=60)
        return dict(label=e["family_label"], open=sum(1 for c in calls if c["concern"] and not c["review"]))


@app.get("/api/trends")
def get_trends(me=Depends(whoami)):
    """Patterns over the last 14 days. Family with sharing off gets none."""
    d = history.today()
    with db() as con:
        a, b = history.utc_bounds(d - timedelta(days=trends.WINDOW - 1), d)
        e, calls, shared = finished_calls(con, me, "AND started_at >= ? AND started_at < ?", (a, b), limit=1000)
        if not shared:
            return dict(trends=[], week=None)
        md = missed_doses(con, e["id"], d)
        return dict(trends=trends.compute(calls, d, e["family_label"], md),
                    week=trends.week_summary(calls, d, history.local_day(e["created_at"]), md))


# ---------- health patterns over months (patterns.py) ----------
class PatternsIn(BaseModel):
    on: bool


@app.post("/api/patterns/consent")
async def patterns_consent(body: PatternsIn, me=Depends(whoami)):
    """A family member asks; it only starts when the elder also says yes. Either side can turn it off."""
    with db() as con:
        e = con.execute("SELECT * FROM elders WHERE id = ?", (me["elder_id"],)).fetchone()
        if not body.on:
            con.execute("UPDATE elders SET ai_family = 0, ai_elder = 0 WHERE id = ?", (e["id"],))
        elif me["role"] == "family":
            con.execute("UPDATE elders SET ai_family = 1 WHERE id = ?", (e["id"],))
        elif not e["ai_family"]:
            raise HTTPException(409, "No one in your family has asked for this")
        else:
            con.execute("UPDATE elders SET ai_elder = 1 WHERE id = ?", (e["id"],))
    await hub.send(me["elder_id"], dict(type="elder_updated"))
    return dict(ok=True)


def patterns_calls(con, me):
    """The last three months of calls, only if both said yes and (for family) sharing is on."""
    d = history.today()
    a, b = history.utc_bounds(d - timedelta(days=patterns.DAYS - 1), d)
    e, calls, shared = finished_calls(con, me, "AND started_at >= ? AND started_at < ?", (a, b), limit=1000)
    if not (e["ai_family"] and e["ai_elder"] and shared):
        raise HTTPException(403, "Health patterns are off")
    return e, calls


@app.get("/api/patterns")
def get_patterns(me=Depends(whoami)):
    with db() as con:
        e, calls = patterns_calls(con, me)
        sample = con.execute("SELECT COUNT(*) FROM calls WHERE elder_id = ? AND sample = 1", (e["id"],)).fetchone()[0]
    return dict(concerns=patterns.long_term(calls, history.today(), e["family_label"]),
                ai_ready=bool(patterns.key()), sample_calls=sample)


@app.post("/api/patterns/ai")
async def ask_patterns_ai(me=Depends(whoami)):
    if me["role"] != "family":
        raise HTTPException(403, "Only the family can ask for this")
    with db() as con:
        e, calls = patterns_calls(con, me)
        sample = {r[0] for r in con.execute("SELECT id FROM calls WHERE elder_id = ? AND sample = 1", (e["id"],))}
    rows = patterns.facts([c for c in calls if c["id"] in sample], history.today())   # real check-ins never leave
    if not patterns.key():
        raise HTTPException(503, "The AI is not set up on the server yet")
    if not rows:
        raise HTTPException(409, "The AI only reads made-up sample check-ins, and there are none yet")
    found = await patterns.ask_ai(rows)
    if found is None:
        raise HTTPException(502, "The AI did not answer. Please try again in a minute.")
    return dict(concerns=found, checkins=len(rows))


# Made-up check-ins so there is something to show. They are marked sample=1, so removing them never touches real ones.
def sample_count(con, elder_id):
    return con.execute("SELECT COUNT(*) FROM calls WHERE elder_id = ? AND sample = 1", (elder_id,)).fetchone()[0]


@app.get("/api/sample")
def get_sample(me=Depends(whoami)):
    with db() as con:
        return dict(count=sample_count(con, me["elder_id"]))


@app.post("/api/sample")
def add_sample(me=Depends(whoami)):
    import seed_demo  # here, because seed_demo imports this file
    if me["role"] != "family":
        raise HTTPException(403, "Only the family can add sample data")
    with db() as con:
        e = con.execute("SELECT * FROM elders WHERE id = ?", (me["elder_id"],)).fetchone()
        if not e["accepted"]:
            raise HTTPException(409, "They have not agreed yet")
        have = sample_count(con, e["id"])
    if not have:
        seed_demo.seed(e["id"], 30)
    with db() as con:
        return dict(count=sample_count(con, me["elder_id"]))


@app.delete("/api/sample")
def remove_sample(me=Depends(whoami)):
    if me["role"] != "family":
        raise HTTPException(403, "Only the family can remove sample data")
    with db() as con:
        con.execute("DELETE FROM notes WHERE elder_id = ? AND call_id IN (SELECT id FROM calls WHERE sample = 1)", (me["elder_id"],))
        con.execute("DELETE FROM calls WHERE elder_id = ? AND sample = 1", (me["elder_id"],))   # reviews go with them
    return dict(count=0)


def report_inputs(me, start, end):
    """What the doctor's report is made from. Family only, and only while the elder is sharing."""
    if me["role"] != "family":
        raise HTTPException(403, "Only the family can see the report")
    try:
        d2 = date.fromisoformat(end) if end else history.today()
        d1 = date.fromisoformat(start) if start else d2 - timedelta(days=29)
    except ValueError:
        raise HTTPException(422, "Use dates like 2026-12-01")
    if d1 > d2 or (d2 - d1).days > 366:
        raise HTTPException(422, "Choose a range of one year or less")
    with db() as con:
        e, calls, shared = finished_calls(con, me, "AND started_at >= ? AND started_at < ?", history.utc_bounds(d1, d2), limit=5000)
        if not shared:
            raise HTTPException(403, "Sharing is off")
        doses = [dict(r) for r in con.execute(
            """SELECT d.day, d.status, r.label, r.time FROM doses d JOIN reminders r ON r.id = d.reminder_id
               WHERE d.elder_id = ? AND d.day >= ? AND d.day <= ? ORDER BY d.day, r.time""",
            (me["elder_id"], d1.isoformat(), d2.isoformat()))]
        sample = sample_count(con, me["elder_id"]) > 0
    return e["name"], calls, doses, d1, d2, sample


@app.get("/api/report")
def preview_report(start: str | None = None, end: str | None = None, me=Depends(whoami)):
    """The same sheets as the Excel file, for the preview in the app."""
    return dict(sheets=report.sheets(*report_inputs(me, start, end)))


@app.get("/api/report.xlsx")
def get_report(start: str | None = None, end: str | None = None, me=Depends(whoami)):
    """The doctor's Excel report for a date range."""
    name, calls, doses, d1, d2, sample = report_inputs(me, start, end)
    data = report.build(name, calls, doses, d1, d2, sample)
    return Response(data, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    headers={"Content-Disposition": f'attachment; filename="saathi-report-{d1}-to-{d2}.xlsx"', "Cache-Control": "no-store"})


def finished_calls(con, me, extra="", params=(), limit=200):
    """Finished calls, newest first, as call_out dicts. With sharing off, family sees only the elder's own help messages."""
    e = con.execute("SELECT * FROM elders WHERE id = ?", (me["elder_id"],)).fetchone()
    rows = con.execute(f"SELECT * FROM calls WHERE elder_id = ? AND status != 'in_progress' {extra} ORDER BY started_at DESC, id DESC LIMIT ?",
                       (me["elder_id"], *params, limit)).fetchall()
    reviews = {r["call_id"]: r for r in con.execute(
        "SELECT r.* FROM reviews r JOIN calls c ON c.id = r.call_id WHERE c.elder_id = ?", (me["elder_id"],))}
    voices = set() if not e["consent_record"] else {r[0] for r in con.execute(
        "SELECT v.call_id FROM voice v JOIN calls c ON c.id = v.call_id WHERE c.elder_id = ?", (me["elder_id"],))}
    # a help call where nothing was sent is not news for anyone
    calls = [call_out(r, e["family_label"], reviews.get(r["id"]), r["id"] in voices) for r in rows
             if not (r["kind"] == "help" and r["status"] != "help")]
    shared = me["role"] == "elder" or bool(e["consent_share"])
    if not shared:
        calls = [c for c in calls if c["kind"] == "help"]
    return e, calls, shared


@app.get("/api/calls")
def list_calls(limit: int = 30, me=Depends(whoami)):
    with db() as con:
        _, calls, _ = finished_calls(con, me, limit=min(max(limit, 1), 200))
    return dict(calls=calls)


@app.get("/api/history")
def get_history(start: str | None = None, end: str | None = None, kind: str = "all", concerns: bool = False, me=Depends(whoami)):
    """Timeline, chart readings and the doctor summary for a date range (India time, both days included)."""
    try:
        d2 = date.fromisoformat(end) if end else history.today()
        d1 = date.fromisoformat(start) if start else d2 - timedelta(days=29)
    except ValueError:
        raise HTTPException(422, "Use dates like 2026-12-01")
    if d1 > d2:
        raise HTTPException(422, "The start date is after the end date")
    if (d2 - d1).days > 366:
        raise HTTPException(422, "Choose a range of one year or less")
    if kind not in ("all", "checkin", "help"):
        raise HTTPException(422, "Choose all, checkin or help")
    with db() as con:
        e, calls, shared = finished_calls(con, me, "AND started_at >= ? AND started_at < ?", history.utc_bounds(d1, d2), limit=5000)
        doses_missed = missed_doses(con, e["id"], d2)
        notes = []
        if me["role"] == "family":
            ids = {c["id"] for c in calls}
            notes = [dict(call_id=r["call_id"], author=r["author"], text=r["text"], created_at=r["created_at"])
                     for r in con.execute("SELECT * FROM notes WHERE elder_id = ? AND call_id IS NOT NULL ORDER BY id", (me["elder_id"],))
                     if r["call_id"] in ids]
    timeline = [c for c in calls if (kind == "all" or c["kind"] == kind) and (not concerns or c["concern"])]
    with db() as con:
        made_up = sample_count(con, me["elder_id"])
    warning = "SAMPLE DATA: includes made-up check-ins. Not for a doctor.\n\n" if made_up else ""
    return dict(
        start=d1.isoformat(), end=d2.isoformat(), shared=shared, limits=call_engine.LIMITS,
        calls=timeline, notes=notes,
        points=history.points(calls) if shared else [],
        doctor_summary=warning + history.doctor_summary(e["name"], e["created_at"], calls, d1, d2,
                                              trends.compute(calls, d2, e["family_label"], doses_missed)) if shared else None,
    )


# ---------- the elder's own voice: answers in a check-in, or a help message ----------
VOICE_MAX = 6 * 1024 * 1024  # about 6 minutes of compressed speech; only the elder's turns are recorded
VOICE_OK = (("help", "help"), ("checkin", "answered"), ("checkin", "ended_early"))


@app.post("/api/calls/{call_id}/voice")
async def upload_voice(call_id: int, request: Request, me=Depends(whoami)):
    """The elder's phone sends the recording of its own turns in a call that just finished. Raw audio in the body."""
    elder_only(me)
    mime = request.headers.get("content-type", "").split(";")[0].strip()
    if not mime.startswith("audio/"):
        raise HTTPException(415, "Send audio")
    data = await request.body()
    if not data:
        raise HTTPException(422, "The recording is empty")
    if len(data) > VOICE_MAX:
        raise HTTPException(413, "The recording is too long")
    with db() as con:
        e = con.execute("SELECT consent_record FROM elders WHERE id = ?", (me["elder_id"],)).fetchone()
        if not e["consent_record"]:
            raise HTTPException(409, "Voice recording is off")
        row = con.execute("SELECT kind, status FROM calls WHERE id = ? AND elder_id = ?", (call_id, me["elder_id"])).fetchone()
        if not row or (row["kind"], row["status"]) not in VOICE_OK:
            raise HTTPException(409, "Only a sent message or a finished check-in can have a voice recording")
        con.execute("INSERT OR REPLACE INTO voice (call_id, mime, data, created_at) VALUES (?,?,?,?)", (call_id, mime, data, now()))
    await hub.send(me["elder_id"], dict(type="voice", id=call_id))
    return dict(ok=True)


@app.get("/api/calls/{call_id}/voice")
def get_voice(call_id: int, me=Depends(whoami)):
    """Played on the family's phone. Not served while the elder has recording turned off."""
    with db() as con:
        row = con.execute("""SELECT v.mime, v.data FROM voice v JOIN calls c ON c.id = v.call_id
                             JOIN elders e ON e.id = c.elder_id
                             WHERE v.call_id = ? AND c.elder_id = ? AND e.consent_record = 1""", (call_id, me["elder_id"])).fetchone()
    if not row:
        raise HTTPException(404, "No recording")
    return Response(row["data"], media_type=row["mime"], headers={"Cache-Control": "private, no-store"})


# ---------- family: reviewing concerns and notes ----------
def family_only(me):
    if me["role"] != "family":
        raise HTTPException(403, "Only family members can do this")


def visible_to(me, con, row):
    """Family with sharing off may act only on help messages."""
    if me["role"] == "family" and row["kind"] != "help":
        e = con.execute("SELECT consent_share FROM elders WHERE id = ?", (me["elder_id"],)).fetchone()
        return bool(e["consent_share"])
    return True


class ReviewIn(BaseModel):
    action: str

    @field_validator("action")
    @classmethod
    def ok(cls, v):
        if v not in ("reviewed", "contacted"):
            raise ValueError("Choose reviewed or contacted")
        return v


@app.post("/api/calls/{call_id}/review")
async def review_call(call_id: int, body: ReviewIn, me=Depends(whoami)):
    family_only(me)
    with db() as con:
        row = con.execute("SELECT * FROM calls WHERE id = ? AND elder_id = ?", (call_id, me["elder_id"])).fetchone()
        if not row or row["status"] == "in_progress" or not visible_to(me, con, row):
            raise HTTPException(404, "Check-in not found")
        # "contacted" is the stronger step: it is never downgraded to "reviewed"
        old = con.execute("SELECT action FROM reviews WHERE call_id = ?", (call_id,)).fetchone()
        if not (old and old["action"] == "contacted" and body.action == "reviewed"):
            con.execute("INSERT OR REPLACE INTO reviews (call_id, action, by_name, at) VALUES (?,?,?,?)",
                        (call_id, body.action, me["name"], now()))
    await hub.send(me["elder_id"], dict(type="reviewed", id=call_id, action=body.action, by=me["name"]))
    return dict(ok=True)


class NoteIn(BaseModel):
    text: str = Field(min_length=1, max_length=500)
    call_id: int | None = None

    @field_validator("text")
    @classmethod
    def clean(cls, v):
        v = v.strip()
        if not v:
            raise ValueError("Write a note first")
        return v


@app.post("/api/notes")
async def add_note(body: NoteIn, me=Depends(whoami)):
    family_only(me)
    with db() as con:
        if body.call_id is not None:
            row = con.execute("SELECT * FROM calls WHERE id = ? AND elder_id = ?", (body.call_id, me["elder_id"])).fetchone()
            if not row or not visible_to(me, con, row):
                raise HTTPException(404, "Check-in not found")
        cur = con.execute("INSERT INTO notes (elder_id, call_id, author, text, created_at) VALUES (?,?,?,?,?)",
                          (me["elder_id"], body.call_id, me["name"], body.text, now()))
        note = dict(id=cur.lastrowid, call_id=body.call_id, author=me["name"], text=body.text, created_at=now())
    await hub.send(me["elder_id"], dict(type="note", by=me["name"]))
    return dict(note=note)


@app.get("/api/notes")
def list_notes(limit: int = 20, me=Depends(whoami)):
    """Notes are between family members; the elder's screen does not show them."""
    family_only(me)
    with db() as con:
        rows = con.execute("SELECT * FROM notes WHERE elder_id = ? ORDER BY id DESC LIMIT ?",
                           (me["elder_id"], min(max(limit, 1), 100))).fetchall()
    return dict(notes=[dict(id=r["id"], call_id=r["call_id"], author=r["author"], text=r["text"], created_at=r["created_at"]) for r in rows])


@app.post("/api/logout")
async def logout(me=Depends(whoami)):
    """A family member signs out: their link ends, and they need the elder's code again.
    The elder's sign-in is not ended here: it is the only way back into their account."""
    if me["role"] == "family":
        with db() as con:
            con.execute("DELETE FROM family WHERE id = ?", (me["family_id"],))
        await hub.send(me["elder_id"], dict(type="elder_updated"))
    return dict(ok=True)


# ---------- the family sets Saathi up; the elder signs in with a code ----------
CODE_DAYS = 7
# when wrong codes were typed, and from where: a 6-digit code must not be guessable. Counted per device, so one person
# typing wrong codes cannot stop everyone else signing in; the higher total still stops guessing from many devices.
BAD_CODES: list[tuple[float, str]] = []


def guard_codes(who):
    """Stops guessing of sign-in and family codes. Returns the time, to record a wrong code."""
    t = datetime.now(timezone.utc).timestamp()
    BAD_CODES[:] = [x for x in BAD_CODES if t - x[0] < 600]
    if len(BAD_CODES) >= 100 or sum(w == who for _, w in BAD_CODES) >= 10:
        raise HTTPException(429, "Too many wrong codes. Please wait 10 minutes.")
    return t


class FamilySetupIn(ElderIn):
    your_name: str = Field(min_length=1, max_length=40)


class ElderCodeIn(BaseModel):
    code: str


class AcceptIn(BaseModel):
    consent_calls: bool
    consent_share: bool
    consent_record: bool


def new_elder_code(con, elder_id):
    while True:
        code = "".join(secrets.choice("0123456789") for _ in range(6))
        if not con.execute("SELECT 1 FROM elders WHERE elder_code = ? AND elder_code_until > ?", (code, now())).fetchone():
            break
    until = (datetime.now(timezone.utc) + timedelta(days=CODE_DAYS)).isoformat(timespec="seconds")
    con.execute("UPDATE elders SET elder_code = ?, elder_code_until = ? WHERE id = ?", (code, until, elder_id))
    return code


@app.post("/api/family/setup")
def family_setup(body: FamilySetupIn):
    """Nothing is switched on here: no calls, sharing or recording until the elder agrees on their own screen."""
    mine = cap_name(body.your_name)
    if not mine:
        raise HTTPException(422, "Please type your name")
    with db() as con:
        cur = con.execute(
            """INSERT INTO elders (token, name, family_label, phone, call_time, call_days, language,
               consent_calls, consent_share, consent_record, accepted, link_code, created_at)
               VALUES (?,?,?,?,?,?,?,0,0,0,0,?,?)""",
            (secrets.token_urlsafe(24), body.name, body.family_label, body.phone, body.call_time, body.call_days,
             body.language, new_code(con), now()))
        new_elder_code(con, cur.lastrowid)
        token = secrets.token_urlsafe(24)
        con.execute("INSERT INTO family (token, elder_id, name, created_at) VALUES (?,?,?,?)", (token, cur.lastrowid, mine, now()))
        row = con.execute("SELECT * FROM elders WHERE id = ?", (cur.lastrowid,)).fetchone()
        return dict(token=token, role="family", elder=elder_out(row, con, for_family=True))


@app.post("/api/family/elder-code")
def renew_elder_code(me=Depends(whoami)):
    if me["role"] != "family":
        raise HTTPException(403, "Only the family can make a sign-in code")
    with db() as con:
        return dict(code=new_elder_code(con, me["elder_id"]))


@app.patch("/api/family/elder")
async def family_edit(body: ElderPatch, me=Depends(whoami)):
    """The family keeps the details right. The consent switches stay the elder's own."""
    if me["role"] != "family":
        raise HTTPException(403, "Only the family can do this")
    changes = {k: v for k, v in body.model_dump(exclude_none=True).items() if not k.startswith("consent_")}
    if not changes:
        raise HTTPException(400, "Nothing to change")
    with db() as con:
        row = con.execute("SELECT * FROM elders WHERE id = ?", (me["elder_id"],)).fetchone()
        merged = {k: row[k] for k in ElderIn.model_fields} | changes
        try:
            valid = ElderIn(**merged)
        except ValidationError as err:
            raise HTTPException(422, err.errors()[0]["msg"].removeprefix("Value error, "))
        sets = {k: v for k, v in valid.model_dump().items() if k in changes}
        con.execute(f"UPDATE elders SET {', '.join(f'{k} = ?' for k in sets)} WHERE id = ?", (*sets.values(), me["elder_id"]))
    await hub.send(me["elder_id"], dict(type="elder_updated"))
    return dict(ok=True)


@app.post("/api/elder-login")
async def elder_login(body: ElderCodeIn, request: Request):
    who = request.client.host if request.client else ''
    code = re.sub(r"\D", "", body.code)
    t = guard_codes(who)
    with db() as con:
        e = con.execute("SELECT * FROM elders WHERE elder_code = ? AND elder_code_until > ?", (code, now())).fetchone()
        if not e:
            BAD_CODES.append((t, who))
            raise HTTPException(404, "That code didn't match. Ask your family for a new one.")
        # a new sign-in ends the previous one, and the code works once
        token = secrets.token_urlsafe(24)
        con.execute("UPDATE elders SET token = ?, elder_code = NULL, elder_code_until = NULL WHERE id = ?", (token, e["id"]))
        con.execute("DELETE FROM push_subs WHERE elder_id = ? AND role = 'elder'", (e["id"],))
        row = con.execute("SELECT * FROM elders WHERE id = ?", (e["id"],)).fetchone()
        return dict(token=token, role="elder", elder=elder_out(row, con))


@app.post("/api/elders/me/accept")
async def accept_setup(body: AcceptIn, me=Depends(whoami)):
    if me["role"] != "elder":
        raise HTTPException(403, "Only the elder can agree to this")
    with db() as con:
        con.execute("UPDATE elders SET accepted = 1, consent_calls = ?, consent_share = ?, consent_record = ? WHERE id = ?",
                    (int(body.consent_calls), int(body.consent_share), int(body.consent_record), me["elder_id"]))
    await hub.send(me["elder_id"], dict(type="elder_updated"))
    return dict(ok=True)


# ---------- deleting data ----------
# The elder can delete at once. A family member can only ask; nothing is deleted until the elder says yes.
class DeleteIn(BaseModel):
    what: Literal["history", "account"]


class AnswerIn(BaseModel):
    yes: bool


def erase(con, e, what):
    """history: calls, recordings, notes, medicine log and ring attempts; the profile and settings stay.
    account: everything about this elder, including the family links."""
    con.execute("PRAGMA secure_delete = ON")   # overwrite on disk, don't just unlink
    if what == "account":
        con.execute("DELETE FROM doses WHERE elder_id = ?", (e["id"],))
        con.execute("DELETE FROM elders WHERE id = ?", (e["id"],))   # the rest goes with it (ON DELETE CASCADE)
        return
    at = ist_now()
    today = at.astimezone(history.IST).date()
    # if today's call time has passed, don't ring again just because the record of it is gone
    quiet = today.isoformat() if at >= at_time(today, e["call_time"]) else None
    for table in ("notes", "calls", "doses", "attempts"):   # recordings and reviews go with their calls
        con.execute(f"DELETE FROM {table} WHERE elder_id = ?", (e["id"],))
    con.execute("UPDATE elders SET delete_request = NULL, quiet_day = ? WHERE id = ?", (quiet, e["id"]))


async def tell_deleted(elder_id, what):
    await hub.send(elder_id, dict(type="removed" if what == "account" else "data_deleted"))


@app.post("/api/data/delete")
async def delete_data(body: DeleteIn, me=Depends(whoami)):
    with db() as con:
        e = con.execute("SELECT * FROM elders WHERE id = ?", (me["elder_id"],)).fetchone()
        at_once = me["role"] == "elder" or not e["accepted"]   # nothing of theirs is there before they agree
        if at_once:
            erase(con, e, body.what)
        else:
            ask = dict(what=body.what, by=me["name"], at=now())
            con.execute("UPDATE elders SET delete_request = ? WHERE id = ?", (json.dumps(ask, ensure_ascii=False), e["id"]))
    if at_once:
        await tell_deleted(me["elder_id"], body.what)
        return dict(deleted=body.what)
    await hub.send(me["elder_id"], dict(type="delete_request", by=me["name"]))
    return dict(pending=body.what)


@app.post("/api/data/answer")
async def answer_delete(body: AnswerIn, me=Depends(whoami)):
    if me["role"] != "elder":
        raise HTTPException(403, "Only the elder can answer this")
    with db() as con:
        e = con.execute("SELECT * FROM elders WHERE id = ?", (me["elder_id"],)).fetchone()
        if not e["delete_request"]:
            raise HTTPException(404, "There is nothing to answer")
        what = json.loads(e["delete_request"])["what"]
        if body.yes:
            erase(con, e, what)
        else:
            con.execute("UPDATE elders SET delete_request = NULL WHERE id = ?", (e["id"],))
    if body.yes:
        await tell_deleted(me["elder_id"], what)
        return dict(deleted=what)
    await hub.send(me["elder_id"], dict(type="delete_refused"))
    return dict(deleted=None)


# ---------- demo mode (sample family; its own file) ----------
import phone  # noqa: E402  (imported last, like demo.py: it uses the helpers above)
from demo import router as demo_router  # noqa: E402  (imported last: demo.py uses the helpers above)

app.include_router(demo_router)
app.include_router(phone.router)


# ---------- frontend ----------
app.mount("/static", StaticFiles(directory=ROOT / "static"), name="static")


@app.get("/sw.js")
def service_worker():
    """At the root so it can show notifications for the whole app."""
    return FileResponse(ROOT / "static" / "sw.js", media_type="text/javascript", headers={"Cache-Control": "no-cache"})


@app.get("/")
def index():
    return FileResponse(ROOT / "static" / "index.html")
