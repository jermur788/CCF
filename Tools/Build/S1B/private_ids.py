"""Keep the Unity account and project IDs, and this computer's paths, out of exported Players.

Unity copies organizationId and cloudProjectId from ProjectSettings.asset into every Player (globalgamemanagers). The
organisation ID is made from the account holder's name. The wrappers blank both values while Unity builds and then put the
original file back, so the tracked settings never change. No ID is written in this file or printed."""
import argparse
import getpass
import hashlib
import io
import os
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
SETTINGS = "ProjectSettings/ProjectSettings.asset"
FIELDS = re.compile(rb"(?m)^(  (organizationId|cloudProjectId|accountId|userId|unityProjectId):[ \t]*)([^\s#][^\r\n]*?)([ \t]*\r?)$")
CHUNK = 4 * 1024 * 1024


def read(settings):
    """{field: value} for the IDs set in the bytes of ProjectSettings.asset."""
    return {m.group(2).decode(): m.group(3).decode().strip("'\"") for m in FIELDS.finditer(settings)
            if m.group(3).strip(b"'\"")}


def blank(settings):
    return FIELDS.sub(rb"\1\4", settings)


def redact(data, ids):
    """The same bytes with the ID values hidden, for logs and diffs that are kept."""
    for value in ids.values():
        data = data.replace(value.encode(), b"[private]")
    return data


def paths(*folders):
    """Search terms for local folders. A bare / or a one-letter folder is too short to mean anything."""
    return {"local path %d" % i: str(f) for i, f in enumerate(folders, 1) if len(str(f)) > 4}


def local_terms(licences=None):
    """No network lookups. Only identity fields, never licence keys or credentials."""
    def git(*args):
        return subprocess.run(["git", *args], capture_output=True, text=True).stdout.strip()

    login = git("config", "user.name")
    mail = git("config", "user.email").partition("@")[0]
    accounts = {getpass.getuser(), Path.home().name, login, mail, os.getenv("GITHUB_ACTOR", "")}
    accounts.update(re.findall(r"[\w-]+", login + " " + mail))
    accounts.update(os.getenv(key, "") for key in ("USER", "LOGNAME", "USERNAME", "GH_USER"))
    if os.name == "posix":
        import pwd
        accounts.add(pwd.getpwuid(os.getuid()).pw_name)
    remote = git("remote", "get-url", "origin")
    owner = re.search(r"github\.com[:/]([^/]+)/", remote, re.I)
    if owner:
        accounts.add(owner[1])
    hosts = Path.home() / ".config/gh/hosts.yml"
    if hosts.is_file():
        accounts.update(re.findall(r"(?m)^\s+user:\s*([\w-]+)", hosts.read_text()))
    accounts.discard("")
    result = {"account %d" % i: value for i, value in enumerate(sorted(accounts))}
    for folder in filter(None, [licences, Path.home()/".config/unity3d/Unity/licenses",
                                Path.home()/".var/app/com.unity.UnityHub/config/unity3d/Unity/licenses"]):
        for xml in Path(folder).glob("*.xml"):
            for node in ET.parse(xml).iter():
                if node.tag.split("}")[-1] in ("User", "Organization", "Project") and node.get("Id"):
                    result["Unity ID %d" % len(result)] = node.get("Id")
    for value in os.getenv("CCF_PRIVATE_TERMS", "").splitlines():
        if value.strip():
            result["extra %d" % len(result)] = value.strip()
    return result


# Literal, terminated upstream source names. Only exempt their internal directory
# component, never nearby bytes or a match for the actual host's identifiers.
SOURCE_PATHS = {
    "included-assets.txt": [f"Packages/com.unity.inputsystem/InputSystem/Runtime/Plugins/Users/{s}.cs\n"
                            for s in ("InputUser", "InputUserAccountHandle", "InputUserSettings")],
    "UnityPlayer.dll": ["C:\\build\\output\\unity\\unity\\Modules\\Video\\Public\\Media\\VP8\\" + s + "\0"
                        for s in ("VP8VideoMedia.cpp", "VorbisUtils.cpp")],
    "UnityPlayer.so": ["./Modules/Video/Public/Media/VP8/" + s + "\0"
                       for s in ("VP8VideoMedia.cpp", "VorbisUtils.cpp")],
}
ROOTS = ("/root/", "/home/", "/media/", "/mnt/", "/users/", "/documents and settings/", "/wsl$/", "/wsl.localhost/")


