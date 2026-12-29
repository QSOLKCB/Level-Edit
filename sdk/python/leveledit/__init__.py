"""Offline Level-Edit client. Python 3.10+, standard library only. Apache-2.0."""
from __future__ import annotations

import json
import os
from pathlib import Path
import re
import shutil
import subprocess
from typing import Any, Iterable

version = "1.0.0"
_CLI = Path(__file__).resolve().parents[3] / "cli" / "level-edit.cjs"
Document = dict[str, Any]


class LevelEditError(Exception):
    """An engine rejection. The full issue list and report are preserved."""

    def __init__(self, reply: Document):
        self.reply = reply
        self.issues = reply["issues"]
        self.code = self.issues[0]["code"]
        super().__init__(self.issues[0]["message"])


class TransportError(RuntimeError):
    """The local engine could not run or returned an invalid response."""


def _unwrap(reply: Document) -> Any:
    if not reply["ok"]:
        raise LevelEditError(reply)
    return reply["result"]


def _encode(value: Any) -> bytes:
    return json.dumps(value, ensure_ascii=False, allow_nan=False,
                      separators=(",", ":")).encode("utf-8")


def _snapshot(value: Any) -> Any:
    return json.loads(_encode(value))


def _check_reply(reply, query) -> bool:
    if not isinstance(reply, dict) or reply.get("api") != version:
        return False
    code = reply.get("exit")
    if type(code) is not int or code not in (0, 1, 2, 3) or reply.get("ok") is not (code == 0):
        return False
    if not {"op", "id"} <= reply.keys():
        return False
    # The CLI cannot echo header fields if it rejects bytes before parsing.
    if code != 2:
        if not isinstance(query, dict) or reply["op"] != query.get("op") or reply["id"] != query.get("id"):
            return False
    if code == 0:
        digest = reply.get("receipt")
        return ("result" in reply and isinstance(digest, str)
                and re.fullmatch("[a-f0-9]{64}", digest) is not None)
    issues = reply.get("issues")
    return isinstance(issues, list) and bool(issues) and all(
        isinstance(i, dict) and isinstance(i.get("code"), str) and isinstance(i.get("message"), str)
        for i in issues)


class Client:
    """Use the bundled CLI. Each batch runs in one process with one deadline."""

    def __init__(self, *, runtime: str | os.PathLike | None = None, timeout: float = 120):
        if timeout <= 0:
            raise ValueError("timeout must be positive")
        self.runtime = runtime or shutil.which("bun") or shutil.which("node")
        self.timeout = timeout

    def _exchange(self, queries: list, mode: str) -> list[Document]:
        if not queries:
            return []
        if not self.runtime:
            raise TransportError("Install Bun or pass Client(runtime=...) with a local JS runtime.")
        payload = b"\n".join(_encode(item) for item in queries)
        try:
            proc = subprocess.run([self.runtime, _CLI, mode, "--compact"], input=payload,
                                  capture_output=True, timeout=self.timeout, check=False)
        except (OSError, subprocess.TimeoutExpired) as exc:
            raise TransportError(f"Could not run Level-Edit: {exc}") from exc
        try:
            rows = [json.loads(line) for line in proc.stdout.removesuffix(b"\n").split(b"\n")]
        except (ValueError, UnicodeError) as exc:
            raise TransportError(f"Invalid CLI output (exit {proc.returncode}).") from exc
        if (len(rows) != len(queries)
                or not all(_check_reply(r, q) for r, q in zip(rows, queries))
                or max(r["exit"] for r in rows) != proc.returncode):
            raise TransportError("Unexpected API version, response, ordering or process exit.")
        return rows

    def factory(self, job: Document, *, workers: int | None = None, limit: int | None = None,
                checkpoint: str | os.PathLike | None = None,
                resume: str | os.PathLike | None = None, benchmark: bool = False) -> Document:
        """Run an offline job. The CLI defaults to one worker for runs and two for benchmarks."""
        if not self.runtime:
            raise TransportError("Install Bun or specify a local runtime.")
        args = [self.runtime, _CLI, "factory", "benchmark" if benchmark else "run", "-"]
        for flag, value in (("--workers", workers), ("--limit", limit),
                            ("--checkpoint", checkpoint), ("--resume", resume)):
            if value is not None:
                args.extend([flag, str(value)])
        payload = _encode(job)
        try:
            proc = subprocess.run(args, input=payload, capture_output=True, timeout=self.timeout)
            output = json.loads(proc.stdout)
        except (OSError, subprocess.TimeoutExpired, ValueError) as exc:
            raise TransportError(f"Factory invocation failed: {exc}") from exc
        if _check_reply(output, {}) and not output["ok"]:
            raise LevelEditError(output)
        if not (isinstance(output, dict) and isinstance(output.get("result"), dict)
                and output["result"].get("format") == "le-results/1"
                and isinstance(output.get("stats"), dict) and proc.returncode in (0, 1, 2)):
            raise TransportError("Unexpected Factory response.")
        return output

    def run(self, request: Document) -> Document:
        """Round-trip a complete versioned request, including any caller ID."""
        return self._exchange([request], "request")[0]

    def batch(self, requests: Iterable[Document]) -> list[Document]:
        """Preserve order and rejected rows. Empty input launches no process."""
        return self._exchange(list(requests), "batch")

    def request(self, op: str, **fields) -> Document:
        if "api" in fields:
            raise TypeError("Cannot override api.")
        return self.run({"api": version, "op": op, **fields})

    def call(self, op: str, **fields) -> Any:
        return _unwrap(self.request(op, **fields))

    def capabilities(self) -> Document:
        return self.call("capabilities")

    def schema(self, name: str) -> Document:
        return self.call("schema", name=name)

    def workbench(self, review: Document) -> Document:
        return self.call("workbench", review=review)

    def design(self, brief: Document, *, validation_seed: int | None = None) -> Document:
        fields = {} if validation_seed is None else {"validationSeed": validation_seed}
        return self.call("design", brief=brief, **fields)

    def rainline(self, world: Document, seed: int = 21021, *, terrain: str | None = None,
                 preview: bool = False) -> Document:
        options = {}
        if terrain is not None:
            options["terrain"] = terrain
        if preview:
            options["preview"] = preview
        return self.call("world", world=world, format="rainline", seed=seed, **options)

    def godot_campaign(self, world: Document, journey: Document | None = None) -> Document:
        fields = {"world": world, "format": "godot"}
        if journey is not None:
            fields["journey"] = journey
        return self.call("world", **fields)

    def world(self, world: Document, journey: Document | None = None) -> Document:
        fields = {"world": world}
        if journey is not None:
            fields["journey"] = journey
        return self.call("world", **fields)

    def level(self, source: Document) -> Level:
        return Level(source, client=self)


