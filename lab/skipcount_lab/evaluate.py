"""Compare the counters with your hand counts.   python -m skipcount_lab.evaluate

    data/traces/<clip>.pose.json    from extract_video
    data/traces/<clip>.audio.json   from extract_audio
    data/truth/<clip>.json          {"jumps": 120, "rotations": 120, "style": "single", ...}
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from .counter import JumpCounter, RotationCounter


def pct(counted: int, truth: int) -> float:
    return 100.0 * (counted - truth) / truth if truth else float(counted != 0) * 100.0


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default="data")
    ap.add_argument("--max-jump-error", type=float, default=3.0, help="percent")
    ap.add_argument("--max-rotation-error", type=float, default=5.0, help="percent")
    args = ap.parse_args(argv)
    data = Path(args.data)
    truths = sorted((data / "truth").glob("*.json"))
    if not truths:
        print(f"No truth files in {data / 'truth'}")
        return 2
    print("| clip | jumps (truth) | counted | error % | rotations (truth) | counted | error % |")
    print("|---|---|---|---|---|---|---|")
    worst_ok, errors = True, []
    for tf in truths:
        name, truth = tf.stem, json.loads(tf.read_text())
        row = [name]
        pose = data / "traces" / f"{name}.pose.json"
        if pose.exists() and "jumps" in truth:
            c = JumpCounter()
            for t, hip, al, ar in json.loads(pose.read_text())["frames"]:
                c.update(t, hip, al, ar)
            e = pct(c.count, truth["jumps"])
            errors.append(abs(e))
            worst_ok &= abs(e) <= args.max_jump_error
            row += [truth["jumps"], c.count, f"{e:+.1f}"]
        else:
            row += ["-", "-", "-"]
        audio = data / "traces" / f"{name}.audio.json"
        if audio.exists() and "rotations" in truth:
            r = RotationCounter()
            for t, rms in json.loads(audio.read_text())["frames"]:
                r.update(t, rms)
            e = pct(r.count, truth["rotations"])
            worst_ok &= abs(e) <= args.max_rotation_error
            row += [truth["rotations"], r.count, f"{e:+.1f}"]
        else:
            row += ["-", "-", "-"]
        print("| " + " | ".join(str(x) for x in row) + " |")
    if errors:
        print(f"\nMean absolute jump error: {sum(errors) / len(errors):.1f}%")
    print("PASS" if worst_ok else "FAIL: at least one clip is over the allowed error")
    return 0 if worst_ok else 1


if __name__ == "__main__":
    sys.exit(main())
