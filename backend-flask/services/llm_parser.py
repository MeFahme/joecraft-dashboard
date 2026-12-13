"""Layanan pembacaan pesan transaksi (Gemini LLM) dan validasi deterministik."""
from __future__ import annotations

import json
import os
import re
from typing import Any

from openai import OpenAI

from config import ENUMS

SYSTEM_PROMPT = """Kamu adalah bot pencatat keuangan untuk usaha kerajinan Jo-E Craft.
Ubah pesan owner (bahasa Indonesia santai) menjadi baris transaksi.

Keluarkan HANYA JSON: {"transaksi": [ {...}, ... ]}
Satu pesan bisa berisi lebih dari satu transaksi; buat satu objek per transaksi.

Field tiap objek:
- pesan_asli: potongan pesan yang menjadi dasar transaksi ini, tanpa diubah
- keterangan: ringkasan rapi diawali huruf kapital, tanpa nominal. Contoh: "Upah penyulam Kubar", "Jual pouch ulap doyo 2, tunai"
- kategori: Bahan baku | Upah pengrajin | Ongkir | Kemasan | Penjualan | Keperluan pribadi | Lainnya
- jenis: "keluar" atau "masuk"
- nominal: bilangan bulat rupiah ("430rb"=430000, "1jt3"=1300000, "11jt"=11000000, "Rp 1.500.000"=1500000)
- uang_dari: "kas_usaha" atau "uang_pribadi". Hanya untuk jenis keluar (default kas_usaha). Untuk masuk: null
- dipakai_untuk: "usaha" atau "pribadi". Hanya untuk jenis keluar (default usaha). Untuk masuk: null
- metode_bayar: "Transfer", "Tunai", atau null jika tidak disebut
- status: "tercatat", "perlu_dicek", atau "dibatalkan"
- bacaan_bot: null jika tercatat; jika perlu_dicek, isi pertanyaan singkat untuk owner

Aturan:
- "jual", "terima", "masuk" => jenis masuk, kategori Penjualan.
- "pake uang pribadi ..." untuk keperluan usaha => uang_dari uang_pribadi, dipakai_untuk usaha.
- "ambil kas usaha buat ..." untuk kebutuhan rumah => uang_dari kas_usaha, dipakai_untuk pribadi, kategori Keperluan pribadi.
- Pesan yang menyatakan salah ketik atau batal => status dibatalkan.
- Jika tujuan atau nominal tidak jelas (mis. "bayar tadi 75"), status perlu_dicek dan bacaan_bot berisi pertanyaan ke owner. Jangan menebak.
- Jangan mengarang data yang tidak ada di pesan."""


def get_gemini_client() -> OpenAI:
    return OpenAI(
        api_key=os.getenv("GEMINI_API_KEY"),
        base_url="https://generativelanguage.googleapis.com/v1beta/openai/",
    )


def to_int(value: Any) -> int | None:
    if value is None or value == "":
        return None
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return int(value)
    digits = re.sub(r"\D", "", str(value))
    return int(digits) if digits else None


def amounts_in(text: str) -> set[int]:
    """Ekstrak angka rupiah eksplisit (430rb, 1jt3, 250k, Rp 1.500.000) untuk cek silang model."""
    out: set[int] = set()
    lower = text.lower()
    for m in re.finditer(r"(\d+(?:[.,]\d+)?)\s*(jt|juta|rb|ribu|k)(\d)?\b", lower):
        num = float(m.group(1).replace(",", "."))
        if m.group(3):  # Contoh: "1jt3" = 1.3 juta
            num = float(f"{int(num)}.{m.group(3)}")
        multiplier = 1_000_000 if m.group(2) in ("jt", "juta") else 1000
        out.add(round(num * multiplier))
    for m in re.finditer(r"rp\.?\s*(\d[\d.]*)", lower):
        raw_digits = m.group(1).replace(".", "")
        if raw_digits:
            out.add(int(raw_digits))
    return out


def normalisasi(item: dict[str, Any], pesan_penuh: str) -> dict[str, Any]:
    """Validasi enum, aturan sumber/tujuan dana, dan cek silang nominal hasil LLM."""
    result: dict[str, Any] = {
        k: (item.get(k) if item.get(k) in opts else None) for k, opts in ENUMS.items()
    }
    result["pesan_asli"] = str(item.get("pesan_asli") or pesan_penuh).strip()
    result["keterangan"] = (
        str(item.get("keterangan")).strip() if item.get("keterangan") else None
    )
    result["nominal"] = to_int(item.get("nominal"))
    result["bacaan_bot"] = (
        str(item.get("bacaan_bot")).strip() if item.get("bacaan_bot") else None
    )
    result["kategori"] = result["kategori"] or "Lainnya"
    result["status"] = result["status"] or "tercatat"

    catatan: list[str] = []
    if result["jenis"] is None:
        result["jenis"] = "keluar"
        catatan.append("jenis transaksi tidak jelas")

    if result["jenis"] == "masuk":
        result["uang_dari"] = None
        result["dipakai_untuk"] = None
    else:
        result["uang_dari"] = result["uang_dari"] or "kas_usaha"
        result["dipakai_untuk"] = result["dipakai_untuk"] or "usaha"

    if result["status"] != "dibatalkan":
        nominal = result["nominal"]
        if nominal is None or nominal < 1000:
            catatan.append("nominal tidak jelas")
        else:
            kuat = amounts_in(result["pesan_asli"])
            if kuat and nominal not in kuat and nominal != sum(kuat):
                formatted = f"{nominal:,}".replace(",", ".")
                catatan.append(f"nominal {formatted} tidak cocok dengan angka di pesan")
        if catatan:
            result["status"] = "perlu_dicek"
            result["bacaan_bot"] = (
                result["bacaan_bot"]
                or "Perlu dicek owner: " + ", ".join(catatan) + "."
            )

    if result["status"] == "perlu_dicek" and not result["bacaan_bot"]:
        result["bacaan_bot"] = "Bot belum yakin dengan pesan ini, mohon dicek owner."
    return result


class LLMParseError(Exception):
    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.status_code = status_code


def parse_message(pesan: str, client: Any | None = None) -> list[dict[str, Any]]:
    """Kirim pesan ke Gemini API dan kembalikan daftar item transaksi tervalidasi."""
    if client is None:
        if not os.getenv("GEMINI_API_KEY"):
            raise LLMParseError("GEMINI_API_KEY belum diatur di file backend/.env.", 500)
        client = get_gemini_client()

    model = os.getenv("GEMINI_MODEL", "gemini-flash-latest")
    try:
        resp = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": pesan},
            ],
            response_format={"type": "json_object"},
            temperature=0,
            max_tokens=4000,
        )
        raw_content = resp.choices[0].message.content or "{}"
        parsed = json.loads(raw_content)
        items = parsed.get("transaksi", [])
    except json.JSONDecodeError as exc:
        raise LLMParseError(
            "Model mengembalikan format yang tidak valid. Coba lagi.", 502
        ) from exc
    except LLMParseError:
        raise
    except Exception as exc:
        raise LLMParseError(f"Gagal memanggil model: {exc}", 502) from exc

    dict_items = [i for i in items if isinstance(i, dict)]
    if not dict_items:
        raise LLMParseError("Tidak ada transaksi yang terdeteksi di pesan ini.", 422)

    return [normalisasi(item, pesan) for item in dict_items]
