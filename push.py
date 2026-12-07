"""Web Push: phone notifications even when Saathi is closed.

Standard Web Push, no extra packages: the message is encrypted for the receiving
browser (RFC 8291, aes128gcm) and the request is signed with this server's VAPID
key (RFC 8292). The browser's push service (Google's for Chrome, Apple's for
Safari) only carries the encrypted bytes; it can't read them.
"""
import base64
import json
import os
import time
from urllib.parse import urlparse

import httpx
import jwt
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

CONTACT = "mailto:admin@saathi.invalid"  # push services ask for a contact; no personal address here


def b64u(b):
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def unb64u(s):
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def raw_public(key):
    return key.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)


def new_vapid_pem():
    return ec.generate_private_key(ec.SECP256R1()).private_bytes(
        serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()).decode()


def load_key(pem):
    return serialization.load_pem_private_key(pem.encode(), password=None)


def _hkdf(salt, ikm, info, length):
    return HKDF(algorithm=hashes.SHA256(), length=length, salt=salt, info=info).derive(ikm)


def encrypt(payload: bytes, p256dh: str, auth: str, salt=None, server_key=None):
    """RFC 8291 message encryption. Returns the request body (header + ciphertext)."""
    client_pub = unb64u(p256dh)
    server_key = server_key or ec.generate_private_key(ec.SECP256R1())
    server_pub = raw_public(server_key)
    shared = server_key.exchange(ec.ECDH(), ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), client_pub))
    ikm = _hkdf(unb64u(auth), shared, b"WebPush: info\x00" + client_pub + server_pub, 32)
    salt = salt or os.urandom(16)
    cek = _hkdf(salt, ikm, b"Content-Encoding: aes128gcm\x00", 16)
    nonce = _hkdf(salt, ikm, b"Content-Encoding: nonce\x00", 12)
    body = AESGCM(cek).encrypt(nonce, payload + b"\x02", None)  # \x02 = last (only) record
    return salt + (4096).to_bytes(4, "big") + bytes([len(server_pub)]) + server_pub + body


def vapid_headers(endpoint, vapid_key):
    u = urlparse(endpoint)
    token = jwt.encode({"aud": f"{u.scheme}://{u.netloc}", "exp": int(time.time()) + 12 * 3600, "sub": CONTACT},
                       vapid_key, algorithm="ES256")
    return {"Authorization": f"vapid t={token}, k={b64u(raw_public(vapid_key))}"}


async def send(sub, message: dict, vapid_key, urgent=False):
    """Send one notification. Returns the push service's status code (404/410 = subscription is gone)."""
    body = encrypt(json.dumps(message, ensure_ascii=False).encode(), sub["p256dh"], sub["auth"])
    headers = {**vapid_headers(sub["endpoint"], vapid_key), "Content-Encoding": "aes128gcm",
               "Content-Type": "application/octet-stream", "TTL": "86400", "Urgency": "high" if urgent else "normal"}
    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.post(sub["endpoint"], content=body, headers=headers)
    return r.status_code
