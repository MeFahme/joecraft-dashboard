"""Eksperimen, perbandingan 3 model ML, penyimpanan artefak pemenang + manifest SHA-256."""
from __future__ import annotations

import argparse
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import StratifiedKFold, cross_val_predict, train_test_split
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.svm import LinearSVC

AI_SERVICE_DIR = Path(__file__).resolve().parents[1]
if str(AI_SERVICE_DIR) not in sys.path:
    sys.path.insert(0, str(AI_SERVICE_DIR))

from app.config import ARTIFACTS_DIR, EVAL_REPORT_PATH, MANIFEST_PATH, MODEL_BUNDLE_PATH  # noqa: E402
from app.security import compute_sha256  # noqa: E402
from training.prepare_data import load_training_dataframe  # noqa: E402


def _make_vectorizer() -> FeatureUnion:
    return FeatureUnion(
        [
            ("word", TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, min_df=1)),
            ("char", TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True, min_df=2)),
        ]
    )


def _build_candidates() -> dict[str, Any]:
    return {
        "tfidf_logreg": lambda: Pipeline(
            [
                ("tfidf", _make_vectorizer()),
                (
                    "clf",
                    LogisticRegression(
                        max_iter=1000,
                        C=3.0,
                        class_weight="balanced",
                        random_state=42,
                    ),
                ),
            ]
        ),
        "tfidf_linearsvc": lambda: Pipeline(
            [
                ("tfidf", _make_vectorizer()),
                (
                    "clf",
                    CalibratedClassifierCV(
                        LinearSVC(C=1.0, class_weight="balanced", random_state=42),
                        cv=3,
                    ),
                ),
            ]
        ),
        "tfidf_random_forest": lambda: Pipeline(
            [
                ("tfidf", _make_vectorizer()),
                (
                    "clf",
                    RandomForestClassifier(
                        n_estimators=200,
                        class_weight="balanced",
                        random_state=42,
                        n_jobs=-1,
                    ),
                ),
            ]
        ),
    }


def _evaluate_candidate(
    name: str,
    builder: Any,
    x_all: list[str],
    y_all: list[str],
    x_train: list[str],
    x_test: list[str],
    y_train: list[str],
    y_test: list[str],
) -> dict[str, Any]:
    # 1. Hold-out test split evaluation
    model = builder()
    t0 = time.perf_counter()
    model.fit(x_train, y_train)
    train_ms = (time.perf_counter() - t0) * 1000

    t1 = time.perf_counter()
    y_pred_test = model.predict(x_test)
    infer_ms = ((time.perf_counter() - t1) * 1000) / max(len(x_test), 1)

    test_acc = float(accuracy_score(y_test, y_pred_test))
    test_f1 = float(f1_score(y_test, y_pred_test, average="macro", zero_division=0))

    # 2. Stratified K-Fold CV (adaptif terhadap jumlah sampel terkecil per kelas)
    counts = {lbl: y_all.count(lbl) for lbl in set(y_all)}
    min_class_count = min(counts.values())
    n_splits = min(5, max(2, min_class_count))
    cv = StratifiedKFold(n_splits=n_splits, shuffle=True, random_state=42)
    y_pred_cv = cross_val_predict(builder(), x_all, y_all, cv=cv)
    cv_acc = float(accuracy_score(y_all, y_pred_cv))
    cv_f1 = float(f1_score(y_all, y_pred_cv, average="macro", zero_division=0))

    return {
        "model_name": name,
        "cv_folds": n_splits,
        "cv_accuracy": round(cv_acc, 4),
        "cv_macro_f1": round(cv_f1, 4),
        "test_accuracy": round(test_acc, 4),
        "test_macro_f1": round(test_f1, 4),
        "avg_latency_ms": round(infer_ms, 3),
        "train_time_ms": round(train_ms, 1),
    }


