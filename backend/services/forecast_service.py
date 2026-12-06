"""Layanan estimasi pengeluaran & daftar belanja bahan baku (Baseline Moving Average V1).

Didesain modular agar model ML Python tim Data Science dapat dipasang di sini
tanpa mengubah kontrak API GET /api/forecast maupun halaman Estimasi.jsx.
"""
from __future__ import annotations

from collections import defaultdict
from datetime import date, datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from config import get_tz
from models import RiwayatBahanBaku, Transaksi, get_config_map
from services.summary_service import NAMA_BULAN_PENDEK


def _next_month(ym: str) -> str:
    y, m = map(int, ym.split("-"))
    return f"{y + 1}-01" if m == 12 else f"{y}-{m + 1:02d}"


def _short_month(ym: str) -> str:
    _, m = map(int, ym.split("-"))
    return NAMA_BULAN_PENDEK[m]


def _round_100k(val: float) -> int:
    return int(round(val / 100_000.0) * 100_000)


def compute_forecast(session: Session) -> dict[str, Any] | None:
    """Hitung estimasi pengeluaran bisnis bulan depan + belanja bahan baku."""
    tx_rows = list(
        session.scalars(
            select(Transaksi).where(
                Transaksi.status == "tercatat",
                Transaksi.jenis == "keluar",
                Transaksi.dipakai_untuk == "usaha",
            )
        ).all()
    )
    if not tx_rows:
        return None

    cfg = get_config_map(session)
    if cfg.get("tanggal_acuan"):
        try:
            acuan_month = date.fromisoformat(cfg["tanggal_acuan"]).strftime("%Y-%m")
        except ValueError:
            acuan_month = max(t.tanggal for t in tx_rows).strftime("%Y-%m")
    else:
        acuan_month = max(
            max(t.tanggal for t in tx_rows).strftime("%Y-%m"),
            datetime.now(get_tz()).strftime("%Y-%m"),
        )

    per_bulan_total: dict[str, int] = defaultdict(int)
    per_bulan_kat: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    for t in tx_rows:
        ym = t.tanggal.strftime("%Y-%m")
        nom = int(t.nominal or 0)
        per_bulan_total[ym] += nom
        per_bulan_kat[ym][t.kategori] += nom

    all_months = sorted(per_bulan_total.keys())
    completed_months = [m for m in all_months if m < acuan_month]
    if len(completed_months) < 2:
        # Gunakan seluruh bulan jika tidak ada pemisahan bulan berjalan namun minimal 2 bulan
        if len(all_months) < 2:
            return None
        completed_months = all_months

    window = completed_months[-6:]
    nilai_window = [per_bulan_total[m] for m in window]
    avg_total = sum(nilai_window) / len(nilai_window)
    # Rentang ketidakpastian menyempit seiring bertambahnya jumlah bulan historis
    spread = max(0.08, min(0.20, 0.55 / len(window)))
    estimasi_total = max(100_000, _round_100k(avg_total))
    rendah_total = max(0, _round_100k(avg_total * (1 - spread)))
    tinggi_total = _round_100k(avg_total * (1 + spread))

    last_completed = window[-1]
    target_month = _next_month(acuan_month)

    realisasi = [{"bulan": _short_month(m), "nilai": per_bulan_total[m]} for m in window]

    # Breakdown kategori (pakai rata-rata window, dibandingkan bulan penuh terakhir)
    all_cats = sorted(
        {kat for m in window for kat in per_bulan_kat[m].keys()},
        key=lambda k: sum(per_bulan_kat[m].get(k, 0) for m in window),
        reverse=True,
    )
    kategori_list: list[dict[str, Any]] = []
    for kat in all_cats:
        kat_avg = sum(per_bulan_kat[m].get(kat, 0) for m in window) / len(window)
        est_kat = max(50_000, int(round(kat_avg / 50_000.0) * 50_000))
        kategori_list.append(
            {
                "nama": kat,
                "bulan_lalu": per_bulan_kat[last_completed].get(kat, 0),
                "oktober": per_bulan_kat[last_completed].get(kat, 0),
                "estimasi": est_kat,
                "rendah": max(0, int(round(est_kat * (1 - spread) / 50_000.0) * 50_000)),
                "tinggi": int(round(est_kat * (1 + spread) / 50_000.0) * 50_000),
            }
        )

    # Riwayat bahan baku & daftar belanja
    bahan_rows = list(
        session.scalars(
            select(RiwayatBahanBaku).order_by(
                RiwayatBahanBaku.bulan.asc(), RiwayatBahanBaku.nama_bahan.asc()
            )
        ).all()
    )
    bahan_months = sorted({b.bulan for b in bahan_rows})
    selected_bahan_months = [m for m in bahan_months if m <= last_completed][-5:]
    if not selected_bahan_months:
        selected_bahan_months = bahan_months[-5:]

    by_bahan: dict[str, dict[str, RiwayatBahanBaku]] = defaultdict(dict)
    satuan_map: dict[str, str] = {}
    for b in bahan_rows:
        by_bahan[b.nama_bahan][b.bulan] = b
        satuan_map[b.nama_bahan] = b.satuan

    harga_series: dict[str, dict[str, Any]] = {}
    belanja: list[dict[str, Any]] = []
    naik_tertinggi: tuple[str, int] | None = None

    for nama, per_m in by_bahan.items():
        series_vals: list[int] = []
        last_price = 0
        for m in selected_bahan_months:
            rec = per_m.get(m)
            if rec:
                last_price = int(rec.harga_satuan)
            series_vals.append(last_price)
        if not any(series_vals):
            continue

        harga_series[nama] = {"satuan": satuan_map[nama], "nilai": series_vals}

        # Tren harga 3 bulan terakhir (%)
        recent_prices = [v for v in series_vals[-3:] if v > 0]
        if len(recent_prices) >= 2 and recent_prices[0] > 0:
            tren = round(((recent_prices[-1] - recent_prices[0]) / recent_prices[0]) * 100)
        else:
            tren = 0

        if tren > 0 and (naik_tertinggi is None or tren > naik_tertinggi[1]):
            naik_tertinggi = (nama, tren)

        qty_vals = [per_m[m].jumlah_kebutuhan for m in selected_bahan_months if m in per_m]
        avg_qty = max(1, round(sum(qty_vals) / len(qty_vals))) if qty_vals else 1
        belanja.append(
            {
                "nama": nama,
                "satuan": satuan_map[nama],
                "harga": series_vals[-1],
                "kebutuhan": avg_qty,
                "tren": tren,
            }
        )

    belanja.sort(key=lambda b: b["harga"] * b["kebutuhan"], reverse=True)

    catatan: list[str] = []
    if kategori_list and estimasi_total > 0:
        top_kat = kategori_list[0]
        porsi = round((top_kat["estimasi"] / estimasi_total) * 100)
        catatan.append(
            f"{top_kat['nama']} sekitar {porsi}% dari total estimasi, kategori terbesar."
        )
    if naik_tertinggi:
        catatan.append(
            f"Harga {naik_tertinggi[0].lower()} naik sekitar {naik_tertinggi[1]}% dalam 3 bulan terakhir."
        )
    catatan.append(
        f"Perkiraan dihitung dari {len(window)} bulan transaksi ({_short_month(window[0])}–{_short_month(window[-1])}) dan riwayat harga bahan baku."
    )

    return {
        "bulan": target_month,
        "bulan_pembanding": _short_month(last_completed),
        "total": estimasi_total,
        "rendah": rendah_total,
        "tinggi": tinggi_total,
        "jumlah_bulan_data": len(window),
        "berjalan": per_bulan_total.get(acuan_month, 0),
        "realisasi": realisasi,
        "harga": harga_series,
        "bulan_harga": [_short_month(m) for m in selected_bahan_months],
        "kategori": kategori_list,
        "catatan": catatan,
        "belanja": belanja,
        "metode": (
            "Metode V1 (Baseline): rata-rata bergerak (moving average) pengeluaran bisnis "
            "dan kebutuhan bahan baku historis. Siap diganti model ML tim Data Science."
        ),
    }
