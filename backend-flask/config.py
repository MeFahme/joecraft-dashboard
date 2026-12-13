"""Konfigurasi terpusat backend Flask Jo-E Craft."""
from __future__ import annotations

import os
from datetime import timedelta, timezone
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent
REPO_ROOT = BACKEND_DIR.parent

load_dotenv(BACKEND_DIR / ".env")


def env_bool(name: str, default: bool = False) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in ("1", "true", "yes", "on")


def get_tz() -> timezone:
    return timezone(timedelta(hours=int(os.getenv("TZ_OFFSET_HOURS", "8"))))


def default_database_url() -> str:
    env_url = os.getenv("DATABASE_URL")
    if env_url:
        return env_url
    return f"sqlite:///{(BACKEND_DIR / 'joecraft.db').as_posix()}"


ENUMS = {
    "kategori": [
        "Bahan baku",
        "Upah pengrajin",
        "Ongkir",
        "Kemasan",
        "Penjualan",
        "Keperluan pribadi",
        "Lainnya",
    ],
    "jenis": ["keluar", "masuk"],
    "uang_dari": ["kas_usaha", "uang_pribadi"],
    "dipakai_untuk": ["usaha", "pribadi"],
    "metode_bayar": ["Transfer", "Tunai"],
    "status": ["tercatat", "perlu_dicek", "dibatalkan"],
}

NULLABLE_ENUMS = {"uang_dari", "dipakai_untuk", "metode_bayar"}

TRANSACTION_COLUMNS = [
    "tanggal",
    "jam",
    "pesan_asli",
    "keterangan",
    "kategori",
    "jenis",
    "nominal",
    "uang_dari",
    "dipakai_untuk",
    "metode_bayar",
    "status",
    "bacaan_bot",
]

EDITABLE_COLUMNS = [
    c for c in TRANSACTION_COLUMNS if c not in ("tanggal", "jam", "pesan_asli")
]

MAX_MESSAGE_CHARS = 5000
DEFAULT_SALDO_AWAL = 2_780_000
