"""Optional independent tracker check. Reads only the seven manifest filenames."""
from hashlib import sha256
from importlib import import_module
import json
from pathlib import Path
import re
import sys

from mpyq import MPQArchive


def normalize(value):
    if isinstance(value, bytes):
        return value.decode("utf-8")
    if isinstance(value, dict):
        return {k[2:]: normalize(v) for k, v in value.items() if k.startswith("m_")}
    if isinstance(value, list):
        return [normalize(v) for v in value]
    return value


def verify(folder):
    manifest = Path(__file__).resolve().parents[1] / "tests" / "public.json"
    # Pinned 5.0.15 schema shared by these public fixtures.
    protocol = import_module("s2protocol.versions.protocol95299")
    for stem, ref in json.loads(manifest.read_text(encoding="utf-8")).items():
        if not re.fullmatch("[A-Za-z0-9_]+", stem):
            raise ValueError("Invalid fixture name")
        path = folder / (stem + ".SC2Replay")
        if sha256(path.read_bytes()).hexdigest() != ref["original"]:
            raise ValueError("Unexpected file for " + stem)
        archive = MPQArchive(str(path), listfile=False)
        stream = archive.read_file("replay.tracker.events")
        events = [{"f": e["_gameloop"], "k": e["_eventid"], "e": normalize(e)}
                  for e in protocol.decode_replay_tracker_events(stream)]
        raw = json.dumps(events, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
        if len(events) != ref["events"] or sha256(raw.encode()).hexdigest() != ref["sha"]:
            raise ValueError("Tracker mismatch for " + stem)
        print("PASS", stem, len(events))


if __name__ == "__main__":
    verify(Path(sys.argv[1]))

