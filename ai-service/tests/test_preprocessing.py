"""Unit test untuk modul preprocessing chat WA."""
from __future__ import annotations

import sys
from pathlib import Path

AI_DIR = Path(__file__).resolve().parents[1]
if str(AI_DIR) not in sys.path:
    sys.path.insert(0, str(AI_DIR))

from app.preprocessing import preprocess_chat, preprocess_line  # noqa: E402


def test_normalize_indonesian_nominal_shortcuts():
    p1 = preprocess_line("Jual tas sulam tumpar 1 transfer 2jt3")
    assert p1.nominal_utama == 2_300_000
    assert "2300000" in p1.teks_bersih
    assert p1.metode_bayar == "Transfer"

    p2 = preprocess_line("Beli kain doyo 580rb tunai")
    assert p2.nominal_utama == 580_000
    assert "580000" in p2.teks_bersih
    assert p2.metode_bayar == "Tunai"

    p3 = preprocess_line("Bayar ongkir Rp 1.500.000")
    assert p3.nominal_utama == 1_500_000

    p4 = preprocess_line("beli benang 250k")
    assert p4.nominal_utama == 250_000


def test_detect_cancel_and_small_ambiguous_nominal():
    batal = preprocess_line("salah ketik batal beli box 200rb")
    assert batal.is_cancel is True

    kecil = preprocess_line("bayar tadi 75")
    assert kecil.nominal_utama == 75
    assert kecil.is_cancel is False


def test_preprocess_chat_caps_lines_at_ten():
    raw = "\n".join(f"beli benang {i}00rb" for i in range(1, 16))
    lines = preprocess_chat(raw)
    assert len(lines) == 10
