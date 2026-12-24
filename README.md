# SkipCount (working name)

A zero-cost learning project: count jump rope jumps with a webcam (body movement) and a
microphone (rope slaps). Python lab first, TypeScript product second.

The full plan, with a test checkpoint for every phase, is in
[docs/SkipCount_Build_Guide.pdf](docs/SkipCount_Build_Guide.pdf).

## What is here

| Folder | What it is |
|---|---|
| `lab/` | Python: reference counters, synthetic data, extraction scripts, tests |
| `packages/counter/` | TypeScript: the same counters, plus parity tests against Python |
| `fixtures/` | Test data written by Python, read by both languages |
| `docs/` | The build guide and the analysis overlay layout picture |

## Run the tests

```text
cd lab && pip install numpy pytest && python -m pytest -q
cd .. && npm install -g pnpm && pnpm install && pnpm test
```

Expected: 21 Python tests pass (1 known weakness marked as expected to fail) and
61 TypeScript tests pass (same known weakness).

Only use recordings of people who agreed to it. Never commit real clips.

## Analysis overlay (Phase 5b)

`packages/counter/src/` also holds the overlay's numbers (`analysis.ts`), screen layout
(`hud-layout.ts`), colours (`hud-theme.ts`) and a text guard (`copy-guard.ts`), all tested.
To redraw the layout picture (needs `pip install matplotlib`):

```text
cd packages/counter && pnpm build
node scripts/dump-hud.mjs ../../fixtures /tmp/hud_mock.json
cd ../../lab && python -m skipcount_lab.draw_hud_mock /tmp/hud_mock.json ../docs/hud-layout-mock.png
```

The overlay measures jumps, rope and sound. It never labels a person's honesty, emotion or health.
