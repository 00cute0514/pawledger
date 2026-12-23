import numpy as np
from pipeline import load_public, scores, budget, compact, optional_sources
import pytest


def test_cohort():
    frame, y = load_public()
    assert len(frame) == len(y) == 11537 and y.sum() == 8457
    assert "Adopted" not in frame


def test_calibration_bins():
    assert scores(np.array([0,1]), np.array([0.,1.]))["ECE"] == 0
    assert scores(np.array([0,1]), np.array([.25,.75]))["ECE"] == .25


def test_budget():
    assert budget(.04,30,.25)["net"] == 1334
    assert budget(.08,45,.4)["match"] == 500


def test_tree_contract():
    with pytest.raises(AssertionError):
        compact({"decision_type":"=="})


def test_missing_explicit_source(monkeypatch):
    monkeypatch.setenv("ADOPTION_CSV", "not-present.csv")
    with pytest.raises(FileNotFoundError):
        optional_sources()
