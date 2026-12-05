"""
just get me a job — data root resolution.

Mirrors Career-Ops path-resolver.mjs: resolves the user's data directory
(cv.md, config/, reports/, output/) with the same precedence and the same
refusal of plugin-install-copy paths.

Precedence:
  1. CAREER_OPS_ROOT, then CAREER_OPS_DATA_DIR
  2. the `.career-ops-data` marker in the checkout
  3. ~/career-ops-data when the checkout is a Claude Code plugin install copy
  4. the checkout itself

A value from step 1 or 2 that lands inside a plugin install copy raises
UnsafeDataRootError instead of being returned.
"""

import os
import stat
from pathlib import Path


class UnsafeDataRootError(Exception):
    """Raised when an explicit data root resolves inside a plugin install copy."""

    def __init__(self, root: str, source: str):
        self.root = root
        self.source = source
        super().__init__(
            f"{source} points inside a Claude Code plugin install ({root}), which Claude Code "
            f"replaces on every plugin update. Set it to a folder outside ~/.claude/plugins, "
            f"or remove it to use ~/career-ops-data."
        )


# Directories under Claude Code's plugins root that hold a plugin's files.
PLUGIN_COPY_SUBDIRS = ["cache", "marketplaces", "synced"]


def claude_plugins_roots(env=None) -> list[str]:
    """Claude Code's plugins roots — mirrors path-resolver.mjs's claudePluginsRoots()."""
    env = env or os.environ
    roots = []
    cache_dir = env.get("CLAUDE_CODE_PLUGIN_CACHE_DIR", "").strip()
    if cache_dir:
        roots.append(os.path.abspath(cache_dir))
    config_dir = env.get("CLAUDE_CONFIG_DIR", "").strip()
    config_dir = config_dir or os.path.join(os.path.expanduser("~"), ".claude")
    roots.append(os.path.join(config_dir, "plugins"))
    return roots


def real_spelling(p: str) -> str | None:
    """Resolve symlinks; walk up to nearest existing ancestor if path is missing."""
    try:
        return os.path.realpath(p)
    except OSError:
        pass
    current = os.path.abspath(p)
    missing = []
    while True:
        parent = os.path.dirname(current)
        if parent == current:
            return None
        missing.insert(0, os.path.basename(current))
        current = parent
        try:
            return os.path.join(os.path.realpath(current), *missing)
        except OSError:
            continue


def spellings(p: str, host_platform: str) -> list[str]:
    out = [os.path.abspath(p)]
    real = real_spelling(p)
    if real:
        out.append(real)
    if host_platform == "win32":
        out = [s.lower() for s in out]
    return out


def is_within(child: str, parent: str) -> bool:
    rel = os.path.relpath(child, parent)
    return rel != "" and rel != ".." and not rel.startswith(".." + os.sep) and not os.path.isabs(rel)


def is_plugin_install_copy(dir_path: str, env=None, host_platform=None) -> bool:
    """True when dir_path is inside a Claude Code plugin install copy."""
    env = env or os.environ
    host_platform = host_platform or os.name  # 'posix' or 'nt'
    candidates = spellings(dir_path, host_platform)
    plugin_roots = claude_plugins_roots(env)
    for root in plugin_roots:
        for sub in PLUGIN_COPY_SUBDIRS:
            parents = spellings(os.path.join(root, sub), host_platform)
            if any(
                any(is_within(c, p) for p in parents) for c in candidates
            ):
                return True
    return False


def plugin_default_data_root() -> str:
    """Where a plugin install keeps user files when no env/marker says where."""
    return os.path.join(os.path.expanduser("~"), "career-ops-data")


def explicit_root(root: str, source: str, env=None, host_platform=None) -> str:
    """Validate an explicit root is not inside a plugin install copy."""
    if is_plugin_install_copy(root, env, host_platform):
        raise UnsafeDataRootError(root, source)
    return root


def resolve_data_root(
    core_root: str,
    read_marker: callable = None,
    env=None,
    host_platform: str = None,
) -> str:
    """
    Resolve the career-ops data root, matching Career-Ops path-resolver.mjs exactly.

    Args:
        core_root: Absolute path to the checkout (__dirname equivalent).
        read_marker: Callable(path) -> str | None, reads the marker file.
        env: Environment dict (defaults to os.environ).
        host_platform: OS platform string (defaults to os.name).

    Returns:
        Absolute path to the data root.

    Raises:
        UnsafeDataRootError: When env/marker names a folder inside a plugin copy.
    """
    env = env or os.environ
    host_platform = host_platform or os.name

    # Step 1: CAREER_OPS_ROOT wins over CAREER_OPS_DATA_DIR
    env_name = "CAREER_OPS_ROOT" if env.get("CAREER_OPS_ROOT", "").strip() else "CAREER_OPS_DATA_DIR"
    from_env = env.get("CAREER_OPS_ROOT", "").strip() or env.get("CAREER_OPS_DATA_DIR", "").strip()
    if from_env:
        return explicit_root(
            os.path.abspath(os.path.join(core_root, from_env)),
            env_name, env, host_platform,
        )

    # Step 2: .career-ops-data marker
    if read_marker is None:
        def read_marker(p):
            try:
                with open(p, "r", encoding="utf-8") as f:
                    return f.read()
            except OSError:
                return None

    marker = read_marker(os.path.join(core_root, ".career-ops-data"))
    if marker:
        content = marker.strip()
        if content:
            return explicit_root(
                os.path.abspath(os.path.join(core_root, content)),
                "The .career-ops-data marker", env, host_platform,
            )

    # Step 3: Plugin install copy -> ~/career-ops-data
    if is_plugin_install_copy(core_root, env, host_platform):
        return plugin_default_data_root()

    # Step 4: the checkout itself
    return core_root


def data_folder_missing_message(root: str) -> str:
    return (
        f"Career-Ops data folder not found at {root}. "
        f"Set CAREER_OPS_ROOT or CAREER_OPS_DATA_DIR, or run node onboard-write.mjs"
    )
