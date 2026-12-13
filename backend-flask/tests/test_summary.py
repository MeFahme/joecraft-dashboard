"""Uji aturan perhitungan ringkasan keuangan (summary_service & /api/summary)."""
from __future__ import annotations

from datetime import date

from sqlalchemy.orm import Session

from models import Transaksi, set_config_value


def test_summary_follows_official_accounting_rules(app, auth_client):
    engine = app.config["DB_ENGINE"]
    with Session(engine) as db:
        set_config_value(db, "saldo_awal", "2780000")
        set_config_value(db, "tanggal_acuan", "2026-11-09")
        db.add_all(
            [
                # Masuk tercatat
                Transaksi(
                    tanggal=date(2026, 11, 1),
                    jam="10:00",
                    pesan_asli="jual tas 2jt",
                    keterangan="Jual tas",
                    kategori="Penjualan",
                    jenis="masuk",
                    nominal=2_000_000,
                    status="tercatat",
                ),
                # Keluar usaha dari kas_usaha
                Transaksi(
                    tanggal=date(2026, 11, 2),
                    jam="11:00",
                    pesan_asli="beli kain 500rb",
                    keterangan="Beli kain",
                    kategori="Bahan baku",
                    jenis="keluar",
                    nominal=500_000,
                    uang_dari="kas_usaha",
                    dipakai_untuk="usaha",
                    status="tercatat",
                ),
                # Keluar usaha dari uang_pribadi (dana tercampur + masuk pengeluaran bisnis, TIDAK mengurangi kas_usaha)
                Transaksi(
                    tanggal=date(2026, 11, 3),
                    jam="12:00",
                    pesan_asli="pake uang pribadi beli pewarna 300rb",
                    keterangan="Beli pewarna",
                    kategori="Bahan baku",
                    jenis="keluar",
                    nominal=300_000,
                    uang_dari="uang_pribadi",
                    dipakai_untuk="usaha",
                    status="tercatat",
                ),
                # Keluar pribadi dari kas_usaha (dana tercampur + mengurangi kas_usaha, TIDAK masuk pengeluaran bisnis)
                Transaksi(
                    tanggal=date(2026, 11, 4),
                    jam="13:00",
                    pesan_asli="ambil kas usaha bayar listrik rumah 200rb",
                    keterangan="Listrik rumah",
                    kategori="Keperluan pribadi",
                    jenis="keluar",
                    nominal=200_000,
                    uang_dari="kas_usaha",
                    dipakai_untuk="pribadi",
                    status="tercatat",
                ),
                # Perlu dicek -> HARUS DIABAIKAN dari KPI & saldo
                Transaksi(
                    tanggal=date(2026, 11, 5),
                    jam="14:00",
                    pesan_asli="bayar 900rb",
                    keterangan="Tidak jelas",
                    kategori="Lainnya",
                    jenis="keluar",
                    nominal=900_000,
                    uang_dari="kas_usaha",
                    dipakai_untuk="usaha",
                    status="perlu_dicek",
                ),
                # Dibatalkan -> HARUS DIABAIKAN dari KPI, saldo, dan tabel terbaru
                Transaksi(
                    tanggal=date(2026, 11, 6),
                    jam="15:00",
                    pesan_asli="salah ketik 1jt",
                    keterangan="Batal",
                    kategori="Kemasan",
                    jenis="keluar",
                    nominal=1_000_000,
                    uang_dari="kas_usaha",
                    dipakai_untuk="usaha",
                    status="dibatalkan",
                ),
            ]
        )
        db.commit()

    months_res = auth_client.get("/api/months")
    assert months_res.status_code == 200
    assert months_res.get_json()["months"] == ["2026-11"]

    res = auth_client.get("/api/summary?bulan=2026-11")
    assert res.status_code == 200
    d = res.get_json()

    # Saldo kas = 2.780.000 + 2.000.000 - (500.000 + 200.000) = 4.080.000
    assert d["saldoKas"] == 4_080_000
    assert d["pemasukan"] == 2_000_000
    assert d["jumlahPenjualan"] == 1
    # Pengeluaran bisnis = 500.000 + 300.000 = 800.000
    assert d["pengeluaranBisnis"] == 800_000
    # Dana tercampur = 300.000 + 200.000 = 500.000
    assert d["danaTercampur"] == 500_000
    assert d["kategori"] == [{"nama": "Bahan baku", "nilai": 800_000, "persen": 100}]
    # Transaksi terbaru tidak memuat status dibatalkan
    assert all(row["status"] != "dibatalkan" for row in d["terbaru"])
    assert len(d["pesanBot"]) == 3
