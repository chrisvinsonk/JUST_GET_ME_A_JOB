"""
just get me a job — code root resolution.

Mirrors Career-Ops core/code-root.mjs: resolves the directory holding the
engine's root scripts (doctor, scan-ats-full, verify-portals, tracker, …).

Scripts live in the **engine checkout** — never in the data root. Under the
split layout (CAREER_OPS_ROOT pointing at a data-only directory), the data
root must NOT be consulted here.

CAREER_OPS_CODE_ROOT selects the checkout explicitly. The fallback assumes
the process cwd is <checkout>/backend, so the parent is the checkout.
"""

import os
from pathlib import Path


def resolve_code_root(cwd: str | None = None, env=None) -> str:
    """
    Resolve the directory holding the engine's root *.py scripts.

    Args:
        cwd: Process working directory (expected: <checkout>/backend).
        env: Environment dict (defaults to os.environ).

    Returns:
        Absolute path to the engine checkout.
    """
    env = env or os.environ
    cwd = cwd or os.getcwd()

    explicit = (env.get("CAREER_OPS_CODE_ROOT") or "").strip()
    if explicit:
        return os.path.abspath(os.path.join(cwd, explicit))

    return os.path.abspath(os.path.join(cwd, ".."))


def resolve_root_script(code_root: str, name_no_ext: str) -> str:
    """
    Absolute path to one engine root script.

    The .py is assembled from the bare name so the literal never appears as a
    direct subprocess argument that a bundler might statically trace.
    """
    return os.path.join(code_root, f"{name_no_ext}.py")
