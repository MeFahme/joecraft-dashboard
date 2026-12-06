"""Unit test untuk training pipeline & TransactionClassifier."""
from __future__ import annotations

import sys
from pathlib import Path

AI_DIR = Path(__file__).resolve().parents[1]
if str(AI_DIR) not in sys.path:
    sys.path.insert(0, str(AI_DIR))

from app.classifier import TransactionClassifier  # noqa: E402
from app.preprocessing import preprocess_line  # noqa: E402
from training.train import train_and_export  # noqa: E402


def test_train_compare_and_predict_verified():
    report = train_and_export()
    assert len(report["comparisons"]) == 3
    assert report["num_samples"] >= 100

    clf = TransactionClassifier.load_verified()

    sale = clf.predict_line(preprocess_line("jual pouch ulap doyo 2 tunai 1jt3"))
    assert sale["jenis"] == "masuk"
    assert sale["kategori"] == "Penjualan"
    assert sale["nominal"] == 1_300_000
    assert sale["uang_dari"] is None
    assert sale["dipakai_untuk"] is None
    assert sale["status"] == "tercatat"

    mixed = clf.predict_line(preprocess_line("pake uang pribadi beli pewarna alam 320rb"))
    assert mixed["jenis"] == "keluar"
    assert mixed["uang_dari"] == "uang_pribadi"
    assert mixed["dipakai_untuk"] == "usaha"
    assert mixed["dana_tercampur"] is True

    ambiguous = clf.predict_line(preprocess_line("bayar tadi 75"))
    assert ambiguous["status"] == "perlu_dicek"
    assert len(ambiguous["alasan_cek"]) >= 1

    cancelled = clf.predict_line(preprocess_line("salah ketik batal 200rb"))
    assert cancelled["status"] == "dibatalkan"
