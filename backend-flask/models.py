"""Model SQLAlchemy untuk Jo-E Craft (SQLite / MySQL / PostgreSQL)."""
from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Any

from sqlalchemy import BigInteger, Date, DateTime, Integer, String, Text, UniqueConstraint, select
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column
from werkzeug.security import check_password_hash, generate_password_hash

from config import DEFAULT_SALDO_AWAL, TRANSACTION_COLUMNS


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class Transaksi(Base):
    __tablename__ = "transaksi"

    nomor: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    tanggal: Mapped[date] = mapped_column(Date, index=True)
    jam: Mapped[str] = mapped_column(String(5))
    pesan_asli: Mapped[str] = mapped_column(Text)
    keterangan: Mapped[str | None] = mapped_column(String(255))
    kategori: Mapped[str] = mapped_column(String(50), index=True)
    jenis: Mapped[str] = mapped_column(String(10))
    nominal: Mapped[int | None] = mapped_column(BigInteger)
    uang_dari: Mapped[str | None] = mapped_column(String(20))
    dipakai_untuk: Mapped[str | None] = mapped_column(String(20))
    metode_bayar: Mapped[str | None] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(20), default="tercatat", index=True)
    bacaan_bot: Mapped[str | None] = mapped_column(Text)
    sumber: Mapped[str] = mapped_column(String(20), default="web")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now
    )

    def to_dict(self) -> dict[str, Any]:
        data: dict[str, Any] = {col: getattr(self, col) for col in TRANSACTION_COLUMNS}
        data["tanggal"] = self.tanggal.isoformat()
        data["nomor"] = self.nomor
        data["sumber"] = self.sumber
        return data


class Konfigurasi(Base):
    __tablename__ = "konfigurasi"

    parameter: Mapped[str] = mapped_column(String(50), primary_key=True)
    nilai: Mapped[str] = mapped_column(Text)
    keterangan: Mapped[str | None] = mapped_column(String(255))


class RiwayatBahanBaku(Base):
    __tablename__ = "riwayat_bahan_baku"
    __table_args__ = (UniqueConstraint("bulan", "nama_bahan", name="uq_bulan_bahan"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    bulan: Mapped[str] = mapped_column(String(7), index=True)
    nama_bahan: Mapped[str] = mapped_column(String(100))
    satuan: Mapped[str] = mapped_column(String(30))
    harga_satuan: Mapped[int] = mapped_column(BigInteger)
    jumlah_kebutuhan: Mapped[int] = mapped_column(Integer)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    nama: Mapped[str] = mapped_column(String(100))
    role: Mapped[str] = mapped_column(String(20), default="owner")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    def set_password(self, raw_password: str) -> None:
        self.password_hash = generate_password_hash(raw_password)

    def verify_password(self, raw_password: str) -> bool:
        return check_password_hash(self.password_hash, raw_password)

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "email": self.email,
            "nama": self.nama,
            "role": self.role,
        }


def get_config_map(session: Session) -> dict[str, str]:
    rows = session.scalars(select(Konfigurasi)).all()
    return {r.parameter: r.nilai for r in rows}


def set_config_value(
    session: Session, parameter: str, nilai: str, keterangan: str | None = None
) -> None:
    existing = session.get(Konfigurasi, parameter)
    if existing is None:
        session.add(Konfigurasi(parameter=parameter, nilai=str(nilai), keterangan=keterangan))
    else:
        existing.nilai = str(nilai)
        if keterangan is not None:
            existing.keterangan = keterangan


def ensure_default_config(session: Session) -> None:
    if session.get(Konfigurasi, "saldo_awal") is None:
        session.add(
            Konfigurasi(
                parameter="saldo_awal",
                nilai=str(DEFAULT_SALDO_AWAL),
                keterangan="Saldo kas awal usaha (Rp)",
            )
        )


def ensure_default_user(
    session: Session, email: str, password: str, nama: str = "Owner Jo-E Craft"
) -> User:
    existing = session.scalar(select(User).where(User.email == email))
    if existing is not None:
        return existing
    user = User(email=email, nama=nama, role="owner")
    user.set_password(password)
    session.add(user)
    return user
