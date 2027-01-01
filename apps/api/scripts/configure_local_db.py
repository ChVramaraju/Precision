"""Secure local masked prompt helper for configuring Precision-dev DATABASE_URL.

Never accepts passwords via CLI arguments or prints/logs passwords or full DSNs.
Run interactively in your own terminal after rotating the Precision-dev password
in Supabase Dashboard:

    cd apps/api
    uv run python scripts/configure_local_db.py
"""

from __future__ import annotations

import getpass
import shutil
import subprocess
import sys
from pathlib import Path
from urllib.parse import quote

DEFAULT_HOST = "aws-0-ap-south-1.pooler.supabase.com"
DEFAULT_PORT = 5432
DEFAULT_DB = "postgres"
DEFAULT_USER = "postgres.naqkcmraefhpnbkubual"
DEFAULT_RUNTIME_USER = "precision_app.naqkcmraefhpnbkubual"


def _upsert_env_key(env_path: Path, key: str, value: str) -> None:
    lines = env_path.read_text(encoding="utf-8").splitlines() if env_path.exists() else []
    replaced = False
    updated: list[str] = []
    prefix = f"{key}="
    for line in lines:
        if line.lstrip().startswith(prefix):
            updated.append(f"{key}={value}")
            replaced = True
        else:
            updated.append(line)
    if not replaced:
        updated.append(f"{key}={value}")
    env_path.write_text("\n".join(updated) + "\n", encoding="utf-8")


def _verify_git_ignored(repo_root: Path, rel_path: str) -> bool:
    git_exe = shutil.which("git")
    if not git_exe:
        return False
    result = subprocess.run(  # noqa: S603
        [git_exe, "-C", str(repo_root), "check-ignore", "-q", rel_path],
        check=False,
    )
    return result.returncode == 0


def main() -> int:
    api_dir = Path(__file__).resolve().parents[1]
    repo_root = api_dir.parents[1]
    env_path = api_dir / ".env"

    if not _verify_git_ignored(repo_root, "apps/api/.env"):
        print("ERROR: apps/api/.env is NOT git-ignored. Aborting for safety.", file=sys.stderr)
        return 1

    print("Precision-dev local DATABASE_URL setup (masked input; never logged or echoed).")
    print(f"Target pooler: {DEFAULT_HOST}:{DEFAULT_PORT}/{DEFAULT_DB}")
    mode = input("Configure [1] postgres migration role or [2] precision_app runtime role [1]: ")
    user = DEFAULT_RUNTIME_USER if mode.strip() == "2" else DEFAULT_USER
    env_key = "MIGRATION_DATABASE_URL" if mode.strip() == "2" else "DATABASE_URL"
    if mode.strip() == "2":
        env_key = "DATABASE_URL"

    password = getpass.getpass(f"Enter rotated password for {user} (input hidden): ")
    if not password or not password.strip():
        print("ERROR: Password cannot be empty. Nothing was written.", file=sys.stderr)
        return 1

    encoded = quote(password, safe="")
    dsn = (
        f"postgresql+asyncpg://{user}:{encoded}"
        f"@{DEFAULT_HOST}:{DEFAULT_PORT}/{DEFAULT_DB}?ssl=require"
    )
    _upsert_env_key(env_path, env_key, dsn)
    print(f"SUCCESS: {env_key} written to git-ignored apps/api/.env (value hidden).")
    print("Restart FastAPI and verify GET /health/ready returns HTTP 200.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
