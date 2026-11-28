"""Tamper-proof product certificates: Ed25519 digital signatures + QR codes.

The signature covers the product's identity AND the fingerprint of its photo,
so a counterfeiter can neither forge a certificate nor reuse one for a
different product.
"""
import base64
import io
import json
import os

import qrcode
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import (
    Ed25519PrivateKey,
    Ed25519PublicKey,
)

KEY_PATH = os.environ.get("KP_KEY", os.path.join(os.path.dirname(__file__), "signing_key.pem"))


def _b64(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).decode().rstrip("=")


def _unb64(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def load_key() -> Ed25519PrivateKey:
    if os.path.exists(KEY_PATH):
        with open(KEY_PATH, "rb") as f:
            return serialization.load_pem_private_key(f.read(), password=None)
    key = Ed25519PrivateKey.generate()
    with open(KEY_PATH, "wb") as f:
        f.write(
            key.private_bytes(
                serialization.Encoding.PEM,
                serialization.PrivateFormat.PKCS8,
                serialization.NoEncryption(),
            )
        )
    return key


_KEY = None


def key() -> Ed25519PrivateKey:
    global _KEY
    if _KEY is None:
        _KEY = load_key()
    return _KEY


def public_key_b64() -> str:
    pub = key().public_key().public_bytes(
        serialization.Encoding.Raw, serialization.PublicFormat.Raw
    )
    return _b64(pub)


def canonical(payload: dict) -> bytes:
    return json.dumps(payload, sort_keys=True, separators=(",", ":")).encode()


def sign(payload: dict) -> str:
    return _b64(key().sign(canonical(payload)))


def verify(payload: dict, signature: str, pub_b64: str | None = None) -> bool:
    pub = (
        Ed25519PublicKey.from_public_bytes(_unb64(pub_b64))
        if pub_b64
        else key().public_key()
    )
    try:
        pub.verify(_unb64(signature), canonical(payload))
        return True
    except (InvalidSignature, ValueError):
        return False


def qr_png(url: str) -> bytes:
    img = qrcode.make(url, box_size=8, border=2)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()
