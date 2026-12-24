"""Draw a picture of the analysis overlay layout from real numbers.

    cd packages/counter && pnpm build
    node scripts/dump-hud.mjs ../../fixtures /tmp/hud_mock.json
    python -m skipcount_lab.draw_hud_mock /tmp/hud_mock.json ../docs/hud-layout-mock.png

Needs matplotlib. The video area is a stick-figure placeholder, not a camera picture.
"""
from __future__ import annotations

import json
import sys

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
from matplotlib.patches import Circle, Ellipse, FancyBboxPatch, Rectangle  # noqa: E402

MONO = "DejaVu Sans Mono"


def draw(data: dict, out_path: str) -> None:
    th, grid, st = data["theme"], data["grid"], data["state"]
    reg = {r["id"]: r for r in data["regions"]}
    fig = plt.figure(figsize=(9.6, 5.4), dpi=300, facecolor=th["page"])
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_xlim(0, grid["cols"])
    ax.set_ylim(grid["rows"], 0)
    ax.axis("off")

    def box(r, inset=0.07):
        return r["col"] + inset, r["row"] + inset, r["cols"] - 2 * inset, r["rows"] - 2 * inset

    def card(r):
        x, y, w, h = box(r)
        ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=0.12",
                                    fc=th["panel"], ec=th["line"], lw=0.6))
        return x, y, w, h

    def label(x, y, s, color=None, size=4.6, ha="left", weight="normal"):
        ax.text(x, y, s, color=color or th["muted"], fontsize=size, family=MONO,
                ha=ha, va="center", fontweight=weight, zorder=8)

    # header
    x, y, w, h = box(reg["header"], 0.0)
    label(0.35, y + h / 2, "SKIPCOUNT  ANALYSIS", th["accent"], 7.2, weight="bold")
    label(24 - 0.35, y + h / 2, "clip01 \u00b7 hard floor \u00b7 30 fps \u00b7 made-up test data",
          th["muted"], 4.8, ha="right")
    ax.plot([0, 24], [1, 1], color=th["line"], lw=0.5)

    # video placeholder with a stick figure
    x, y, w, h = box(reg["video"])
    grad = np.linspace(0, 1, 64).reshape(-1, 1)
    ax.imshow(grad, extent=(x, x + w, y + h, y), cmap=matplotlib.colors.LinearSegmentedColormap
              .from_list("v", ["#0b232a", "#06151a"]), aspect="auto", zorder=1)
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=0.12",
                                fc="none", ec=th["line"], lw=0.6, zorder=5))
    cx, floor = x + w / 2, y + h - 1.55
    ax.plot([x + 0.3, x + w - 0.3], [floor, floor], color=th["line"], lw=0.8, zorder=2)
    ax.add_patch(Ellipse((cx, floor - 3.0), 3.5, 6.4, fc="none", ec=th["muted"], lw=0.7,
                         ls=(0, (4, 3)), zorder=2))
    pts = {"head": (cx, y + 1.35), "ls": (cx - 0.6, y + 2.2), "rs": (cx + 0.6, y + 2.2),
           "lh": (cx - 0.45, y + 4.2), "rh": (cx + 0.45, y + 4.2),
           "lk": (cx - 0.5, y + 5.4), "rk": (cx + 0.5, y + 5.4),
           "la": (cx - 0.45, y + 6.45), "ra": (cx + 0.45, y + 6.45),
           "le": (cx - 1.2, y + 3.2), "re": (cx + 1.2, y + 3.2),
           "lw": (cx - 1.8, y + 4.2), "rw": (cx + 1.8, y + 4.2)}
    for a, b in [("ls", "rs"), ("ls", "lh"), ("rs", "rh"), ("lh", "rh"), ("lh", "lk"), ("lk", "la"),
                 ("rh", "rk"), ("rk", "ra"), ("ls", "le"), ("le", "lw"), ("rs", "re"), ("re", "rw")]:
        ax.plot(*zip(pts[a], pts[b]), color=th["muted"], lw=0.9, zorder=3)
    ax.add_patch(Circle(pts["head"], 0.42, fc="none", ec=th["muted"], lw=0.9, zorder=3))
    for k in ("ls", "rs"):
        ax.add_patch(Circle(pts[k], 0.09, fc=th["muted"], zorder=4))
    for k in ("lh", "rh", "la", "ra"):
        ax.add_patch(Circle(pts[k], 0.12, fc=th["accent"], zorder=4))
    ax.add_patch(Circle((cx, floor), 0.16, fc=th["accent"], alpha=0.9, zorder=3))  # rope slap
    for (bx, by, bw, bh, name) in [(cx - 1.0, y + 3.65, 2.0, 1.1, "HIPS"),
                                   (cx - 1.0, y + 6.0, 2.0, 0.95, "FEET")]:
        for (px, py, dx, dy) in [(bx, by, 1, 1), (bx + bw, by, -1, 1), (bx, by + bh, 1, -1),
                                 (bx + bw, by + bh, -1, -1)]:
            ax.plot([px, px + 0.28 * dx], [py, py], color=th["accent"], lw=1.0, zorder=4)
            ax.plot([px, px], [py, py + 0.28 * dy], color=th["accent"], lw=1.0, zorder=4)
        label(bx + bw + 0.12, by + 0.1, name, th["accent"], 4.2)
    ax.add_patch(FancyBboxPatch((x + 0.25, y + 0.25), 4.3, 0.55, boxstyle="round,pad=0,rounding_size=0.1",
                                fc=th["page"], ec=th["accent"], lw=0.6, zorder=4))
    label(x + 0.45, y + 0.52, f"{st['style'].upper()} UNDER \u00b7 {st['jumpsPerSec']:.1f}/s",
          th["accent"], 5.0, weight="bold")
    label(x + w - 0.25, y + 0.52, "REPLAY 00:%02d / 00:%02d" % (round(data["t"]), round(data["duration"])),
          th["muted"], 4.6, ha="right")
    label(x + 0.3, y + 1.25, "camera picture goes here (stick-figure placeholder)", th["muted"], 4.0)
    c = reg["captions"]
    cx0, cy0, cw, ch = box(c, 0.07)
    ax.add_patch(Rectangle((cx0 + 0.02, cy0 + 0.08), cw - 0.04, ch - 0.16, fc=th["page"], alpha=0.88, zorder=6))
    label(cx0 + 0.3, cy0 + ch / 2, st["caption"], th["text"], 6.0, weight="bold").__class__
    ax.texts[-1].set_zorder(7)

    # card: session
    x, y, w, h = card(reg["card-session"])
    label(x + 0.3, y + 0.35, "SESSION", th["muted"], 4.4)
    ax.text(x + 0.3, y + h * 0.62, str(st["jumps"]), color=th["text"], fontsize=21, family=MONO,
            fontweight="bold", va="center")
    label(x + 1.75, y + h * 0.72, "JUMPS", th["muted"], 4.6)
    label(x + 3.6, y + 0.7, f"{st['rotations']}  ROTATIONS", th["text"], 5.0)
    label(x + 3.6, y + 1.15, f"{st['jumpsPerSec']:.1f}/s  PACE", th["text"], 5.0)
    label(x + 3.6, y + 1.6, f"{data['trend'].upper()}  TREND", th["accent"], 5.0)

    # card: hip height sparkline
    x, y, w, h = card(reg["card-hip"])
    label(x + 0.3, y + 0.35, "HIP HEIGHT", th["muted"], 4.4)
    hs = np.array(data["hipSeries"])
    tx = x + 0.3 + (hs[:, 0] - hs[0, 0]) / (hs[-1, 0] - hs[0, 0]) * (w - 0.6)
    lo, hi = hs[:, 1].min(), hs[:, 1].max()
    ty = y + h - 0.45 - (hs[:, 1] - lo) / (hi - lo) * (h - 1.5)
    ax.plot(tx, ty, color=th["accent"], lw=0.9)
    label(x + w - 0.3, y + 0.35, f"{st['hip']:+.2f}", th["text"], 5.0, ha="right")
    label(x + w - 0.3, y + h - 0.2, "torso lengths, last 3 s", th["muted"], 3.6, ha="right")

    # card: audio level
    x, y, w, h = card(reg["card-audio"])
    label(x + 0.3, y + 0.35, "AUDIO LEVEL", th["muted"], 4.4)
    ax.text(x + 0.3, y + 0.85, f"{st['levelDb']:.0f}", color=th["accent"], fontsize=13, family=MONO,
            fontweight="bold", va="center")
    label(x + 1.45, y + 0.95, "dBFS", th["muted"], 4.4)
    frac = min(1, max(0, (st["levelDb"] + 60) / 60))
    ax.add_patch(Rectangle((x + 0.3, y + 1.3), w - 0.6, 0.14, fc=th["line"]))
    ax.add_patch(Rectangle((x + 0.3, y + 1.3), (w - 0.6) * frac, 0.14, fc=th["accent"]))
    label(x + 0.3, y + 1.65, "QUIET %d%% OF TIME" % round(data["quietShare"] * 100), th["muted"], 3.4)

    # card: body tracking
    x, y, w, h = card(reg["card-body"])
    label(x + 0.3, y + 0.35, "BODY TRACKING", th["muted"], 4.4)
    for i, nm in enumerate(["HIPS", "FEET"]):
        bx = x + 0.3 + i * 1.65
        ax.add_patch(Rectangle((bx, y + 0.7), 1.5, 1.5, fc=th["page"], ec=th["line"], lw=0.5))
        if nm == "HIPS":
            ax.plot([bx + 0.3, bx + 1.2], [y + 1.45, y + 1.45], color=th["accent"], lw=1.0)
            ax.add_patch(Circle((bx + 0.45, y + 1.45), 0.1, fc=th["accent"]))
            ax.add_patch(Circle((bx + 1.05, y + 1.45), 0.1, fc=th["accent"]))
        else:
            ax.add_patch(Circle((bx + 0.5, y + 1.65), 0.1, fc=th["accent"]))
            ax.add_patch(Circle((bx + 1.0, y + 1.65), 0.1, fc=th["accent"]))
            ax.plot([bx + 0.2, bx + 1.3], [y + 1.95, y + 1.95], color=th["line"], lw=0.8)
        label(bx + 0.05, y + 0.85, nm, th["muted"], 3.4)
    rows = [("ANKLE SYNC", f"{data['ankleSync']:.2f}"), ("HIP RISE", f"{data['hipRise']:.2f} torso"),
            ("TRACKED", f"{data['tracked'] * 100:.0f}%")]
    for i, (k, v) in enumerate(rows):
        label(x + 3.75, y + 0.85 + i * 0.5, k, th["muted"], 4.2)
        label(x + w - 0.3, y + 0.85 + i * 0.5, v, th["text"], 4.8, ha="right")

    # card: streak
    x, y, w, h = card(reg["card-streak"])
    label(x + 0.3, y + 0.35, "STREAK", th["muted"], 4.4)
    ax.text(x + 0.3, y + h * 0.68, "\u00d7%d" % data["streak"], color=th["text"], fontsize=15, family=MONO,
            fontweight="bold", va="center")
    label(x + 2.3, y + h * 0.58, "jumps in a row", th["muted"], 4.4)
    label(x + 2.3, y + h * 0.82, "no gap over 0.6 s", th["muted"], 3.8)
    label(x + w - 0.3, y + 0.8, "ROTATIONS / JUMP", th["muted"], 3.8, ha="right")
    label(x + w - 0.3, y + 1.3, "%.2f \u2192 %s" % (data["rotationsPerJump"], st["style"].upper()),
          th["accent"], 5.2, ha="right", weight="bold")

    # timeline
    x, y, w, h = card(reg["timeline"])
    label(x + 0.3, y + 0.4, "ROPE AUDIO", th["muted"], 4.6)
    label(x + 2.4, y + 0.4, "slaps \u25cf   jumps |   below the dashed line = quiet", th["muted"], 4.0)
    dur = data["duration"]
    x0, x1 = x + 0.4, x + w - 0.4
    tx = lambda t: x0 + t / dur * (x1 - x0)  # noqa: E731
    top, base = y + 0.85, y + 2.75
    for q in data["quiet"]:
        ax.add_patch(Rectangle((tx(q["start"]), top), tx(q["end"]) - tx(q["start"]), base - top,
                               fc=th["line"], alpha=0.35, lw=0))
    for e in data["envelope"]:
        hgt = max(0.02, (e["db"] + 80) / 80) * (base - top)
        ax.plot([tx(e["t"])] * 2, [base, base - hgt], color=th["accent"], lw=0.7, alpha=0.9)
    ty_ = base - (-40 + 80) / 80 * (base - top)
    ax.plot([x0, x1], [ty_, ty_], color=th["warn"], lw=0.5, ls=(0, (3, 3)), zorder=6)
    label(x1, ty_ - 0.14, "\u221240 dBFS", th["warn"], 3.6, ha="right")
    for r in data["rotationEvents"]:
        ax.add_patch(Circle((tx(r), top - 0.12), 0.05, fc=th["accent"]))
    for j in data["jumpEvents"]:
        ax.plot([tx(j)] * 2, [base + 0.12, base + 0.5], color=th["jump"], lw=0.7)
    for s in range(0, int(dur) + 1, 5):
        label(tx(s), y + h - 0.2, f"{s}s", th["muted"], 3.8, ha="center")
    ax.plot([tx(data["t"])] * 2, [top - 0.3, base + 0.6], color=th["text"], lw=0.9)
    label(tx(data["t"]) + 0.12, top - 0.28, "00:%02d" % round(data["t"]), th["text"], 4.0)

    fig.savefig(out_path, facecolor=th["page"])


if __name__ == "__main__":
    draw(json.load(open(sys.argv[1])), sys.argv[2])
    print("wrote", sys.argv[2])
