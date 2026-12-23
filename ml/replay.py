"""Run saved notebook cells into an isolated temp directory and verify SHA-256 parity."""
import contextlib
import hashlib
import io
import json
import os
from pathlib import Path
import tempfile
import time

notebook = json.loads(Path("notebook/petfinder_ai_fur_good.ipynb").read_text(encoding="utf-8"))
shipped_dir = Path("src/ml")
shipped_files = sorted(shipped_dir.glob("*.json"))
assert len(shipped_files) == 3, f"Expected 3 shipped JSON files, found {len(shipped_files)}"

before_bytes = {f.name: f.read_bytes() for f in shipped_files}
before_hashes = {name: hashlib.sha256(raw).hexdigest() for name, raw in before_bytes.items()}
before_mtimes = {f.name: f.stat().st_mtime_ns for f in shipped_files}

started = time.perf_counter()
count = 0
previous_paw_out = os.environ.get("PAW_OUT")

with tempfile.TemporaryDirectory(prefix="pawledger_replay_") as tmp:
    tmp_dir = Path(tmp)
    os.environ["PAW_OUT"] = str(tmp_dir)
    try:
        scope = {"__name__": "__main__"}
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
    finally:
        if previous_paw_out is None:
            os.environ.pop("PAW_OUT", None)
        else:
            os.environ["PAW_OUT"] = previous_paw_out

    assert count == 8, f"Expected 8 code cells, ran {count}"
    for name, expected_raw in before_bytes.items():
        rebuilt_path = tmp_dir / name
        assert rebuilt_path.is_file(), f"Missing rebuilt artifact: {name}"
        rebuilt_raw = rebuilt_path.read_bytes()
        rebuilt_hash = hashlib.sha256(rebuilt_raw).hexdigest()
        assert rebuilt_raw == expected_raw and rebuilt_hash == before_hashes[name], (
            f"{name} mismatch: rebuilt={rebuilt_hash} ({len(rebuilt_raw)}B) "
            f"!= shipped={before_hashes[name]} ({len(expected_raw)}B)"
        )

for f in shipped_files:
    assert f.read_bytes() == before_bytes[f.name], f"Shipped file mutated: {f.name}"
    assert f.stat().st_mtime_ns == before_mtimes[f.name], f"Shipped file mtime changed: {f.name}"

print(f"{count} cells replayed into temp dir, 3 JSON artifacts byte- and SHA-256-identical, shipped files untouched in {time.perf_counter()-started:.3f} s")
for name, digest in before_hashes.items():
    print(f"  {name}: {digest}")
