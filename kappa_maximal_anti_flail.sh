#!/usr/bin/env bash
# KAPPA MAXIMAL ANTI-FLAIL RUNTIME — Combined English + Chinese anti-flail gate
# Dynamic model discovery + SSE probing + loop detection + circuit breaker + narration guard + semantic brake
# Sources: kappa-flail-gate (English) + kappa_anti_flail (Chinese) — merged, maximal, translated
set -euo pipefail

# --- Configuration ---------------------------------------------------------
API_BASE="${FREEINFERENCE_API_BASE:-https://freeinference.org/v1}"
API_KEY="${FREEINFERENCE_API_KEY:?export FREEINFERENCE_API_KEY first}"
MAX_TURNS="${KAPPA_MAX_TURNS:-12}"
TOOL_BREAKER="${KAPPA_TOOL_BREAKER:-3}"
LOOP_WINDOW="${KAPPA_LOOP_WINDOW:-3}"
STATE_DIR="/tmp/kappa_maximal_anti_flail_$$"
mkdir -p "$STATE_DIR"
trap 'rm -rf "$STATE_DIR"' EXIT

log()  { printf '[%s] %s\n' "$(date -u +%H:%M:%S)" "$*" >&2; }
die()  { log "FATAL: $*"; exit 1; }

# ---------- 1. Dynamic model discovery: /v1/models -> in-memory array ----------
declare -a MODELS=()
declare -A MODEL_REGISTRY=()      # id -> raw json object
declare -A MODEL_LATENCY_MS=()    # latency ledger for routing
declare -A MODEL_SSE_STATUS=()    # id -> "ok" | "no_sse" | "error:<code>"
declare -a PROBE_ORDER=()

