"""Uji model database & skrip impor Excel Jo-E Craft."""
from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from config import REPO_ROOT
from models import Konfigurasi, RiwayatBahanBaku, Transaksi, User, get_config_map
from scripts.import_excel import import_workbook


def test_health_and_default_seed(app, client):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.get_json()["ok"] is True

    engine = app.config["DB_ENGINE"]
    with Session(engine) as db:
        cfg = get_config_map(db)
        assert cfg["saldo_awal"] == "2780000"
        owner = db.scalar(select(User).where(User.email == "owner@joecraft.id"))
        assert owner is not None
        assert owner.verify_password("joecraft123")


def test_import_excel_idempotent(app):
    excel_path = REPO_ROOT / "data" / "Mockup_Dataset_JoECraft_Hybrid_MVP.xlsx"
    engine = app.config["DB_ENGINE"]

    first = import_workbook(excel_path, engine)
    assert first["transaksi"] > 100
    assert first["riwayat_bahan_baku"] > 50
    assert first["konfigurasi"] >= 1

    # Menjalankan ulang tidak boleh menduplikasi transaksi maupun riwayat bahan baku
    second = import_workbook(excel_path, engine)
    assert second["transaksi"] == 0
    assert second["riwayat_bahan_baku"] == 0

    with Session(engine) as db:
        total_tx = db.scalar(select(func.count()).select_from(Transaksi))
        total_bahan = db.scalar(select(func.count()).select_from(RiwayatBahanBaku))
        saldo_awal = db.get(Konfigurasi, "saldo_awal")
        assert total_tx == first["transaksi"]
        assert total_bahan == first["riwayat_bahan_baku"]
        assert saldo_awal is not None and saldo_awal.nilai == "2780000"
