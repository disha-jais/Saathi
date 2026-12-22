"""Saathi's voice: one clear, natural voice (ElevenLabs) instead of whatever voice the phone's browser has.

Off unless ELEVENLABS_API_KEY is set (never in git). Optional: ELEVENLABS_VOICE_ID to try another voice.
Without a key the app falls back to the browser's own voice, so nothing breaks.

Every line Saathi says is made of short parts ("Theek hai, maine note kar liya." + "Aapne aaj ki dawai li?").
Each part becomes one small mp3, made once and kept in tts_cache/, so the fixed sentences cost nothing after
the first time and play at once. Run `python3 tts.py --warm` before a demo to make them all in advance.

The audio URL is /api/tts/<id>.mp3, where id is an HMAC of the text with this server's secret: unguessable,
so a phone can play its own lines (and Twilio can fetch them) without a login, but nobody can ask the server
to speak arbitrary text on your ElevenLabs account.
"""
import asyncio
import hashlib
import hmac
import logging
import os
import re
import sys
from pathlib import Path

import httpx

log = logging.getLogger("saathi.tts")
CACHE = Path(__file__).resolve().parent / "tts_cache"
MODEL = "eleven_multilingual_v2"          # the best Hindi of their models
DEFAULT_VOICE = "T93rAO1cXVhnf5IQIf9X"    # Raj, a Hindi male voice from the ElevenLabs voice library
DEFAULT_GUIDE_VOICE = "Sxk6njaoa7XLsAFT7WcN"   # Amit Gupta, a warm and sympathetic male Indian voice: the guide and walkthrough voice
SETTINGS = {"stability": 0.55, "similarity_boost": 0.8, "style": 0.1, "use_speaker_boost": True, "speed": 0.9}
_locks: dict[str, asyncio.Lock] = {}
_rejected = False   # ElevenLabs refused the key: use the browser voice until the server restarts


def key():
    return os.environ.get("ELEVENLABS_API_KEY", "")


def voice():
    return os.environ.get("ELEVENLABS_VOICE_ID", DEFAULT_VOICE)


def guide_voice():
    """The 'How it works' guide speaks with a male voice (Eric, as in the demo video), so it is clearly the guide
    and not Saathi on the call."""
    return os.environ.get("ELEVENLABS_GUIDE_VOICE_ID", DEFAULT_GUIDE_VOICE)


def enabled():
    return bool(key()) and not _rejected


def part_id(secret: bytes, text: str, voice_id: str | None = None):
    """Same text + same voice = same file. Changing the voice gives new files."""
    return hmac.new(secret, f"{voice_id or voice()}|{MODEL}|{text}".encode(), hashlib.sha256).hexdigest()[:32]


def path_for(pid):
    return CACHE / f"{pid}.mp3"


async def make(pid, text, voice_id=None):
    """The mp3 for this part, from the cache or made now. None if ElevenLabs can't be reached."""
    p = path_for(pid)
    if p.exists():
        return p
    if not enabled():
        return None
    async with _locks.setdefault(pid, asyncio.Lock()):   # a line played twice at once is made once
        if p.exists():
            return p
        try:
            async with httpx.AsyncClient(timeout=30) as client:
                r = await client.post(f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id or voice()}",
                                      params={"output_format": "mp3_44100_128"},
                                      headers={"xi-api-key": key(), "Accept": "audio/mpeg"},
                                      json={"text": text, "model_id": MODEL, "voice_settings": SETTINGS})
        except httpx.HTTPError as ex:
            log.warning("ElevenLabs request failed: %s", ex)
            return None
        if r.status_code == 401 and "quota_exceeded" in r.text:
            # the key's character limit is used up: only new sentences fail, the saved ones must keep playing
            log.warning("ElevenLabs: the key's limit is used up; this sentence gets the browser voice")
            return None
        if r.status_code == 401:
            global _rejected
            _rejected = True
            log.warning("ElevenLabs rejected the API key; using the browser voice until the server restarts")
            return None
        if r.status_code != 200 or not r.content:
            log.warning("ElevenLabs said %s: %s", r.status_code, r.text[:200])
            return None
        CACHE.mkdir(exist_ok=True)
        tmp = p.with_suffix(".part")
        tmp.write_bytes(r.content)
        tmp.replace(p)   # never serve a half-written file
        return p


def spoken_text(part, lang):
    """Which version of a line part the voice reads: English for English speakers, else Devanagari
    (the Hindi voice reads Devanagari far more naturally than Roman Hinglish)."""
    la, de, en = part
    if lang == "english":
        return en
    # The voice swallows the h in "नहीं" and it comes out as a short "nai". Split it so it says "na-heen" clearly.
    # (Spoken text only: the screen still shows नहीं.)
    return re.sub(r"नहीं|नही(?!ं)", "न-हीं", de)


async def warm():
    """Make every fixed sentence in advance, in Hindi and English."""
    import call_engine
    import main
    texts = {spoken_text(v, lang) for v in [*call_engine.P.values(), *(w for ways in call_engine.MORE.values() for w in ways)] for lang in ("hindi", "english")}
    with main.db() as con:
        for text in texts:
            main.tts_register(con, text)
    done = 0
    for text in sorted(texts):
        if await make(part_id(main.TTS_SECRET, text), text):
            done += 1
    print(f"{done} of {len(texts)} sentences ready in {CACHE}")


if __name__ == "__main__" and "--warm" in sys.argv:
    import main as _app  # noqa: F401  (loads the key from .env)
    if not enabled():
        sys.exit("Set ELEVENLABS_API_KEY first, for example:  ELEVENLABS_API_KEY=... python3 tts.py --warm")
    asyncio.run(warm())