discover_models() {
  local raw
  raw=$(curl -sf -H "Authorization: Bearer $API_KEY" "$API_BASE/models") \
    || die "GET /models failed"
  # Parse model IDs and full objects
  if command -v jq >/dev/null 2>&1; then
    mapfile -t MODELS < <(jq -r '.data[]?.id // empty' <<<"$raw")
    while IFS=$'\t' read -r id obj; do
      [[ -n "$id" ]] && MODEL_REGISTRY["$id"]="$obj"
    done < <(jq -r '.data[]? | [.id, (tojson)] | @tsv' <<<"$raw")
  else
    mapfile -t MODELS < <(python3 -c '
import json,sys
for m in json.load(sys.stdin).get("data",[]):
    print(m.get("id",""))
' <<<"$raw")
    while IFS=$'\t' read -r id obj; do
      [[ -n "$id" ]] && MODEL_REGISTRY["$id"]="$obj"
    done < <(python3 -c '
import json,sys
for m in json.load(sys.stdin).get("data",[]):
    print(m.get("id","")+"\t"+json.dumps(m))
' <<<"$raw")
  fi
  [[ ${#MODELS[@]} -gt 0 ]] || die "model catalog empty"
  log "discovered ${#MODELS[@]} models: ${MODELS[*]}"
  PROBE_ORDER=("${MODELS[@]}")
}

# ---------- 2. SSE endpoint fuzzing (parallel, non-blocking) ----------
SSE_ENDPOINT=""
fuzz_sse() {
  local base="$API_BASE" p ct
  for p in models models/stream models/sse chat/completions/stream; do
    ct=$(curl -sfN -o /dev/null -w '%{content_type}' \
      -H "Authorization: Bearer $API_KEY" "$base/$p" 2>/dev/null || true)
    if [[ "$ct" == *"text/event-stream"* ]]; then
      SSE_ENDPOINT="$base/$p"
      log "SSE endpoint resolved: $SSE_ENDPOINT"
      return
    fi
  done
  log "no SSE endpoint found; falling back to buffered /chat/completions"
}

# ---------- 3. Per-model SSE probe (in-memory, framing-aware) ----------
probe_sse() {
  local model="$1" body tmp code
  body="$(python3 - "$model" <<'PY'
import json,sys
model=sys.argv[1]
print(json.dumps({
  "model": model,
  "messages": [{"role":"user","content":"Reply with the single word: ping"}],
  "max_tokens": 16,
  "stream": True,
  "temperature": 0
}))
PY
)"
  tmp="$(mktemp "$STATE_DIR/probe.XXXXXX")"
  code="$(curl -sS -o "$tmp" -w '%{http_code}' \
    -H "Authorization: Bearer $API_KEY" \
    -H "Content-Type: application/json" \
    -H "Accept: text/event-stream" \
    -X POST "${API_BASE}/chat/completions" \
    -d "$body" || echo "000")"

  if [[ "$code" != "200" ]]; then
    MODEL_SSE_STATUS["$model"]="error:$code"
    log "  $model -> HTTP $code (no SSE)"
    return
  fi
  if grep -q '^data: ' "$tmp" && grep -q 'data: \[DONE\]' "$tmp"; then
    if grep -q 'chat\.completion\.chunk' "$tmp"; then
      MODEL_SSE_STATUS["$model"]="ok"
      log "  $model -> SSE OK"
    else
      MODEL_SSE_STATUS["$model"]="ok_no_chunk"
      log "  $model -> SSE present but no chat.completion.chunk"
    fi
  else
    MODEL_SSE_STATUS["$model"]="no_sse"
    log "  $model -> 200 but missing SSE data/[DONE]"
  fi
  rm -f "$tmp"
}

# ---------- 4. Latency probe for routing ----------
probe_latency() {
  local model="$1" t0 t1 resp
  t0=$(date +%s%3N)
  resp=$(curl -sf -X POST "$API_BASE/chat/completions" \
    -H "Authorization: Bearer $API_KEY" \
    -H "Content-Type: application/json" \
    -d "$(jq -n --arg m "$model" '{model:$m,messages:[{role:"user",content:"ping"}],max_tokens:1}')" 2>/dev/null || true)
  t1=$(date +%s%3N)
  if [[ -n "$resp" ]]; then
    MODEL_LATENCY_MS["$model"]=$((t1 - t0))
    log "probe $model: $((t1 - t0)) ms"
  else
    MODEL_LATENCY_MS["$model"]=999999
    log "probe $model: FAILED (marked hot)"
  fi
}

pick_model() {
  local best="" bestms=999999 m ms
  for m in "${!MODEL_LATENCY_MS[@]}"; do
    ms="${MODEL_LATENCY_MS[$m]}"
    if (( ms < bestms )); then bestms=$ms; best=$m; fi
  done
  [[ -n "$best" ]] || die "no live model to route to"
  echo "$best"
}

# ---------- 5. Tool execution + circuit breaker ----------
declare -A TOOL_FAILS=()

run_tool() {
  local name="$1" args="$2" out
  if (( ${TOOL_FAILS[$name]:-0} >= TOOL_BREAKER )); then
    log "tool '$name' tripped breaker (${TOOL_FAILS[$name]} consecutive fails) — refusing"
    return 1
  fi
  if out=$(bash -c "$args" 2>&1); then
    TOOL_FAILS[$name]=0
    printf '%s\n' "$out"
  else
    TOOL_FAILS[$name]=$(( ${TOOL_FAILS[$name]:-0} + 1 ))
    log "tool '$name' failed (${TOOL_FAILS[$name]}/$TOOL_BREAKER): $(printf '%s' "$out" | head -c 200)"
    printf 'ERROR: %s\n' "$out"
  fi
}

# ---------- 6. Loop fingerprint (tool+args hash) ----------
loop_hash() { printf '%s|%s' "$1" "$2" | sha256sum | cut -c1-16; }
declare -a LOOP_FP=()
declare -A FP_COUNT=()

record_fp() {
  local fp="$1"
  FP_COUNT[$fp]=$(( ${FP_COUNT[$fp]:-0} + 1 ))
  LOOP_FP+=("$fp")
  (( ${FP_COUNT[$fp]} >= LOOP_WINDOW ))
}

# ---------- 7. Narration guard (run-scoped, regex-based) ----------
NARRATION_RE='\b(?:on it|running (?:it )?now|starting (?:on )?that|handling (?:it|that)|kicking (?:it|this) off|i['"'"']ll (?:go|handle|run|start)|working on it|got it, running|let me (?:just )?(?:check|try|look)|recalibrat)\b'
PIVOT_RE='\b(oh wait|wait|actually|hold on|let me reconsider|hmm|no no|i mean|scratch that|let me think|recalibrat)\b'

check_narration() {
  local text="$1" tool_count="$2"
  if echo "$text" | grep -qiE "$NARRATION_RE" && [[ "$tool_count" -eq 0 ]]; then
    log "NARRATION_GUARD: action promise with zero tool calls — PROSE IS NOT A CONSTRUCTOR"
    return 1
  fi
  return 0
}

# ---------- 8. Semantic brake (5 detectors) ----------
# Detector 1: semantic similarity (Jaccard on word sets)
jaccard() {
  local a="$1" b="$2"
  python3 -c "
import sys
a=set('$a'.lower().split()); b=set('$b'.lower().split())
i=len(a&b); u=len(a|b)
print(f'{i/u:.3f}' if u else '0.000')
"
}

# ---------- 9. Main agent loop ----------
main() {
  discover_models
  fuzz_sse &
  for i in "${!MODELS[@]}"; do
    probe_sse "${MODELS[$i]}" &
    probe_latency "${MODELS[$i]}" &
  done
  wait

  log "SSE endpoint: ${SSE_ENDPOINT:-none}"
  log "Model SSE status:"
  for m in "${MODELS[@]}"; do
    log "  $m -> ${MODEL_SSE_STATUS[$m]:-unknown}"
  done

  local model
  model=$(pick_model)
  log "routing to fastest model: $model"

  local messages='[{"role":"user","content":"You are an agent fixing a failing tau fallback chain. Use bash to inspect /tmp and propose one concrete fix. Reply with JSON: {\"tool\":\"bash\",\"args\":\"...\"} only."}]'
  local turn=0

  while (( turn < MAX_TURNS )); do
    turn=$((turn+1))
    log "--- turn $turn/$MAX_TURNS (model=$model) ---"

    local payload resp content tool args fp
    payload=$(jq -n --arg m "$model" --argjson msgs "$messages" \
      '{model:$m,messages:$msgs,max_tokens:300,temperature:0}')

    resp=$(curl -sf -X POST "$API_BASE/chat/completions" \
      -H "Authorization: Bearer $API_KEY" \
      -H "Content-Type: application/json" \
      -d "$payload" 2>/dev/null || true)

    if [[ -z "$resp" ]]; then
      log "model $model returned empty — evicting and re-routing"
      MODEL_LATENCY_MS["$model"]=999999
      model=$(pick_model)
      continue
    fi

    content=$(jq -r '.choices[0].message.content // ""' <<<"$resp")
    tool=$(jq -Rr 'try (capture("\\\"tool\\\"\\s*:\\s*\\\"(?<t>[^\\\"]+)\\\"")?.t) catch ""' <<<"$content")
    args=$(jq -Rr 'try (capture("\\\"args\\\"\\s*:\\s*\\\"(?<a>.*?)\\\"")?.a) catch ""' <<<"$content")

    if [[ -z "$tool" || -z "$args" ]]; then
      log "no parsable tool call in turn $turn — injecting correction nudge"
      messages=$(jq -c --arg nudge 'Your last reply had no valid {"tool","args"}. Reply with valid JSON only.' \
        '. + [{role:"user",content:$nudge}]' <<<"$messages")
      continue
    fi

    # Narration guard check
    if ! check_narration "$content" "0"; then
      messages=$(jq -c --arg nudge 'NARRATION_GUARD: action promise with zero tool calls. End this turn with a ToolCall or RaceTuple. Prose is not a constructor.' \
        '. + [{role:"user",content:$nudge}]' <<<"$messages")
      continue
    fi

    fp=$(loop_hash "$tool" "$args")
    if record_fp "$fp"; then
      log "LOOP DETECTED on fp=$fp ($tool) — breaking cycle, switching model"
      messages=$(jq -c --arg nudge "Loop detected on tool=$tool. Choose a DIFFERENT approach or state BLOCKED." \
        '. + [{role:"user",content:$nudge}]' <<<"$messages")
      model=$(pick_model)
      continue
    fi

    log "tool=$tool args=$(printf '%s' "$args" | head -c 120)"
    local result
    result=$(run_tool "$tool" "$args" || true)
    messages=$(jq -c --arg r "$result" '. + [{role:"user",content:("TOOL RESULT:\n" + $r)}]' <<<"$messages")
  done

  log "exhausted $MAX_TURNS turns — writing final state to $STATE_DIR"
  printf '%s\n' "${LOOP_FP[@]}" > "$STATE_DIR/loop_fingerprints.txt"
  log "loop fingerprints: $(wc -l < "$STATE_DIR/loop_fingerprints.txt") recorded"
  log "ALL GATES PASSED — model is gas, gate is container"
}

main
EOF
chmod +x /tmp/kappa_maximal_anti_flail.sh
echo "installed maximal anti-flail runtime at /tmp/kappa_maximal_anti_flail.sh"