"""Perhitungan ringkasan keuangan bulanan Jo-E Craft (sesuai aturan bisnis resmi).

Aturan resmi:
- Hanya status "tercatat" yang dihitung di kartu KPI dan grafik.
- Pengeluaran bisnis = transaksi keluar dengan dipakai_untuk == "usaha" (apa pun sumber uangnya).
- Saldo kas bisnis = saldo_awal + total pemasukan tercatat - total keluar tercatat dari kas_usaha (kumulatif s.d. akhir bulan).
- Dana tercampur = transaksi tercatat di mana (kas_usaha -> pribadi) atau (uang_pribadi -> usaha).
"""
from __future__ import annotations

import calendar
from datetime import date, datetime, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from config import DEFAULT_SALDO_AWAL, get_tz
from models import Transaksi, get_config_map

NAMA_BULAN_PANJANG = [
    "",
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
]

NAMA_BULAN_PENDEK = [
    "",
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Agu",
    "Sep",
    "Okt",
    "Nov",
    "Des",
]


def nama_bulan_panjang(ym: str) -> str:
    tahun, bulan = ym.split("-")
    return f"{NAMA_BULAN_PANJANG[int(bulan)]} {tahun}"


def tanggal_pendek(d: date) -> str:
    return f"{d.day} {NAMA_BULAN_PENDEK[d.month]}"


def label_minggu(awal: date, akhir: date) -> str:
    if awal == akhir:
        return tanggal_pendek(awal)
    if awal.month == akhir.month:
        return f"{awal.day}-{tanggal_pendek(akhir)}"
    return f"{tanggal_pendek(awal)}-{tanggal_pendek(akhir)}"


def senin_minggu(d: date) -> date:
    return d - timedelta(days=d.weekday())


def apakah_tercampur(t: Transaksi) -> bool:
    return (t.uang_dari == "kas_usaha" and t.dipakai_untuk == "pribadi") or (
        t.uang_dari == "uang_pribadi" and t.dipakai_untuk == "usaha"
    )


def _nominal(t: Transaksi) -> int:
    return int(t.nominal or 0)


def get_available_months(session: Session) -> list[str]:
    dates = session.scalars(select(Transaksi.tanggal)).all()
    months = sorted({d.strftime("%Y-%m") for d in dates}, reverse=True)
    if not months:
        now = datetime.now(get_tz())
        months = [now.strftime("%Y-%m")]
    return months


def _resolve_reference_date(cfg: dict[str, str], semua: list[Transaksi]) -> date:
    if cfg.get("tanggal_acuan"):
        try:
            return date.fromisoformat(cfg["tanggal_acuan"])
        except ValueError:
            pass
    if semua:
        latest = max(t.tanggal for t in semua)
        today = datetime.now(get_tz()).date()
        return max(latest, today)
    return datetime.now(get_tz()).date()


