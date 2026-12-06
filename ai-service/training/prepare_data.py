"""Loader dataset training: mendukung dataset_chat_umkm.csv dari tim DS atau bootstrap dari Mockup Excel."""
from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd

AI_SERVICE_DIR = Path(__file__).resolve().parents[1]
if str(AI_SERVICE_DIR) not in sys.path:
    sys.path.insert(0, str(AI_SERVICE_DIR))

from app.config import ALLOWED_JENIS, ALLOWED_KATEGORI, REPO_ROOT  # noqa: E402
from app.preprocessing import preprocess_line  # noqa: E402

REQUIRED_COLUMNS = ("pesan_asli", "kategori", "jenis")
DEFAULT_DS_CSV = REPO_ROOT / "data" / "dataset_chat_umkm.csv"
DEFAULT_MOCKUP_XLSX = REPO_ROOT / "data" / "Mockup_Dataset_JoECraft_Hybrid_MVP.xlsx"


def load_training_dataframe(data_path: str | Path | None = None) -> tuple[pd.DataFrame, str]:
    """Muat dataset berlabel dan jalankan preprocessing sebelum masuk ke model ML."""
    if data_path is not None:
        source = Path(data_path)
    elif DEFAULT_DS_CSV.exists():
        source = DEFAULT_DS_CSV
    else:
        source = DEFAULT_MOCKUP_XLSX

    if not source.exists():
        raise FileNotFoundError(f"Dataset tidak ditemukan: {source}")

    if source.suffix.lower() == ".csv":
        df = pd.read_csv(source)
        source_label = f"CSV ({source.name})"
    else:
        df = pd.read_excel(source, sheet_name="Transaksi")
        source_label = f"Bootstrap Excel ({source.name} - sheet Transaksi)"

    missing = [c for c in REQUIRED_COLUMNS if c not in df.columns]
    if missing:
        raise ValueError(f"Kolom wajib tidak ditemukan di dataset: {missing}")

    df = df.copy()
    df["pesan_asli"] = df["pesan_asli"].fillna("").astype(str).str.strip()
    df = df[df["pesan_asli"] != ""]
    df = df[df["kategori"].isin(ALLOWED_KATEGORI)]
    df = df[df["jenis"].isin(ALLOWED_JENIS)]

    # Normalisasi target sumber/tujuan dana (gunakan label 'none' untuk transaksi masuk)
    if "uang_dari" not in df.columns:
        df["uang_dari"] = "kas_usaha"
    if "dipakai_untuk" not in df.columns:
        df["dipakai_untuk"] = "usaha"

    df["uang_dari_lbl"] = df.apply(
        lambda r: "none"
        if r["jenis"] == "masuk"
        else (str(r["uang_dari"]).strip() if pd.notna(r["uang_dari"]) and str(r["uang_dari"]).strip() else "kas_usaha"),
        axis=1,
    )
    df["dipakai_untuk_lbl"] = df.apply(
        lambda r: "none"
        if r["jenis"] == "masuk"
        else (str(r["dipakai_untuk"]).strip() if pd.notna(r["dipakai_untuk"]) and str(r["dipakai_untuk"]).strip() else "usaha"),
        axis=1,
    )

    # Jalankan tahap preprocessing sebelum masuk ke model AI
    preprocessed = df["pesan_asli"].apply(preprocess_line)
    df["teks_bersih"] = preprocessed.apply(lambda p: p.teks_bersih)
    df["teks_fitur"] = preprocessed.apply(lambda p: p.teks_fitur)

    return df.reset_index(drop=True), source_label
