"""
Jo-E Craft Financial Forecasting Pipeline (Tim A26-CS103 - Asah Dicoding 2026)
Data Science Sub-team: Muhammad Dzaki Rifa'I & Dimas Elang Satria

Membaca data historis UMKM Jo-E Craft dari Excel / Google Sheets, menerapkan aturan bisnis
sesuai frontend/src/api/hitung.js, melatih model regresi robust (HuberRegressor + IQR Clipping),
mengevaluasi dengan Walk-Forward Validation, menyimpan model (.joblib), dan menghasilkan
prediksi.json sesuai kontrak frontend/src/data/contoh.js (GET /forecast).
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import HuberRegressor, Ridge
from sklearn.metrics import mean_absolute_error, mean_absolute_percentage_error

# Pemetaan singkatan bulan Indonesia sesuai UI frontend/src/data/contoh.js
BULAN_SHORT_ID = {
    "01": "Jan", "02": "Feb", "03": "Mar", "04": "Apr",
    "05": "Mei", "06": "Jun", "07": "Jul", "08": "Agu",
    "09": "Sep", "10": "Okt", "11": "Nov", "12": "Des",
}

BULAN_FULL_ID = {
    "01": "Januari", "02": "Februari", "03": "Maret", "04": "April",
    "05": "Mei", "06": "Juni", "07": "Juli", "08": "Agustus",
    "09": "September", "10": "Oktober", "11": "November", "12": "Desember",
}

KATEGORI_URUTAN = [
    "Bahan baku",
    "Upah pengrajin",
    "Ongkir",
    "Kemasan",
    "Lainnya",
]

BAHAN_GRAFIK_UTAMA = [
    "Benang sulam",
    "Kain ulap doyo",
    "Pewarna alam",
]

SCALE_FACTOR = 1_000_000.0  # Normalisasi Rupiah ke jutaan agar solver L-BFGS HuberRegressor konvergen stabil


def round_rupiah(value: float, step: int = 100_000) -> int:
    """Membulatkan angka estimasi rupiah agar rapi dibaca owner di dashboard."""
    return int(round(value / step) * step)


def next_month_str(ym: str) -> str:
    """Menghitung string YYYY-MM satu bulan setelah ym."""
    year, month = map(int, ym.split("-"))
    if month == 12:
        return f"{year + 1:04d}-01"
    return f"{year:04d}-{month + 1:02d}"


def load_data_from_excel(excel_path: str | Path) -> dict[str, pd.DataFrame]:
    """Memuat seluruh sheet yang dibutuhkan dari workbook Excel hybrid Jo-E Craft."""
    xls = pd.ExcelFile(excel_path)
    df_tx = pd.read_excel(xls, sheet_name="Transaksi")
    df_bahan = pd.read_excel(xls, sheet_name="Riwayat_Bahan_Baku")
    df_cfg = pd.read_excel(xls, sheet_name="Konfigurasi")

    df_omzet = pd.DataFrame()
    if "Omzet_Riil_2025_2026" in xls.sheet_names:
        raw_omz = pd.read_excel(xls, sheet_name="Omzet_Riil_2025_2026", header=3)
        df_omzet = raw_omz[
            raw_omz["Bulan"].notna() & (~raw_omz["Bulan"].astype(str).str.startswith("Total"))
        ].copy()

    return {
        "transaksi": df_tx,
        "bahan": df_bahan,
        "konfigurasi": df_cfg,
        "omzet": df_omzet,
    }


def parse_konfigurasi(df_cfg: pd.DataFrame) -> dict[str, Any]:
    """Mengonversi tabel parameter Konfigurasi menjadi dictionary."""
    cfg = dict(zip(df_cfg["parameter"], df_cfg["nilai"]))
    return {
        "saldo_awal": int(cfg.get("saldo_awal", 2_780_000)),
        "tanggal_acuan": str(cfg.get("tanggal_acuan", "2026-11-09")),
        "diperbarui_tanggal": str(cfg.get("diperbarui_tanggal", "2026-11-09")),
        "diperbarui_jam": str(cfg.get("diperbarui_jam", "11:20")),
    }


def filter_pengeluaran_bisnis_tutup_buku(
    df_tx: pd.DataFrame, tanggal_acuan: str
) -> tuple[pd.DataFrame, list[str], str]:
    """
    Menerapkan aturan bisnis yang sama persis dengan frontend/src/api/hitung.js:
    - Hanya status == 'tercatat'
    - Pengeluaran bisnis = jenis == 'keluar' & dipakai_untuk == 'usaha'
    - Bulan berjalan (tanggal_acuan[:7]) dikecualikan dari data latih regresi
      agar bulan yang belum penuh tidak membuat model bias ke bawah.
    """
    df = df_tx.copy()
    df["tanggal"] = df["tanggal"].astype(str).str.slice(0, 10)
    df["bulan"] = df["tanggal"].str.slice(0, 7)

    bulan_berjalan = tanggal_acuan[:7]

    mask_bisnis = (
        (df["status"] == "tercatat")
        & (df["jenis"] == "keluar")
        & (df["dipakai_untuk"] == "usaha")
    )
    df_bisnis = df[mask_bisnis].copy()

    df_tutup_buku = df_bisnis[df_bisnis["bulan"] < bulan_berjalan].copy()
    bulan_penuh = sorted(df_tutup_buku["bulan"].unique().tolist())

    return df_tutup_buku, bulan_penuh, bulan_berjalan


def clip_outliers_iqr(series: np.ndarray, factor: float = 1.5) -> tuple[np.ndarray, bool]:
    """Meredam lonjakan sementara (outlier) menggunakan metode IQR Winsorizing."""
    if len(series) < 4:
        return series.copy(), False
    q1, q3 = np.percentile(series, [25, 75])
    iqr = q3 - q1
    if iqr == 0:
        return series.copy(), False
    lower = max(0.0, q1 - factor * iqr)
    upper = q3 + factor * iqr
    clipped = np.clip(series, lower, upper)
    has_outlier = bool(np.any(clipped != series))
    return clipped, has_outlier


def fit_and_forecast_series(
    values: np.ndarray, steps_ahead: int = 1, round_step: int = 100_000
) -> dict[str, Any]:
    """
    Melatih HuberRegressor (dengan scaling jutaan agar konvergen stabil)
    pada deret waktu bulanan setelah IQR clipping, lalu menghitung kisaran rendah-tinggi
    berbasis Residual Standard Error.
    """
    y_raw = np.asarray(values, dtype=float)
    y_clean, has_outlier = clip_outliers_iqr(y_raw)
    X = np.arange(len(y_clean), dtype=float).reshape(-1, 1)

    model = HuberRegressor(epsilon=1.35, max_iter=500)
    model.fit(X, y_clean / SCALE_FACTOR)

    target_idx = len(y_clean) - 1 + steps_ahead
    y_pred_raw = max(0.0, float(model.predict([[target_idx]])[0]) * SCALE_FACTOR)

    y_fit = model.predict(X) * SCALE_FACTOR
    residuals = y_raw - y_fit
    std_err = float(np.std(residuals, ddof=1)) if len(residuals) > 1 else y_pred_raw * 0.1
    margin = max(1.5 * std_err, y_pred_raw * 0.10)

    estimasi = round_rupiah(y_pred_raw, step=round_step)
    rendah = max(0, round_rupiah(y_pred_raw - margin, step=round_step))
    tinggi = round_rupiah(y_pred_raw + margin, step=round_step)

    if rendah >= estimasi:
        rendah = max(0, estimasi - round_step)
    if tinggi <= estimasi:
        tinggi = estimasi + round_step

    return {
        "model": model,
        "estimasi": estimasi,
        "rendah": rendah,
        "tinggi": tinggi,
        "raw_pred": y_pred_raw,
        "has_outlier": has_outlier,
    }


def walk_forward_evaluation(values: np.ndarray, min_train: int = 3) -> dict[str, float]:
    """Evaluasi time-series tanpa data leakage menggunakan Walk-Forward Validation."""
    y = np.asarray(values, dtype=float)
    y_true, y_pred = [], []
    for split in range(min_train, len(y)):
        train_y, _ = clip_outliers_iqr(y[:split])
        X_train = np.arange(split, dtype=float).reshape(-1, 1)
        m = HuberRegressor(epsilon=1.35, max_iter=500).fit(X_train, train_y / SCALE_FACTOR)
        pred = float(m.predict([[split]])[0]) * SCALE_FACTOR
        y_true.append(y[split])
        y_pred.append(pred)

    mae = float(mean_absolute_error(y_true, y_pred))
    mape = float(mean_absolute_percentage_error(y_true, y_pred) * 100.0)
    return {"mae": mae, "mape_pct": mape, "n_splits": len(y_true)}


def forecast_bahan_baku(
    df_bahan: pd.DataFrame, bulan_penuh: list[str], steps_ahead: int = 1
) -> tuple[dict[str, Any], list[str], list[dict[str, Any]], dict[str, Any]]:
    """
    Menghitung riwayat grafik harga bahan utama, tren harga 3 bulan,
    dan proyeksi daftar belanja 12 bahan baku (diurutkan dari estimasi biaya terbesar).
    """
    df_hist = df_bahan[df_bahan["bulan"].isin(bulan_penuh)].copy()
    bulan_harga_labels = [BULAN_SHORT_ID[b.split("-")[1]] for b in bulan_penuh]

    # 1. Grafik harga untuk bahan utama di dropdown Estimasi.jsx
    harga_chart: dict[str, Any] = {}
    for nama in BAHAN_GRAFIK_UTAMA:
        sub = df_hist[df_hist["nama_bahan"] == nama].sort_values("bulan")
        if not sub.empty:
            harga_chart[nama] = {
                "satuan": str(sub["satuan"].iloc[-1]),
                "nilai": [int(x) for x in sub["harga_satuan"].tolist()],
            }

    # 2. Daftar belanja seluruh 12 bahan
    urutan_bahan = df_hist["nama_bahan"].drop_duplicates().tolist()
    belanja_list: list[dict[str, Any]] = []
    bahan_models: dict[str, Any] = {}

    for nama in urutan_bahan:
        sub = df_hist[df_hist["nama_bahan"] == nama].sort_values("bulan")
        satuan = str(sub["satuan"].iloc[-1])
        prices = sub["harga_satuan"].to_numpy(dtype=float)
        qtys = sub["jumlah_kebutuhan"].to_numpy(dtype=float)

        harga_terakhir = int(prices[-1])

        # Tren harga 3 bulan terakhir (membandingkan bulan terakhir vs 3 bulan sebelumnya)
        ref_idx = max(0, len(prices) - 3)
        tren_pct = int(round(((prices[-1] - prices[ref_idx]) / prices[ref_idx]) * 100))

        # Prediksi kuantitas kebutuhan dengan Ridge regression + IQR clipping
        qtys_clean, _ = clip_outliers_iqr(qtys)
        X_q = np.arange(len(qtys_clean), dtype=float).reshape(-1, 1)
        qty_model = Ridge(alpha=2.0).fit(X_q, qtys_clean)
        pred_qty = float(qty_model.predict([[len(qtys_clean) - 1 + steps_ahead]])[0])
        kebutuhan = max(1, int(round(pred_qty)))

        bahan_models[nama] = qty_model
        belanja_list.append({
            "nama": nama,
            "satuan": satuan,
            "harga": harga_terakhir,
            "kebutuhan": kebutuhan,
            "tren": tren_pct,
        })

    # Urutkan dari estimasi biaya terbesar agar halaman 1 tabel belanja langsung menampilkan pos utama
    belanja_list.sort(key=lambda b: b["harga"] * b["kebutuhan"], reverse=True)

    return harga_chart, bulan_harga_labels, belanja_list, bahan_models


def build_catatan_otomatis(
    kategori_list: list[dict[str, Any]],
    total_estimasi: int,
    df_bahan: pd.DataFrame,
    bulan_penuh: list[str],
    any_outlier: bool,
) -> list[str]:
    """Menghasilkan 3 kalimat insight bisnis otomatis (Rule-Based NLG) untuk panel Catatan."""
    catatan: list[str] = []

    terbesar = max(kategori_list, key=lambda k: k["estimasi"])
    porsi_pct = int(round((terbesar["estimasi"] / max(1, total_estimasi)) * 100))
    catatan.append(
        f"{terbesar['nama']} sekitar {porsi_pct}% dari total estimasi, kategori terbesar."
    )

    df_hist = df_bahan[df_bahan["bulan"].isin(bulan_penuh)].sort_values("bulan")
    max_gain_nama = None
    max_gain_pct = 0.0
    for nama, grp in df_hist.groupby("nama_bahan"):
        p_awal = float(grp["harga_satuan"].iloc[0])
        p_akhir = float(grp["harga_satuan"].iloc[-1])
        gain = ((p_akhir - p_awal) / p_awal) * 100.0
        if gain > max_gain_pct:
            max_gain_pct = gain
            max_gain_nama = nama

    bulan_awal_nama = BULAN_FULL_ID.get(bulan_penuh[0].split("-")[1], bulan_penuh[0])
    bulan_akhir_nama = BULAN_FULL_ID.get(bulan_penuh[-1].split("-")[1], bulan_penuh[-1])

    if max_gain_nama and max_gain_pct >= 1.0:
        catatan.append(
            f"Harga {max_gain_nama.lower()} naik sekitar {int(round(max_gain_pct))}% sejak {bulan_awal_nama}."
        )
    else:
        catatan.append(f"Harga bahan baku utama relatif stabil sejak {bulan_awal_nama}.")

    if any_outlier:
        catatan.append(
            f"Terdeteksi lonjakan sementara pada periode {bulan_awal_nama}–{bulan_akhir_nama}; "
            "estimasi telah diredam otomatis agar tidak bias."
        )
    else:
        catatan.append(
            f"Perkiraan dihitung dari transaksi {bulan_awal_nama} sampai {bulan_akhir_nama} "
            "dan riwayat harga bahan."
        )

    return catatan


def run_pipeline(
    excel_path: str | Path,
    output_json: str | Path = "prediksi.json",
    output_model: str | Path = "joecraft_forecast_models.joblib",
) -> dict[str, Any]:
    """Menjalankan pipeline end-to-end dari Excel hingga JSON & artefak model .joblib."""
    data = load_data_from_excel(excel_path)
    cfg = parse_konfigurasi(data["konfigurasi"])

    df_tutup_buku, bulan_penuh, bulan_berjalan = filter_pengeluaran_bisnis_tutup_buku(
        data["transaksi"], cfg["tanggal_acuan"]
    )
    bulan_target = next_month_str(bulan_berjalan)

    # Langkah proyeksi satu siklus penuh ke depan (selaras dengan kontrak contoh.js)
    steps_ahead = 1

    # 1. Realisasi total pengeluaran bisnis per bulan tutup buku
    bulanan_total = (
        df_tutup_buku.groupby("bulan")["nominal"].sum().reindex(bulan_penuh, fill_value=0)
    )
    realisasi = [
        {"bulan": BULAN_SHORT_ID[b.split("-")[1]], "nilai": int(bulanan_total[b])}
        for b in bulan_penuh
    ]

    # Evaluasi Walk-Forward pada total pengeluaran
    eval_metrics = walk_forward_evaluation(bulanan_total.to_numpy(dtype=float))

    # 2. Forecast per kategori (5 kategori bisnis)
    pivot_kat = (
        df_tutup_buku.pivot_table(
            index="bulan", columns="kategori", values="nominal", aggfunc="sum", fill_value=0
        )
        .reindex(index=bulan_penuh, columns=KATEGORI_URUTAN, fill_value=0)
    )

    kategori_out: list[dict[str, Any]] = []
    kategori_models: dict[str, Any] = {}
    any_outlier = False

    for kat in KATEGORI_URUTAN:
        series_vals = pivot_kat[kat].to_numpy(dtype=float)
        step_round = 100_000 if series_vals.mean() >= 500_000 else 50_000
        res = fit_and_forecast_series(series_vals, steps_ahead=steps_ahead, round_step=step_round)
        kategori_models[kat] = res["model"]
        any_outlier = any_outlier or res["has_outlier"]

        kategori_out.append({
            "nama": kat,
            "oktober": int(series_vals[-1]),
            "estimasi": res["estimasi"],
            "rendah": res["rendah"],
            "tinggi": res["tinggi"],
        })

    # Total estimasi diselaraskan dengan jumlah estimasi kategori agar konsisten di tabel Estimasi.jsx
    total_res = fit_and_forecast_series(
        bulanan_total.to_numpy(dtype=float), steps_ahead=steps_ahead, round_step=100_000
    )
    total_estimasi = sum(k["estimasi"] for k in kategori_out)
    spread = max(
        round_rupiah(total_estimasi * 0.10, step=100_000),
        (total_res["tinggi"] - total_res["rendah"]) // 2,
    )
    total_rendah = max(0, total_estimasi - spread)
    total_tinggi = total_estimasi + spread

    # 3. Forecast harga & daftar belanja 12 bahan baku
    harga_chart, bulan_harga_labels, belanja_list, bahan_models = forecast_bahan_baku(
        data["bahan"], bulan_penuh, steps_ahead=steps_ahead
    )

    # 4. Catatan otomatis (Rule-Based NLG)
    catatan = build_catatan_otomatis(
        kategori_out, total_estimasi, data["bahan"], bulan_penuh, any_outlier or total_res["has_outlier"]
    )

    prediksi_payload = {
        "bulan": bulan_target,
        "total": total_estimasi,
        "rendah": total_rendah,
        "tinggi": total_tinggi,
        "jumlah_bulan_data": len(bulan_penuh),
        "realisasi": realisasi,
        "harga": harga_chart,
        "bulan_harga": bulan_harga_labels,
        "kategori": kategori_out,
        "catatan": catatan,
        "belanja": belanja_list,
        "metode": (
            "Metode: regresi robust (HuberRegressor) dengan peredaman lonjakan sementara (IQR) "
            "dari bulan-bulan tutup buku, disesuaikan tren harga bahan baku. "
            "Perkiraan diperbarui otomatis setiap akhir bulan."
        ),
    }

    with open(output_json, "w", encoding="utf-8") as f:
        json.dump(prediksi_payload, f, indent=2, ensure_ascii=False)

    model_bundle = {
        "total_model": total_res["model"],
        "kategori_models": kategori_models,
        "bahan_models": bahan_models,
        "scale_factor": SCALE_FACTOR,
        "bulan_latih": bulan_penuh,
        "bulan_target": bulan_target,
        "evaluation": eval_metrics,
    }
    joblib.dump(model_bundle, output_model)

    print("=== PIPELINE SELESAI ===")
    print(f"Bulan latih (tutup buku) : {bulan_penuh} ({len(bulan_penuh)} bulan)")
    print(f"Bulan target prediksi    : {bulan_target}")
    print(f"Total estimasi           : Rp {total_estimasi:,.0f} (kisaran Rp {total_rendah:,.0f} - Rp {total_tinggi:,.0f})")
    print(f"Walk-Forward MAE         : Rp {eval_metrics['mae']:,.0f}")
    print(f"Walk-Forward MAPE        : {eval_metrics['mape_pct']:.2f}%")
    print(f"Total belanja 12 bahan   : Rp {sum(b['harga'] * b['kebutuhan'] for b in belanja_list):,.0f}")
    print(f"Output JSON disimpan ke  : {output_json}")
    print(f"Bundel model disimpan ke : {output_model}")

    return prediksi_payload


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Jo-E Craft Forecasting Pipeline (Tim A26-CS103)")
    parser.add_argument(
        "--input",
        default="Mockup_Dataset_JoECraft_Hybrid_MVP.xlsx",
        help="Path ke file Excel dataset hybrid Jo-E Craft",
    )
    parser.add_argument("--output-json", default="prediksi.json", help="Path output JSON untuk GET /forecast")
    parser.add_argument("--output-model", default="joecraft_forecast_models.joblib", help="Path bundel model joblib")
    args = parser.parse_args()

    run_pipeline(args.input, args.output_json, args.output_model)
