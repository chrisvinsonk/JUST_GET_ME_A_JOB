"""
just get me a job — page format settings for PDF rendering.

Mirrors Career-Ops lib/page-formats.mjs and core/page-format.mjs.
"""

PAGE_FORMATS = {"a4", "letter"}
DEFAULT_PAGE_FORMAT = "letter"
PAGE_WIDTHS = {"a4": "210mm", "letter": "8.5in"}

SETTINGS = {"a4", "letter", "auto"}


def normalize_page_format(value) -> str | None:
    """Validate a page format value. Returns None if invalid."""
    if value in SETTINGS:
        return value
    return None
