"""Read-only validator for a S1B woodland release ZIP and its adjacent .sha256 file.

Run with Python 3.10 or later. No Unity install or extraction is required.
"""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import stat
import struct
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "Tools/Build/S1B"))
import private_ids  # noqa: E402  (the same ID list and search the build wrappers use)


# Inspected 6000.6.0f1 Windows Mono Minimal assemblies. These contain event
# types and native callbacks. Do not admit SDKs or unstripped variants.
UNITY_CALLBACKS = {
    "CCF_Data/Managed/UnityEngine.UnityAnalyticsCommonModule.dll":
        "0f88063d84f5b903a3f4cbc37fcf8d55180de242b459fd37901d9e86dd50412b",
    "CCF_Data/Managed/UnityEngine.UnityAnalyticsModule.dll":
        "b50461d6f5b3cbb6261cf6b20b545beaa5585f28d1b765f6b37a1eec047374e9",
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def sha256(stream):
    digest = hashlib.sha256()
    for block in iter(lambda: stream.read(1024 * 1024), b""):
        digest.update(block)
    return digest.hexdigest()


# A home, media or Windows user folder anywhere in the Player. The name after it must look like a real folder, so that
# text such as "/users/{0}" in a library does not count. Unity records its own Windows build machines as C:\\build.
HOST_PATH = re.compile(rb"(?<![\w.\-/])/(?:home|media|mnt|Users)/[\w.\-]{2,}/|[A-Za-z]:[\\/]+(?:Users|Documents and Settings)[\\/]+[\w.\-]{2,}")
NATIVE_PLUGINS = {"lib_burst_generated.dll"}


def host_paths(stream):
    """Host-looking paths in UTF-8 or UTF-16 text anywhere in a file."""
    found, tail = set(), b""
    while block := stream.read(private_ids.CHUNK):
        data = tail + block
        # Dropping NULs turns UTF-16 Latin text into plain bytes; both readings are checked.
        for view in (data, data.replace(b"\0", b"")):
            found.update(match.decode("latin-1") for match in HOST_PATH.findall(view))
        tail = data[-512:]
    return found


def check_amd64(stream, path):
    data = stream.read(4096)
    offset = struct.unpack_from("<I", data, 60)[0]
    require(data[:2] == b"MZ" and data[offset:offset+6] == b"PE\0\0d\x86"
            and data[offset+24:offset+26] == b"\x0b\x02", "Expected AMD64 PE32+ in " + path)


def verify(archive, commit=None):
    settings = ROOT / private_ids.SETTINGS
    require(settings.is_file(), "Run from a full checkout: the account IDs to search for come from " + private_ids.SETTINGS)
    wanted = private_ids.needles({**private_ids.read(settings.read_bytes()), **private_ids.paths(Path.home(), ROOT)})
    with archive.open("rb") as stream:
        checksum = sha256(stream)
    sidecar = archive.with_suffix(".zip.sha256").read_text(encoding="utf-8").strip()
    require(sidecar == checksum + "  " + archive.name, "ZIP checksum or filename mismatch")
    root = archive.stem + "/"
    with zipfile.ZipFile(archive) as package:
        names = package.namelist()
        require(len(names) == len({n.casefold() for n in names}), "Duplicate archive path")
        for name in names:
            require(not stat.S_ISLNK(package.getinfo(name).external_attr >> 16), "Link in ZIP " + name)
            require(name.startswith(root) and "\\" not in name and ":" not in name
                    and ".." not in PurePosixPath(name).parts and str(PurePosixPath(name)) == name,
                    "Unexpected ZIP path " + name)

        def read(name):
            return package.read(root + name)

        manifest = json.loads(read("package-manifest.json"))
        identity = json.loads(read("build-identity.json"))
        sha = identity["gitSha"]
        require(re.fullmatch(r"[a-f0-9]{40}", sha) and (not commit or commit == sha), "Unexpected Git revision")
        require(identity == manifest["identity"] and identity["buildId"].endswith("-" + sha[:7])
                and re.fullmatch(r"CCF-S1-[0-9]{8}-B[0-9]+-[0-9a-f]{7}", identity["buildId"])
                and identity["buildId"] + "-Windows-x64" == archive.stem
                and identity["platform"] == "Windows-x64" and identity["unity"] == "6000.6.0f1"
                and identity.get("managedStripping") == "Minimal" and identity.get("analyticsStartup") is False
                and identity["artPack"]["verified"] and manifest["looseSourceOrSecretsOrSavesFound"] is False,
                "Invalid build identity or art-pack check")
        files = manifest["files"]
        require({n[len(root):] for n in names} == set(files) | {"package-manifest.json"},
                "File list does not match package manifest")
        for name, info in files.items():
            path = PurePosixPath(name)
            lower = name.casefold()
            require(not re.search(r"\.(cs|pdb|meta|unitypackage|zip|save|ulf|lic|log|fbx|glb|hdr|blend|unity|prefab|mat|shader|psd)$"
                                  r"|forest-save|performancetestrun|dontship|donotship|backupthisfolder|woodlandwalkprobe",
                                  lower), "Forbidden file " + name)
            if name in UNITY_CALLBACKS:
                require(info["sha256"] == UNITY_CALLBACKS[name], "Non-release assembly " + name)
            elif path.suffix.casefold() == ".dll":
                require(not re.search(r"nunit|test|smoke|diagnostic|unityeditor|codecoverage|analytics"
                                      r"|crashreporting|performancereporting",
                                      path.name, re.IGNORECASE), "Non-release assembly " + name)
            require(package.getinfo(root + name).file_size == info["bytes"], "Size mismatch " + name)
            # Reading to EOF also verifies the ZIP entry's CRC.
            with package.open(root + name) as f:
                require(sha256(f) == info["sha256"], "SHA-256 mismatch " + name)
            with package.open(root + name) as f:
                private = private_ids.search(f, wanted)
            require(not private, "Account ID or local path (%s) in %s" % (", ".join(sorted(private)), name))
            with package.open(root + name) as f:
                paths = host_paths(f)
            require(not paths, "Local path in " + name + ": " + str(len(paths)) + " found")
            # Managed code is under Managed. Anything else here came from a package's native plug-in folder.
            if lower.startswith("ccf_data/plugins/") and path.suffix.casefold() == ".dll":
                require(path.name in NATIVE_PLUGINS, "Unexpected native plug-in " + name)
            require("onigwrap" not in lower, "Editor-only native library " + name)

        with package.open(root + "package-manifest.json") as f:
            require(not private_ids.search(f, wanted), "Account ID or local path in package-manifest.json")

        for name in ("CCF.exe", "UnityPlayer.dll", "MonoBleedingEdge/EmbedRuntime/mono-2.0-bdwgc.dll"):
            with package.open(root + name) as f:
                check_amd64(f, name)
        for name in ("build-identity.json", "package-manifest.json", "README.txt", "build-result.txt",
                     "included-assets.txt", "Notices/RightsAudit.md", "Notices/AssetCredits.txt",
                     "Notices/LiberationSerif-LICENSE.txt"):
            text = read(name).decode("utf-8-sig")
            # Input System lists a project-relative Plugins/Users directory.
            require(not re.search(r"(?i)(?<![\w.-])/(home|media|mnt|users|usr/share)/"
                                  r"|(?<![A-Z])[A-Z]:[\\/]|@BUILD_ID@|@GIT_SHA@", text),
                    "Local path or unresolved template in " + name)
        result = read("build-result.txt").decode("utf-8-sig").splitlines()
        require(result[:2] == ["Succeeded", "Errors: 0"], "Build did not succeed cleanly")
        assets = read("included-assets.txt").decode("utf-8-sig").splitlines()
        require(not any(re.search(r"performanceTestRun|WoodlandWalkProbe|S1BStandalonePlayerSmoke"
                                  r"|CCFIntegrationVerificationTemp", s, re.IGNORECASE) for s in assets),
                "Disposable resource in packed source list")
        scenes = [s for s in assets if s.endswith(".unity")]
        require(scenes == ["Assets/Scenes/ForestTest.unity"], "Unexpected scene list")
        startup = read("CCF_Data/Managed/UnityEngine.AdaptivePerformanceModule.dll")
        require(b"AutoInitializeAdaptivePerformanceManaged" in startup and b"RegisterDescriptor" in startup,
                "Missing Windows Mono startup methods")
        game = read("CCF_Data/Managed/Assembly-CSharp.dll")
        for key in (b"WoodlandWalkProbe", b"ImportWoodland", b"StandalonePlayerSmoke",
                    b"WindowsCandidateBuilder", b"LinuxPlayerBuilder", b"ScenarioHabitatPresentationVerification",
                    b"ScenarioOneInteractionVerification", b"RecentAssetReviewVerification"):
            require(key not in game, "Staged or Editor-only code in Player " + key.decode())
        require(b"WoodlandSpruce" in game and b"WoodlandFloor" in game, "Missing woodland runtime")
        local_path = rb"(?i)/(home|media|mnt|users)/|[A-Z]:\\Users\\"
        require(not re.search(local_path, game) and not re.search(local_path, game.replace(b"\0", b"")),
                "Absolute local path in game assembly")
        print(identity["buildId"], sha)
        print("ZIP SHA-256", checksum)
        print(" | ".join(result))
        print("Verified", len(files), "files, including", sum(name.endswith(".dll") and
              name.startswith("CCF_Data/Managed/") for name in files), "managed assemblies")
        print("WOODLAND_WINDOWS_ARCHIVE_PASS")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--commit", help="expected full build source commit")
    options = parser.parse_args()
    verify(options.archive, options.commit)
