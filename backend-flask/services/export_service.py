"""Generator ekspor file Excel (.xlsx) rapi dan CSV UTF-8 BOM untuk Jo-E Craft."""
from __future__ import annotations

import csv
import io
from typing import Iterable

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from sqlalchemy.orm import Session

from config import TRANSACTION_COLUMNS
from models import Transaksi
from services.summary_service import hitung_rekap_bulanan

EXCEL_HEADERS = [
    ("nomor", "Nomor"),
    ("tanggal", "Tanggal"),
    ("jam", "Jam"),
    ("pesan_asli", "Pesan Asli"),
    ("keterangan", "Keterangan"),
    ("kategori", "Kategori"),
    ("jenis", "Jenis"),
    ("nominal", "Nominal (Rp)"),
    ("uang_dari", "Uang Dari"),
    ("dipakai_untuk", "Dipakai Untuk"),
    ("metode_bayar", "Metode Bayar"),
    ("status", "Status"),
    ("bacaan_bot", "Bacaan Bot"),
]


def build_csv_text(rows: Iterable[Transaksi]) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["nomor"] + TRANSACTION_COLUMNS)
    for t in rows:
        d = t.to_dict()
        writer.writerow([d["nomor"]] + ["" if d[c] is None else d[c] for c in TRANSACTION_COLUMNS])
    return "\ufeff" + buf.getvalue()


def _auto_fit_columns(ws, max_width: int = 44) -> None:
    for col_idx, col_cells in enumerate(ws.columns, start=1):
        lengths = [len(str(c.value or "")) for c in col_cells]
        best = min(max(max(lengths, default=8) + 4, 10), max_width)
        ws.column_dimensions[get_column_letter(col_idx)].width = best


def build_excel_bytes(rows: list[Transaksi], session: Session) -> bytes:
    """Bangun workbook Excel rapi dengan 2 sheet: Transaksi & Ringkasan."""
    wb = Workbook()

    header_fill = PatternFill("solid", fgColor="0F6B5C")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    body_font = Font(name="Calibri", size=10, color="17302B")
    bold_font = Font(name="Calibri", size=10, bold=True, color="17302B")
    warn_fill = PatternFill("solid", fgColor="FEF3C7")
    cancel_fill = PatternFill("solid", fgColor="F3F4F6")
    cancel_font = Font(name="Calibri", size=10, color="6B7280", strike=True)
    thin_side = Side(style="thin", color="D5DEDB")
    cell_border = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)

    # ===== Sheet 1: Transaksi =====
    ws_tx = wb.active
    ws_tx.title = "Transaksi"
    ws_tx.freeze_panes = "A2"

    for col_idx, (_, title) in enumerate(EXCEL_HEADERS, start=1):
        cell = ws_tx.cell(row=1, column=col_idx, value=title)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", vertical="center")
        cell.border = cell_border
    ws_tx.row_dimensions[1].height = 24

    for row_idx, t in enumerate(rows, start=2):
        d = t.to_dict()
        is_warn = d["status"] == "perlu_dicek"
        is_cancel = d["status"] == "dibatalkan"
        for col_idx, (key, _) in enumerate(EXCEL_HEADERS, start=1):
            val = d.get(key)
            cell = ws_tx.cell(row=row_idx, column=col_idx, value=val)
            cell.border = cell_border
            cell.font = cancel_font if is_cancel else body_font
            if is_warn:
                cell.fill = warn_fill
            elif is_cancel:
                cell.fill = cancel_fill
            if key == "nominal" and val is not None:
                cell.number_format = "#,##0"
                cell.alignment = Alignment(horizontal="right", vertical="center")
            elif key in ("nomor", "tanggal", "jam", "jenis", "status"):
                cell.alignment = Alignment(horizontal="center", vertical="center")
            else:
                cell.alignment = Alignment(vertical="center", wrap_text=(key in ("pesan_asli", "bacaan_bot")))

    ws_tx.auto_filter.ref = f"A1:{get_column_letter(len(EXCEL_HEADERS))}{max(len(rows) + 1, 1)}"
    _auto_fit_columns(ws_tx)

    # ===== Sheet 2: Ringkasan =====
    ws_sum = wb.create_sheet("Ringkasan")
    ws_sum.cell(row=1, column=1, value="Rekap Arus Kas Bulanan Jo-E Craft (Status: tercatat)").font = Font(
        name="Calibri", size=13, bold=True, color="0F6B5C"
    )
    sum_headers = [
        "Bulan",
        "Pemasukan Riil (Rp)",
        "Pengeluaran Bisnis (Rp)",
        "Dana Tercampur (Rp)",
        "Surplus / Defisit (Rp)",
        "Jml Transaksi Sah",
        "Saldo Kas Akhir (Rp)",
    ]
    for col_idx, title in enumerate(sum_headers, start=1):
        cell = ws_sum.cell(row=3, column=col_idx, value=title)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", vertical="center")
        cell.border = cell_border
    ws_sum.row_dimensions[3].height = 24
    ws_sum.freeze_panes = "A4"

    rekap = hitung_rekap_bulanan(session)
    tot_in = tot_out = tot_mix = tot_surplus = tot_cnt = 0
    last_saldo = 0
    for idx, r in enumerate(rekap, start=4):
        vals = [
            r["bulan"],
            r["pemasukan"],
            r["pengeluaran_bisnis"],
            r["dana_tercampur"],
            r["surplus_defisit"],
            r["jumlah_transaksi_sah"],
            r["saldo_kas_akhir"],
        ]
        tot_in += r["pemasukan"]
        tot_out += r["pengeluaran_bisnis"]
        tot_mix += r["dana_tercampur"]
        tot_surplus += r["surplus_defisit"]
        tot_cnt += r["jumlah_transaksi_sah"]
        last_saldo = r["saldo_kas_akhir"]
        for col_idx, v in enumerate(vals, start=1):
            c = ws_sum.cell(row=idx, column=col_idx, value=v)
            c.font = body_font
            c.border = cell_border
            if col_idx >= 2 and col_idx != 6:
                c.number_format = "#,##0"
                c.alignment = Alignment(horizontal="right", vertical="center")
            else:
                c.alignment = Alignment(horizontal="center", vertical="center")

    if rekap:
        total_row = 4 + len(rekap)
        totals = ["Total", tot_in, tot_out, tot_mix, tot_surplus, tot_cnt, last_saldo]
        total_fill = PatternFill("solid", fgColor="E4ECE9")
        for col_idx, v in enumerate(totals, start=1):
            c = ws_sum.cell(row=total_row, column=col_idx, value=v)
            c.font = bold_font
            c.fill = total_fill
            c.border = cell_border
            if col_idx >= 2 and col_idx != 6:
                c.number_format = "#,##0"
                c.alignment = Alignment(horizontal="right", vertical="center")
            else:
                c.alignment = Alignment(horizontal="center", vertical="center")

    _auto_fit_columns(ws_sum, max_width=28)

    output = io.BytesIO()
    wb.save(output)
    return output.getvalue()
