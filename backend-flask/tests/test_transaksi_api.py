"""Integration test untuk endpoint /api/proses & CRUD /api/transaksi."""
from __future__ import annotations

import json
from pathlib import Path
from types import SimpleNamespace

from app import create_app


def _make_mock_llm(transaksi_list):
    mock_resp = SimpleNamespace(
        choices=[
            SimpleNamespace(
                message=SimpleNamespace(content=json.dumps({"transaksi": transaksi_list}))
            )
        ]
    )
    return SimpleNamespace(
        chat=SimpleNamespace(
            completions=SimpleNamespace(create=lambda **kwargs: mock_resp)
        )
    )


def test_transaksi_requires_auth(client):
    assert client.get("/api/transaksi").status_code == 401
    assert client.post("/api/proses", json={"pesan": "beli benang 100rb"}).status_code == 401


def test_proses_filter_patch_and_delete(tmp_path: Path):
    mock_llm = _make_mock_llm(
        [
            {
                "pesan_asli": "jual pouch 2 tunai 1jt3",
                "keterangan": "Jual pouch 2, tunai",
                "kategori": "Penjualan",
                "jenis": "masuk",
                "nominal": 1_300_000,
                "metode_bayar": "Tunai",
                "status": "tercatat",
            },
            {
                "pesan_asli": "bayar tadi 50",
                "keterangan": "Bayar tadi",
                "kategori": "Lainnya",
                "jenis": "keluar",
                "nominal": 50,
                "status": "perlu_dicek",
                "bacaan_bot": "Untuk apa dan berapa rupiah?",
            },
        ]
    )
    flask_app = create_app(
        database_url=f"sqlite:///{(tmp_path / 'crud.db').as_posix()}",
        testing=True,
        llm_client=mock_llm,
    )
    c = flask_app.test_client()
    assert c.post("/api/auth/login", json={"email": "owner@joecraft.id", "password": "joecraft123"}).status_code == 200

    res = c.post("/api/proses", json={"pesan": "jual pouch 2 tunai 1jt3\nbayar tadi 50"})
    assert res.status_code == 200
    rows = res.get_json()["rows"]
    assert len(rows) == 2

    # Filter status perlu_dicek
    cek_res = c.get("/api/transaksi?status=perlu_dicek")
    assert cek_res.status_code == 200
    cek_rows = cek_res.get_json()["rows"]
    assert len(cek_rows) == 1
    target_no = cek_rows[0]["nomor"]

    # Patch: ubah nominal & status -> tercatat, pesan_asli tetap tidak berubah
    patch_res = c.patch(
        f"/api/transaksi/{target_no}",
        json={
            "pesan_asli": "coba ubah",
            "keterangan": "Beli benang sulam",
            "kategori": "Bahan baku",
            "nominal": 50_000,
            "status": "tercatat",
            "bacaan_bot": "",
        },
    )
    assert patch_res.status_code == 200
    updated = patch_res.get_json()["row"]
    assert updated["pesan_asli"] == "bayar tadi 50"
    assert updated["nominal"] == 50_000
    assert updated["status"] == "tercatat"

    # Invalid enum ditolak
    bad_patch = c.patch(f"/api/transaksi/{target_no}", json={"status": "asal"})
    assert bad_patch.status_code == 400

    # Delete
    del_res = c.delete(f"/api/transaksi/{target_no}")
    assert del_res.status_code == 200
    assert len(c.get("/api/transaksi").get_json()["rows"]) == 1
    flask_app.config["DB_ENGINE"].dispose()


def test_simpan_batch_transaksi_from_ai_service(auth_client):
    res = auth_client.post(
        "/api/transaksi/batch",
        json={
            "sumber": "whatsapp",
            "transaksi": [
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
                }
            ],
        },
    )
    assert res.status_code == 201
    rows = res.get_json()["rows"]
    assert len(rows) == 1
    assert rows[0]["sumber"] == "whatsapp"
    assert rows[0]["uang_dari"] is None
    assert rows[0]["dipakai_untuk"] is None

