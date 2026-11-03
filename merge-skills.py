#!/usr/bin/env python3
"""Merge first-party skill dirs into skills-hub. Do not touch vendored trees."""
import hashlib, json, os, shutil, time
from pathlib import Path

HUB = Path("/home/toxic/pens/estate/skills-hub/skills")
INBOX = HUB / "00_inbox"
FLAT = Path("/home/toxic/pens/estate/skills-hub/flat")
LEDGER = Path("/home/toxic/tmp/merge-skills.jsonl")

SOURCES = [
    (Path("/home/toxic/pens/estate/skills"), "estate"),
    (Path("/home/toxic/pens/estate/.opencode/skills"), "opencode"),
    (Path("/home/toxic/pens/estate/.omp/skills"), "omp"),
    (Path("/home/toxic/pens/estate/.agents/skills"), "agents"),
    (Path("/home/toxic/pens/estate/pi-skills/skills"), "pi"),
    (Path("/home/toxic/pens/estate/scratch/skills"), "scratch"),
    (Path("/home/toxic/pens/estate/ranch/sovereign/skills"), "sovereign"),
    (Path("/home/toxic/pens/estate/ranch/flock/dashboard/.opencode/skills"), "flock-opencode"),
    (Path("/home/toxic/pens/estate/ranch/flock/dashboard/.agents/skills"), "flock-agents"),
    (Path("/home/toxic/pens/estate/ranch/flock/dashboard/.claude/skills"), "flock-claude"),
    (Path("/home/toxic/pens/estate/ranch/flock/dashboard/.codex/skills"), "flock-codex"),
]
MIRRORS = [
    Path("/home/toxic/pens/estate/.claude/skills"),
    Path("/home/toxic/pens/estate/.codex/skills"),
    Path("/home/toxic/pens/estate/.agents/skills"),
    Path("/home/toxic/pens/estate/.gemini/antigravity-cli/skills"),
    Path("/home/toxic/pens/estate/.opencode/skills"),
    Path("/home/toxic/pens/estate/.omp/skills"),
]

def log(rec):
    rec["ts"] = time.strftime("%H:%M:%S")
    with LEDGER.open("a") as f:
        f.write(json.dumps(rec) + "\n")

def skill_md(path: Path) -> Path | None:
    direct = path / "SKILL.md"
    if direct.is_file():
        return direct
    return None

def digest(path: Path) -> str:
    h = hashlib.sha256()
    h.update(path.read_bytes())
    return h.hexdigest()

def index():
    found = {}
    for md in HUB.rglob("SKILL.md"):
        if "node_modules" in md.parts:
            continue
        found.setdefault(md.parent.name, md.parent)
    return found

def safe_delete(path: Path):
    root = path.resolve()
    allowed = [
        Path("/home/toxic/pens/estate/.opencode/skills"),
        Path("/home/toxic/pens/estate/.claude/skills"),
        Path("/home/toxic/pens/estate/.codex/skills"),
        Path("/home/toxic/pens/estate/.agents/skills"),
        Path("/home/toxic/pens/estate/.gemini/antigravity-cli/skills"),
        Path("/home/toxic/pens/estate/.omp/skills"),
        Path("/home/toxic/pens/estate/skills"),
        Path("/home/toxic/pens/estate/scratch/skills"),
        Path("/home/toxic/pens/estate/pi-skills/skills"),
        Path("/home/toxic/pens/estate/ranch/sovereign/skills"),
        Path("/home/toxic/pens/estate/ranch/flock/dashboard/.opencode/skills"),
        Path("/home/toxic/pens/estate/ranch/flock/dashboard/.agents/skills"),
        Path("/home/toxic/pens/estate/ranch/flock/dashboard/.claude/skills"),
        Path("/home/toxic/pens/estate/ranch/flock/dashboard/.codex/skills"),
    ]
    if not any(root == a or a in root.parents for a in allowed):
        raise SystemExit(f"refusing to delete {root}")
    if root == HUB or HUB in root.parents:
        raise SystemExit(f"refusing to delete hub path {root}")
    if path.is_symlink():
        path.unlink()
    elif path.is_dir():
        shutil.rmtree(path)
    elif path.exists():
        path.unlink()

def main():
    INBOX.mkdir(parents=True, exist_ok=True)
    FLAT.mkdir(parents=True, exist_ok=True)
    copied = deleted = skipped = 0
    for root, tag in SOURCES:
        if not root.exists() or root.is_symlink():
            log({"action": "skip-root", "root": str(root), "why": "missing-or-link"})
            continue
        for child in sorted(root.iterdir()):
            if child.name.startswith(".") or child.is_symlink():
                continue
            md = skill_md(child)
            if md is None:
                log({"action": "keep-nonskill", "name": child.name, "root": str(root)})
                continue
            have = index()
            if child.name in have and digest(md) == digest(have[child.name] / "SKILL.md"):
                safe_delete(child)
                deleted += 1
                log({"action": "delete-dup", "name": child.name, "tag": tag})
                continue
            dest_name = child.name if child.name not in have else f"{child.name}--{tag}"
            dest = INBOX / dest_name
            if dest.exists():
                skipped += 1
                log({"action": "dest-exists", "name": dest_name})
                continue
            shutil.copytree(child, dest, symlinks=True)
            copied += 1
            safe_delete(child)
            deleted += 1
            log({"action": "merge", "name": child.name, "dest": str(dest), "tag": tag})
    for md in HUB.rglob("SKILL.md"):
        if "node_modules" in md.parts:
            continue
        link = FLAT / md.parent.name
        if link.exists() or link.is_symlink():
            continue
        rel = os.path.relpath(md.parent, FLAT)
        link.symlink_to(rel)
        log({"action": "flat", "name": md.parent.name})
    for mirror in MIRRORS:
        if mirror.is_symlink():
            mirror.unlink()
        elif mirror.is_dir():
            for child in list(mirror.iterdir()):
                if child.is_symlink():
                    child.unlink()
                    log({"action": "drop-link", "path": str(child)})
            leftover = [c.name for c in mirror.iterdir()]
            if leftover:
                log({"action": "mirror-kept", "path": str(mirror), "left": leftover})
                continue
            mirror.rmdir()
        elif mirror.exists():
            continue
        else:
            mirror.parent.mkdir(parents=True, exist_ok=True)
        mirror.symlink_to(os.path.relpath(FLAT, mirror.parent))
        log({"action": "mirror", "path": str(mirror)})
    print(json.dumps({"copied": copied, "deleted": deleted, "skipped": skipped, "inbox": len(list(INBOX.iterdir())), "flat": len(list(FLAT.iterdir()))}))

if __name__ == "__main__":
    main()
