"""Translate the evaluated Studio trace into a local director mix."""
import json
from pathlib import Path
import sys

root = Path.home() / ".agents/skills/animate-true-shorts/scripts"
if not (root / "foley/events.py").is_file():
    raise RuntimeError("Install the animate-true-shorts director under ~/.agents/skills")
sys.path.insert(0, str(root))
from foley.events import Trace, plan
from foley.mixer import mix

request = json.loads(sys.stdin.buffer.read())
cfg = request["config"]
cfg.update(library="Individual", recordings={}, approved={}, fps=30)
Path("Trace.csv").write_text(request["csv"], encoding="utf8")
Path("Cast.json").write_text(json.dumps(request["cast"]), encoding="utf8")
trace = Trace("Trace.csv", cfg)
events = plan(trace, cfg, request["cast"])
mix(events, trace, cfg, Path.cwd(), {})
