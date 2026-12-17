"""Keep the Unity account and project IDs, and this computer's paths, out of exported Players.

Unity copies organizationId and cloudProjectId from ProjectSettings.asset into every Player (globalgamemanagers). The
organisation ID is made from the account holder's name. The wrappers blank both values while Unity builds and then put the
original file back, so the tracked settings never change. No ID is written in this file or printed."""
import re
from pathlib import Path
SETTINGS = "ProjectSettings/ProjectSettings.asset"
FIELDS = re.compile(rb"(?m)^(  (organizationId|cloudProjectId):[ \t]*)([^\s#][^\r\n]*?)([ \t]*\r?)$")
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


def needles(terms):
    """Each term as Unity might store it: UTF-8 or UTF-16, with either slash. Lower case, like the data searched."""
    result = {}
    for label, text in terms.items():
        for form in {text, text.replace("/", "\\")}:
            result[form.lower().encode("utf-8")] = label
            result[form.lower().encode("utf-16-le")] = label
    return result


def search(stream, wanted):
    """Labels of the terms found in a binary stream. Reads in pieces, with an overlap so a term cannot hide on a join."""
    found, tail = set(), b""
    overlap = max(map(len, wanted), default=1) - 1
    while block := stream.read(CHUNK):
        data = tail + block.lower()
        found.update(label for needle, label in wanted.items() if needle in data)
        tail = data[-overlap:] if overlap else b""
    return found


def scan_folder(folder, terms):
    """["relative path (label)"] for every hit in a folder, including hits in file names."""
    wanted, hits = needles(terms), []
    if not wanted:
        return hits
    for path in sorted(Path(folder).rglob("*")):
        name = str(path.relative_to(folder))
        found = {label for needle, label in wanted.items() if needle in name.lower().encode("utf-8")}
        if path.is_file():
            with path.open("rb") as stream:
                found |= search(stream, wanted)
        hits.extend("%s (%s)" % (name, label) for label in sorted(found))
    return hits
