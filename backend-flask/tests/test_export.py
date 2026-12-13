"""Uji ekspor Excel (.xlsx) rapi & CSV terfilter."""
from __future__ import annotations

import io
from datetime import date

from openpyxl import load_workbook
from sqlalchemy.orm import Session

from models import Transaksi


def test_export_excel_and_csv_with_filters(app, auth_client):
    engine = app.config["DB_ENGINE"]
    with Session(engine) as db:
        db.add_all(
            [
                Transaksi(
                    tanggal=date(2026, 11, 1),
                    jam="10:00",
                    pesan_asli="jual tas 1jt",
                    keterangan="Jual tas",
                    kategori="Penjualan",
                    jenis="masuk",
                    nominal=1_000_000,
                    status="tercatat",
                ),
                Transaksi(
                    tanggal=date(2026, 11, 2),
                    jam="11:00",
                    pesan_asli="bayar 50",
                    keterangan="Bayar 50",
                    kategori="Lainnya",
                    jenis="keluar",
                    nominal=50,
                    uang_dari="kas_usaha",
                    dipakai_untuk="usaha",
                    status="perlu_dicek",
                    bacaan_bot="Untuk apa?",
                ),
            ]
        )
        db.commit()

    # Export Excel semua
    res_all = auth_client.get("/api/export.xlsx")
    assert res_all.status_code == 200
    assert "spreadsheetml" in res_all.content_type
    wb = load_workbook(io.BytesIO(res_all.data))
    assert wb.sheetnames == ["Transaksi", "Ringkasan"]
    ws_tx = wb["Transaksi"]
    assert ws_tx.max_row == 3  # 1 header + 2 rows
    ws_sum = wb["Ringkasan"]
    assert ws_sum.max_row >= 5  # judul + header + 1 bulan + total

    # Export Excel terfilter hanya perlu_dicek
    res_filtered = auth_client.get("/api/export.xlsx?status=perlu_dicek")
    wb_f = load_workbook(io.BytesIO(res_filtered.data))
    assert wb_f["Transaksi"].max_row == 2  # 1 header + 1 row

    # Export CSV UTF-8 BOM
    res_csv = auth_client.get("/api/export.csv?status=tercatat")
    assert res_csv.status_code == 200
    text = res_csv.data.decode("utf-8")
    assert text.startswith("\ufeffnomor,tanggal")
    assert "jual tas 1jt" in text
    assert "bayar 50" not in text
