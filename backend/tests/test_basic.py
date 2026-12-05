"""Basic backend tests — verify FastAPI app and subsystems are importable."""

from fastapi.testclient import TestClient
from app.main import app


def test_health():
    client = TestClient(app)
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["app"] == "just get me a job"


def test_root():
    client = TestClient(app)
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["app"] == "just get me a job"


def test_discovery_health():
    client = TestClient(app)
    response = client.get("/api/discovery/health")
    assert response.status_code == 200
    data = response.json()
    assert data["subsystem"] == "discovery"
    assert data["source"] == "career-ops (MIT)"


def test_matching_health():
    client = TestClient(app)
    response = client.get("/api/matching/health")
    assert response.status_code == 200
    data = response.json()
    assert data["subsystem"] == "matching"


def test_resume_health():
    client = TestClient(app)
    response = client.get("/api/resume/health")
    assert response.status_code == 200
    data = response.json()
    assert data["subsystem"] == "resume"
