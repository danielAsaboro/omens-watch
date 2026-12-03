"""Hourly cron: check the Omens forward-log head and notify on ALERT or a new head."""
import json
import os
import subprocess
from pathlib import Path

try:
    from kiro_crew.cron_script import Skip, Done  # noqa: F401
except ImportError:
    class Skip(Exception):
        pass

    class Done(Exception):
        pass


def _first_line(text):
    for line in (text or "").splitlines():
        if line.strip():
            return line.strip()
    return "unknown error"


def run(ctx):
    root = Path(__file__).resolve().parent.parent
    env = dict(os.environ)
    env.setdefault("OMENS_WATCH_DATA", str(root / "data"))
    try:
        proc = subprocess.run(
            ["node", "scripts/check-head.mjs", "--json"],
            cwd=str(root), env=env, capture_output=True, text=True, timeout=90,
        )
    except Exception as exc:  # timeout, node missing
        ctx.notify("Omens Watch: check failed: " + (str(exc) or type(exc).__name__))
        return

    stdout = proc.stdout or ""
    data = None
    try:
        data = json.loads(stdout)
    except ValueError:
        pass
    if isinstance(data, dict) and data.get("line"):
        line = str(data["line"])
    else:
        lines = [l.strip() for l in stdout.splitlines() if l.strip()]
        line = lines[-1] if lines else ""
    new_head = bool(data.get("newHead")) if isinstance(data, dict) else "new head" in stdout

    if proc.returncode == 2:
        ctx.notify("Omens Watch: " + line)
    elif proc.returncode == 0:
        if new_head:
            ctx.notify("Omens Watch: " + line)
        else:
            raise Skip()
    else:
        ctx.notify("Omens Watch: check failed: " + _first_line(proc.stderr))
