#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
[[ -d node_modules ]] || npm ci
case "${1:-}" in
 --release) npm run release ;;
 --check) npm run check ;;
 --emulators)
   # No Windows, prefira as ferramentas locais do próprio projeto.
   for jdk in "$PWD"/.cache/firebase-testing-jdk/jdk-*; do
     if [[ -d "$jdk/bin" ]]; then export PATH="$jdk/bin:$PATH"; break; fi
   done
   cli=(firebase)
   local_cli=.cache/firebase-testing/node_modules/firebase-tools/lib/bin/firebase.js
   if [[ -f "$local_cli" ]]; then cli=(node "$local_cli"); fi
   args=()
   if [[ -f backups/emulador/firebase-export-metadata.json ]]; then args+=(--import=backups/emulador); fi
   "${cli[@]}" emulators:start --only auth,firestore --project demo-viaja-junto "${args[@]}" --export-on-exit=backups/emulador ;;
 "") [[ -f .env.development.local ]] || cp .env.example .env.development.local
     npm run dev ;;
 *) echo "Uso: ./run.sh [--emulators | --check | --release]"; exit 2 ;;
esac
