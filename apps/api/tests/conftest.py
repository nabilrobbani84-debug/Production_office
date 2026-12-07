from __future__ import annotations

import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Point tests to an isolated temporary SQLite database and storage folder
_tmp_dir = Path(tempfile.mkdtemp(prefix="vaipo_test_"))
os.environ["DATABASE_URL"] = f"sqlite:///{(_tmp_dir / 'test_vaipo.db').as_posix()}"
os.environ["STORAGE_ROOT"] = str(_tmp_dir / "storage")
os.environ["MUSE_PROVIDER"] = "mock"
os.environ["TTS_PROVIDER"] = "mock"
os.environ["WHISPER_PROVIDER"] = "mock"
os.environ["PIPELINE_EXECUTOR"] = "local"
os.environ["DISTRIBUTION_UPLOADER_MODE"] = "simulation"
os.environ["N8N_WEBHOOK_SECRET"] = "test-webhook-secret-123"
os.environ["SEED_ADMIN_USERNAME"] = "admin"
os.environ["SEED_ADMIN_PASSWORD"] = "test-operator-pass"

from app.core.config import get_settings  # noqa: E402

get_settings.cache_clear()

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client() -> TestClient:
    with TestClient(app) as tc:
        yield tc


@pytest.fixture(scope="session")
def auth_headers(client: TestClient) -> dict[str, str]:
    resp = client.post(
        "/api/v1/auth/login",
        json={"username": "admin", "password": "test-operator-pass"},
    )
    assert resp.status_code == 200, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
