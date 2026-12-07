"""Real phone calls through Twilio: the daily check-in on the elder's ordinary phone, no app needed.

Off unless all four are set (never in git):
  TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN   from the Twilio console
  TWILIO_FROM                             a Twilio number that can call India, like +1415...
  SAATHI_PUBLIC_URL                       where Twilio can reach this server, like https://abc.ngrok.app

How it works: when the scheduler rings, Saathi also asks Twilio to phone the elder. When they pick up,
Twilio calls /twilio/answer, and every reply goes to /twilio/turn. Both answer with TwiML: Saathi's line
spoken in Hindi and a <Gather> that turns the elder's speech into text, which goes through the same
call_engine as the app. Every webhook must carry Twilio's signature, made with the auth token.
"""
import base64
import hashlib
import hmac
import json
import logging
import os
from urllib.parse import parse_qsl
from xml.sax.saxutils import escape, quoteattr

import httpx
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import Response

import call_engine

log = logging.getLogger("saathi.phone")
router = APIRouter(prefix="/twilio")
VOICE = "Polly.Aditi"   # Amazon Polly's Indian voice on Twilio: speaks Hindi (Devanagari) and Indian English


def config():
    c = dict(sid=os.environ.get("TWILIO_ACCOUNT_SID", ""), token=os.environ.get("TWILIO_AUTH_TOKEN", ""),
             from_=os.environ.get("TWILIO_FROM", ""), base=os.environ.get("SAATHI_PUBLIC_URL", "").rstrip("/"))
    return c if all(c.values()) else None


def enabled():
    return config() is not None


# ---------- signatures ----------
def signature(token, url, params):
    """Twilio's X-Twilio-Signature: HMAC-SHA1 over the full URL plus every POST field, sorted by name."""
    data = url + "".join(k + v for k, v in sorted(params.items()))
    return base64.b64encode(hmac.new(token.encode(), data.encode(), hashlib.sha1).digest()).decode()


async def verified_form(request: Request):
    """The POST fields, only if the request really came from Twilio for this account."""
    c = config()
    if not c:
        raise HTTPException(404, "Phone calls are not set up")
    params = dict(parse_qsl((await request.body()).decode(), keep_blank_values=True))
    # Twilio signs the public URL it called, not the one this server sees behind a tunnel
    url = c["base"] + request.url.path + (f"?{request.url.query}" if request.url.query else "")
    if not hmac.compare_digest(signature(c["token"], url, params), request.headers.get("X-Twilio-Signature", "")):
        raise HTTPException(403, "Bad signature")
    if params.get("AccountSid") != c["sid"]:
        raise HTTPException(403, "Wrong account")
    return params


# ---------- placing the call ----------
async def place_call(elder_id, phone):
    """Ask Twilio to phone the elder now. Returns Twilio's call SID, or None if it failed (the app still rings)."""
    c = config()
    if not c:
        return None
    data = {"To": phone, "From": c["from_"], "Url": f"{c['base']}/twilio/answer?elder={elder_id}",
            "Timeout": str(main.RING_SECS), "StatusCallback": f"{c['base']}/twilio/status?elder={elder_id}",
            "StatusCallbackEvent": "completed"}
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            r = await client.post(f"https://api.twilio.com/2010-04-01/Accounts/{c['sid']}/Calls.json",
                                  data=data, auth=(c["sid"], c["token"]))
        if r.status_code >= 300:
            log.warning("Twilio call failed: %s %s", r.status_code, r.json().get("message", "") if r.content else "")
            return None
        return r.json().get("sid")
    except httpx.HTTPError as ex:
        log.warning("Twilio call failed: %s", ex)
        return None


# ---------- TwiML ----------
def twiml(*verbs):
    return Response('<?xml version="1.0" encoding="UTF-8"?><Response>' + "".join(verbs) + "</Response>",
                    media_type="application/xml")


def say(text, lang="hi-IN"):
    return f'<Say voice="{VOICE}" language="{lang}">{escape(text)}</Say>'


def spoken(out, english):
    """The same Saathi voice as the app (ElevenLabs, <Play>) when it's on; otherwise Twilio's own voice.
    English elders hear the English line; everyone else hears Devanagari, which the Hindi voice reads best."""
    if out["say"].get("audio"):
        base = config()["base"]
        return "".join(f"<Play>{escape(base + u)}</Play>" for u in out["say"]["audio"])
    return say(out["say"]["en"], "en-IN") if english else say(out["say"]["deva"])


def gather_turn(call_id, elder_id, out, english=False):
    """Speak Saathi's line, then listen. Silence falls through to the Redirect, which counts as no answer."""
    action = f"/twilio/turn?call={call_id}&amp;elder={elder_id}"
    lang = "en-IN" if english or out["listen"] == "en-IN" else "hi-IN"
    return twiml(f'<Gather input="speech" language="{lang}" speechTimeout="auto" timeout="7" action="{action}" method="POST">'
                 + spoken(out, english) + "</Gather>",
                 f'<Redirect method="POST">{action}&amp;silent=1</Redirect>')


def finish(out, english=False):
    return twiml(spoken(out, english), "<Hangup/>") if out["say"]["deva"] else twiml("<Hangup/>")


def is_english(con, elder_id):
    e = con.execute("SELECT language FROM elders WHERE id = ?", (elder_id,)).fetchone()
    return bool(e) and e["language"] == "english"


# ---------- webhooks ----------
@router.post("/answer")
async def answer(request: Request, elder: int):
    """The elder picked up: start today's check-in, same as tapping "Uthaiye" in the app."""
    await verified_form(request)
    with main.db() as con:
        e = con.execute("SELECT * FROM elders WHERE id = ?", (elder,)).fetchone()
        if not e or not e["consent_calls"]:
            return twiml(say("नमस्ते, यह साथी है। अभी कोई बात नहीं है। धन्यवाद।"), "<Hangup/>")
        out = await main.begin_call(con, e, "checkin")
    return gather_turn(out["id"], elder, out, e["language"] == "english")


@router.post("/turn")
async def turn(request: Request, call: int, elder: int, silent: int = 0):
    form = await verified_form(request)
    heard = "" if silent else form.get("SpeechResult", "").strip()
    with main.db() as con:
        english = is_english(con, elder)
        try:
            st = main.load_call(con, call, elder)
        except HTTPException:
            return twiml("<Hangup/>")
        st, line = call_engine.reply(st, heard) if heard else call_engine.silence(st)
        out = await main.save_turn(con, call, elder, st, line)
    return finish(out, english) if out["done"] else gather_turn(call, elder, out, english)


@router.post("/status")
async def status(request: Request, elder: int):
    """The phone call ended. A check-in still open (the elder hung up mid-way) counts as ended early."""
    await verified_form(request)
    with main.db() as con:
        for row in con.execute("SELECT * FROM calls WHERE elder_id = ? AND status = 'in_progress' AND kind = 'checkin'",
                               (elder,)).fetchall():
            await main.save_turn(con, row["id"], elder, call_engine.hang_up(json.loads(row["state"])), dict(latin="", deva=""))
    return Response(status_code=204)


import main  # noqa: E402  (last: main.py imports this module too, and needs `router` to exist first)
