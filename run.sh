#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
[[ -d node_modules ]] || npm ci
case "${1:-}" in
 --release) npm run release ;;
 --check) npm run check ;;
 --emulators)
   args=()
   if [[ -f backups/emulador/firebase-export-metadata.json ]]; then args+=(--import=backups/emulador); fi
   firebase emulators:start --only auth,firestore --project demo-viaja-junto "${args[@]}" --export-on-exit=backups/emulador ;;
 "") [[ -f .env.development.local ]] || cp .env.example .env.development.local
     npm run dev ;;
 *) echo "Uso: ./run.sh [--emulators | --check | --release]"; exit 2 ;;
esac
