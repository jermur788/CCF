"""Inject only into a disposable directory outside the Player."""
import os
from pathlib import Path
import subprocess
import sys
import tempfile

guard = Path(__file__).resolve().parents[2] / "Build/S1B/private_ids.py"
cases = {
    "clean": ("sample", b"no host information"),
    "text": ("sample", b"Owner: FoxGlove7"),
    "binary": ("sample", b"\xff\0/mNt/c/temp\0"),
    "wide": ("sample", b"!" + "C:\\UseRs\\Invented".encode("utf-16-le")),
    "filename": ("FOXGLOVE7.bin", b""),
    "boundary": ("sample", b"\xff" * (4 * 1024 * 1024 - 4) + "/run/media/example".encode("utf-16-be")),
}
with tempfile.TemporaryDirectory() as scratch:
    for case, (name, data) in cases.items():
        folder = Path(scratch) / case
        folder.mkdir()
        (folder / name).write_bytes(data)
        command = [sys.executable, "-B", str(guard), str(folder)]
        result = subprocess.run(command, env=dict(os.environ, CCF_PRIVATE_TERMS="foxglove7"))
        print("CCF_PRIVATE_TERMS=foxglove7 python3 -B Tools/Build/S1B/private_ids.py $scratch/" + case,
              "exit", result.returncode, flush=True)
        if result.returncode != int(case != "clean"):
            sys.exit("Unexpected guard result")
