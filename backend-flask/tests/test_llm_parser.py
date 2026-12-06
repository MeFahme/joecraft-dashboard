"""Unit test untuk amounts_in(), normalisasi(), dan parse_message()."""
from __future__ import annotations

import json
from types import SimpleNamespace

from services.llm_parser import amounts_in, normalisasi, parse_message, to_int


def test_amounts_in_various_indonesian_formats():
    assert 430_000 in amounts_in("bayar upah penyulam Kubar 430rb")
    assert 1_300_000 in amounts_in("jual pouch ulap doyo 2 tunai 1jt3")
    assert 250_000 in amounts_in("beli benang 250k")
    assert 1_500_000 in amounts_in("terima transfer Rp 1.500.000")
    assert 11_000_000 in amounts_in("pesanan instansi 11jt")


def test_to_int_helpers():
    assert to_int("Rp 1.500.000") == 1_500_000
    assert to_int(430000) == 430000
    assert to_int("") is None
    assert to_int(None) is None


def test_normalisasi_valid_sale_clears_source_and_purpose():
    out = normalisasi(
        {
            "pesan_asli": "jual pouch 2 tunai 1jt3",
            "keterangan": "Jual pouch 2, tunai",
            "kategori": "Penjualan",
            "jenis": "masuk",
            "nominal": 1_300_000,
            "uang_dari": "kas_usaha",
            "dipakai_untuk": "usaha",
            "metode_bayar": "Tunai",
            "status": "tercatat",
        },
        "jual pouch 2 tunai 1jt3",
    )
    assert out["status"] == "tercatat"
    assert out["uang_dari"] is None
    assert out["dipakai_untuk"] is None
    assert out["nominal"] == 1_300_000


def test_normalisasi_flags_mismatch_or_small_nominal():
    mismatch = normalisasi(
        {
            "pesan_asli": "beli benang 150rb",
            "keterangan": "Beli benang",
            "kategori": "Bahan baku",
            "jenis": "keluar",
            "nominal": 500_000,
            "status": "tercatat",
        },
        "beli benang 150rb",
    )
    assert mismatch["status"] == "perlu_dicek"
    assert "tidak cocok" in mismatch["bacaan_bot"]

    small = normalisasi(
        {
            "pesan_asli": "bayar tadi 75",
            "keterangan": "Bayar tadi",
            "kategori": "Lainnya",
            "jenis": "keluar",
            "nominal": 75,
            "status": "tercatat",
        },
        "bayar tadi 75",
    )
    assert small["status"] == "perlu_dicek"
    assert small["bacaan_bot"]


def test_normalisasi_mixed_fund_and_cancelled():
    mixed = normalisasi(
        {
            "pesan_asli": "pake uang pribadi beli pewarna 320rb",
            "kategori": "Bahan baku",
            "jenis": "keluar",
            "nominal": 320_000,
            "uang_dari": "uang_pribadi",
            "dipakai_untuk": "usaha",
            "status": "tercatat",
        },
        "pake uang pribadi beli pewarna 320rb",
    )
    assert mixed["status"] == "tercatat"
    assert mixed["uang_dari"] == "uang_pribadi"
    assert mixed["dipakai_untuk"] == "usaha"

    batal = normalisasi(
        {
            "pesan_asli": "salah ketik batal",
            "jenis": "keluar",
            "nominal": None,
            "status": "dibatalkan",
        },
        "salah ketik batal",
    )
    assert batal["status"] == "dibatalkan"


def test_parse_message_with_mock_client():
    payload = {
        "transaksi": [
            {
                "pesan_asli": "jual pouch 2 tunai 1jt3",
                "keterangan": "Jual pouch 2, tunai",
                "kategori": "Penjualan",
                "jenis": "masuk",
                "nominal": 1_300_000,
                "metode_bayar": "Tunai",
                "status": "tercatat",
            }
        ]
    }
    mock_resp = SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content=json.dumps(payload)))]
    )
    mock_client = SimpleNamespace(
        chat=SimpleNamespace(
            completions=SimpleNamespace(create=lambda **kwargs: mock_resp)
        )
    )
    rows = parse_message("jual pouch 2 tunai 1jt3", client=mock_client)
    assert len(rows) == 1
    assert rows[0]["nominal"] == 1_300_000
    assert rows[0]["status"] == "tercatat"