def train_and_export(data_path: str | Path | None = None) -> dict[str, Any]:
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    df, source_label = load_training_dataframe(data_path)

    x_all = df["teks_fitur"].tolist()
    y_kat = df["kategori"].tolist()
    y_jenis = df["jenis"].tolist()
    y_dari = df["uang_dari_lbl"].tolist()
    y_untuk = df["dipakai_untuk_lbl"].tolist()

    # Gunakan stratify pada kategori bila semua kelas memiliki >= 2 sampel
    min_kat = min(y_kat.count(c) for c in set(y_kat))
    stratify_arg = y_kat if min_kat >= 2 else None
    x_train, x_test, y_train, y_test = train_test_split(
        x_all, y_kat, test_size=0.2, random_state=42, stratify=stratify_arg
    )

    candidates = _build_candidates()
    comparisons: list[dict[str, Any]] = []
    for name, builder in candidates.items():
        metrics = _evaluate_candidate(
            name, builder, x_all, y_kat, x_train, x_test, y_train, y_test
        )
        comparisons.append(metrics)

    # Pilih pemenang berdasarkan CV Macro F1 tertinggi (tie-breaker: test_macro_f1, lalu latency tercepat)
    comparisons.sort(
        key=lambda m: (m["cv_macro_f1"], m["test_macro_f1"], -m["avg_latency_ms"]),
        reverse=True,
    )
    winner = comparisons[0]
    winner_name = winner["model_name"]
    winner_builder = candidates[winner_name]

    # Latih 4 model target pada 100% dataset bersih memakai arsitektur pemenang
    # Untuk target dengan jumlah kelas < 3 (mis. jenis), gunakan LogReg bila LinearSVC CV=3 kurang sampel
    def _fit_target(y_target: list[str]) -> Any:
        min_cls = min(y_target.count(c) for c in set(y_target))
        if winner_name == "tfidf_linearsvc" and min_cls < 3:
            pipe = candidates["tfidf_logreg"]()
        else:
            pipe = winner_builder()
        pipe.fit(x_all, y_target)
        return pipe

    bundle = {
        "model_version": f"{winner_name}_v1",
        "winner_name": winner_name,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "dataset_source": source_label,
        "num_samples": len(df),
        "models": {
            "kategori": _fit_target(y_kat),
            "jenis": _fit_target(y_jenis),
            "uang_dari": _fit_target(y_dari),
            "dipakai_untuk": _fit_target(y_untuk),
        },
    }

    joblib.dump(bundle, MODEL_BUNDLE_PATH)
    sha256 = compute_sha256(MODEL_BUNDLE_PATH)

    manifest = {
        "artifact_file": MODEL_BUNDLE_PATH.name,
        "model_version": bundle["model_version"],
        "sha256": sha256,
        "trained_at": bundle["trained_at"],
        "dataset_source": source_label,
        "num_samples": len(df),
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    report = {
        "dataset_source": source_label,
        "num_samples": len(df),
        "winner": winner_name,
        "model_version": bundle["model_version"],
        "comparisons": comparisons,
        "trained_at": bundle["trained_at"],
    }
    EVAL_REPORT_PATH.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description="Latih & bandingkan model klasifikasi chat Jo-E Craft.")
    parser.add_argument("--data", type=str, default=None, help="Path ke dataset_chat_umkm.csv atau Excel.")
    args = parser.parse_args()

    report = train_and_export(args.data)
    print(f"Dataset: {report['dataset_source']} ({report['num_samples']} baris)")
    print(f"Model Pemenang: {report['winner']} ({report['model_version']})")
    for row in report["comparisons"]:
        print(
            f"  - {row['model_name']:20s} | CV F1={row['cv_macro_f1']:.4f} | "
            f"CV Acc={row['cv_accuracy']:.4f} | Test F1={row['test_macro_f1']:.4f} | "
            f"Latency={row['avg_latency_ms']:.3f} ms"
        )


if __name__ == "__main__":
    main()
