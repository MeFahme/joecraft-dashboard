"""Integration test fungsional untuk /health, /ai/parse-chat, dan /ai/insight."""
from __future__ import annotations

import json
import sys
from pathlib import Path
from types import SimpleNamespace

from fastapi.testclient import TestClient

AI_DIR = Path(__file__).resolve().parents[1]
if str(AI_DIR) not in sys.path:
    sys.path.insert(0, str(AI_DIR))

from app.classifier import TransactionClassifier  # noqa: E402
from app.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402
from training.train import train_and_export  # noqa: E402

TEST_KEY = "test-api-key-super-aman-minimal-32-karakter"


def _make_settings(**overrides) -> Settings:
    base = dict(
        env="development",
        port=8001,
        api_key=TEST_KEY,
        allowed_origins=("http://localhost:3000",),
        rate_limit_parse_per_min=30,
        rate_limit_insight_per_min=10,
        gemini_api_key="",
        gemini_model="gemini-flash-latest",
        gemini_timeout_seconds=15.0,
        gemini_max_tokens=450,
        confidence_threshold=0.55,
    )
    base.update(overrides)
    return Settings(**base)


def _mock_gemini(content: str):
    resp = SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content=content))]
    )
    return SimpleNamespace(
        chat=SimpleNamespace(completions=SimpleNamespace(create=lambda **kw: resp))
    )


def test_health_parse_chat_and_insight_endpoints():
    train_and_export()
    clf = TransactionClassifier.load_verified()

    insight_json = json.dumps(
        {
            "ringkasan": "Kas bisnis masih aman namun pengeluaran bulan ini melebihi pemasukan.",
            "saran": [
                "Pisahkan uang pribadi dan kas usaha.",
                "Siapkan modal Rp7.600.000 untuk Desember.",
                "Beli benang sulam lebih awal sebelum harga naik lagi.",
            ],
            "peringatan": ["Terdapat dana tercampur Rp620.000."],
        }
    )
    app = create_app(
        settings=_make_settings(),
        classifier=clf,
        gemini_client=_mock_gemini(insight_json),
    )
    client = TestClient(app)

    h = client.get("/health")
    assert h.status_code == 200
    assert h.json()["model_loaded"] is True

    # Parse chat multi-baris (1 tercatat + 1 perlu_dicek)
    r_parse = client.post(
        "/ai/parse-chat",
        headers={"X-API-Key": TEST_KEY},
        json={"pesan": "jual pouch 2 tunai 1jt3\nbayar tadi 75"},
    )
    assert r_parse.status_code == 200
    body = r_parse.json()
    assert len(body["transaksi"]) == 2
    assert body["transaksi"][0]["status"] == "tercatat"
    assert body["transaksi"][1]["status"] == "perlu_dicek"
    assert body["transaksi"][1]["bacaan_bot"]

    # Insight generatif via Gemini mock
    r_ins = client.post(
        "/ai/insight",
        headers={"X-API-Key": TEST_KEY},
        json={
            "periode": "2026-11",
            "ringkasan_kas": {
                "saldo_kas": 21390000,
                "pemasukan": 2400000,
                "pengeluaran_bisnis": 5150000,
                "dana_tercampur": 620000,
                "kategori_terbesar": "Bahan baku",
            },
            "prediksi_ds": {
                "bulan_target": "2026-12",
                "estimasi_pengeluaran": 7600000,
                "bahan_naik_tertinggi": {"nama": "Benang sulam", "tren_persen": 7},
            },
        },
    )
    assert r_ins.status_code == 200
    ins = r_ins.json()
    assert ins["sumber_generasi"] == "gemini"
    assert len(ins["saran"]) == 3


def test_insight_falls_back_cleanly_when_gemini_offline():
    train_and_export()
    clf = TransactionClassifier.load_verified()
    app = create_app(settings=_make_settings(gemini_api_key=""), classifier=clf)
    client = TestClient(app)

    res = client.post(
        "/ai/insight",
        headers={"X-API-Key": TEST_KEY},
        json={
            "periode": "2026-11",
            "ringkasan_kas": {
                "saldo_kas": 5000000,
                "pemasukan": 3000000,
                "pengeluaran_bisnis": 2000000,
                "dana_tercampur": 300000,
            },
        },
    )
    assert res.status_code == 200
    assert res.json()["sumber_generasi"] == "fallback_rule"
    assert len(res.json()["saran"]) >= 3
