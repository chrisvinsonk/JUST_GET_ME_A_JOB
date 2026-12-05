"""
just get me a job — profile path resolution.

Mirrors Career-Ops core/profile-path.mjs: where the web finds the user's
config/profile.yml.

CAREER_OPS_PROFILE names the profile file directly. Unlike core's
getProfilePath(rootDir), where an explicit rootDir beats the env, this
signature's first argument is the data root and the env DOES win unless
explicit_root=True.
"""

import os
from pathlib import Path


DEFAULT_PROFILE_REF = "config/profile.yml"


def get_profile_path(root: str, explicit_root: bool = False, env=None) -> str:
    """
    Absolute path to the profile file.

    Args:
        root: Absolute data root.
        explicit_root: If True, bypass CAREER_OPS_PROFILE override.
        env: Environment dict (defaults to os.environ).

    Returns:
        Absolute path to the profile file.
    """
    env = env or os.environ
    if explicit_root:
        return os.path.join(root, "config", "profile.yml")

    override = env.get("CAREER_OPS_PROFILE", "").strip()
    if override:
        return os.path.join(root, override)
    return os.path.join(root, "config", "profile.yml")


def core_profile_env(root: str, env=None) -> dict:
    """
    Preserve the selected profile when a core child runs from the checkout.
    """
    env = env or os.environ.copy()
    override = env.get("CAREER_OPS_PROFILE", "").strip()
    if override:
        env["CAREER_OPS_PROFILE"] = get_profile_path(root, env=env)
    return env


def profile_ref(root: str, env=None) -> str:
    """
    The profile as a prompt names it: config/profile.yml unless CAREER_OPS_PROFILE
    is set, then the resolved absolute path.
    """
    env = env or os.environ
    override = env.get("CAREER_OPS_PROFILE", "").strip()
    return override if override else DEFAULT_PROFILE_REF


def profile_note(ref: str) -> str:
    """
    One line for prompts that send the agent into mode files. Empty when ref
    is the default.
    """
    if ref == DEFAULT_PROFILE_REF:
        return ""
    return (
        f"Profile location: the profile for this install is {ref}, not {DEFAULT_PROFILE_REF}. "
        f"Wherever this prompt or a file you read names {DEFAULT_PROFILE_REF}, read {ref} instead.\n\n"
    )
