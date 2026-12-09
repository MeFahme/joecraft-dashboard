"""Backend Unified Flask API untuk Jo-E Craft (Tim A26-CS103)."""
from __future__ import annotations

import os
from datetime import date, datetime
from functools import wraps
from typing import Any, Callable

from flask import Flask, Response, jsonify, request, session as flask_session
from flask_cors import CORS
from sqlalchemy import create_engine, or_, select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from config import (
    EDITABLE_COLUMNS,
    ENUMS,
    MAX_MESSAGE_CHARS,
    NULLABLE_ENUMS,
    default_database_url,
    env_bool,
    get_tz,
)
from models import (
    Base,
    Transaksi,
    User,
    ensure_default_config,
    ensure_default_user,
    set_config_value,
)
from services.export_service import build_csv_text, build_excel_bytes
from services.forecast_service import compute_forecast
from services.llm_parser import LLMParseError, parse_message, to_int
from services.sheets_service import GoogleSheetsService
from services.summary_service import get_available_months, hitung_ringkasan
from services.whatsapp_service import WhatsAppService


def _apply_transaksi_filters(query, args):
    dari = (args.get("dari") or "").strip()
    sampai = (args.get("sampai") or "").strip()
    kategori = (args.get("kategori") or "").strip()
    uang_dari = (args.get("uang_dari") or "").strip()
    dipakai_untuk = (args.get("dipakai_untuk") or "").strip()
    status = (args.get("status") or "").strip()
    search_q = (args.get("q") or "").strip()

    if dari:
        try:
            query = query.where(Transaksi.tanggal >= date.fromisoformat(dari))
        except ValueError:
            pass
    if sampai:
        try:
            query = query.where(Transaksi.tanggal <= date.fromisoformat(sampai))
        except ValueError:
            pass
    if kategori and kategori != "semua":
        query = query.where(Transaksi.kategori == kategori)
    if uang_dari and uang_dari != "semua":
        query = query.where(Transaksi.uang_dari == uang_dari)
    if dipakai_untuk and dipakai_untuk != "semua":
        query = query.where(Transaksi.dipakai_untuk == dipakai_untuk)
    if status and status != "semua" and status in ENUMS["status"]:
        query = query.where(Transaksi.status == status)
    if search_q:
        like = f"%{search_q}%"
        query = query.where(
            or_(
                Transaksi.pesan_asli.ilike(like),
                Transaksi.keterangan.ilike(like),
                Transaksi.kategori.ilike(like),
                Transaksi.bacaan_bot.ilike(like),
            )
        )
    return query


