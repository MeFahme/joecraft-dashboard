"""Safe loader artefak ML (.joblib + verifikasi SHA-256) dan predictor transaksi."""
from __future__ import annotations

from pathlib import Path
from typing import Any

import joblib

from app.config import (
    ALLOWED_DIPAKAI_UNTUK,
    ALLOWED_JENIS,
    ALLOWED_KATEGORI,
    ALLOWED_UANG_DARI,
    MANIFEST_PATH,
    MODEL_BUNDLE_PATH,
)
from app.preprocessing import PreprocessedLine
from app.security import verify_artifact_integrity


class TransactionClassifier:
    def __init__(self, bundle: dict[str, Any]) -> None:
        self.model_version: str = str(bundle.get("model_version", "unknown"))
        self.models: dict[str, Any] = bundle["models"]

    @classmethod
    def load_verified(
        cls,
        bundle_path: Path = MODEL_BUNDLE_PATH,
        manifest_path: Path = MANIFEST_PATH,
    ) -> "TransactionClassifier":
        """Verifikasi checksum SHA-256 sebelum memuat file .joblib (anti pickle tampering)."""
        verify_artifact_integrity(bundle_path, manifest_path)
        bundle = joblib.load(bundle_path)
        if not isinstance(bundle, dict) or "models" not in bundle:
            raise ValueError("Struktur model_bundle.joblib tidak valid.")
        return cls(bundle)

    @staticmethod
    def _predict_with_conf(model: Any, text: str) -> tuple[str, float]:
        if hasattr(model, "predict_proba"):
            probs = model.predict_proba([text])[0]
            classes = list(model.classes_)
            best_idx = int(probs.argmax())
            return str(classes[best_idx]), float(probs[best_idx])
        pred = str(model.predict([text])[0])
        return pred, 0.75

    def predict_line(
        self, line: PreprocessedLine, confidence_threshold: float = 0.55
    ) -> dict[str, Any]:
        """Prediksi 1 baris transaksi + aturan bisnis deterministik + confidence guard."""
        feat = line.teks_fitur or line.teks_bersih

        kategori, conf_kat = self._predict_with_conf(self.models["kategori"], feat)
        jenis, conf_jenis = self._predict_with_conf(self.models["jenis"], feat)
        uang_dari_raw, _ = self._predict_with_conf(self.models["uang_dari"], feat)
        dipakai_untuk_raw, _ = self._predict_with_conf(self.models["dipakai_untuk"], feat)

        if kategori not in ALLOWED_KATEGORI:
            kategori = "Lainnya"
        if jenis not in ALLOWED_JENIS:
            jenis = "keluar"

        # Guard aturan bisnis eksplisit pada kata kunci sumber/tujuan dana
        lower = line.teks_bersih
        if "uang pribadi" in lower or "duit pribadi" in lower:
            uang_dari_raw = "uang_pribadi"
        elif "kas usaha" in lower or "uang usaha" in lower:
            uang_dari_raw = "kas_usaha"

        if any(k in lower for k in ("keperluan pribadi", "listrik rumah", "kebutuhan rumah", "belanja rumah", "pribadi")):
            if "pake uang pribadi" not in lower and "pakai uang pribadi" not in lower:
                dipakai_untuk_raw = "pribadi"
                kategori = "Keperluan pribadi"

        if jenis == "masuk":
            uang_dari = None
            dipakai_untuk = None
            if kategori != "Penjualan":
                kategori = "Penjualan"
        else:
            uang_dari = uang_dari_raw if uang_dari_raw in ALLOWED_UANG_DARI else "kas_usaha"
            dipakai_untuk = (
                dipakai_untuk_raw if dipakai_untuk_raw in ALLOWED_DIPAKAI_UNTUK else "usaha"
            )

        dana_tercampur = (uang_dari == "kas_usaha" and dipakai_untuk == "pribadi") or (
            uang_dari == "uang_pribadi" and dipakai_untuk == "usaha"
        )

        confidence = round(min(conf_kat, conf_jenis), 4)
        alasan_cek: list[str] = []

        if line.is_cancel:
            status = "dibatalkan"
        else:
            if line.nominal_utama is None or line.nominal_utama < 1000:
                alasan_cek.append("nominal belum jelas atau di bawah Rp1.000")
            elif line.nominal_ambigu:
                alasan_cek.append("terdapat lebih dari satu angka nominal di pesan")
            if confidence < confidence_threshold:
                alasan_cek.append("tujuan atau kategori transaksi belum cukup jelas")
            status = "perlu_dicek" if alasan_cek else "tercatat"

        return {
            "pesan_asli": line.pesan_asli,
            "teks_bersih": line.teks_bersih,
            "keterangan": line.keterangan_awal,
            "kategori": kategori,
            "jenis": jenis,
            "nominal": line.nominal_utama,
            "uang_dari": uang_dari,
            "dipakai_untuk": dipakai_untuk,
            "metode_bayar": line.metode_bayar,
            "dana_tercampur": dana_tercampur,
            "status": status,
            "confidence": confidence,
            "alasan_cek": alasan_cek,
        }
