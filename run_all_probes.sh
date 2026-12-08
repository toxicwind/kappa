#!/usr/bin/env bash
set -euo pipefail

# probe-completions across every Buffered model in the catalog.
# Key comes from the environment (kryptos keyring / .env) — never hardcoded.
: "${FREEINFERENCE_API_KEY:?set FREEINFERENCE_API_KEY (env / kryptos keyring)}"
cd /home/toxic/pens/olympus/product/kappa

# Get list of model ids from the catalog via fuzz-models output.
mapfile -t MODELS < <(
  bun scripts/fuzz-models.ts 2>&1 \
    | python3 -c 'import sys, re; print("\n".join(re.findall(r"\"id\":\"([^\"]+)\"", sys.stdin.read())))' \
    | head -20
)

echo "Models found: ${#MODELS[@]}"
[ "${#MODELS[@]}" -gt 0 ] || { echo "no models — catalog probe returned nothing"; exit 1; }

for model in "${MODELS[@]}"; do
    echo "=== Probing $model ==="
    FI_MODEL="$model" bun scripts/probe-completions.ts 2>&1
done
