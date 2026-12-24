# Python lab

Where you record clips, extract signals and tune the counters. The finished algorithm is
then ported to `packages/counter` (TypeScript) and checked against this one.

```text
python -m venv .venv
source .venv/Scripts/activate      # Git Bash on Windows. Mac/Linux: source .venv/bin/activate
pip install -r requirements.txt
python -m skipcount_lab.make_fixtures   # rewrite ../fixtures (only after changing counter.py)
python -m pytest -q
```

Real clips (Phase 2 onward) go in `data/clips/`. That folder is ignored by Git on purpose.
