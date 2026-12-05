"""
just get me a job — monolithic backend (Python + FastAPI)

Integrates discovery, intelligent matching, and resume generation subsystems
via thin Python adapters.
"""

import os
from dotenv import load_dotenv

load_dotenv()

# Project root: parent of the backend/ directory
_PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))


class Settings:
    # Application
    APP_NAME: str = "just get me a job"
    APP_VERSION: str = "0.1.0"
    DEBUG: bool = os.getenv("DEBUG", "false").lower() == "true"

    # Server
    HOST: str = os.getenv("HOST", "0.0.0.0")
    PORT: int = int(os.getenv("PORT", "8000"))

    # Database
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL", "sqlite:///./data/jobwork.db"
    )

    # Redis / Celery
    REDIS_URL: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    CELERY_BROKER_URL: str = os.getenv("CELERY_BROKER_URL", "redis://localhost:6379/1")
    CELERY_RESULT_BACKEND: str = os.getenv("CELERY_RESULT_BACKEND", "redis://localhost:6379/2")

    # Artifact storage (local configurable directory)
    ARTIFACT_DIR: str = os.getenv("ARTIFACT_DIR", os.path.join(_PROJECT_ROOT, "data", "artifacts"))

    # Subsystems directory
    SUBSYSTEMS_DIR: str = os.getenv(
        "SUBSYSTEMS_DIR",
        os.path.join(_PROJECT_ROOT, "subsystems"),
    )

    # Node.js binary for running subsystems
    NODE_BIN: str = os.getenv("NODE_BIN", "node")

    # OpenCode / AI connector config
    OPENCODE_CONFIG_PATH: str = os.getenv(
        "OPENCODE_CONFIG_PATH", os.path.join(_PROJECT_ROOT, "opencode.json")
    )

    # Security — SECRET_KEY must be set explicitly; no insecure dev placeholder.
    SECRET_KEY: str = os.getenv("SECRET_KEY")

    # Daily application target (configurable, default 50 but editable)
    DEFAULT_DAILY_TARGET: int = int(os.getenv("DEFAULT_DAILY_TARGET", "50"))

    # Follow-up default: 5 calendar days
    FOLLOWUP_DEFAULT_DAYS: int = int(os.getenv("FOLLOWUP_DEFAULT_DAYS", "5"))

    # SearXNG search integration
    SEARXNG_URL: str = os.getenv("SEARXNG_URL", "http://127.0.0.1:8888")
    SEARXNG_ENABLED: bool = os.getenv("SEARXNG_ENABLED", "true").lower() == "true"
    SEARXNG_MAX_PAGES: int = int(os.getenv("SEARXNG_MAX_PAGES", "3"))
    SEARXNG_MAX_QUERIES: int = int(os.getenv("SEARXNG_MAX_QUERIES", "6"))
    SEARXNG_TIME_RANGE: str = os.getenv("SEARXNG_TIME_RANGE", "week")

    # ── Career-Ops config module (replicated end-to-end) ──────────────

    # Data root resolution (CAREER_OPS_ROOT, CAREER_OPS_DATA_DIR, marker, ~/career-ops-data, checkout)
    DATA_ROOT: str = os.getenv("CAREER_OPS_ROOT", "") or os.getenv("CAREER_OPS_DATA_DIR", "")

    # Code root resolution (CAREER_OPS_CODE_ROOT or backend/..)
    CODE_ROOT: str = os.getenv("CAREER_OPS_CODE_ROOT", "")

    # Profile path override (CAREER_OPS_PROFILE)
    CAREER_OPS_PROFILE: str = os.getenv("CAREER_OPS_PROFILE", "")

    # Config directory (relative to data root)
    CONFIG_DIR: str = os.getenv("CONFIG_DIR", "config")

    # Config file paths (resolved at runtime against DATA_ROOT)
    PROFILE_FILE: str = os.path.join(_PROJECT_ROOT, "config", "profile.yml")
    APPEARANCE_FILE: str = os.path.join(_PROJECT_ROOT, "config", "ui-appearance.json")


settings = Settings()

# Fail fast if SECRET_KEY was not provided — never fall back to an insecure dev
# placeholder in production or local runs.
if not settings.SECRET_KEY:
    raise RuntimeError(
        "SECRET_KEY environment variable must be set (no insecure default is provided). "
        "Export a strong secret, e.g.  export SECRET_KEY=$(python -c 'import secrets; print(secrets.token_hex(32))')"
    )

# Resolve relative DATABASE_URL against project root
if settings.DATABASE_URL and settings.DATABASE_URL.startswith("sqlite:///"):
    db_path = settings.DATABASE_URL.replace("sqlite:///", "", 1)
    if not os.path.isabs(db_path):
        db_path = os.path.normpath(os.path.join(_PROJECT_ROOT, db_path))
        settings.DATABASE_URL = f"sqlite:///{db_path}"
