"""Video file -> pose trace JSON.   (needs: pip install opencv-python mediapipe)

    python -m skipcount_lab.extract_video data/clips/clip01.mp4 data/traces/clip01.pose.json

Download pose_landmarker_lite.task from the MediaPipe Pose Landmarker page and put it in
lab/models/. Convert phone videos to a steady 30 fps first:  ffmpeg -i in.mp4 -r 30 out.mp4
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from .geometry import measure_pixels, normalise

MODEL = Path(__file__).resolve().parents[1] / "models" / "pose_landmarker_lite.task"


def extract(video_path: str, out_path: str, model_path: Path = MODEL) -> dict:
    import cv2
    import mediapipe as mp
    from mediapipe.tasks import python as mp_python
    from mediapipe.tasks.python import vision

    options = vision.PoseLandmarkerOptions(
        base_options=mp_python.BaseOptions(model_asset_path=str(model_path)),
        running_mode=vision.RunningMode.VIDEO,
        num_poses=1,
    )
    cap = cv2.VideoCapture(video_path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    rows, total, index = [], 0, 0
    with vision.PoseLandmarker.create_from_options(options) as landmarker:
        while True:
            ok, bgr = cap.read()
            if not ok:
                break
            total += 1
            t = index / fps
            index += 1
            rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
            image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
            result = landmarker.detect_for_video(image, int(t * 1000))
            if not result.pose_landmarks:
                continue
            m = measure_pixels(result.pose_landmarks[0], width, height)
            if m is not None:
                rows.append((t, *m))
    cap.release()
    frames = [[round(r[0], 4), round(r[1], 5), round(r[2], 5), round(r[3], 5)]
              for r in normalise(rows)]
    data = {"fps": fps, "coverage": round(len(frames) / max(total, 1), 3), "frames": frames}
    Path(out_path).parent.mkdir(parents=True, exist_ok=True)
    Path(out_path).write_text(json.dumps(data))
    return data


if __name__ == "__main__":
    d = extract(sys.argv[1], sys.argv[2])
    print(f"{len(d['frames'])} frames kept, coverage {d['coverage']:.0%}")
