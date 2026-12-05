"""
just get me a job — safe write utilities.

Mirrors Career-Ops safe-write.ts: every user-layer write goes through
atomic_write with an optional backup, so a kill mid-write can never truncate
the real file.

- atomic: write a unique temp file in the same dir, then os.rename (atomic on POSIX)
- backup: snapshot prior contents to {file}.bak-{ts} before overwriting
"""

import os
import uuid
from datetime import datetime


def atomic_write(file: str, content: str) -> None:
    """
    Atomically write content to `file`.

    Writes a dot-prefixed temp file in the destination's own directory, then
    renames it over the target. The temp file is cleaned up on failure.
    """
    directory = os.path.dirname(file)
    if directory:
        os.makedirs(directory, exist_ok=True)

    basename = os.path.basename(file)
    tmp = os.path.join(
        directory,
        f".{basename}.{os.getpid()}.{int(datetime.now().timestamp())}.{uuid.uuid4().hex}.tmp",
    )
    try:
        with open(tmp, "w", encoding="utf-8") as f:
            f.write(content)
        os.rename(tmp, file)
    except Exception:
        # Clean up the temp file if rename failed
        try:
            if os.path.exists(tmp):
                os.unlink(tmp)
        except OSError:
            pass
        raise


def backup(file: str) -> str | None:
    """
    Snapshot the file to a timestamped .bak before a write.

    Returns the backup path, or None if the file doesn't exist or is empty.
    Raises if the backup itself cannot be created (a failed backup must stop
    the replacement).
    """
    try:
        with open(file, "rb") as f:
            cur = f.read()
    except FileNotFoundError:
        return None
    if not cur.strip():
        return None
    ts = datetime.now().isoformat().replace(":", "-").replace(".", "-")
    bak = f"{file}.bak-{ts}"
    with open(bak, "wb") as f:
        f.write(cur)
    return bak


def atomic_write_with_backup(file: str, content: str) -> str | None:
    """Atomic write that first backs up any existing content. Returns the backup path."""
    bak = backup(file)
    atomic_write(file, content)
    return bak
