"""Uji layanan estimasi baseline Moving Average (/api/forecast)."""
from __future__ import annotations

from config import REPO_ROOT
from scripts.import_excel import import_workbook


def test_forecast_returns_null_when_insufficient_history(auth_client):
    res = auth_client.get("/api/forecast")
    assert res.status_code == 200
    assert res.get_json()["forecast"] is None


def test_forecast_from_imported_dataset(app, auth_client):
    excel_path = REPO_ROOT / "data" / "Mockup_Dataset_JoECraft_Hybrid_MVP.xlsx"
    import_workbook(excel_path, app.config["DB_ENGINE"])

    res = auth_client.get("/api/forecast")
    assert res.status_code == 200
    f = res.get_json()["forecast"]
    assert f is not None
    assert f["bulan"] == "2026-12"
    assert f["total"] > 0
    assert f["rendah"] <= f["total"] <= f["tinggi"]
    assert f["jumlah_bulan_data"] >= 2
    assert len(f["realisasi"]) >= 2
    assert len(f["kategori"]) >= 1
    assert len(f["belanja"]) >= 5
    assert len(f["harga"]) >= 3
    assert len(f["catatan"]) >= 2