def needles(terms):
    result = {}
    for label, value in list(terms.items()) + [("host path", s) for s in ROOTS]:
        term = value.replace("\\", "/").casefold()
        for enc in ("utf-8", "utf-16-le", "utf-16-be"):
            key = term.encode(enc)
            # A login may also be the organisation ID. IDs match even inside words.
            if key not in result or not label.startswith("account "):
                result[key] = (label, enc)
    return result


def readable_side(side, left=False):
    # Work outwards to the first field/line boundary or the end of this
    # (up to eight byte) sample. A short text field needs no padding.
    sample = re.split(rb"[\0\r\n]", side, maxsplit=1)[0]
    if left:
        sample = sample[::-1]
    # At most one partial UTF-8 character may straddle the outer edge.
    if len(sample) == 8 and left:
        while sample and 0x80 <= sample[0] < 0xc0 and len(sample) > 5:
            sample = sample[1:]
    try:
        text = sample.decode("utf-8")
    except UnicodeDecodeError as error:
        if left or len(sample) != 8 or error.reason != "unexpected end of data":
            return False
        text = sample[:error.start].decode("utf-8")
    return all(ch == "\t" or ch.isprintable() for ch in text)


def account_match(data, start, end, enc):
    if enc != "utf-8":
        left = data[max(0, start-2):start].decode(enc, errors="replace")
        right = data[end:end+2].decode(enc, errors="replace")
        return not (left.isascii() and left.isalnum()) and not (right.isascii() and right.isalnum())
    size = end - start
    # Short UTF-8 strings may be packed between unrelated binary fields.
    # A one-byte length (also the low byte of a big-endian prefix) or
    # little-endian 16/32-bit count delimits the complete field.
    if size <= 4 and any(start >= n and data[start-n:start] == size.to_bytes(n, "little")
                         for n in (1, 2, 4)):
        return True
    if data[start-1:start].isalnum() or data[end:end+1].isalnum():
        return False
    if end - start > 4:
        return True
    return readable_side(data[max(0, start-8):start][::-1], left=True) and readable_side(data[end:end+8])


# Decode one layer of percent escapes in each byte order, only for the path
# check. Match the % byte first so an odd-aligned UTF-16 string works too.
ESCAPES = (re.compile(rb"%([a-f0-9]{2})"),
           re.compile(rb"%\x00([a-f0-9])\x00([a-f0-9])"))


def encoded_path(data):
    def unquote(match):
        return bytes([int(b"".join(match.groups()), 16)])

    for pattern in ESCAPES:
        for escape in pattern.finditer(data):
            if unquote(escape).lower() not in b"/\\abcdefghijklmnopqrstuvwxyz .$":
                continue
            # Keep unrelated literal vendor references out of this check.
            start, end = escape.span()
            left = pattern.sub(unquote, data[max(0, start-150):start])
            right = pattern.sub(unquote, data[end:end+150])
            sample = (left + unquote(escape) + right).lower().replace(b"\\", b"/")
            for key in PATH_KEYS:
                if sample.find(key, max(0, len(left)-len(key)+1), len(left)+len(key)) >= 0:
                    return True
    return False


PATH_KEYS = [root.encode(enc) for root in ROOTS for enc in ("utf-8", "utf-16-le", "utf-16-be")]


