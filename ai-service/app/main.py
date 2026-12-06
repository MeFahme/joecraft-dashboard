"""Entry point FastAPI Jo-E Craft Gen AI Service dengan hardening keamanan lengkap."""
from __future__ import annotations

import logging
import uuid
from typing import Any

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.classifier import TransactionClassifier
from app.config import MAX_REQUEST_BODY_BYTES, Settings, load_settings
from app.generative import GenerativeService
from app.preprocessing import preprocess_chat
from app.schemas import (
    InsightRequest,
    InsightResponse,
    ParseChatRequest,
    ParseChatResponse,
    ParsedTransaction,
)
from app.security import SlidingWindowRateLimiter, verify_api_key

logger = logging.getLogger("joecraft.ai_service")


def _format_rp(val: int | None) -> str:
    if val is None:
        return "Rp0"
    return "Rp" + f"{int(val):,}".replace(",", ".")


def create_app(
    settings: Settings | None = None,
    classifier: TransactionClassifier | None = None,
    gemini_client: Any | None = None,
    rate_limiter: SlidingWindowRateLimiter | None = None,
) -> FastAPI:
    cfg = settings or load_settings()
    limiter = rate_limiter or SlidingWindowRateLimiter(window_seconds=60)
    generative = GenerativeService(cfg, client=gemini_client)

    # Nonaktifkan Swagger / OpenAPI saat ENV=production untuk memperkecil attack surface
    docs_url = None if cfg.is_production else "/docs"
    redoc_url = None if cfg.is_production else "/redoc"
    openapi_url = None if cfg.is_production else "/openapi.json"

    app = FastAPI(
        title="Jo-E Craft Gen AI Service",
        version="1.0.0",
        docs_url=docs_url,
        redoc_url=redoc_url,
        openapi_url=openapi_url,
    )

    # CORS strict allowlist (tanpa wildcard *)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(cfg.allowed_origins),
        allow_credentials=False,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type", "X-API-Key"],
    )

    # Muat model terverifikasi SHA-256 (jika sudah dilatih)
    loaded_classifier: TransactionClassifier | None = classifier
    if loaded_classifier is None:
        try:
            loaded_classifier = TransactionClassifier.load_verified()
        except FileNotFoundError:
            logger.warning("Model belum dilatih. Jalankan `python training/train.py`.")
            loaded_classifier = None

    app.state.settings = cfg
    app.state.classifier = loaded_classifier
    app.state.generative = generative
    app.state.rate_limiter = limiter

    # Middleware: batas ukuran payload 32 KB + security headers + request_id
    @app.middleware("http")
    async def security_headers_and_size_guard(request: Request, call_next):
        req_id = f"req_{uuid.uuid4().hex[:8]}"
        request.state.request_id = req_id

        content_len = request.headers.get("content-length")
        if content_len and content_len.isdigit() and int(content_len) > MAX_REQUEST_BODY_BYTES:
            return JSONResponse(
                status_code=413,
                content={"detail": "Ukuran payload terlalu besar (maksimal 32 KB).", "request_id": req_id},
            )

        body = await request.body()
        if len(body) > MAX_REQUEST_BODY_BYTES:
            return JSONResponse(
                status_code=413,
                content={"detail": "Ukuran payload terlalu besar (maksimal 32 KB).", "request_id": req_id},
            )

        response = await call_next(request)
        response.headers["X-Request-ID"] = req_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Cache-Control"] = "no-store"
        response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
        return response

    # Global exception handler: jangan pernah bocorkan stack trace ke client
    @app.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception):
        req_id = getattr(request.state, "request_id", "unknown")
        logger.exception("Unhandled error [%s]", req_id)
        return JSONResponse(
            status_code=500,
            content={"detail": "Terjadi kesalahan internal pada layanan AI.", "request_id": req_id},
        )

    def _client_id(request: Request) -> str:
        return request.client.host if request.client else "unknown"

    def require_api_key(x_api_key: str | None = Header(default=None, alias="X-API-Key")) -> None:
        verify_api_key(x_api_key, cfg.api_key)

    @app.get("/health")
    def health(request: Request):
        limiter.check("health", _client_id(request), 60)
        clf: TransactionClassifier | None = app.state.classifier
        return {
            "status": "ok",
            "model_loaded": clf is not None,
            "model_version": clf.model_version if clf else None,
        }

    @app.post(
        "/ai/parse-chat",
        response_model=ParseChatResponse,
        dependencies=[Depends(require_api_key)],
    )
    def parse_chat(payload: ParseChatRequest, request: Request):
        limiter.check("parse_chat", _client_id(request), cfg.rate_limit_parse_per_min)
        clf: TransactionClassifier | None = app.state.classifier
        if clf is None:
            raise HTTPException(
                status_code=503,
                detail="Model klasifikasi belum tersedia. Jalankan training terlebih dahulu.",
            )

        lines = preprocess_chat(payload.pesan)
        if not lines:
            raise HTTPException(status_code=422, detail="Pesan tidak mengandung teks transaksi.")

        parsed_rows: list[ParsedTransaction] = []
        tercatat_summary: list[str] = []
        klarifikasi_list: list[str] = []

        for line in lines:
            pred = clf.predict_line(line, confidence_threshold=cfg.confidence_threshold)
            alasan = pred.pop("alasan_cek", [])
            bacaan_bot: str | None = None
            if pred["status"] == "perlu_dicek":
                bacaan_bot = generative.generate_clarification(pred["pesan_asli"], alasan)
                klarifikasi_list.append(bacaan_bot)
            elif pred["status"] == "tercatat":
                tercatat_summary.append(
                    f"{pred['keterangan']} ({_format_rp(pred['nominal'])})"
                )

            parsed_rows.append(ParsedTransaction(**pred, bacaan_bot=bacaan_bot))

        parts: list[str] = []
        if tercatat_summary:
            parts.append(f"{len(tercatat_summary)} transaksi tercatat: " + "; ".join(tercatat_summary) + ".")
        if klarifikasi_list:
            parts.append("Perlu konfirmasi: " + " ".join(klarifikasi_list))
        if not parts:
            parts.append("Catatan pembatalan telah ditandai sebagai dibatalkan.")

        return ParseChatResponse(
            request_id=request.state.request_id,
            model_version=clf.model_version,
            transaksi=parsed_rows,
            balasan_wa=" ".join(parts),
        )

    @app.post(
        "/ai/insight",
        response_model=InsightResponse,
        dependencies=[Depends(require_api_key)],
    )
    def financial_insight(payload: InsightRequest, request: Request):
        limiter.check("insight", _client_id(request), cfg.rate_limit_insight_per_min)
        result = generative.generate_financial_insight(payload)
        return InsightResponse(
            request_id=request.state.request_id,
            periode=payload.periode,
            **result,
        )

    return app


app = create_app()
