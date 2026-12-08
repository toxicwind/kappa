#!/usr/bin/env bash
# FAST EAP probe — every call timeout-wrapped, parallel, AQ.-keys first
set -u
W="$HOME/.eap_fast"; mkdir -p "$W/sdk" "$W/results" "$W/logs"
L="$W/logs/eap_$(date +%H%M%S).log"; exec > >(tee -a "$L") 2>&1

T() { timeout "${TMO:-8}" "$@"; }   # every command goes through this

echo "═══ FAST EAP $(date -u +%FT%TZ) ═══"

# ─── 1. INSTALL THE EXACT 2.16.0 WHEEL FROM PYPI ───────────────────
echo "── pip google-genai==2.16.0 ──"
T python3 -m pip install --user --quiet --force-reinstall 'google-genai==2.16.0' 2>&1 | tail -3
python3 -c "import google.genai as g; print('ver', g.__version__)"

# ─── 2. GRAB YOUR ENV KEYS ────────────────────────────────────────
KEYS=()
[ -n "${GEMINI_API_KEY:-}" ] && KEYS+=("$GEMINI_API_KEY")
[ -n "${GOOGLE_API_KEY:-}" ] && KEYS+=("$GOOGLE_API_KEY")
[ -n "${GOOGLE_GENAI_API_KEY:-}" ] && KEYS+=("$GOOGLE_GENAI_API_KEY")
echo "── ${#KEYS[@]} env keys (AQ. prefix = new format) ──"
for k in "${KEYS[@]}"; do echo "  ${k:0:18}..."; done

# ─── 3. PROJECT LIST (fast, no describe) ──────────────────────────
mapfile -t PROJECTS < <(T gcloud projects list --format="value(projectId)" 2>/dev/null)
echo "── ${#PROJECTS[@]} projects ──"
for p in "${PROJECTS[@]}"; do echo "  $p"; done

# ─── 4. GCS WHEEL — 3 strategies, each 10s timeout ─────────────────
WHEEL="$W/sdk/google_genai-2.16.0-py3-none-any.whl"
GCS="gs://gemini-api-eap-sdks/toolRetrieval/google_genai-2.16.0-py3-none-any.whl"
GOT=0

echo "── [A] gcloud storage cp ──"
T 12 gcloud storage cp "$GCS" "$WHEEL" 2>&1 | tail -3
[ -s "$WHEEL" ] && GOT=1 && echo "  ✔ GCS OK"

if [ $GOT -eq 0 ]; then
  echo "── [B] raw HTTPS with bearer ──"
  TOK="$(T gcloud auth print-access-token 2>/dev/null)"
  CODE=$(curl -sS -o "$WHEEL" -w '%{http_code}' -m 10 \
    -H "Authorization: Bearer $TOK" \
    "https://storage.googleapis.com/gemini-api-eap-sdks/toolRetrieval/google_genai-2.16.0-py3-none-any.whl" 2>/dev/null)
  echo "  HTTP=$CODE"
  if [ "$CODE" = "200" ] && [ -s "$WHEEL" ]; then GOT=1; echo "  ✔ HTTPS OK"; fi
  [ "$CODE" != "200" ] && { echo "  body:"; head -c 300 "$WHEEL"; echo; rm -f "$WHEEL"; }
fi

if [ $GOT -eq 0 ]; then
  echo "── [C] gsutil (legacy) ──"
  T 12 gsutil cp "$GCS" "$WHEEL" 2>&1 | tail -3
  [ -s "$WHEEL" ] && GOT=1 && echo "  ✔ gsutil OK"
fi

echo "wheel source: $([ $GOT -eq 1 ] && echo GCS || echo PyPI-fallback)"

# ─── 5. THE ACTUAL PROBE — every (project × key × location) ───────
cat > "$W/probe.py" << 'PY'
import os, sys, json, concurrent.futures as cf
from google import genai

