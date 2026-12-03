import importlib.util
import json
import subprocess
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parent.parent


def load(name):
    spec = importlib.util.spec_from_file_location(name, ROOT / "crons" / f"{name}.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class Ctx:
    def __init__(self):
        self.notes = []

    def notify(self, text):
        self.notes.append(text)


def proc(code, out="", err=""):
    return subprocess.CompletedProcess([], code, out, err)


class ForwardHeadCheck(unittest.TestCase):
    def setUp(self):
        self.mod = load("forward_head_check")
        self.ctx = Ctx()

    def go(self, p):
        with mock.patch.object(self.mod.subprocess, "run", return_value=p):
            self.mod.run(self.ctx)

    def test_ok_new_head(self):
        out = json.dumps({"verdict": "OK", "line": "OK: head 1h old", "newHead": True})
        self.go(proc(0, out))
        self.assertEqual(self.ctx.notes, ["Omens Watch: OK: head 1h old"])

    def test_ok_no_new_head(self):
        out = json.dumps({"verdict": "OK", "line": "OK: head 1h old", "newHead": False})
        with self.assertRaises(self.mod.Skip):
            self.go(proc(0, out))
        self.assertEqual(self.ctx.notes, [])

    def test_alert(self):
        out = json.dumps({"verdict": "ALERT", "line": "ALERT: head 25h old", "newHead": False})
        self.go(proc(2, out))
        self.assertEqual(self.ctx.notes, ["Omens Watch: ALERT: head 25h old"])

    def test_failure(self):
        self.go(proc(1, "", "error: boom\nstack"))
        self.assertEqual(self.ctx.notes, ["Omens Watch: check failed: error: boom"])


class MorningDigest(unittest.TestCase):
    def setUp(self):
        self.mod = load("morning_digest")
        self.ctx = Ctx()

    def go(self, p):
        with mock.patch.object(self.mod.subprocess, "run", return_value=p):
            self.mod.run(self.ctx)

    def test_ok(self):
        self.go(proc(0, "# Digest\nbody"))
        self.assertEqual(self.ctx.notes, ["# Digest\nbody"])

    def test_failure(self):
        self.go(proc(3, "", "bad note\nmore"))
        self.assertEqual(self.ctx.notes, ["Omens Watch: digest failed: bad note"])


if __name__ == "__main__":
    unittest.main()
