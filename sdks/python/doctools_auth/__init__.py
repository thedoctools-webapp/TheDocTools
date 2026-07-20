"""DocTools server SDK for Python.

Verifies OAuth access tokens two ways:
  1. Local JWT verify against JWKS (ES256/RS256).
  2. RFC 7662 introspection (fallback for opaque tokens).

Usage:
    from doctools_auth import verify_access_token
    claims = verify_access_token(token, required_scope="openid")
"""
from __future__ import annotations

import base64
import json
import os
import time
from dataclasses import dataclass
from typing import Any, Optional

import httpx
from cryptography.hazmat.primitives.asymmetric.ec import ECDSA, EllipticCurvePublicNumbers, SECP256R1
from cryptography.hazmat.primitives.asymmetric.padding import PKCS1v15
from cryptography.hazmat.primitives.asymmetric.rsa import RSAPublicNumbers
from cryptography.hazmat.primitives.hashes import SHA256
from cryptography.exceptions import InvalidSignature

ISSUER = os.environ.get("DOCTOOLS_ISSUER", "https://thedoctools.lovable.app")
_JWKS_TTL = 300  # seconds

_jwks_cache: dict[str, Any] = {"keys": [], "at": 0.0}


def _b64u(s: str) -> bytes:
    s += "=" * (-len(s) % 4)
    return base64.urlsafe_b64decode(s)


def _load_jwks(force: bool = False) -> list[dict[str, Any]]:
    if not force and _jwks_cache["keys"] and time.time() - _jwks_cache["at"] < _JWKS_TTL:
        return _jwks_cache["keys"]
    r = httpx.get(f"{ISSUER}/oauth-jwks", timeout=5.0)
    r.raise_for_status()
    _jwks_cache["keys"] = r.json().get("keys", [])
    _jwks_cache["at"] = time.time()
    return _jwks_cache["keys"]


def _pubkey_from_jwk(jwk: dict[str, Any]):
    kty = jwk["kty"]
    if kty == "RSA":
        n = int.from_bytes(_b64u(jwk["n"]), "big")
        e = int.from_bytes(_b64u(jwk["e"]), "big")
        return RSAPublicNumbers(e=e, n=n).public_key()
    if kty == "EC":
        x = int.from_bytes(_b64u(jwk["x"]), "big")
        y = int.from_bytes(_b64u(jwk["y"]), "big")
        return EllipticCurvePublicNumbers(x=x, y=y, curve=SECP256R1()).public_key()
    raise ValueError(f"Unsupported kty {kty}")


def _verify_signature(alg: str, key, sig: bytes, signing_input: bytes) -> None:
    if alg == "RS256":
        key.verify(sig, signing_input, PKCS1v15(), SHA256())
    elif alg == "ES256":
        # JWS ES256 sig is raw r||s; convert to DER for cryptography.
        from cryptography.hazmat.primitives.asymmetric.utils import encode_dss_signature
        if len(sig) != 64:
            raise InvalidSignature("Bad ES256 signature length")
        r = int.from_bytes(sig[:32], "big")
        s = int.from_bytes(sig[32:], "big")
        key.verify(encode_dss_signature(r, s), signing_input, ECDSA(SHA256()))
    else:
        raise ValueError(f"Unsupported alg {alg}")


@dataclass
class VerifyOptions:
    audience: Optional[str] = None
    required_scope: Optional[str] = None


def verify_access_token(token: str, *, audience: Optional[str] = None,
                        required_scope: Optional[str] = None) -> dict[str, Any]:
    parts = token.split(".")
    if len(parts) != 3:
        return introspect(token, required_scope=required_scope)

    h, p, s = parts
    header = json.loads(_b64u(h))
    payload = json.loads(_b64u(p))

    keys = _load_jwks()
    jwk = next((k for k in keys if k.get("kid") == header.get("kid")), keys[0] if keys else None)
    if not jwk:
        keys = _load_jwks(force=True)
        jwk = next((k for k in keys if k.get("kid") == header.get("kid")), keys[0] if keys else None)
    if not jwk:
        raise ValueError("No signing key available")

    key = _pubkey_from_jwk(jwk)
    _verify_signature(header["alg"], key, _b64u(s), f"{h}.{p}".encode())

    now = int(time.time())
    if payload.get("exp") and now >= payload["exp"]:
        raise ValueError("Token expired")
    if payload.get("iss") and payload["iss"] != ISSUER:
        raise ValueError(f"Bad issuer {payload['iss']}")
    if audience and payload.get("aud") not in (None, audience):
        raise ValueError(f"Bad audience {payload.get('aud')}")
    if required_scope:
        scopes = str(payload.get("scope", "")).split()
        if required_scope not in scopes:
            raise ValueError(f"Missing scope {required_scope}")
    return payload


def introspect(token: str, *, required_scope: Optional[str] = None) -> dict[str, Any]:
    r = httpx.post(
        f"{ISSUER}/oauth-introspect",
        data={"token": token},
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        timeout=5.0,
    )
    r.raise_for_status()
    body = r.json()
    if not body.get("active"):
        raise ValueError("Token inactive")
    if required_scope:
        scopes = str(body.get("scope", "")).split()
        if required_scope not in scopes:
            raise ValueError(f"Missing scope {required_scope}")
    return body
