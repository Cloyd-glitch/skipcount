import json
from pathlib import Path

import pytest

from skipcount_lab.counter import JumpCounter, JumpParams, RotationCounter
from skipcount_lab.scenarios import AUDIO, KNOWN_WEAK, VIDEO

FIX = Path(__file__).resolve().parents[2] / "fixtures"


def load(prefix, name):
    return json.loads((FIX / f"{prefix}_{name}.json").read_text())


def counted(frames):
    c = JumpCounter()
    for t, hip, al, ar in frames:
        c.update(t, hip, al, ar)
    return c


@pytest.mark.parametrize("name", [n for n in VIDEO if n not in KNOWN_WEAK and "still" not in n
                                  and "walk" not in n])
def test_jumps_are_close_to_the_truth(name):
    d = load("video", name)
    allowed = d["segments"] + 0.03 * d["expected"]   # each start/stop may lose one jump
    assert abs(counted(d["frames"]).count - d["expected"]) <= allowed


@pytest.mark.parametrize("name", ["stand_still", "walk_in_place"])
def test_no_jumps_when_not_jumping(name):
    assert counted(load("video", name)["frames"]).count == 0


def test_walking_is_counted_when_the_foot_check_is_off():
    """Proof that the two-foot check is what rejects walking."""
    c = JumpCounter(JumpParams(require_sync=False))
    for t, hip, al, ar in load("video", "walk_in_place")["frames"]:
        c.update(t, hip, al, ar)
    assert c.count > 10


@pytest.mark.xfail(reason="fixed thresholds miss small jumps; make them adaptive (Phase 3)")
def test_small_jumps_are_counted():
    d = load("video", "jump_small")
    assert abs(counted(d["frames"]).count - d["expected"]) <= 0.05 * d["expected"]


def test_jumps_are_never_closer_than_the_minimum_interval():
    ev = counted(load("video", "jump_fast")["frames"]).events
    assert all(b - a >= 0.2 for a, b in zip(ev, ev[1:]))


@pytest.mark.parametrize("name", list(AUDIO))
def test_rotations_match_the_truth(name):
    d = load("audio", name)
    c = RotationCounter()
    for t, rms in d["frames"]:
        c.update(t, rms)
    assert abs(c.count - d["expected"]) <= max(1, 0.02 * d["expected"])


def test_fixture_counts_match_the_counters():
    """The numbers saved for TypeScript are the ones Python produces today."""
    for name in VIDEO:
        d = load("video", name)
        c = counted(d["frames"])
        assert c.count == d["python_count"]
        assert c.events == d["python_events"]
