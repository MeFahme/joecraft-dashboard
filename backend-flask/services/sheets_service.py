"""Layanan sinkronisasi Google Sheets 2 arah terkontrol (DB <-> Sheets) untuk Jo-E Craft."""
from __future__ import annotations

import logging
import os
from datetime import datetime
from pathlib import Path
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from config import (
    BACKEND_DIR,
    EDITABLE_COLUMNS,
    ENUMS,
    NULLABLE_ENUMS,
    TRANSACTION_COLUMNS,
    env_bool,
    get_tz,
)
from models import Transaksi, get_config_map, set_config_value
from services.llm_parser import to_int
from services.summary_service import hitung_rekap_bulanan

logger = logging.getLogger(__name__)

SHEET_HEADERS = ["nomor"] + TRANSACTION_COLUMNS
SCOPES = ["https://www.googleapis.com/auth/spreadsheets"]


class GoogleSheetsService:
    def __init__(self, spreadsheet: Any | None = None) -> None:
        self._injected_spreadsheet = spreadsheet

    def _credentials_path(self) -> Path:
        raw = os.getenv("GOOGLE_SHEETS_CREDENTIALS_PATH", "service-account.json").strip()
        p = Path(raw)
        return p if p.is_absolute() else BACKEND_DIR / p

    def _spreadsheet_id(self) -> str:
        return os.getenv("GOOGLE_SHEETS_SPREADSHEET_ID", "").strip()

    def is_enabled(self) -> bool:
        if self._injected_spreadsheet is not None:
            return True
        return env_bool("GOOGLE_SHEETS_ENABLED", False)

    def is_configured(self) -> bool:
        if self._injected_spreadsheet is not None:
            return True
        if not self.is_enabled():
            return False
        return bool(self._spreadsheet_id()) and self._credentials_path().exists()

    def spreadsheet_url(self) -> str | None:
        explicit = os.getenv("GOOGLE_SHEETS_URL", "").strip()
        if explicit:
            return explicit
        sid = self._spreadsheet_id()
        if sid:
            return f"https://docs.google.com/spreadsheets/d/{sid}/edit"
        return None

    def get_status(self, session: Session) -> dict[str, Any]:
        cfg = get_config_map(session)
        return {
            "enabled": self.is_enabled(),
            "configured": self.is_configured(),
            "spreadsheet_url": self.spreadsheet_url(),
            "last_sync": cfg.get("sheets_last_sync"),
        }

    def _open_spreadsheet(self) -> Any:
        if self._injected_spreadsheet is not None:
            return self._injected_spreadsheet
        if not self.is_configured():
            raise RuntimeError(
                "Google Sheets belum dikonfigurasi. Atur GOOGLE_SHEETS_ENABLED=true, "
                "GOOGLE_SHEETS_SPREADSHEET_ID, dan file service account di backend/.env."
            )
        import gspread
        from google.oauth2.service_account import Credentials

        creds = Credentials.from_service_account_file(
            str(self._credentials_path()), scopes=SCOPES
        )
        client = gspread.authorize(creds)
        return client.open_by_key(self._spreadsheet_id())

    def _get_or_create_worksheet(
        self, spreadsheet: Any, title: str, headers: list[str]
    ) -> Any:
        try:
            ws = spreadsheet.worksheet(title)
        except Exception:
            ws = spreadsheet.add_worksheet(title=title, rows=1000, cols=max(len(headers), 10))
            ws.update("A1", [headers])
        return ws

    @staticmethod
    def _tx_to_row(t: Transaksi) -> list[Any]:
        d = t.to_dict()
        return [d["nomor"]] + ["" if d[c] is None else d[c] for c in TRANSACTION_COLUMNS]

    def _mark_synced(self, session: Session) -> str:
        ts = datetime.now(get_tz()).strftime("%Y-%m-%d %H:%M")
        set_config_value(
            session, "sheets_last_sync", ts, "Waktu sinkronisasi terakhir Google Sheets (WITA)"
        )
        return ts

    def _sync_summary_sheet(self, spreadsheet: Any, session: Session) -> None:
        headers = [
            "Bulan",
            "Pemasukan Riil (Rp)",
            "Pengeluaran Bisnis (Rp)",
            "Dana Tercampur (Rp)",
            "Surplus / Defisit (Rp)",
            "Jml Transaksi Sah",
            "Saldo Kas Akhir (Rp)",
        ]
        ws = self._get_or_create_worksheet(spreadsheet, "Ringkasan", headers)
        rekap = hitung_rekap_bulanan(session)
        matrix: list[list[Any]] = [headers]
        for r in rekap:
            matrix.append(
                [
                    r["bulan"],
                    r["pemasukan"],
                    r["pengeluaran_bisnis"],
                    r["dana_tercampur"],
                    r["surplus_defisit"],
                    r["jumlah_transaksi_sah"],
                    r["saldo_kas_akhir"],
                ]
            )
        ws.clear()
        ws.update("A1", matrix)

    def push_all(self, session: Session) -> dict[str, Any]:
        """Tulis ulang sheet Transaksi & Ringkasan dari database lokal ke Google Sheets."""
        spreadsheet = self._open_spreadsheet()
        ws = self._get_or_create_worksheet(spreadsheet, "Transaksi", SHEET_HEADERS)
        tx_rows = list(
            session.scalars(select(Transaksi).order_by(Transaksi.nomor.asc())).all()
        )
        matrix = [SHEET_HEADERS] + [self._tx_to_row(t) for t in tx_rows]
        ws.clear()
        ws.update("A1", matrix)
        self._sync_summary_sheet(spreadsheet, session)
        ts = self._mark_synced(session)
        session.commit()
        return {"pushed": len(tx_rows), "last_sync": ts}

    def push_transactions(self, session: Session, transactions: list[Transaksi]) -> bool:
        """Push inkremental (upsert berdasarkan nomor) tanpa menggagalkan proses utama."""
        if not transactions or not self.is_configured():
            return False
        try:
            spreadsheet = self._open_spreadsheet()
            ws = self._get_or_create_worksheet(spreadsheet, "Transaksi", SHEET_HEADERS)
            all_values = ws.get_all_values()
            if not all_values:
                ws.update("A1", [SHEET_HEADERS])
                all_values = [SHEET_HEADERS]

            row_index_by_nomor: dict[int, int] = {}
            for idx, row in enumerate(all_values[1:], start=2):
                if row and str(row[0]).strip().isdigit():
                    row_index_by_nomor[int(str(row[0]).strip())] = idx

            rows_to_append: list[list[Any]] = []
            for t in transactions:
                serialized = self._tx_to_row(t)
                existing_row = row_index_by_nomor.get(t.nomor)
                if existing_row is not None:
                    ws.update(f"A{existing_row}", [serialized])
                else:
                    rows_to_append.append(serialized)
            if rows_to_append:
                ws.append_rows(rows_to_append, value_input_option="USER_ENTERED")

            self._sync_summary_sheet(spreadsheet, session)
            self._mark_synced(session)
            session.commit()
            return True
        except Exception as exc:
            logger.warning("Gagal auto-push ke Google Sheets: %s", exc)
            return False

    def pull_revisions(self, session: Session) -> dict[str, Any]:
        """Tarik revisi manual owner dari Google Sheets ke DB berdasarkan kunci 'nomor'."""
        spreadsheet = self._open_spreadsheet()
        ws = self._get_or_create_worksheet(spreadsheet, "Transaksi", SHEET_HEADERS)
        records = ws.get_all_records()

        updated = 0
        skipped: list[dict[str, Any]] = []

        for row in records:
            raw_nomor = row.get("nomor")
            nomor = to_int(raw_nomor)
            if nomor is None:
                continue
            tx = session.get(Transaksi, nomor)
            if tx is None:
                skipped.append({"nomor": nomor, "alasan": "Nomor tidak ditemukan di database."})
                continue

            changes: dict[str, Any] = {}
            row_error: str | None = None

            for col in EDITABLE_COLUMNS:
                if col not in row:
                    continue
                raw_val = row.get(col)
                val = raw_val.strip() if isinstance(raw_val, str) else raw_val
                if val == "":
                    val = None

                if col in ENUMS:
                    if val is None:
                        if col not in NULLABLE_ENUMS:
                            row_error = f"Kolom {col} tidak boleh kosong."
                            break
                    elif val not in ENUMS[col]:
                        row_error = f"Nilai {col}='{val}' tidak valid."
                        break
                elif col == "nominal":
                    val = to_int(val)

                if getattr(tx, col) != val:
                    changes[col] = val

            if row_error:
                skipped.append({"nomor": nomor, "alasan": row_error})
                continue

            if changes:
                for col, val in changes.items():
                    setattr(tx, col, val)
                # Jaga konsistensi: transaksi masuk tidak punya uang_dari & dipakai_untuk
                if tx.jenis == "masuk":
                    tx.uang_dari = None
                    tx.dipakai_untuk = None
                updated += 1

        ts = self._mark_synced(session)
        session.commit()
        return {"updated": updated, "skipped": skipped, "last_sync": ts}