def create_app(
    database_url: str | None = None,
    testing: bool = False,
    llm_client: Any | None = None,
    sheets_service: GoogleSheetsService | None = None,
) -> Flask:
    app = Flask(__name__)
    app.config["TESTING"] = testing
    app.secret_key = os.getenv("FLASK_SECRET_KEY", "joecraft-dev-secret-key")
    app.config["SESSION_COOKIE_HTTPONLY"] = True
    app.config["SESSION_COOKIE_SAMESITE"] = "Lax"

    origins_raw = os.getenv(
        "FRONTEND_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    )
    origins = [o.strip() for o in origins_raw.split(",") if o.strip()]
    CORS(app, resources={r"/api/*": {"origins": origins}}, supports_credentials=True)

    db_url = database_url or default_database_url()
    connect_args = {"check_same_thread": False} if db_url.startswith("sqlite") else {}
    engine: Engine = create_engine(db_url, pool_pre_ping=True, connect_args=connect_args)
    app.config["DB_ENGINE"] = engine

    sheets = sheets_service or GoogleSheetsService()
    wa = WhatsAppService(sheets_service=sheets)
    app.extensions["sheets_service"] = sheets
    app.extensions["whatsapp_service"] = wa

    Base.metadata.create_all(engine)

    default_email = os.getenv("DEFAULT_OWNER_EMAIL", "owner@joecraft.id").strip().lower()
    default_password = os.getenv("DEFAULT_OWNER_PASSWORD", "joecraft123")
    default_name = os.getenv("DEFAULT_OWNER_NAME", "Owner Jo-E Craft")
    with Session(engine) as db:
        ensure_default_config(db)
        ensure_default_user(db, default_email, default_password, default_name)
        db.commit()

    def login_required(fn: Callable[..., Any]) -> Callable[..., Any]:
        @wraps(fn)
        def wrapper(*args: Any, **kwargs: Any) -> Any:
            if not flask_session.get("user_id"):
                return jsonify(error="Silakan masuk terlebih dahulu."), 401
            return fn(*args, **kwargs)

        return wrapper

    # ---------- Health ----------
    @app.get("/api/health")
    def health():
        return jsonify(ok=True, service="joecraft-backend")

    # ---------- Auth ----------
    @app.post("/api/auth/login")
    def auth_login():
        payload = request.get_json(silent=True) or {}
        email = str(payload.get("email") or "").strip().lower()
        password = str(payload.get("password") or "")
        remember = bool(payload.get("remember", False))
        if not email or not password:
            return jsonify(error="Isi email dan kata sandi terlebih dahulu."), 400

        with Session(engine) as db:
            user = db.scalar(select(User).where(User.email == email))
            if user is None or not user.verify_password(password):
                return jsonify(error="Email atau kata sandi salah."), 401
            flask_session.permanent = remember
            flask_session["user_id"] = user.id
            flask_session["user_email"] = user.email
            flask_session["user_role"] = user.role
            return jsonify(user=user.to_dict())

    @app.post("/api/auth/logout")
    def auth_logout():
        flask_session.clear()
        return jsonify(ok=True)

    @app.get("/api/auth/me")
    def auth_me():
        user_id = flask_session.get("user_id")
        if not user_id:
            return jsonify(user=None), 401
        with Session(engine) as db:
            user = db.get(User, user_id)
            if user is None:
                flask_session.clear()
                return jsonify(user=None), 401
            return jsonify(user=user.to_dict())

    # ---------- Parsing Pesan AI ----------
    @app.post("/api/proses")
    @login_required
    def proses():
        pesan = str((request.get_json(silent=True) or {}).get("pesan") or "").strip()
        if not pesan:
            return jsonify(error="Pesan masih kosong."), 400
        if len(pesan) > MAX_MESSAGE_CHARS:
            return jsonify(error=f"Pesan terlalu panjang (maks {MAX_MESSAGE_CHARS} karakter)."), 400

        try:
            normalized_items = parse_message(pesan, client=llm_client)
        except LLMParseError as exc:
            return jsonify(error=str(exc)), exc.status_code

        now = datetime.now(get_tz())
        with Session(engine, expire_on_commit=False) as db:
            rows = [
                Transaksi(
                    tanggal=now.date(),
                    jam=now.strftime("%H:%M"),
                    sumber="web",
                    **item,
                )
                for item in normalized_items
            ]
            db.add_all(rows)
            set_config_value(db, "diperbarui_tanggal", now.date().isoformat())
            set_config_value(db, "diperbarui_jam", now.strftime("%H:%M"))
            db.commit()
            sheets.push_transactions(db, rows)
            return jsonify(rows=[r.to_dict() for r in rows])

    # ---------- Ringkasan & Bulan Dashboard ----------
    @app.get("/api/months")
    @login_required
    def months():
        with Session(engine) as db:
            return jsonify(months=get_available_months(db))

    @app.get("/api/summary")
    @login_required
    def summary():
        bulan = (request.args.get("bulan") or "").strip() or None
        with Session(engine) as db:
            return jsonify(hitung_ringkasan(db, bulan=bulan))

    # ---------- CRUD Transaksi ----------
    @app.post("/api/transaksi/batch")
    @login_required
    def simpan_batch_transaksi():
        """Simpan hasil parsing terstruktur dari ai-service (dipakai oleh wa-bot OpenWA)."""
        payload = request.get_json(silent=True) or {}
        items = payload.get("transaksi") or []
        sumber = str(payload.get("sumber") or "whatsapp").strip()[:20]
        if not isinstance(items, list) or not items:
            return jsonify(error="Daftar transaksi kosong."), 400
        if len(items) > 20:
            return jsonify(error="Maksimal 20 transaksi per batch."), 400

        now = datetime.now(get_tz())
        rows: list[Transaksi] = []
        for raw in items:
            if not isinstance(raw, dict):
                continue
            pesan_asli = str(raw.get("pesan_asli") or "").strip()
            if not pesan_asli:
                continue
            jenis = raw.get("jenis") if raw.get("jenis") in ENUMS["jenis"] else "keluar"
            kategori = raw.get("kategori") if raw.get("kategori") in ENUMS["kategori"] else "Lainnya"
            status = raw.get("status") if raw.get("status") in ENUMS["status"] else "perlu_dicek"
            metode = raw.get("metode_bayar") if raw.get("metode_bayar") in ENUMS["metode_bayar"] else None
            if jenis == "masuk":
                uang_dari = None
                dipakai_untuk = None
            else:
                uang_dari = raw.get("uang_dari") if raw.get("uang_dari") in ENUMS["uang_dari"] else "kas_usaha"
                dipakai_untuk = raw.get("dipakai_untuk") if raw.get("dipakai_untuk") in ENUMS["dipakai_untuk"] else "usaha"
            rows.append(
                Transaksi(
                    tanggal=now.date(),
                    jam=now.strftime("%H:%M"),
                    pesan_asli=pesan_asli,
                    keterangan=(str(raw.get("keterangan")).strip()[:255] if raw.get("keterangan") else None),
                    kategori=kategori,
                    jenis=jenis,
                    nominal=to_int(raw.get("nominal")),
                    uang_dari=uang_dari,
                    dipakai_untuk=dipakai_untuk,
                    metode_bayar=metode,
                    status=status,
                    bacaan_bot=(str(raw.get("bacaan_bot")).strip() if raw.get("bacaan_bot") else None),
                    sumber=sumber,
                )
            )

        if not rows:
            return jsonify(error="Tidak ada transaksi valid untuk disimpan."), 422

        with Session(engine, expire_on_commit=False) as db:
            db.add_all(rows)
            set_config_value(db, "diperbarui_tanggal", now.date().isoformat())
            set_config_value(db, "diperbarui_jam", now.strftime("%H:%M"))
            db.commit()
            sheets.push_transactions(db, rows)
            return jsonify(rows=[r.to_dict() for r in rows]), 201

    @app.get("/api/transaksi")
    @login_required
    def daftar_transaksi():
        q = select(Transaksi).order_by(
            Transaksi.tanggal.desc(), Transaksi.jam.desc(), Transaksi.nomor.desc()
        )
        q = _apply_transaksi_filters(q, request.args)
        limit_raw = request.args.get("limit")
        offset_raw = request.args.get("offset")
        if offset_raw and offset_raw.isdigit():
            q = q.offset(int(offset_raw))
        if limit_raw and limit_raw.isdigit():
            q = q.limit(min(int(limit_raw), 2000))
        with Session(engine) as db:
            rows = [r.to_dict() for r in db.scalars(q).all()]
            return jsonify(rows=rows, enums=ENUMS)

    @app.patch("/api/transaksi/<int:nomor>")
    @login_required
    def ubah_transaksi(nomor: int):
        data = request.get_json(silent=True) or {}
        with Session(engine) as db:
            tx = db.get(Transaksi, nomor)
            if tx is None:
                return jsonify(error="Data tidak ditemukan."), 404
            for k, v in data.items():
                if k not in EDITABLE_COLUMNS:
                    continue
                if k in ENUMS:
                    if v in (None, ""):
                        if k not in NULLABLE_ENUMS:
                            return jsonify(error=f"Kolom {k} tidak boleh kosong."), 400
                        v = None
                    elif v not in ENUMS[k]:
                        return jsonify(error=f"Nilai {k} tidak valid."), 400
                elif k == "nominal":
                    v = to_int(v)
                setattr(tx, k, v if v != "" else None)
            if tx.jenis == "masuk":
                tx.uang_dari = None
                tx.dipakai_untuk = None
            now = datetime.now(get_tz())
            set_config_value(db, "diperbarui_tanggal", now.date().isoformat())
            set_config_value(db, "diperbarui_jam", now.strftime("%H:%M"))
            db.commit()
            db.refresh(tx)
            sheets.push_transactions(db, [tx])
            return jsonify(row=tx.to_dict())

    @app.delete("/api/transaksi/<int:nomor>")
    @login_required
    def hapus_transaksi(nomor: int):
        with Session(engine) as db:
            tx = db.get(Transaksi, nomor)
            if tx is None:
                return jsonify(error="Data tidak ditemukan."), 404
            db.delete(tx)
            db.commit()
        return jsonify(ok=True)

    # ---------- Estimasi / Forecast ----------
    @app.get("/api/forecast")
    @login_required
    def forecast():
        with Session(engine) as db:
            return jsonify(forecast=compute_forecast(db))

    # ---------- Export Excel (.xlsx) & CSV ----------
    @app.get("/api/export.xlsx")
    @login_required
    def export_excel():
        q = select(Transaksi).order_by(Transaksi.tanggal.asc(), Transaksi.nomor.asc())
        q = _apply_transaksi_filters(q, request.args)
        with Session(engine) as db:
            rows = list(db.scalars(q).all())
            content = build_excel_bytes(rows, db)
        now = datetime.now(get_tz())
        filename = f"Laporan_JoECraft_{now.strftime('%Y%m%d')}.xlsx"
        return Response(
            content,
            mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename={filename}"},
        )

    @app.get("/api/export.csv")
    @login_required
    def export_csv():
        q = select(Transaksi).order_by(Transaksi.tanggal.asc(), Transaksi.nomor.asc())
        q = _apply_transaksi_filters(q, request.args)
        with Session(engine) as db:
            rows = list(db.scalars(q).all())
            csv_body = build_csv_text(rows)
        return Response(
            csv_body,
            mimetype="text/csv; charset=utf-8",
            headers={"Content-Disposition": "attachment; filename=transaksi-jo-e-craft.csv"},
        )

    # ---------- Google Sheets 2-Way Sync ----------
    @app.get("/api/sheets/status")
    @login_required
    def sheets_status():
        with Session(engine) as db:
            return jsonify(sheets.get_status(db))

    @app.post("/api/sheets/push")
    @login_required
    def sheets_push():
        if not sheets.is_configured():
            return jsonify(error="Google Sheets belum dikonfigurasi di backend/.env."), 400
        try:
            with Session(engine) as db:
                result = sheets.push_all(db)
            return jsonify(ok=True, **result)
        except Exception as exc:
            return jsonify(error=f"Gagal mendorong data ke Google Sheets: {exc}"), 502

    @app.post("/api/sheets/pull")
    @login_required
    def sheets_pull():
        if not sheets.is_configured():
            return jsonify(error="Google Sheets belum dikonfigurasi di backend/.env."), 400
        try:
            with Session(engine) as db:
                result = sheets.pull_revisions(db)
            return jsonify(ok=True, **result)
        except Exception as exc:
            return jsonify(error=f"Gagal menarik revisi dari Google Sheets: {exc}"), 502

    # ---------- Meta WhatsApp Cloud API Webhook & Simulator ----------
    @app.get("/api/webhook/whatsapp")
    def whatsapp_verify():
        ok, body = wa.verify_webhook_challenge(
            request.args.get("hub.mode"),
            request.args.get("hub.verify_token"),
            request.args.get("hub.challenge"),
        )
        if not ok:
            return Response(body, status=403, mimetype="text/plain")
        return Response(body, status=200, mimetype="text/plain")

    @app.post("/api/webhook/whatsapp")
    def whatsapp_webhook():
        raw_body = request.get_data()
        if not wa.verify_signature(raw_body, request.headers.get("X-Hub-Signature-256")):
            return jsonify(error="Signature webhook tidak valid."), 403

        payload = request.get_json(silent=True) or {}
        incoming = wa.extract_text_messages(payload)
        processed: list[dict[str, Any]] = []

        with Session(engine) as db:
            for msg in incoming:
                sender = msg["from"]
                if not wa.is_allowed_sender(sender):
                    processed.append({"from": sender, "status": "blocked"})
                    continue
                res = wa.handle_incoming_text(
                    db, msg["text"], sender=sender, llm_client=llm_client
                )
                if res["kind"] == "excel":
                    wa.send_excel_reply(
                        sender,
                        res["document_bytes"],
                        res["document_filename"],
                        res["reply_text"],
                    )
                else:
                    wa.send_text_reply(sender, res["reply_text"])
                processed.append(
                    {
                        "from": sender,
                        "kind": res["kind"],
                        "reply_text": res["reply_text"],
                        "rows_count": len(res.get("rows") or []),
                    }
                )

        return jsonify(ok=True, processed=processed)

    @app.post("/api/webhook/whatsapp/simulate")
    @login_required
    def whatsapp_simulate():
        if not env_bool("WA_SIMULATOR_ENABLED", True) and not testing:
            return jsonify(error="Simulator WhatsApp dinonaktifkan."), 403
        payload = request.get_json(silent=True) or {}
        pesan = str(payload.get("pesan") or "").strip()
        if not pesan:
            return jsonify(error="Pesan simulasi masih kosong."), 400
        with Session(engine) as db:
            res = wa.handle_incoming_text(
                db, pesan, sender="simulator-lokal", llm_client=llm_client
            )
        return jsonify(
            kind=res["kind"],
            reply_text=res["reply_text"],
            rows=res.get("rows", []),
            has_excel=bool(res.get("document_bytes")),
            excel_filename=res.get("document_filename"),
        )

    app.extensions["login_required"] = login_required
    return app


app = create_app()


if __name__ == "__main__":
    port = int(os.getenv("PORT", "8000"))
    debug = env_bool("FLASK_DEBUG", True)
    app.run(host="127.0.0.1", port=port, debug=debug)
