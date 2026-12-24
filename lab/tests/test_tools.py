import json
import wave

import numpy as np

from skipcount_lab.counter import rms_frames
from skipcount_lab.evaluate import main as evaluate_main
from skipcount_lab.extract_audio import extract as extract_audio, read_wav_mono16
from skipcount_lab.geometry import measure_pixels, normalise
from skipcount_lab.synth import audio_samples
from tests.test_counter import FIX, load


class P:
    def __init__(self, x, y, visibility=1.0):
        self.x, self.y, self.visibility = x, y, visibility


def body(hip_y=0.5):
    lms = [P(0.5, 0.5) for _ in range(33)]
    lms[11], lms[12] = P(0.45, 0.3), P(0.55, 0.3)
    lms[23], lms[24] = P(0.46, hip_y), P(0.54, hip_y)
    lms[27], lms[28] = P(0.46, 0.9), P(0.54, 0.9)
    return lms


def test_moving_the_whole_body_up_raises_every_height():
    def whole_body(dy):
        lms = body()
        for i in (11, 12, 23, 24, 27, 28):
            lms[i].y -= dy
        return lms
    a = measure_pixels(whole_body(0.0), 640, 480)
    b = measure_pixels(whole_body(0.01), 640, 480)     # 1% of the image height = 4.8 px
    assert all(abs((b[i] - a[i]) - 4.8) < 1e-6 for i in range(3))
    assert abs(a[3] - b[3]) < 1e-6                      # torso length does not change


def test_torso_jitter_does_not_leak_into_the_signal():
    rows = [(i / 30, 240.0, 430.0, 430.0, 96.0 + (2 if i % 2 else -2)) for i in range(30)]
    steady = normalise(rows)
    assert max(r[1] for r in steady) - min(r[1] for r in steady) == 0   # hips did not move
    naive = [r[1] / r[4] for r in rows]                                  # the tempting mistake
    assert max(naive) - min(naive) > 0.1


def test_hidden_body_part_gives_no_height():
    lms = body()
    lms[27] = P(0.46, 0.9, visibility=0.2)
    assert measure_pixels(lms, 640, 480) is None


def test_wav_to_loudness_round_trip(tmp_path):
    x, _ = audio_samples([("jump", 2, 2.5)], seed=9)
    wav = tmp_path / "clip.wav"
    with wave.open(str(wav), "wb") as w:
        w.setnchannels(1), w.setsampwidth(2), w.setframerate(16000)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
    samples, rate = read_wav_mono16(wav)
    assert rate == 16000 and len(samples) == len(x)
    out = extract_audio(wav, tmp_path / "clip.audio.json")
    assert len(out["frames"]) == len(rms_frames(samples, rate))


def test_evaluate_reports_pass_and_fail(tmp_path, capsys):
    (tmp_path / "traces").mkdir()
    (tmp_path / "truth").mkdir()
    d = load("video", "jump_steady")
    (tmp_path / "traces" / "clip1.pose.json").write_text(json.dumps({"frames": d["frames"]}))
    (tmp_path / "truth" / "clip1.json").write_text(json.dumps({"jumps": d["expected"]}))
    assert evaluate_main(["--data", str(tmp_path)]) == 0
    (tmp_path / "truth" / "clip1.json").write_text(json.dumps({"jumps": d["expected"] + 20}))
    assert evaluate_main(["--data", str(tmp_path)]) == 1
    assert "FAIL" in capsys.readouterr().out
