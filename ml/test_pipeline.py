import hashlib
import json
from pathlib import Path
import numpy as np
from pipeline import (
    CAT,
    NUM,
    budget,
    compact,
    eval_trees,
    load_public,
    optional_sources,
    scores,
)
import pytest
from scipy.special import expit

ROOT = Path(__file__).resolve().parent.parent


def test_cohort():
    frame, y = load_public()
    assert len(frame) == len(y) == 11537 and y.sum() == 8457
    assert "Adopted" not in frame


def test_calibration_bins():
    assert scores(np.array([0, 1]), np.array([0.0, 1.0]))["ECE"] == 0
    assert scores(np.array([0, 1]), np.array([0.25, 0.75]))["ECE"] == 0.25


def test_budget():
    cons = budget(0.01, 15, 0.15, mix="10 x RM 15")
    base = budget(0.04, 30, 0.25, mix="14 x RM 15 + 20 x RM 30 + 6 x RM 65")
    opt = budget(0.08, 45, 0.40, mix="18 x RM 15 + 20 x RM 30 + 42 x RM 65")
    assert cons["net"] == 68 and cons["effectiveShare"] == 0.15
    assert base["net"] == 1334 and base["effectiveShare"] == 0.25
    assert opt["match"] == 500 and opt["net"] == 3822
    assert opt["effectiveShare"] == round(500 / 3600, 6)
    assert 14 * 15 + 20 * 30 + 6 * 65 == base["gifts"]
    assert 18 * 15 + 20 * 30 + 42 * 65 == opt["gifts"]


def test_tree_contract():
    with pytest.raises(AssertionError):
        compact({"decision_type": "=="})


def test_missing_explicit_source(monkeypatch):
    monkeypatch.setenv("ADOPTION_CSV", "not-present.csv")
    with pytest.raises(FileNotFoundError):
        optional_sources()


def test_full_cohort_margin_threshold_and_row_4982_boundary():
    frame, _ = load_public()
    model = json.loads((ROOT / "src/ml/trained_model.json").read_text(encoding="utf-8"))
    parity = json.loads((ROOT / "src/ml/parity.json").read_text(encoding="utf-8"))

    fields = list(model["categories"].keys())
    vocabs = [{v: i for i, v in enumerate(model["categories"][k])} for k in fields]
    width = len(model["numeric"]) + sum(len(v) for v in vocabs)
    x = np.zeros((len(frame), width), dtype=np.float64)
    for col_i, key in enumerate(model["numeric"]):
        x[:, col_i] = frame[key].to_numpy(dtype=np.float64)
    offset = len(model["numeric"])
    for key, voc in zip(fields, vocabs):
        for row_i, val in enumerate(frame[key].tolist()):
            idx = voc.get(val)
            if idx is not None:
                x[row_i, offset + idx] = 1.0
        offset += len(voc)

    margins = eval_trees(model["trees"], x)
    probs = expit(margins * model["slope"] + model["offset"])
    eligible = margins <= model["marginThreshold"]
    assert len(eligible) == 11537
    assert int(eligible.sum()) == 2885
    assert np.array_equal(eligible, 1.0 - probs >= model["threshold"])

    # Row 4982 (zero-based 4981) is the exact boundary tie and must qualify for RM 15 + RM 15
    assert bool(eligible[4981]) is True
    assert margins[4981] == model["marginThreshold"]
    b = parity["boundary"]
    assert b["rows"][1] == 4981
    assert b["eligible"] == [True, True, False]
    assert b["margins"][0] < b["margins"][1] == model["marginThreshold"] < b["margins"][2]

    bits = "".join("1" if flag else "0" for flag in eligible)
    assert hashlib.sha256(bits.encode("ascii")).hexdigest() == b["eligibleBitsSha256"]


def test_exported_artifacts_use_lf_only_and_preserve_raw_breeds():
    for rel in [
        "src/ml/report.json",
        "src/ml/trained_model.json",
        "src/ml/parity.json",
        "notebook/petfinder_ai_fur_good.ipynb",
    ]:
        raw = (ROOT / rel).read_bytes()
        assert b"\r\n" not in raw, f"CRLF found in {rel}"
        assert raw.endswith(b"\n"), f"Missing trailing LF in {rel}"

    model = json.loads((ROOT / "src/ml/trained_model.json").read_text(encoding="utf-8"))
    assert "0" in model["categories"]["Breed1"]
    assert model["breedSpecies"]["Shih Tzu"] == "Dog"
    assert model["breedSpecies"]["Siamese"] == "Cat"
    assert "0" not in model["breedSpecies"]
    assert "Mixed Breed" not in model["breedSpecies"]
