"""Offline schema extractor. Pass a trusted local copy of Blizzard's protocol98745.py."""
import ast
import json
import sys
from pathlib import Path

source = Path(sys.argv[1])
tree = ast.parse(source.read_text(encoding="utf8"))
tables = {}
for stmt in tree.body:
    if isinstance(stmt, ast.Assign) and isinstance(stmt.targets[0], ast.Name):
        key = stmt.targets[0].id
        if key in ("typeinfos", "tracker_event_types"):
            tables[key] = ast.literal_eval(stmt.value)
types = tables["typeinfos"]


def members(index):
    assert types[index][0] == "_struct"
    return {tag: name[2:] for name, _, tag in types[index][1][0]}


tags = {str(k): members(v[0]) for k, v in tables["tracker_event_types"].items()}
tags.update(stats=members(196), details=members(40), player=members(26),
            version=members(11), header=members(18))
assert tags["stats"][29] == "scoreValueFoodUsed" and tags["9"][3] == "slotId"
data = json.dumps({"tags": tags, "init": types[:52]}, separators=(",", ":"))
out = Path(__file__).resolve().parents[1] / "src" / "protocol.js"
text = "// Derived from Blizzard/s2protocol, MIT. Regenerate with tools/schema.py.\n"
out.write_bytes((text + "const PROTOCOL=" + data + ";\n").encode("utf8"))