def search(stream, wanted, name=""):
    """Overlap for complete terms, both word boundaries and exact exceptions."""
    found = set()
    margin = max(256, max(map(len, wanted), default=0) + 4)
    tail = b""
    while True:
        block = stream.read(CHUNK)
        raw = tail + block
        data = raw.lower().replace(b"\\", b"/")
        if b"%" in data and encoded_path(data):
            found.add("host path")
        limit = len(data) - margin if block else len(data)
        for needle, (label, enc) in wanted.items():
            if label in found:
                continue
            if not needle.isascii():
                # bytes.lower only folds ASCII. Check both UTF-16 alignments,
                # retaining invalid bytes as separators between text runs.
                term = needle.decode(enc)
                for offset in range(1 if enc == "utf-8" else 2):
                    text = raw[offset:].decode(enc, errors="replace").casefold().replace("\\", "/")
                    if term in text:
                        found.add(label)
                        break
                continue
            start = 0
            while (at := data.find(needle, start)) >= 0 and at < limit:
                start = at + 1
                if tail and at < len(tail) - margin:
                    continue
                if label.startswith("account ") and not account_match(data, at, at+len(needle), enc):
                    continue
                if label == "host path" and enc == "utf-8":
                    exempt = False
                    for source in SOURCE_PATHS.get(name, ()):
                        offset = source.lower().replace("\\", "/").find(needle.decode())
                        pos = at - offset
                        if offset >= 0 and pos >= 0 and raw.startswith(source.encode(), pos) and (
                                not pos or raw[pos-1] in (0, 10)):
                            print("Privacy exception: Unity source reference", name, source.rstrip("\0\n"))
                            exempt = True
                            break
                    if exempt:
                        continue
                found.add(label)
                break
        if not block:
            return found
        tail = raw[-2*margin:]


# Upstream Linux Mono, package and engine binaries with embedded developer
# source references. These never exempt IDs, login names or configured paths.
VENDOR_BINARIES = {
    "CCF_Data/Managed/Mono.Security.dll": "2db021bce3f4fb7d30b465aa47d9c34d8657355f1cd4dd918459eaaeeb99dd6b",
    "CCF_Data/Managed/Newtonsoft.Json.dll": "a56146202232958f46bd6a28b5a7da166aea123ee0d646735a46e5c341dfbf1f",
    "CCF_Data/Managed/System.ServiceModel.Internals.dll": "2ae5f37f6187184fe384479c1ee25f0a0efa276c94bfd7f87bd5e35ea9f7150a",
    "CCF_Data/Managed/Unity.Scripting.dll": "2e68e737dc33b33b013cdaf0fc40940ff320121133316a64845c2d4bb639f0b5",
    "CCF_Data/Managed/Unity.VisualScripting.Flow.dll": "591b7d0a2e8cee001b4761e6ff75371c30f0d19760a40907a21cae8d0d103b02",
    "CCF_Data/Managed/UnityEngine.dll": "86295c2cc01868da6a247700bece0f53cea4aeaf7ee80774c7f834c12977585e",
    "CCF_Data/MonoBleedingEdge/x86_64/libmono-native.so": "a32af01f8354367e1ded025486c6d78feda6826c0418d094413c019c4f51275d",
    "CCF_Data/MonoBleedingEdge/x86_64/libmonobdwgc-2.0.so": "ba21ad03b8c96e5d406d93f38dda9e7e12f0d8ea532a9514455f4c5e5705214e",
    "libdecor-0.so.0": "c624974348a9c91034a17430fa684119d8bb71d828cd8921e54198a7c9c57eef",
}


def review_paths(stream, name, wanted):
    hits = search(stream, wanted, name)
    if "host path" in hits and name in VENDOR_BINARIES:
        stream.seek(0)
        digest = hashlib.sha256()
        for block in iter(lambda: stream.read(CHUNK), b""):
            digest.update(block)
        if digest.hexdigest() == VENDOR_BINARIES[name]:
            print("Privacy exception: upstream build references in", name, digest.hexdigest())
            hits.remove("host path")
    return hits


def scan_folder(folder, terms):
    wanted, hits = needles(terms), []
    for path in sorted(Path(folder).rglob("*")):
        name = path.relative_to(folder).as_posix()
        if search(io.BytesIO(("/" + name).encode()), wanted):
            hits.append("[private file name]")
        elif path.is_file():
            with path.open("rb") as stream:
                hits.extend("%s (%s)" % (name, label) for label in sorted(review_paths(stream, name, wanted)))
    return hits


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    args = parser.parse_args()
    if not args.folder.is_dir():
        parser.error("Expected a payload directory")
    root = Path(__file__).resolve().parents[3]
    hits = scan_folder(args.folder, {**read((root / SETTINGS).read_bytes()), **local_terms(), **paths(root, Path.home())})
    print("Privacy hits:", len(hits))
    sys.exit(bool(hits))
