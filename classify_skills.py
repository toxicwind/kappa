#!/usr/bin/env python3
"""Classify estate skills into the sovereign-skills-hub taxonomy clusters.

Batches names+descriptions through a local OpenAI-compatible endpoint, asks for
one cluster per skill, then writes /home/toxic/tmp/skill_clusters.json.
"""
import json
import os
import re
import sys
import urllib.request
import urllib.error

ENDPOINT = os.environ.get("CLASSIFY_ENDPOINT", "http://127.0.0.1:25100/v1/chat/completions")
MODEL = os.environ.get("CLASSIFY_MODEL", "beellama/qwen-flash-128k")
ROOT = "/home/toxic/pens/estate/skills"
OUT = "/home/toxic/tmp/skill_clusters.json"
HUB = "/home/toxic/pens/estate/skills-hub/catalog/taxonomy_ontology.json"

clusters = json.load(open(HUB))["clusters"]
CLUSTERS = {k: v["name"] for k, v in clusters.items()}


def inventory():
    items = []
    for d in sorted(os.listdir(ROOT)):
        p = os.path.join(ROOT, d)
        if not os.path.isdir(p) or os.path.islink(p):
            continue
        sk = os.path.join(p, "SKILL.md")
        if not os.path.exists(sk):
            continue
        txt = open(sk, encoding="utf-8", errors="replace").read()
        m = re.search(r"^description:\s*(.*)$", txt, re.M)
        desc = m.group(1).strip().strip('"') if m else ""
        if desc in (">", "|"):
            m2 = re.search(r"^---\n(.*?)\n---", txt, re.S)
            block = m2.group(1) if m2 else ""
            for line in block.splitlines():
                if line.startswith("description:"):
                    desc = line.split(":", 1)[1].strip().strip('"')
                    break
        if desc in (">", "|"):
            body = re.sub(r"^---.*?---", "", txt, flags=re.S)
            desc = " ".join(body.split())[:200]
        items.append({"name": d, "desc": desc[:240]})
    return items


def ask(batch):
    listing = "\n".join(f"{c} = {n}" for c, n in CLUSTERS.items())
    listing = "\n".join(f"{c} = {n}" for c, n in CLUSTERS.items())
    prompt = (
        "You are a taxonomy classifier for an AI agent skills monorepo.\n"
        f"Assign each skill to exactly ONE of these clusters:\n{listing}\n\n"
        "Skills:\n"
        + "\n".join(f"- {i['name']}: {i['desc']}" for i in batch)
        + "\n\nReply with only lines of `skillname cluster_id`, nothing else."
    )
    body = json.dumps(
        {
            "model": MODEL,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0,
            "max_tokens": 1400,
        }
    ).encode()
    req = urllib.request.Request(
        ENDPOINT, data=body, headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req, timeout=300) as r:
        out = json.load(r)
    return out["choices"][0]["message"]["content"]


def main():
    items = inventory()
    existing = json.load(
        open("/home/toxic/pens/estate/skills-hub/catalog/skills_manifest.json")
    )
    known = {e["name"]: e["cluster"] for e in existing}
    todo = [i for i in items if i["name"] not in known]
    print(f"{len(items)} skills, {len(known)} already clustered, {len(todo)} to classify", file=sys.stderr)

    result = dict(known)
    B = 12
    for i in range(0, len(todo), B):
        batch = todo[i : i + B]
        for attempt in range(3):
            try:
                text = ask(batch)
            except Exception as e:  # noqa: BLE001
                print(f"batch {i} attempt {attempt} failed: {e}", file=sys.stderr)
                continue
            got = 0
            for line in text.splitlines():
                parts = line.strip().split()
                if len(parts) != 2:
                    continue
                name, cl = parts
                name = name.lstrip("-* ").strip()
                cl = cl.strip().strip(".,")
                if cl in CLUSTERS and any(b["name"] == name for b in batch):
                    result[name] = cl
                    got += 1
            if got == len(batch):
                break
            print(f"batch {i} got {got}/{len(batch)}, retrying", file=sys.stderr)
        for b in batch:
            result.setdefault(b["name"], "09_epistemic_synthesis")
        print(f"  {i + len(batch)}/{len(todo)}", file=sys.stderr)

    json.dump(dict(sorted(result.items())), open(OUT, "w"), indent=1)
    counts = {}
    for c in result.values():
        counts[c] = counts.get(c, 0) + 1
    print(json.dumps(counts, indent=1))
    missing = [i["name"] for i in items if i["name"] not in result]
    print("unclassified:", missing, file=sys.stderr)


if __name__ == "__main__":
    main()
