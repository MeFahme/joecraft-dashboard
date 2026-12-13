"""Uji Meta WhatsApp Cloud API webhook, signature, allowlist, perintah slash & simulator."""
from __future__ import annotations

import hashlib
import hmac
import json
from pathlib import Path
from types import SimpleNamespace

from app import create_app


def _make_mock_llm(transaksi_list):
    mock_resp = SimpleNamespace(
        choices=[
            SimpleNamespace(
                message=SimpleNamespace(content=json.dumps({"transaksi": transaksi_list}))
            )
        ]
    )
    return SimpleNamespace(
        chat=SimpleNamespace(
            completions=SimpleNamespace(create=lambda **kwargs: mock_resp)
        )
    )


def _wa_payload(sender: str, body: str) -> dict:
    return {
        "object": "whatsapp_business_account",
        "entry": [
            {
                "changes": [
                    {
                        "value": {
                            "messages": [
                                {
                                    "from": sender,
                                    "id": "wamid.test123",
                                    "type": "text",
                                    "text": {"body": body},
                                }
                            ]
                        }
                    }
                ]
            }
        ],
    }


def test_webhook_challenge_verification(client):
    ok = client.get(
        "/api/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=joecraft-verify-token&hub.challenge=12345"
    )
    assert ok.status_code == 200
    assert ok.data.decode("utf-8") == "12345"

    bad = client.get(
        "/api/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=salah&hub.challenge=12345"
    )
    assert bad.status_code == 403


def test_webhook_signature_allowlist_and_commands(tmp_path: Path, monkeypatch):
    monkeypatch.setenv("WA_APP_SECRET", "rahasia-meta")
    monkeypatch.setenv("WA_ALLOWED_NUMBERS", "628123456789")

    mock_llm = _make_mock_llm(
        [
            {
                "pesan_asli": "jual pouch 2 tunai 1jt3",
                "keterangan": "Jual pouch 2, tunai",
                "kategori": "Penjualan",
                "jenis": "masuk",
                "nominal": 1_300_000,
                "metode_bayar": "Tunai",
                "status": "tercatat",
            }
        ]
    )
    flask_app = create_app(
        database_url=f"sqlite:///{(tmp_path / 'wa.db').as_posix()}",
        testing=True,
        llm_client=mock_llm,
    )
    c = flask_app.test_client()

    # Signature salah -> 403
    raw_bad = json.dumps(_wa_payload("628123456789", "jual pouch 2 tunai 1jt3")).encode("utf-8")
    assert c.post(
        "/api/webhook/whatsapp",
        data=raw_bad,
        content_type="application/json",
        headers={"X-Hub-Signature-256": "sha256=deadbeef"},
    ).status_code == 403

    def signed_post(payload_dict: dict):
        raw = json.dumps(payload_dict).encode("utf-8")
        sig = "sha256=" + hmac.new(b"rahasia-meta", raw, hashlib.sha256).hexdigest()
        return c.post(
            "/api/webhook/whatsapp",
            data=raw,
            content_type="application/json",
            headers={"X-Hub-Signature-256": sig},
        )

    # Nomor tidak di allowlist -> blocked
    blocked = signed_post(_wa_payload("628999999999", "jual pouch 2 tunai 1jt3"))
    assert blocked.status_code == 200
    assert blocked.get_json()["processed"][0]["status"] == "blocked"

    # Nomor terdaftar -> tersimpan ke DB
    saved = signed_post(_wa_payload("628123456789", "jual pouch 2 tunai 1jt3"))
    assert saved.status_code == 200
    p = saved.get_json()["processed"][0]
    assert p["kind"] == "transaksi"
    assert p["rows_count"] == 1
    assert "Rp1.300.000" in p["reply_text"]

    # Login lalu uji simulator untuk /rekap, /excel, /sheet
    assert c.post("/api/auth/login", json={"email": "owner@joecraft.id", "password": "joecraft123"}).status_code == 200

    rekap = c.post("/api/webhook/whatsapp/simulate", json={"pesan": "/rekap"})
    assert rekap.status_code == 200
    assert "Rekap Jo-E Craft" in rekap.get_json()["reply_text"]

    excel = c.post("/api/webhook/whatsapp/simulate", json={"pesan": "/excel"})
    assert excel.status_code == 200
    assert excel.get_json()["has_excel"] is True
    assert excel.get_json()["excel_filename"].endswith(".xlsx")

    sheet = c.post("/api/webhook/whatsapp/simulate", json={"pesan": "/sheet"})
    assert sheet.status_code == 200
    assert sheet.get_json()["kind"] == "sheet"
    flask_app.config["DB_ENGINE"].dispose()
