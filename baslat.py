import os, sys, shutil, subprocess, venv
from pathlib import Path

os.chdir(Path(__file__).resolve().parent)
offline = "--offline" in sys.argv
py = Path(".venv/Scripts/python.exe" if os.name == "nt" else ".venv/bin/python")


def run(*args, **kwargs):
    subprocess.run(args, check=True, **kwargs)


if not shutil.which("node"):
    sys.exit("Node.js 22 veya üstünü kurun.")
if offline:
    os.environ["OFFLINE"] = "1"
    if not py.exists() or not Path("frontend/dist/index.html").exists():
        sys.exit("Önce --offline olmadan kurulum yapın.")
else:
    npm = shutil.which("npm")
    if not npm:
        sys.exit("npm gerekli.")
    if not py.exists():
        venv.create(".venv", with_pip=True)
    run(py, "-m", "pip", "install", "-r", "requirements.txt")
    run(npm, "ci", cwd="frontend")
    run(npm, "run", "build", cwd="frontend")
os.execv(
    str(py),
    [
        str(py),
        "-m",
        "uvicorn",
        "backend.main:app",
        "--host",
        "127.0.0.1",
        "--port",
        "8000",
    ],
)
