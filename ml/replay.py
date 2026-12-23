"""Run saved notebook cells as Python and verify their outputs against the shipped files."""
import contextlib
import io
import json
from pathlib import Path
import time

notebook = json.loads(Path("notebook/petfinder_ai_fur_good.ipynb").read_text(encoding="utf8"))
files = list(Path("src/ml").glob("*.json"))
expected = {f: f.read_bytes() for f in files}
scope = {"__name__": "__main__"}
started = time.perf_counter()
count = 0
for cell in notebook["cells"]:
    if cell["cell_type"] != "code":
        continue
    count += 1
    assert cell["execution_count"] == count
    assert all(out["output_type"] != "error" for out in cell["outputs"])
    output = io.StringIO()
    with contextlib.redirect_stdout(output):
        exec(compile("".join(cell["source"]), cell["id"], "exec"), scope)
    stored = "".join("".join(out["text"]) for out in cell["outputs"])
    def stable(s):
        return [line for line in s.splitlines() if not line.startswith("CPU pipeline elapsed seconds")]
    assert stable(output.getvalue()) == stable(stored), cell["id"]
assert count == 8
assert len(expected) == 3
for f, before in expected.items():
    assert f.read_bytes() == before, f.name
print(f"{count} cells replayed, 3 JSON artifacts identical in {time.perf_counter()-started:.3f} s")
