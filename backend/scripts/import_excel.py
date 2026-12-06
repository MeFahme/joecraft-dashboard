"""Muat dataset Excel Jo-E Craft (Transaksi, Riwayat_Bahan_Baku, Konfigurasi) ke database.

Pemakaian:
    python scripts/import_excel.py ../data/Mockup_Dataset_JoECraft_Hybrid_MVP.xlsx
"""
from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd
from sqlalchemy import func, select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from config import REPO_ROOT, TRANSACTION_COLUMNS  # noqa: E402
from models import (  # noqa: E402
    Base,
    Konfigurasi,
    RiwayatBahanBaku,
    Transaksi,
    set_config_value,
)


def _clean_df(df: pd.DataFrame) -> pd.DataFrame:
    return df.astype(object).where(pd.notna(df), None)


def import_workbook(excel_path: str | Path, engine: Engine) -> dict[str, int]:
    """Impor sheet Transaksi, Riwayat_Bahan_Baku, dan Konfigurasi secara idempotent."""
    path = Path(excel_path)
    if not path.exists():
        raise FileNotFoundError(f"File Excel tidak ditemukan: {path}")

    Base.metadata.create_all(engine)
    xl = pd.ExcelFile(path)
    counts = {"transaksi": 0, "riwayat_bahan_baku": 0, "konfigurasi": 0}

    with Session(engine) as session:
        # 1. Konfigurasi (upsert berdasarkan parameter)
        if "Konfigurasi" in xl.sheet_names:
            df_cfg = _clean_df(pd.read_excel(xl, sheet_name="Konfigurasi"))
            for row in df_cfg.to_dict("records"):
                param = row.get("parameter")
                nilai = row.get("nilai")
                if not param or nilai is None:
                    continue
                set_config_value(
                    session,
                    str(param).strip(),
                    str(nilai).strip(),
                    str(row.get("keterangan")).strip() if row.get("keterangan") else None,
                )
                counts["konfigurasi"] += 1

        # 2. Transaksi (hanya impor jika tabel kosong agar tidak dobel)
        existing_tx = session.scalar(select(func.count()).select_from(Transaksi)) or 0
        if existing_tx == 0 and "Transaksi" in xl.sheet_names:
            df_tx = _clean_df(pd.read_excel(xl, sheet_name="Transaksi"))
            if "nomor" in df_tx.columns:
                df_tx = df_tx.sort_values("nomor")
            for r in df_tx.to_dict("records"):
                if not r.get("tanggal") or not r.get("pesan_asli"):
                    continue
                row_data = {c: r.get(c) for c in TRANSACTION_COLUMNS}
                row_data["tanggal"] = pd.to_datetime(row_data["tanggal"]).date()
                row_data["jam"] = str(row_data["jam"] or "00:00")[:5]
                row_data["nominal"] = (
                    int(float(row_data["nominal"])) if row_data["nominal"] is not None else None
                )
                row_data["status"] = row_data["status"] or "tercatat"
                row_data["kategori"] = row_data["kategori"] or "Lainnya"
                row_data["jenis"] = row_data["jenis"] or "keluar"
                row_data["sumber"] = "import"
                session.add(Transaksi(**row_data))
                counts["transaksi"] += 1

        # 3. Riwayat_Bahan_Baku (skip pasangan bulan+nama_bahan yang sudah ada)
        if "Riwayat_Bahan_Baku" in xl.sheet_names:
            df_bahan = _clean_df(pd.read_excel(xl, sheet_name="Riwayat_Bahan_Baku"))
            existing_pairs = set(
                session.execute(
                    select(RiwayatBahanBaku.bulan, RiwayatBahanBaku.nama_bahan)
                ).all()
            )
            for r in df_bahan.to_dict("records"):
                bulan = str(r.get("bulan") or "").strip()
                nama = str(r.get("nama_bahan") or "").strip()
                if not bulan or not nama or (bulan, nama) in existing_pairs:
                    continue
                session.add(
                    RiwayatBahanBaku(
                        bulan=bulan,
                        nama_bahan=nama,
                        satuan=str(r.get("satuan") or "unit").strip(),
                        harga_satuan=int(float(r.get("harga_satuan") or 0)),
                        jumlah_kebutuhan=int(float(r.get("jumlah_kebutuhan") or 0)),
                    )
                )
                existing_pairs.add((bulan, nama))
                counts["riwayat_bahan_baku"] += 1

        session.commit()

    return counts


def main() -> None:
    from sqlalchemy import create_engine

    from config import default_database_url

    default_path = REPO_ROOT / "data" / "Mockup_Dataset_JoECraft_Hybrid_MVP.xlsx"
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else default_path
    engine = create_engine(default_database_url(), pool_pre_ping=True)
    counts = import_workbook(target, engine)
    print(
        f"Selesai mengimpor: {counts['transaksi']} transaksi, "
        f"{counts['riwayat_bahan_baku']} riwayat bahan baku, "
        f"{counts['konfigurasi']} konfigurasi."
    )


if __name__ == "__main__":
    main()
