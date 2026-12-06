"""Adapter Meta WhatsApp Cloud API + perintah cepat (/rekap, /excel, /sheet) & simulator lokal."""
from __future__ import annotations

import hashlib
import hmac
import logging
import os
import re
from datetime import datetime
from typing import Any

import requests
from sqlalchemy import select
from sqlalchemy.orm import Session

from config import get_tz
from models import Transaksi, set_config_value
from services.export_service import build_excel_bytes
from services.llm_parser import LLMParseError, parse_message
from services.sheets_service import GoogleSheetsService
from services.summary_service import hitung_ringkasan

logger = logging.getLogger(__name__)
GRAPH_API_VERSION = "v21.0"


def _format_rp(val: int | None) -> str:
    if val is None:
        return "Rp0"
    return "Rp" + f"{int(val):,}".replace(",", ".")


def normalize_phone(phone: str) -> str:
    return re.sub(r"\D", "", str(phone or ""))


class WhatsAppService:
    def __init__(self, sheets_service: GoogleSheetsService | None = None) -> None:
        self.sheets_service = sheets_service or GoogleSheetsService()

    @staticmethod
    def verify_token() -> str:
        return os.getenv("WA_VERIFY_TOKEN", "joecraft-verify-token")

    @staticmethod
    def app_secret() -> str:
        return os.getenv("WA_APP_SECRET", "").strip()

    @staticmethod
    def access_token() -> str:
        return os.getenv("WA_ACCESS_TOKEN", "").strip()

    @staticmethod
    def phone_number_id() -> str:
        return os.getenv("WA_PHONE_NUMBER_ID", "").strip()

    def is_live_configured(self) -> bool:
        return bool(self.access_token() and self.phone_number_id())

    def verify_webhook_challenge(
        self, mode: str | None, token: str | None, challenge: str | None
    ) -> tuple[bool, str]:
        if mode == "subscribe" and token == self.verify_token() and challenge is not None:
            return True, challenge
        return False, "Token verifikasi tidak cocok."

    def verify_signature(self, raw_body: bytes, signature_header: str | None) -> bool:
        secret = self.app_secret()
        if not secret:
            return True
        if not signature_header or not signature_header.startswith("sha256="):
            return False
        expected = hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
        received = signature_header.split("=", 1)[1].strip()
        return hmac.compare_digest(expected, received)

    def is_allowed_sender(self, sender_phone: str) -> bool:
        raw_allow = os.getenv("WA_ALLOWED_NUMBERS", "").strip()
        if not raw_allow:
            return True
        allowed = {normalize_phone(p) for p in raw_allow.split(",") if normalize_phone(p)}
        return normalize_phone(sender_phone) in allowed

    @staticmethod
    def extract_text_messages(payload: dict[str, Any]) -> list[dict[str, str]]:
        messages: list[dict[str, str]] = []
        for entry in payload.get("entry") or []:
            for change in entry.get("changes") or []:
                value = change.get("value") or {}
                for msg in value.get("messages") or []:
                    if msg.get("type") != "text":
                        continue
                    body = ((msg.get("text") or {}).get("body") or "").strip()
                    sender = str(msg.get("from") or "").strip()
                    if sender and body:
                        messages.append(
                            {
                                "from": sender,
                                "text": body,
                                "message_id": str(msg.get("id") or ""),
                            }
                        )
        return messages

    def handle_incoming_text(
        self,
        session: Session,
        text: str,
        sender: str = "simulator",
        llm_client: Any | None = None,
    ) -> dict[str, Any]:
        """Proses pesan teks WA: perintah /rekap, /excel, /sheet, atau catat transaksi via AI."""
        clean = text.strip()
        cmd = clean.lower().split()[0] if clean else ""

        if cmd in ("/rekap", "/ringkasan"):
            ringkas = hitung_ringkasan(session)
            reply = (
                f"Rekap Jo-E Craft ({ringkas['periodeLabel']}):\n"
                f"• Saldo kas bisnis: {_format_rp(ringkas['saldoKas'])}\n"
                f"• Pemasukan: {_format_rp(ringkas['pemasukan'])} ({ringkas['jumlahPenjualan']} penjualan)\n"
                f"• Pengeluaran bisnis: {_format_rp(ringkas['pengeluaranBisnis'])}\n"
                f"• Dana tercampur: {_format_rp(ringkas['danaTercampur'])}"
            )
            return {"kind": "rekap", "reply_text": reply, "rows": []}

        if cmd in ("/excel", "/laporan"):
            all_tx = list(
                session.scalars(select(Transaksi).order_by(Transaksi.nomor.asc())).all()
            )
            xlsx_bytes = build_excel_bytes(all_tx, session)
            now = datetime.now(get_tz())
            filename = f"Laporan_JoECraft_{now.strftime('%Y%m%d')}.xlsx"
            return {
                "kind": "excel",
                "reply_text": (
                    f"Berikut file Excel rapi ({len(all_tx)} transaksi + sheet Ringkasan). "
                    "Bisa langsung dibuka di Excel atau Google Sheets."
                ),
                "document_bytes": xlsx_bytes,
                "document_filename": filename,
                "rows": [],
            }

        if cmd in ("/sheet", "/sheets"):
            url = self.sheets_service.spreadsheet_url()
            if url:
                reply = f"Tautan Google Sheets Jo-E Craft (sinkron otomatis):\n{url}"
            else:
                reply = (
                    "Google Sheets belum dihubungkan di server lokal. "
                    "Gunakan perintah /excel untuk mengunduh file .xlsx rapi."
                )
            return {"kind": "sheet", "reply_text": reply, "rows": []}

        # Default: parsing pesan transaksi lewat Gemini + validasi deterministik
        try:
            normalized_items = parse_message(clean, client=llm_client)
        except LLMParseError as exc:
            return {
                "kind": "error",
                "reply_text": f"Maaf, pesan belum bisa dicatat: {exc}",
                "rows": [],
            }

        now = datetime.now(get_tz())
        rows = [
            Transaksi(
                tanggal=now.date(),
                jam=now.strftime("%H:%M"),
                sumber="whatsapp",
                **item,
            )
            for item in normalized_items
        ]
        session.add_all(rows)
        set_config_value(session, "diperbarui_tanggal", now.date().isoformat())
        set_config_value(session, "diperbarui_jam", now.strftime("%H:%M"))
        session.commit()
        for r in rows:
            session.refresh(r)

        self.sheets_service.push_transactions(session, rows)

        lines: list[str] = [f"Tersimpan {len(rows)} transaksi:"]
        need_check: list[str] = []
        for idx, r in enumerate(rows, start=1):
            label_jenis = "masuk" if r.jenis == "masuk" else "keluar"
            ket = r.keterangan or r.pesan_asli
            lines.append(
                f"{idx}. #{r.nomor} {ket} — {_format_rp(r.nominal)} ({label_jenis}, {r.kategori}) [{r.status}]"
            )
            if r.status == "perlu_dicek" and r.bacaan_bot:
                need_check.append(f"• #{r.nomor}: {r.bacaan_bot}")

        if need_check:
            lines.append("\nPerlu konfirmasi owner:")
            lines.extend(need_check)

        return {
            "kind": "transaksi",
            "reply_text": "\n".join(lines),
            "rows": [r.to_dict() for r in rows],
            "sender": sender,
        }

    def send_text_reply(self, to_phone: str, body: str) -> bool:
        if not self.is_live_configured():
            return False
        url = f"https://graph.facebook.com/{GRAPH_API_VERSION}/{self.phone_number_id()}/messages"
        headers = {
            "Authorization": f"Bearer {self.access_token()}",
            "Content-Type": "application/json",
        }
        payload = {
            "messaging_product": "whatsapp",
            "to": normalize_phone(to_phone),
            "type": "text",
            "text": {"body": body},
        }
        resp = requests.post(url, headers=headers, json=payload, timeout=15)
        if not resp.ok:
            logger.warning("Gagal kirim balasan WA: %s %s", resp.status_code, resp.text)
            return False
        return True

    def send_excel_reply(
        self, to_phone: str, file_bytes: bytes, filename: str, caption: str
    ) -> bool:
        if not self.is_live_configured():
            return False
        auth_headers = {"Authorization": f"Bearer {self.access_token()}"}
        media_url = f"https://graph.facebook.com/{GRAPH_API_VERSION}/{self.phone_number_id()}/media"
        files = {
            "file": (
                filename,
                file_bytes,
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
        }
        data = {"messaging_product": "whatsapp"}
        upload_resp = requests.post(
            media_url, headers=auth_headers, data=data, files=files, timeout=30
        )
        if not upload_resp.ok:
            logger.warning("Gagal upload media Excel WA: %s %s", upload_resp.status_code, upload_resp.text)
            return False
        media_id = upload_resp.json().get("id")
        if not media_id:
            return False

        msg_url = f"https://graph.facebook.com/{GRAPH_API_VERSION}/{self.phone_number_id()}/messages"
        payload = {
            "messaging_product": "whatsapp",
            "to": normalize_phone(to_phone),
            "type": "document",
            "document": {"id": media_id, "filename": filename, "caption": caption},
        }
        send_resp = requests.post(
            msg_url,
            headers={**auth_headers, "Content-Type": "application/json"},
            json=payload,
            timeout=15,
        )
        return send_resp.ok