class Level:
    """An editable source snapshot. Applying a patch creates another snapshot."""

    def __init__(self, source: Document, *, client: Client | None = None):
        self._source = _snapshot(source)
        self._client = client or Client()

    @classmethod
    def load(cls, path: str | os.PathLike, *, client: Client | None = None) -> Level:
        return cls(json.loads(Path(path).read_text(encoding="utf-8-sig")), client=client)

    @property
    def source(self) -> Document:
        return _snapshot(self._source)

    def request(self, op: str, **fields) -> Document:
        return self._client.request(op, map=self._source, **fields)

    def call(self, op: str, **fields) -> Any:
        return _unwrap(self.request(op, **fields))

    def validate(self) -> Document:
        return self.call("validate")

    def inspect(self) -> Document:
        return self.call("inspect")

    def compile(self) -> Document:
        return self.call("compile")

    def revision(self) -> str:
        return self.call("revision")

    def patch(self, ops: list) -> Document:
        return {"format": "patch/1", "base": self.revision(), "ops": _snapshot(ops)}

    def preview(self, patch: Document) -> Document:
        return self.call("apply", patch=patch, dryRun=True)

    def apply(self, patch: Document) -> Level:
        return self._client.level(self.call("apply", patch=patch))

    def compare(self, other: Level | Document) -> Document:
        return self.call("compare", other=other.source if isinstance(other, Level) else other)

    def export(self, **options) -> Document:
        return self.call("export", **options)

    def review(self, run: Document) -> Document:
        return self.call("review", run=run)

    def direct(self, **options) -> Document:
        return self.call("direct", **options)

    def encounters(self, layout: Document) -> Document:
        return self.call("encounters", layout=layout)

    def combat(self, combat: Document) -> Document:
        return self.call("combat", combat=combat)

    def debrief(self, combat: Document) -> Document:
        return self.call("debrief", combat=combat)

    def rewind(self, combat: Document, turn: int) -> Document:
        return self.call("rewind", combat=combat, turn=turn)

    def pathfind(self, **options) -> Document:
        return self.call("pathfind", **options)

    def simulate(self, **options) -> Document:
        return self.call("simulate", **options)

    def balance(self, **options) -> Document:
        return self.call("balance", **options)

    def evolve(self, **options) -> Document:
        return self.call("evolve", **options)

    def prove(self, **options) -> Document:
        return self.call("prove", **options)

    def recommend(self, **options) -> Document:
        return self.call("recommend", **options)

    def versus(self, layout: Document, challenger: Document, **options) -> Document:
        return self.call("versus", layout=layout, challenger=challenger, **options)
