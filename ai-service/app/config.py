"""Konfigurasi & validasi fail-closed untuk Jo-E Craft ai-service."""
from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

AI_SERVICE_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = AI_SERVICE_DIR.parent
ARTIFACTS_DIR = AI_SERVICE_DIR / "artifacts"
MODEL_BUNDLE_PATH = ARTIFACTS_DIR / "model_bundle.joblib"
MANIFEST_PATH = ARTIFACTS_DIR / "manifest.json"
EVAL_REPORT_PATH = ARTIFACTS_DIR / "evaluation_report.json"

load_dotenv(AI_SERVICE_DIR / ".env")

PLACEHOLDER_KEYS = {
    "",
    "dev-local-only-ganti-kunci-min-32-karakter-di-prod",
    "changeme",
    "secret",
    "your-api-key",
}

ALLOWED_KATEGORI = (
    "Bahan baku",
    "Upah pengrajin",
    "Ongkir",
    "Kemasan",
    "Penjualan",
    "Keperluan pribadi",
    "Lainnya",
)
ALLOWED_JENIS = ("masuk", "keluar")
ALLOWED_UANG_DARI = ("kas_usaha", "uang_pribadi")
ALLOWED_DIPAKAI_UNTUK = ("usaha", "pribadi")
ALLOWED_METODE_BAYAR = ("Transfer", "Tunai")
ALLOWED_STATUS = ("tercatat", "perlu_dicek", "dibatalkan")

MAX_MESSAGE_CHARS = 1000
MAX_LINES_PER_REQUEST = 10
MAX_REQUEST_BODY_BYTES = 32 * 1024  # 32 KB


@dataclass(frozen=True)
class Settings:
    env: str
    port: int
    api_key: str
    allowed_origins: tuple[str, ...]
    rate_limit_parse_per_min: int
    rate_limit_insight_per_min: int
    gemini_api_key: str
    gemini_model: str
    gemini_timeout_seconds: float
    gemini_max_tokens: int
    confidence_threshold: float

    @property
    def is_production(self) -> bool:
        return self.env.lower() == "production"


def load_settings() -> Settings:
    env = os.getenv("ENV", "development").strip().lower()
    api_key = os.getenv("AI_SERVICE_API_KEY", "").strip()
    if not api_key and env != "production":
        api_key = "dev-local-only-ganti-kunci-min-32-karakter-di-prod"

    origins_raw = os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:3000,http://localhost:5173,http://127.0.0.1:5173",
    )
    allowed_origins = tuple(
        o.strip() for o in origins_raw.split(",") if o.strip() and o.strip() != "*"
    )

    settings = Settings(
        env=env,
        port=int(os.getenv("PORT", "8001")),
        api_key=api_key,
        allowed_origins=allowed_origins,
        rate_limit_parse_per_min=int(os.getenv("RATE_LIMIT_PARSE_PER_MIN", "30")),
        rate_limit_insight_per_min=int(os.getenv("RATE_LIMIT_INSIGHT_PER_MIN", "10")),
        gemini_api_key=os.getenv("GEMINI_API_KEY", "").strip(),
        gemini_model=os.getenv("GEMINI_MODEL", "gemini-flash-latest").strip(),
        gemini_timeout_seconds=float(os.getenv("GEMINI_TIMEOUT_SECONDS", "15")),
        gemini_max_tokens=min(int(os.getenv("GEMINI_MAX_TOKENS", "450")), 600),
        confidence_threshold=float(os.getenv("CONFIDENCE_THRESHOLD", "0.55")),
    )

    # Fail-closed di production: tolak startup bila API key kosong/lemah/placeholder
    if settings.is_production:
        if settings.api_key in PLACEHOLDER_KEYS or len(settings.api_key) < 24:
            raise RuntimeError(
                "AI_SERVICE_API_KEY wajib diatur (minimal 24 karakter acak, bukan placeholder) "
                "saat ENV=production."
            )

    return settings
