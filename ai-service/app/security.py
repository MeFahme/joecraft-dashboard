"""Kontrol keamanan: constant-time API key auth, rate limiter, sanitasi output, & SHA-256 artefak."""
from __future__ import annotations

import hashlib
import hmac
import json
import re
import time
from collections import defaultdict, deque
from pathlib import Path

from fastapi import HTTPException

from app.config import ARTIFACTS_DIR, MANIFEST_PATH

_HTML_TAG_RE = re.compile(r"<[^>]+>")
_CTRL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_SECRET_LEAK_RE = re.compile(r"(AIza[0-9A-Za-z\-_]{20,}|sk-[0-9A-Za-z]{20,})")


def verify_api_key(provided: str | None, expected: str) -> None:
    """Verifikasi X-API-Key secara constant-time untuk mencegah timing attack."""
    if not provided or not expected:
        raise HTTPException(status_code=401, detail="API key tidak valid atau tidak disertakan.")
    if not hmac.compare_digest(provided.encode("utf-8"), expected.encode("utf-8")):
        raise HTTPException(status_code=401, detail="API key tidak valid atau tidak disertakan.")


class SlidingWindowRateLimiter:
    """Rate limiter sliding-window per (bucket, client_key) berbasis monotonic clock."""

    def __init__(self, window_seconds: int = 60) -> None:
        self.window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, bucket: str, client_key: str, max_requests: int) -> None:
        now = time.monotonic()
        key = f"{bucket}:{client_key}"
        q = self._hits[key]
        cutoff = now - self.window_seconds
        while q and q[0] <= cutoff:
            q.popleft()
        if len(q) >= max_requests:
            raise HTTPException(
                status_code=429,
                detail="Terlalu banyak permintaan. Silakan coba lagi sebentar lagi.",
            )
        q.append(now)

    def reset(self) -> None:
        self._hits.clear()


def sanitize_untrusted_text(text: str, max_length: int = 400) -> str:
    """Bersihkan output LLM dari tag HTML/script, karakter kontrol, dan pola kebocoran key."""
    cleaned = _CTRL_CHARS_RE.sub("", str(text or ""))
    cleaned = _HTML_TAG_RE.sub("", cleaned)
    cleaned = _SECRET_LEAK_RE.sub("[REDACTED]", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    if len(cleaned) > max_length:
        cleaned = cleaned[: max_length - 1].rstrip() + "…"
    return cleaned


def compute_sha256(file_path: Path) -> str:
    h = hashlib.sha256()
    with file_path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def verify_artifact_integrity(
    artifact_path: Path, manifest_path: Path = MANIFEST_PATH
) -> str:
    """Pastikan file model berada di dalam ARTIFACTS_DIR dan cocok dengan SHA-256 manifest."""
    resolved_artifact = artifact_path.resolve()
    resolved_root = ARTIFACTS_DIR.resolve()
    if resolved_root not in resolved_artifact.parents:
        raise ValueError("Path artefak model berada di luar direktori artifacts yang diizinkan.")
    if not resolved_artifact.exists():
        raise FileNotFoundError(f"Artefak model tidak ditemukan: {resolved_artifact.name}")
    if not manifest_path.exists():
        raise FileNotFoundError("File manifest integritas model (manifest.json) tidak ditemukan.")

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    expected_hash = manifest.get("sha256")
    expected_name = manifest.get("artifact_file")
    if not expected_hash or expected_name != resolved_artifact.name:
        raise ValueError("Manifest integritas model tidak valid.")

    actual_hash = compute_sha256(resolved_artifact)
    if not hmac.compare_digest(actual_hash, str(expected_hash)):
        raise ValueError(
            "Checksum SHA-256 artefak model tidak cocok! Kemungkinan file telah dimodifikasi."
        )
    return actual_hash
