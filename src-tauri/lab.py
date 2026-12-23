"""Adapter for the installed animate-true-shorts Windows production engine."""
import csv
import json
import os
from pathlib import Path
import subprocess as sp
import sys

runtime = json.load(sys.stdin)
if (runtime.get("format"), runtime.get("version"), runtime.get("fps")) != ("video-agent.scene", 1, 30):
    raise ValueError("Unsupported runtime scene")
options = runtime["clips"][0]["scene"]
root = Path.home()/".agents/skills/animate-true-shorts"
project = Path.cwd()/"Director"
python = sys.executable
sp.run([python, root/"scripts/start.py", project], check=True)
os.chdir(project)

def run(*args):
    sp.run(args, check=True)

cast = json.loads(Path("cast.json").read_text())
cast["C01"].update(name=options["actor"], top=options["coat"],
                   hairColor=options["hair"], skin=options["skin"], glasses=options["glasses"])
Path("cast.json").write_text(json.dumps(cast))
path = Path("direction/Lighting.csv")
with path.open(newline="") as f:
    rows = list(csv.reader(f))
for r in rows[1:]:
    if r[1]=="tube":
        r[4]=options["glow"]
with path.open("w",newline="") as f:
    csv.writer(f).writerows(rows)
run(python,"cast.py","build","cast.json","cast-v1")
run(python,"direct.py","direction","plan.hpp")
vswhere=Path(os.environ["ProgramFiles(x86)"])/"Microsoft Visual Studio/Installer/vswhere.exe"
vs=sp.check_output([vswhere,"-latest","-products","*","-requires",
    "Microsoft.VisualStudio.Component.VC.Tools.x86.x64","-property","installationPath"],text=True).strip()
if not vs:
    raise RuntimeError("MSVC x64 build tools required")
Path("build.cmd").write_text(f'@call "{vs}\\Common7\\Tools\\VsDevCmd.bat" -arch=x64 -no_logo\n'
    'if errorlevel 1 exit /b 1\ncl /nologo /O2 /std:c++17 /EHsc /Iinclude /Icast-v1 example-director.cpp\n')
run("cmd","/d","/c","build.cmd")
exe=str(project/"example-director.exe")
run(exe,"audio","Trace.csv")
with sp.Popen([exe,"3","4"],stdout=sp.PIPE) as render:
    sp.run(["ffmpeg","-v","error","-n","-f","rawvideo","-pix_fmt","bgra",
        "-s","1080x1920","-r","30","-i","pipe:0","-vf","scale=out_color_matrix=bt709,format=yuv420p",
        "-c:v","libx264","-crf","16","-color_primaries","bt709","-color_trc","bt709","-colorspace",
        "bt709","-bsf:v","h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1",
        "oner.mp4"],stdin=render.stdout,check=True)
    if render.wait():
        raise RuntimeError("Director failed")
run(python,"sound.py","Trace.csv","Audio-v1","--video","oner.mp4")
run(python,"quality.py","QC","--profile","sound","--director",exe)