def hitung_ringkasan(session: Session, bulan: str | None = None) -> dict[str, Any]:
    semua = list(
        session.scalars(
            select(Transaksi).order_by(
                Transaksi.tanggal.desc(), Transaksi.jam.desc(), Transaksi.nomor.desc()
            )
        ).all()
    )
    cfg = get_config_map(session)
    saldo_awal = int(cfg.get("saldo_awal", DEFAULT_SALDO_AWAL))

    if not bulan:
        available = get_available_months(session)
        bulan = available[0]

    tahun_int, bulan_int = map(int, bulan.split("-"))
    awal_bulan = date(tahun_int, bulan_int, 1)
    hari_akhir = calendar.monthrange(tahun_int, bulan_int)[1]
    akhir_bulan = date(tahun_int, bulan_int, hari_akhir)

    acuan = _resolve_reference_date(cfg, semua)
    batas = acuan if (acuan.year == tahun_int and acuan.month == bulan_int and acuan < akhir_bulan) else akhir_bulan

    bulan_ini = [t for t in semua if awal_bulan <= t.tanggal <= batas]
    sah = [t for t in bulan_ini if t.status == "tercatat"]
    masuk = [t for t in sah if t.jenis == "masuk"]
    keluar_usaha = [
        t for t in sah if t.jenis == "keluar" and t.dipakai_untuk == "usaha"
    ]

    sampai_batas = [t for t in semua if t.tanggal <= batas and t.status == "tercatat"]
    saldo_kas = (
        saldo_awal
        + sum(_nominal(t) for t in sampai_batas if t.jenis == "masuk")
        - sum(
            _nominal(t)
            for t in sampai_batas
            if t.jenis == "keluar" and t.uang_dari == "kas_usaha"
        )
    )

    mingguan: list[dict[str, Any]] = []
    mulai = senin_minggu(awal_bulan)
    while mulai <= batas:
        selesai = mulai + timedelta(days=6)
        awal_clip = max(mulai, awal_bulan)
        akhir_clip = min(selesai, akhir_bulan)
        mingguan.append(
            {
                "label": label_minggu(awal_clip, akhir_clip),
                "masuk": sum(
                    _nominal(t) for t in masuk if awal_clip <= t.tanggal <= akhir_clip
                ),
                "keluar": sum(
                    _nominal(t)
                    for t in keluar_usaha
                    if awal_clip <= t.tanggal <= akhir_clip
                ),
                "berjalan": (
                    acuan.strftime("%Y-%m") == bulan and mulai <= acuan <= selesai
                ),
            }
        )
        mulai += timedelta(days=7)

    per_kategori: dict[str, int] = {}
    for t in keluar_usaha:
        per_kategori[t.kategori] = per_kategori.get(t.kategori, 0) + _nominal(t)
    total_keluar = sum(_nominal(t) for t in keluar_usaha)
    kategori = [
        {
            "nama": nama,
            "nilai": nilai,
            "persen": round((nilai / total_keluar) * 100) if total_keluar > 0 else 0,
        }
        for nama, nilai in sorted(per_kategori.items(), key=lambda x: x[1], reverse=True)
    ]

    now_wita = datetime.now(get_tz())
    diperbarui_tgl = cfg.get("diperbarui_tanggal") or now_wita.date().isoformat()
    diperbarui_jam = cfg.get("diperbarui_jam") or now_wita.strftime("%H:%M")
    try:
        diperbarui_label = f"{tanggal_pendek(date.fromisoformat(diperbarui_tgl))}, {diperbarui_jam}"
    except ValueError:
        diperbarui_label = f"{tanggal_pendek(now_wita.date())}, {now_wita.strftime('%H:%M')}"

    terbaru = [t.to_dict() for t in bulan_ini if t.status != "dibatalkan"][:5]
    pesan_bot = [t.to_dict() for t in bulan_ini][:3]

    return {
        "bulan": bulan,
        "kosong": len(bulan_ini) == 0,
        "periodeLabel": f"{awal_bulan.day}-{batas.day} {nama_bulan_panjang(bulan)}",
        "diperbaruiLabel": diperbarui_label,
        "saldoKas": saldo_kas,
        "pemasukan": sum(_nominal(t) for t in masuk),
        "jumlahPenjualan": len(masuk),
        "pengeluaranBisnis": total_keluar,
        "danaTercampur": sum(_nominal(t) for t in sah if apakah_tercampur(t)),
        "mingguan": mingguan,
        "kategori": kategori,
        "terbaru": terbaru,
        "pesanBot": pesan_bot,
    }


def hitung_rekap_bulanan(session: Session) -> list[dict[str, Any]]:
    """Rekap arus kas per bulan untuk Sheet 'Ringkasan' Excel & Google Sheets."""
    semua = list(
        session.scalars(
            select(Transaksi).order_by(Transaksi.tanggal.asc(), Transaksi.nomor.asc())
        ).all()
    )
    cfg = get_config_map(session)
    saldo_berjalan = int(cfg.get("saldo_awal", DEFAULT_SALDO_AWAL))

    per_bulan: dict[str, list[Transaksi]] = {}
    for t in semua:
        key = t.tanggal.strftime("%Y-%m")
        per_bulan.setdefault(key, []).append(t)

    hasil: list[dict[str, Any]] = []
    for bulan in sorted(per_bulan.keys()):
        sah = [t for t in per_bulan[bulan] if t.status == "tercatat"]
        pemasukan = sum(_nominal(t) for t in sah if t.jenis == "masuk")
        pengeluaran_bisnis = sum(
            _nominal(t) for t in sah if t.jenis == "keluar" and t.dipakai_untuk == "usaha"
        )
        keluar_kas = sum(
            _nominal(t)
            for t in sah
            if t.jenis == "keluar" and t.uang_dari == "kas_usaha"
        )
        dana_tercampur = sum(_nominal(t) for t in sah if apakah_tercampur(t))
        saldo_berjalan = saldo_berjalan + pemasukan - keluar_kas
        hasil.append(
            {
                "bulan": bulan,
                "pemasukan": pemasukan,
                "pengeluaran_bisnis": pengeluaran_bisnis,
                "dana_tercampur": dana_tercampur,
                "surplus_defisit": pemasukan - pengeluaran_bisnis,
                "jumlah_transaksi_sah": len(sah),
                "saldo_kas_akhir": saldo_berjalan,
            }
        )
    return hasil
