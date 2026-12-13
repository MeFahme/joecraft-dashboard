"""Pytest fixtures bersama untuk pengujian backend Jo-E Craft."""
from __future__ import annotations

import sys
from pathlib import Path

import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app import create_app  # noqa: E402


@pytest.fixture()
def app(tmp_path: Path):
    db_file = tmp_path / "test_joecraft.db"
    flask_app = create_app(database_url=f"sqlite:///{db_file.as_posix()}", testing=True)
    yield flask_app
    flask_app.config["DB_ENGINE"].dispose()


@pytest.fixture()
def client(app):
    return app.test_client()


@pytest.fixture()
def auth_client(client):
    res = client.post(
        "/api/auth/login",
        json={"email": "owner@joecraft.id", "password": "joecraft123"},
    )
    assert res.status_code == 200
    return client
