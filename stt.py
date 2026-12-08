"""Hearing the elder: a speech-to-text service that understands Hindi and Hinglish far better than the browser.

Two services are supported; keys live in .env, never in git:
  ElevenLabs Scribe   uses ELEVENLABS_API_KEY (the same key as Saathi's voice). About 330 credits per minute
                      of the elder's speech, from the same monthly credits as the voice.
  Wispr Flow          WISPR_API_KEY. Wispr's API is by approval (https://platform.wisprflow.ai).
SAATHI_STT picks one: "elevenlabs", "wispr" or "off". Without it: Wispr if its key is set, else ElevenLabs if
its key is set, else off. When off or failing, the call uses the browser's own text, so nothing breaks.

How it is used: the browser notices when the elder starts and stops talking. Each answer is also recorded,
turned into 16 kHz mono WAV in the browser and sent here, with the words Saathi expects (the elder's name,
medicine names) as hints. Numbers (BP, sugar) keep the browser's text: it writes digits, which the call needs.
"""
import base64
import logging
import os
import re

import httpx

log = logging.getLogger("saathi.stt")
WISPR_URL = "https://platform-api.wisprflow.ai/api/v1/dash/api"
ELEVEN_URL = "https://api.elevenlabs.io/v1/speech-to-text"
ELEVEN_MODEL = "scribe_v2"
MAX_BYTES = 25 * 1024 * 1024
_rejected: set[str] = set()   # services that refused their key: skipped until the server restarts


def provider():
    """'elevenlabs', 'wispr' or None."""
    choice = os.environ.get("SAATHI_STT", "").strip().lower()
    if choice == "off":
        return None
    have = {"wispr": bool(os.environ.get("WISPR_API_KEY")), "elevenlabs": bool(os.environ.get("ELEVENLABS_API_KEY"))}
    order = [choice] if choice in have else ["wispr", "elevenlabs"]
    return next((p for p in order if have[p] and p not in _rejected), None)


def enabled():
    return provider() is not None


def hints(words):
    return [w for w in dict.fromkeys(words) if w][:100]


# ---------- Wispr Flow ----------
def wispr_body(wav: bytes, lang: str, words: list[str]):
    """lang is 'hi' or 'en'. One language forces it (Hinglish speakers are transcribed as Hindi)."""
    words = hints(words)
    return {
        "audio": base64.b64encode(wav).decode(),
        "language": [lang],
        "context": {"app": {"name": "Saathi", "type": "other"}, "dictionary_context": words},
        # older shape of the same request, still listed as required in Wispr's schema; ignored when context is sent
        "properties": {"language": lang, "app_type": "other", "dictionary": words},
    }


async def _wispr(client, wav, lang, words):
    return await client.post(os.environ.get("WISPR_API_URL", WISPR_URL), json=wispr_body(wav, lang, words),
                             headers={"Authorization": f"Bearer {os.environ['WISPR_API_KEY']}"})


# ---------- ElevenLabs Scribe ----------
def eleven_form(lang: str, words: list[str]):
    """Form fields: Hindi or English forced (Hinglish comes back in Devanagari, which the call understands).
    The elder's name and medicine names as key terms (each at most 5 words and 50 characters)."""
    terms = [w for w in hints(words)[:50] if len(w) <= 50 and len(w.split()) <= 5 and not set(w) & set("<>{}[]\\")]
    form = {"model_id": ELEVEN_MODEL, "language_code": "eng" if lang == "en" else "hin", "tag_audio_events": "false"}
    if terms:
        form["keyterms"] = terms   # sent as one form field per term
    return form


async def _eleven(client, wav, lang, words):
    return await client.post(ELEVEN_URL, data=eleven_form(lang, words), files={"file": ("answer.wav", wav, "audio/wav")},
                             headers={"xi-api-key": os.environ["ELEVENLABS_API_KEY"]})


async def transcribe(wav: bytes, lang: str, words: list[str]):
    """The service's text for this answer, or None (then the browser's text is used). lang is 'hi' or 'en'."""
    p = provider()
    if not p or not wav:
        return None
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            r = await (_wispr if p == "wispr" else _eleven)(client, wav, lang, words)
    except httpx.HTTPError as ex:
        log.warning("%s speech-to-text failed: %s", p, ex)
        return None
    if r.status_code == 401:
        _rejected.add(p)
        log.warning("%s rejected the API key for speech-to-text; using the browser's text until the server restarts", p)
        return None
    if r.status_code != 200:
        log.warning("%s speech-to-text said %s: %s", p, r.status_code, r.text[:200])
        return None
    return clean((r.json().get("text") or "").strip())


# Hindi, English, digits and punctuation are all an elder's answer can be. The services sometimes invent a word
# in another script ("हाँ मैं के ना知道 क्या बात है"): drop such words, and if many are wrong, don't trust it at all.
ALIEN = re.compile(r"[^\u0900-\u097F\u0020-\u007E\u00A0-\u00FF\u2010-\u206F\u20B9]")


def clean(text):
    words = text.split()
    if not words:
        return None
    good = [w for w in words if not ALIEN.search(w)]
    if len(good) < len(words):
        log.warning("speech-to-text gave %d word(s) in another script", len(words) - len(good))
        if len(good) < 0.7 * len(words):
            return None   # mostly wrong: the browser's text is used instead
    return " ".join(good) or None