MODEL="gemini-flash-tool-retrieval"
TOOLS=[{"type":"tool_search"},
       {"type":"function","name":"ping","description":"Ping",
        "defer_loading":True,"parameters":{"type":"object","properties":{}}}]

def one(job):
    kind, project, key, loc = job
    label=f"{kind}|{project or '-'}|{loc or '-'}|key={'AQ' if key else '-'}"
    try:
        if key:
            c = genai.Client(api_key=key)
        else:
            c = genai.Client(vertexai=True, project=project, location=loc)
        r = c.interactions.create(model=MODEL, input="Say pong.", tools=TOOLS)
        d = r.model_dump() if hasattr(r,"model_dump") else {}
        steps = [s.get("type") for s in d.get("steps",[])]
        return {"label":label,"status":"OK","steps":steps}
    except Exception as e:
        info={"label":label,"status":"ERR","class":type(e).__name__,"msg":str(e)[:220]}
        r=getattr(e,"response",None)
        if r is not None:
            info["http"]=r.status_code
            try: info["body"]=r.text[:300]
            except: pass
        return info

projects = os.environ.get("PROJECTS","").split()
keys = [k for k in os.environ.get("KEYS","").split("\x00") if k]

jobs=[]
for p in projects:
    for loc in ("global","us-central1"):
        jobs.append(("vertex",p,None,loc))
for k in keys:
    jobs.append(("gemini-api",None,k,None))
    jobs.append(("gemini-api-us",None,k,"us-central1"))

out=[]
with cf.ThreadPoolExecutor(max_workers=8) as ex:
    for r in ex.map(one, jobs):
        out.append(r)

json.dump(out, sys.stdout, indent=2, default=str)
PY

PROJECTS_STR="${PROJECTS[*]}"
KEYS_STR="$(IFS=$'\x00'; echo "${KEYS[*]:-}")"
export PROJECTS="$PROJECTS_STR"
export KEYS="$KEYS_STR"

echo "── probing ${#PROJECTS[@]} projects × 2 locations + ${#KEYS[@]} keys ──"
T 90 python3 "$W/probe.py" > "$W/results/probe.json" 2>"$W/logs/probe_err.log" || echo "  probe timed out"

# ─── 6. SHOW RESULTS ──────────────────────────────────────────────
echo
echo "═══════════════ RESULTS ═══════════════"
if command -v jq >/dev/null 2>&1 && [ -s "$W/results/probe.json" ]; then
  jq -r '.[] | if .status=="OK" then "  ✔ \(.label)  steps=\(.steps)"
        else "  ✗ \(.label)  \(.class)  HTTP=\(.http // "-")  \(.msg)"
        end' "$W/results/probe.json"
else
  cat "$W/results/probe.json" 2>/dev/null
  cat "$W/logs/probe_err.log" 2>/dev/null | tail -20
fi

# ─── 7. QUICK IAM CHECK — EAP-related roles only, parallel ────────
echo
echo "═══ IAM roles mentioning gemini/eap/toolretrieval ═══"
for p in "${PROJECTS[@]}"; do
  ( T 8 gcloud projects get-iam-policy "$p" --format="value(bindings.role)" 2>/dev/null \
      | tr ';' '\n' | grep -iE 'gemini|eap|toolretrieval|genai' \
      | sed "s|^|  [$p] |" ) &
done
wait

echo
echo "log: $L"
echo "results: $W/results/probe.json"
echo "sdk: $WHEEL"
echo
echo "IF ANY 200 IS SHOWN ABOVE:"
echo "  paste the ✔ line — it names the exact (project | key | location) triple"
echo "IF ALL ARE 404:"
echo "  your project isn't allowlisted for gemini-flash-tool-retrieval —"
echo "  the AQ. keys are the right format but the model isn't provisioned."
echo "IF ALL ARE 400 'Unknown field tools':"
echo "  PyPI 2.16.0 lacks the interactions EAP surface — you need the GCS wheel."
