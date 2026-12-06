"""Uji sinkronisasi Google Sheets 2 arah (push otomatis + pull revisi manual owner)."""
from __future__ import annotations

from datetime import date
from pathlib import Path

from sqlalchemy.orm import Session

from app import create_app
from models import Transaksi
from services.sheets_service import GoogleSheetsService


class FakeWorksheet:
    def __init__(self, title: str) -> None:
        self.title = title
        self.rows: list[list] = []

    def clear(self) -> None:
        self.rows = []

    def update(self, cell_range: str, values: list[list]) -> None:
        if cell_range == "A1":
            self.rows = [list(r) for r in values]
            return
        row_num = int(cell_range[1:])
        while len(self.rows) < row_num:
            self.rows.append([])
        self.rows[row_num - 1] = list(values[0])

    def append_rows(self, values: list[list], value_input_option: str = "USER_ENTERED") -> None:
        for r in values:
            self.rows.append(list(r))

    def get_all_values(self) -> list[list]:
        return [[str(v) if v is not None else "" for v in r] for r in self.rows]

    def get_all_records(self) -> list[dict]:
        if len(self.rows) < 2:
            return []
        headers = self.rows[0]
        return [dict(zip(headers, r)) for r in self.rows[1:]]


class FakeSpreadsheet:
    def __init__(self) -> None:
        self.sheets: dict[str, FakeWorksheet] = {}

    def worksheet(self, title: str) -> FakeWorksheet:
        if title not in self.sheets:
            raise KeyError(title)
        return self.sheets[title]

    def add_worksheet(self, title: str, rows: int = 1000, cols: int = 20) -> FakeWorksheet:
        ws = FakeWorksheet(title)
        self.sheets[title] = ws
        return ws


def test_sheets_graceful_fallback_when_unconfigured(auth_client):
    res = auth_client.get("/api/sheets/status")
    assert res.status_code == 200
    assert res.get_json()["configured"] is False
    assert auth_client.post("/api/sheets/pull").status_code == 400


def test_sheets_push_and_pull_manual_owner_revisions(tmp_path: Path):
    fake_ss = FakeSpreadsheet()
    svc = GoogleSheetsService(spreadsheet=fake_ss)
    flask_app = create_app(
        database_url=f"sqlite:///{(tmp_path / 'sheets.db').as_posix()}",
        testing=True,
        sheets_service=svc,
    )
    engine = flask_app.config["DB_ENGINE"]

    with Session(engine) as db:
        db.add(
            Transaksi(
                tanggal=date(2026, 11, 5),
                jam="09:00",
                pesan_asli="bayar 50",
                keterangan="Bayar 50",
                kategori="Lainnya",
                jenis="keluar",
                nominal=50,
                uang_dari="kas_usaha",
                dipakai_untuk="usaha",
                status="perlu_dicek",
                bacaan_bot="Nominal tidak jelas",
            )
        )
        db.commit()

    c = flask_app.test_client()
    assert c.post("/api/auth/login", json={"email": "owner@joecraft.id", "password": "joecraft123"}).status_code == 200

    # Push ke Sheets
    push_res = c.post("/api/sheets/push")
    assert push_res.status_code == 200
    assert push_res.get_json()["pushed"] == 1
    assert "Transaksi" in fake_ss.sheets
    assert "Ringkasan" in fake_ss.sheets

    # Simulasikan owner merevisi baris nomor 1 langsung di Google Sheets
    ws = fake_ss.sheets["Transaksi"]
    headers = ws.rows[0]
    ws.rows[1][headers.index("keterangan")] = "Beli benang sulam (revisi owner)"
    ws.rows[1][headers.index("kategori")] = "Bahan baku"
    ws.rows[1][headers.index("nominal")] = 150000
    ws.rows[1][headers.index("status")] = "tercatat"
    ws.rows[1][headers.index("bacaan_bot")] = ""

    # Pull revisi dari Sheets ke DB
    pull_res = c.post("/api/sheets/pull")
    assert pull_res.status_code == 200
    body = pull_res.get_json()
    assert body["updated"] == 1
    assert body["skipped"] == []

    # Cek DB sudah terupdate
    rows = c.get("/api/transaksi").get_json()["rows"]
    assert rows[0]["keterangan"] == "Beli benang sulam (revisi owner)"
    assert rows[0]["nominal"] == 150_000
    assert rows[0]["status"] == "tercatat"
    flask_app.config["DB_ENGINE"].dispose()
