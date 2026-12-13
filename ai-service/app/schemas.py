"""Skema Pydantic v2 strict (extra='forbid') untuk kontrak API Express <-> FastAPI."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.config import MAX_MESSAGE_CHARS


class ParseChatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    pesan: str = Field(..., min_length=1, max_length=MAX_MESSAGE_CHARS)
    sender_role: Literal["owner", "admin"] = "owner"


class ParsedTransaction(BaseModel):
    model_config = ConfigDict(extra="forbid")

    pesan_asli: str
    teks_bersih: str
    keterangan: str
    kategori: Literal[
        "Bahan baku",
        "Upah pengrajin",
        "Ongkir",
        "Kemasan",
        "Penjualan",
        "Keperluan pribadi",
        "Lainnya",
    ]
    jenis: Literal["masuk", "keluar"]
    nominal: int | None
    uang_dari: Literal["kas_usaha", "uang_pribadi"] | None
    dipakai_untuk: Literal["usaha", "pribadi"] | None
    metode_bayar: Literal["Transfer", "Tunai"] | None
    dana_tercampur: bool
    status: Literal["tercatat", "perlu_dicek", "dibatalkan"]
    confidence: float = Field(..., ge=0.0, le=1.0)
    bacaan_bot: str | None


class ParseChatResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    request_id: str
    model_version: str
    transaksi: list[ParsedTransaction]
    balasan_wa: str


class RingkasanKasInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    saldo_kas: int = Field(..., ge=-1_000_000_000_000, le=1_000_000_000_000)
    pemasukan: int = Field(..., ge=0, le=1_000_000_000_000)
    pengeluaran_bisnis: int = Field(..., ge=0, le=1_000_000_000_000)
    dana_tercampur: int = Field(0, ge=0, le=1_000_000_000_000)
    kategori_terbesar: str | None = Field(default=None, max_length=60)


class BahanNaikInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    nama: str = Field(..., min_length=1, max_length=80)
    tren_persen: float = Field(..., ge=-100.0, le=500.0)


class PrediksiDSInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    bulan_target: str = Field(..., pattern=r"^\d{4}-\d{2}$")
    estimasi_pengeluaran: int = Field(..., ge=0, le=1_000_000_000_000)
    bahan_naik_tertinggi: BahanNaikInput | None = None


class InsightRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    periode: str = Field(..., pattern=r"^\d{4}-\d{2}$")
    ringkasan_kas: RingkasanKasInput
    prediksi_ds: PrediksiDSInput | None = None


class InsightResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    request_id: str
    periode: str
    ringkasan: str
    saran: list[str]
    peringatan: list[str]
    sumber_generasi: Literal["gemini", "fallback_rule"]
