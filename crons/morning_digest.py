"""Daily cron: write the Omens digest and notify its markdown."""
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
            ["node", "scripts/digest.mjs"],
            cwd=str(root), env=env, capture_output=True, text=True, timeout=120,
        )
    except Exception as exc:
        ctx.notify("Omens Watch: digest failed: " + (str(exc) or type(exc).__name__))
        return
    if proc.returncode == 0:
        ctx.notify(proc.stdout)
    else:
        ctx.notify("Omens Watch: digest failed: " + _first_line(proc.stderr))
