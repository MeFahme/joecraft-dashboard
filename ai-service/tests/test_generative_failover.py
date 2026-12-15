"""GEMINI_MODEL berisi beberapa model: kalau satu gagal, otomatis pindah ke berikutnya."""
import dataclasses
from types import SimpleNamespace

from app import generative
from app.config import load_settings
from app.generative import GenerativeService
from app.schemas import InsightRequest

PERMINTAAN = InsightRequest(
    periode="2026-11",
    ringkasan_kas={"saldo_kas": 1000000, "pemasukan": 2000000, "pengeluaran_bisnis": 1500000, "dana_tercampur": 0},
)
JAWABAN = '{"ringkasan": "Kas aman.", "saran": ["Pantau terus"], "peringatan": []}'


class KlienTiruan:
    def __init__(self, gagal: set[str]):
        self.gagal = gagal
        self.dipanggil: list[str] = []
        self.chat = SimpleNamespace(completions=SimpleNamespace(create=self._create))

    def _create(self, model, **_):
        self.dipanggil.append(model)
        if model in self.gagal:
            raise RuntimeError("429 RESOURCE_EXHAUSTED")
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=JAWABAN))])


def layanan(model, klien):
    generative._model_gagal_sampai.clear()
    return GenerativeService(dataclasses.replace(load_settings(), gemini_model=model), client=klien)


def test_model_pertama_gagal_pindah_ke_kedua():
    klien = KlienTiruan({"a"})
    hasil = layanan("a, b", klien).generate_financial_insight(PERMINTAAN)
    assert klien.dipanggil == ["a", "b"]
    assert hasil["sumber_generasi"] == "gemini"


def test_semua_model_gagal_memakai_cadangan_aturan():
    klien = KlienTiruan({"a", "b"})
    hasil = layanan("a,b", klien).generate_financial_insight(PERMINTAAN)
    assert klien.dipanggil == ["a", "b"]
    assert hasil["sumber_generasi"] == "fallback_rule"


def test_model_yang_baru_gagal_dilewati_pada_permintaan_berikutnya():
    klien = KlienTiruan({"a"})
    svc = layanan("a,b", klien)
    svc.generate_financial_insight(PERMINTAAN)
    klien.dipanggil.clear()
    svc.generate_financial_insight(PERMINTAAN)
    assert klien.dipanggil == ["b"]  # "a" dalam jeda, langsung ke "b"


def test_satu_model_tanpa_koma_berjalan_seperti_biasa():
    klien = KlienTiruan(set())
    hasil = layanan("a", klien).generate_financial_insight(PERMINTAAN)
    assert klien.dipanggil == ["a"]
    assert hasil["sumber_generasi"] == "gemini"
