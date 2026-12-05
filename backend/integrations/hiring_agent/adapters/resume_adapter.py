"""
Resume adapter — translates between just-get-me-a-job ResumeArtifact and
Hiring Agent JSONResume format.
"""

from typing import Any, Dict, Optional
from pathlib import Path
import uuid


def artifact_to_resume_text(artifact_path: str) -> Optional[str]:
    """
    Read a resume artifact file (PDF or HTML) and return extracted text.
    For PDF files, uses Hiring Agent's PDFHandler.
    For HTML files, reads the raw HTML content.
    """
    path = Path(artifact_path)
    if not path.exists():
        return None

    suffix = path.suffix.lower()

    if suffix == ".pdf":
        from integrations.hiring_agent.upstream.pdf import PDFHandler
        handler = PDFHandler()
        return handler.extract_text_from_pdf(str(path))

    elif suffix in (".html", ".htm"):
        return path.read_text(encoding="utf-8", errors="replace")

    elif suffix == ".tex":
        return path.read_text(encoding="utf-8", errors="replace")

    else:
        return None


def json_resume_to_dict(json_resume) -> Dict[str, Any]:
    """Convert a Hiring Agent JSONResume object to a plain dict."""
    return json_resume.model_dump() if hasattr(json_resume, "model_dump") else dict(json_resume)


def dict_to_json_resume(data: Dict[str, Any]):
    """Convert a plain dict to a Hiring Agent JSONResume object."""
    from integrations.hiring_agent.upstream.models import JSONResume
    return JSONResume(**data)
