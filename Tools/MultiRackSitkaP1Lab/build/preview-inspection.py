"""Run from the lab after a Release UI build. Only seed the child process started here."""
import json
import re
import subprocess
import urllib.request


def request(base, path, body=None):
    data = None if body is None else json.dumps(body).encode()
    headers = {"Content-Type": "application/json", "Origin": base.split("/s/")[0]}
    req = urllib.request.Request(base + "api/multi/" + path, data, headers)
    with urllib.request.urlopen(req, timeout=60) as response:
        payload = json.load(response)
    if payload.get("refusal"):
        raise RuntimeError(payload["refusal"])
    return payload["view"]


def fence(view):
    return {key: view[key] for key in ("sessionId", "source", "planStateRevision")}


def prepare(base):
    view = request(base, "view")
    recipe = dict(widthM=40, lengthM=40, rackCount=2, seed=4237,
                  oakPercent=30, beechPercent=25, matureEdge=True)
    view = request(base, "woodland/new", dict(fence=fence(view), choice="demo1",
                   demo1=recipe, economyEnabled=False, confirmDiscardUnsaved=False))
    for role, tree in [("crop", "MA-B-0055"), ("crop", "MA-B-0040"), ("habitat", "MA-B-0068")]:
        view = request(base, role + "/mark", dict(fence=fence(view), areaId="MA-B", treeId=tree))
    print("Stand Inspection preview · 2 racks · mixed Sitka spruce, Sessile oak and European beech")
    print(base + "multi?unlock=builder&inspect=mixed", flush=True)


if __name__ == "__main__":
    command = ["dotnet", "src/Ui/bin/Release/net8.0/sitkap1-ui.dll", "fixtures/derived"]
    with subprocess.Popen(command, stdout=subprocess.PIPE, text=True) as server:
        try:
            for line in server.stdout:
                url = re.fullmatch(r"Open (http://127\.0\.0\.1:\d+/s/[0-9a-f]+/)", line.strip())
                if url:
                    prepare(url[1])
                # The default welcome text describes the other page, before the mixed stand is prepared.
                elif "/s/" not in line and not line.startswith(("Synthetic ", "Experiment:", "Saved games folder")):
                    print(line.rstrip(), flush=True)
            server.wait()
        except KeyboardInterrupt:
            pass
        finally:
            if server.poll() is None:
                server.terminate()
