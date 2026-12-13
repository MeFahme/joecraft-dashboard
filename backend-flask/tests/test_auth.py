"""Uji autentikasi sesi Flask (/api/auth/*)."""
from __future__ import annotations


def test_auth_me_requires_login(client):
    res = client.get("/api/auth/me")
    assert res.status_code == 401
    assert res.get_json()["user"] is None


def test_login_invalid_credentials(client):
    res = client.post(
        "/api/auth/login",
        json={"email": "owner@joecraft.id", "password": "salah"},
    )
    assert res.status_code == 401
    assert "salah" in res.get_json()["error"].lower()


def test_login_me_and_logout_flow(client):
    login = client.post(
        "/api/auth/login",
        json={"email": "owner@joecraft.id", "password": "joecraft123", "remember": True},
    )
    assert login.status_code == 200
    assert login.get_json()["user"]["email"] == "owner@joecraft.id"

    me = client.get("/api/auth/me")
    assert me.status_code == 200
    assert me.get_json()["user"]["role"] == "owner"

    logout = client.post("/api/auth/logout")
    assert logout.status_code == 200

    after = client.get("/api/auth/me")
    assert after.status_code == 401
