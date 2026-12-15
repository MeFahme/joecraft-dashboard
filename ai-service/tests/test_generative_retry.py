"""Klien Gemini tidak boleh mengulang otomatis (lihat komentar di GenerativeService._get_client)."""
from unittest.mock import MagicMock, patch

import dataclasses

from app.config import load_settings
from app.generative import GenerativeService


def test_klien_gemini_tanpa_pengulangan_otomatis():
    settings = dataclasses.replace(load_settings(), gemini_api_key="kunci-uji")
    with patch("app.generative.OpenAI", MagicMock()) as openai_cls:
        GenerativeService(settings)._get_client()
    assert openai_cls.call_args.kwargs["max_retries"] == 0
