"""Tahap preprocessing pesan WhatsApp SEBELUM masuk ke model AI.

Melakukan:
1. Pembersihan karakter kontrol, emoji/noise berlebih, dan penyeragaman huruf (lowercasing).
2. Normalisasi singkatan nominal Indonesia ke integer rupiah:
   - "2jt3" / "2,3jt" / "2.3 juta" -> "2300000"
   - "580rb" / "580 ribu" / "580k" -> "580000"
   - "Rp 1.500.000" -> "1500000"
3. Ekstraksi kandidat nominal, metode bayar, dan sinyal pembatalan secara deterministik.
"""
from __future__ import annotations

import re
from dataclasses import dataclass

from app.config import MAX_LINES_PER_REQUEST

_CTRL_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_UNIT_AMOUNT_RE = re.compile(
    r"(?i)\b(?:rp\.?\s*)?(\d+(?:[.,]\d+)?)\s*(jt|juta|rb|ribu|k)(\d)?\b"
)
_RP_AMOUNT_RE = re.compile(r"(?i)\brp\.?\s*(\d{1,3}(?:[.,]\d{3})+|\d+)\b")
_PLAIN_NUM_RE = re.compile(r"\b(\d{4,10})\b")
_SMALL_NUM_RE = re.compile(r"\b(\d{2,3})\b")
_CANCEL_RE = re.compile(r"(?i)\b(batal|dibatalkan|salah\s+ketik|cancel|ralat\s+batal)\b")
_TRANSFER_RE = re.compile(r"(?i)\b(transfer|tf|qris|bri|bca|bni|mandiri)\b")
_TUNAI_RE = re.compile(r"(?i)\b(tunai|cash|kontan)\b")


@dataclass(frozen=True)
class PreprocessedLine:
    pesan_asli: str
    teks_bersih: str
    teks_fitur: str
    kandidat_nominal: tuple[int, ...]
    nominal_utama: int | None
    nominal_ambigu: bool
    metode_bayar: str | None
    is_cancel: bool
    keterangan_awal: str


def _parse_unit_match(m: re.Match[str]) -> int:
    num = float(m.group(1).replace(",", "."))
    if m.group(3):  # Contoh: "1jt3" -> 1.3 juta, "2jt5" -> 2.5 juta
        num = float(f"{int(num)}.{m.group(3)}")
    unit = m.group(2).lower()
    multiplier = 1_000_000 if unit in ("jt", "juta") else 1_000
    return int(round(num * multiplier))


def normalize_amounts_in_text(text: str) -> tuple[str, list[int]]:
    """Ubah seluruh nominal singkat/Rp menjadi angka penuh dan kumpulkan daftar nilainya."""
    found: list[int] = []

    def _replace_unit(m: re.Match[str]) -> str:
        val = _parse_unit_match(m)
        found.append(val)
        return str(val)

    step1 = _UNIT_AMOUNT_RE.sub(_replace_unit, text)

    def _replace_rp(m: re.Match[str]) -> str:
        digits = re.sub(r"[.,]", "", m.group(1))
        val = int(digits)
        found.append(val)
        return str(val)

    step2 = _RP_AMOUNT_RE.sub(_replace_rp, step1)

    # Jika belum ada nominal ber-satuan/Rp, cek angka bulat >= 1000 atau angka kecil mencurigakan (mis. "bayar 75")
    if not found:
        for m in _PLAIN_NUM_RE.finditer(step2):
            found.append(int(m.group(1)))
        if not found:
            smalls = [int(m.group(1)) for m in _SMALL_NUM_RE.finditer(step2)]
            if smalls:
                found.append(smalls[-1])

    return step2, found


def _build_keterangan(raw_line: str) -> str:
    """Susun ringkasan keterangan rapi tanpa angka nominal."""
    cleaned = _UNIT_AMOUNT_RE.sub("", raw_line)
    cleaned = _RP_AMOUNT_RE.sub("", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" ,.-:")
    if not cleaned:
        cleaned = raw_line.strip()
    return cleaned[0].upper() + cleaned[1:] if cleaned else "Transaksi"


def preprocess_line(line: str) -> PreprocessedLine:
    """Jalankan tahap preprocessing penuh untuk satu baris transaksi."""
    asli = _CTRL_RE.sub("", line).strip()
    lower = asli.lower()
    normalized, amounts = normalize_amounts_in_text(lower)
    teks_bersih = re.sub(r"[^\w\s]", " ", normalized)
    teks_bersih = re.sub(r"\s+", " ", teks_bersih).strip()

    # Untuk fitur ML: ganti angka panjang menjadi token <NOMINAL> agar model fokus pada konteks kata
    teks_fitur = re.sub(r"\b\d{4,}\b", " NOMINAL ", teks_bersih)
    teks_fitur = re.sub(r"\s+", " ", teks_fitur).strip()

    unique_amounts = tuple(dict.fromkeys(amounts))
    nominal_utama = unique_amounts[-1] if len(unique_amounts) == 1 else (
        unique_amounts[0] if unique_amounts else None
    )
    nominal_ambigu = len(unique_amounts) > 1

    metode_bayar: str | None = None
    if _TRANSFER_RE.search(lower):
        metode_bayar = "Transfer"
    elif _TUNAI_RE.search(lower):
        metode_bayar = "Tunai"

    return PreprocessedLine(
        pesan_asli=asli,
        teks_bersih=teks_bersih,
        teks_fitur=teks_fitur,
        kandidat_nominal=unique_amounts,
        nominal_utama=nominal_utama,
        nominal_ambigu=nominal_ambigu,
        metode_bayar=metode_bayar,
        is_cancel=bool(_CANCEL_RE.search(lower)),
        keterangan_awal=_build_keterangan(asli),
    )


def preprocess_chat(raw_message: str) -> list[PreprocessedLine]:
    """Pecah pesan WA multi-baris (maks MAX_LINES_PER_REQUEST) dan preprocess tiap baris."""
    cleaned = _CTRL_RE.sub("", raw_message or "")
    lines = [ln.strip() for ln in cleaned.splitlines() if ln.strip()]
    return [preprocess_line(ln) for ln in lines[:MAX_LINES_PER_REQUEST]]
