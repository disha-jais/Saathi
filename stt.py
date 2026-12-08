"""Hearing the elder: Wispr Flow speech-to-text, much better at Hindi and Hinglish than the browser's.

Off unless WISPR_API_KEY is set (never in git; put it in .env). Wispr's API is by approval:
request access at https://platform.wisprflow.ai (or enterprise@wisprflow.ai), then create a key there.
Without a key the app uses Chrome's own recognition, so nothing breaks.

How it is used: the browser still notices when the elder starts and stops talking. Each answer is also
recorded, turned into 16 kHz mono WAV in the browser, and sent here; this sends it to Wispr with the words
Saathi expects (the elder's name, medicine names) as hints, and the call uses Wispr's text.
Numbers (BP, sugar) keep the browser's text: it writes them as digits, which the call needs.
"""
import base64
import logging
import os

import httpx

log = logging.getLogger("saathi.stt")
URL = "https://platform-api.wisprflow.ai/api/v1/dash/api"   # Wispr Flow REST transcribe
MAX_BYTES = 25 * 1024 * 1024                                  # Wispr's limit (also 6 minutes)
_rejected = False   # Wispr refused the key: use the browser's text until the server restarts


def key():
    return os.environ.get("WISPR_API_KEY", "")


def enabled():
    return bool(key()) and not _rejected


def request_body(wav: bytes, lang: str, words: list[str]):
    """lang is 'hi' or 'en'. One language forces it (Hinglish speakers are transcribed as Hindi)."""
    words = [w for w in dict.fromkeys(words) if w][:100]
    return {
        "audio": base64.b64encode(wav).decode(),
        "language": [lang],
        "context": {"app": {"name": "Saathi", "type": "other"}, "dictionary_context": words},
        # older shape of the same request, still listed as required in Wispr's schema; ignored when context is sent
        "properties": {"language": lang, "app_type": "other", "dictionary": words},
    }


async def transcribe(wav: bytes, lang: str, words: list[str]):
    """Wispr's text for this answer, or None (then the browser's text is used)."""
    global _rejected
    if not enabled() or not wav:
        return None
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            r = await client.post(os.environ.get("WISPR_API_URL", URL), json=request_body(wav, lang, words),
                                  headers={"Authorization": f"Bearer {key()}"})
    except httpx.HTTPError as ex:
        log.warning("Wispr request failed: %s", ex)
        return None
    if r.status_code == 401:
        _rejected = True
        log.warning("Wispr rejected the API key; using the browser's recognition until the server restarts")
        return None
    if r.status_code != 200:
        log.warning("Wispr said %s: %s", r.status_code, r.text[:200])
        return None
    text = (r.json().get("text") or "").strip()
    return text or None
