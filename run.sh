#!/usr/bin/env bash
set -Eeuo pipefail

# Permite também iniciar diretamente pelo bash.exe do MSYS2.
case "${OSTYPE:-}" in msys*|cygwin*) export PATH="/usr/bin:$PATH" ;; esac

cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

port="${PORT:-3000}"
install_mode="auto"
open_browser=true
deploy_mode=""

usage() {
  cat <<'HELP'
Uso: ./run.sh [--deploy | --deploy-check] [--port NUMERO] [--install | --skip-install] [--no-open]

Prepara o Node/npm, instala dependências quando necessário, compila o site
estático, gera o ZIP em releases/ e abre http://localhost:3000 para teste.

  --deploy        Testa, gera o ZIP, salva dados e regras e atualiza o Firestore de produção.
  --deploy-check  Faz os mesmos testes e backup sem publicar regras.
  --verify-backup PASTA   Confere a cópia local sem acessar o Firebase.
  --restore-backup PASTA  Simula a restauração. Para gravar, acrescente --confirm-restore ID_DO_PROJETO.
  --port NUMERO   Usa outra porta (também aceita a variável PORT).
  --install       Reinstala as dependências usando o package-lock.json.
  --skip-install  Usa as dependências já instaladas.
  --no-open       Não abre o navegador automaticamente.
  --emulators     Inicia Auth e Firestore locais com backup na saída.
  --check         Verifica tipos, rateio, instalação, servidor, ZIP e documentação.
  --release       Valida, compila e gera o ZIP sem abrir o servidor.
  --help          Mostra esta ajuda.

Encerre o servidor com Ctrl+C.
HELP
}

fail() { printf '\nErro: %s\n' "$*" >&2; exit 1; }
trap 'printf "\nFalha ao executar o script (linha %s).\n" "$LINENO" >&2' ERR

while (( $# )); do
  case "$1" in
    --verify-backup|--restore-backup)
      [[ -z "$deploy_mode" && $# -ge 2 && -n "$2" ]] || fail 'Informe a pasta do backup.'
      deploy_mode="$1"; backup_folder="$2"; shift 2
      restore_args=()
      if (( $# )); then
        [[ "$deploy_mode" == --restore-backup && $# == 2 && "$1" == --confirm-restore && -n "$2" ]] || fail 'Confirmação inválida.'
        restore_args=("$2"); shift 2
      fi ;;
    --emulators|--release|--check|--deploy|--deploy-check)
      [[ -z "$deploy_mode" ]] || fail 'Escolha somente um modo de deploy.'
      deploy_mode="$1"; shift ;;
    --port) [[ $# -ge 2 ]] || fail 'Informe a porta após --port.'; port="$2"; shift 2 ;;
    --install) install_mode="always"; shift ;;
    --skip-install) install_mode="never"; shift ;;
    --no-open) open_browser=false; shift ;;
    --help|-h) usage; exit 0 ;;
    *) fail "Opção desconhecida: $1. Use --help." ;;
  esac
done
[[ "$port" =~ ^[0-9]{1,5}$ ]] || fail 'A porta deve ser um número entre 1 e 65535.'
port=$((10#$port))
(( port >= 1 && port <= 65535 )) || fail 'A porta deve estar entre 1 e 65535.'

# O MSYS2 pode iniciar com um PATH que não inclui o Node.js do Windows.
case "${OSTYPE:-}" in
  msys*|cygwin*)
    if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
      for candidate in "${NVM_SYMLINK:-}" "${ProgramFiles:-C:\Program Files}/nodejs" "${LOCALAPPDATA:-}/Programs/nodejs"; do
        [[ -n "$candidate" ]] || continue
        node_dir="$(cygpath -u "$candidate")"
        if [[ -f "$node_dir/node.exe" && -f "$node_dir/npm" ]]; then
          export PATH="$node_dir:$PATH"
          hash -r
          break
        fi
      done
    fi
    ;;
esac
command -v node >/dev/null 2>&1 || fail 'Instale o Node.js LTS (com npm) e execute novamente.'
command -v npm >/dev/null 2>&1 || fail 'npm não encontrado. Instale o Node.js LTS com npm.'
node -e 'const [major, minor] = process.versions.node.split(".").map(Number); if (major < 24) { console.error("É necessário Node.js 24 ou superior; prefira a versão LTS."); process.exit(1); }'
printf 'Node: %s | npm: %s\n' "$(node --version)" "$(npm --version)"

if [[ "$deploy_mode" == --verify-backup ]]; then
  exec node scripts/firestore-data.cjs "$deploy_mode" "$backup_folder"
fi

# Um fingerprint evita reinstalar tudo quando o ambiente e o lockfile não mudaram.
export npm_config_cache="$PWD/.cache/npm"
stamp_file="node_modules/.run-dependencies.sha256"
fingerprint="$(node -e 'const fs = require("node:fs"), crypto = require("node:crypto"); const hash = crypto.createHash("sha256"); for (const file of ["package.json", "package-lock.json"]) hash.update(fs.readFileSync(file)); hash.update(process.version + process.platform + process.arch); console.log(hash.digest("hex"));')"
previous_fingerprint=""
[[ ! -f "$stamp_file" ]] || previous_fingerprint="$(cat "$stamp_file")"

if [[ "$install_mode" == 'always' || ( "$install_mode" == 'auto' && ( "$fingerprint" != "$previous_fingerprint" || ! -f node_modules/next/package.json ) ) ]]; then
  printf '\nInstalando dependências do projeto...\n'
  npm ci --include=dev --no-audit --no-fund
  printf '%s\n' "$fingerprint" > "$stamp_file"
fi
[[ -f node_modules/next/package.json ]] || fail 'Dependências ausentes. Execute ./run.sh --install.'

if [[ "$deploy_mode" == --check ]]; then exec npm run check; fi
if [[ "$deploy_mode" == --release ]]; then exec npm run release; fi
if [[ -n "$deploy_mode" ]]; then
  tools=.cache/firebase-testing
  if ! node -e 'if(require("./.cache/firebase-testing/node_modules/firebase-tools/package.json").version!=="14.27.0")process.exit(1)' 2>/dev/null; then
    npm install --prefix "$tools" --no-save --no-package-lock --no-audit --no-fund firebase-tools@14.27.0
  fi
  if [[ "$deploy_mode" == --restore-backup ]]; then
    exec node scripts/firestore-data.cjs "$deploy_mode" "$backup_folder" "${restore_args[@]}"
  fi
  if ! command -v java >/dev/null 2>&1; then
    for jdk in "${JAVA_HOME:-}" .cache/firebase-testing-jdk/jdk-*; do
      if [[ -n "$jdk" && ( -f "$jdk/bin/java.exe" || -f "$jdk/bin/java" ) ]]; then
        jdk_bin="$(cd "$jdk/bin" && pwd)"
        export PATH="$jdk_bin:$PATH"
        break
      fi
    done
  fi
  command -v java >/dev/null 2>&1 || fail 'Instale o JDK 21 e coloque java no PATH para testar o Firestore.'
  if [[ "$deploy_mode" == --emulators ]]; then
    args=()
    if [[ -f backups/emulador/firebase-export-metadata.json ]]; then args+=(--import=backups/emulador); fi
    exec node "$tools/node_modules/firebase-tools/lib/bin/firebase.js" emulators:start --only auth,firestore --project demo-viaja-junto "${args[@]}" --export-on-exit=backups/emulador
  fi
  export NEXT_PUBLIC_USE_FIREBASE_EMULATORS=false
  npm run check
  rules_hash="$(node scripts/deploy-rules.cjs --hash)"
  node "$tools/node_modules/firebase-tools/lib/bin/firebase.js" emulators:exec \
    --config firebase.deploy.json --only auth,firestore --project demo-viaja-junto-deploy \
    "node scripts/test-firestore.cjs"
fi

if [[ -z "$deploy_mode" ]]; then npm run check; fi
printf '\nCompilando a versão estática...\n'
npm run build
[[ -f out/index.html ]] || fail 'O build não gerou out/index.html.'

printf '\nGerando o ZIP para a HostGator...\n'
node scripts/package-static.cjs

if [[ -n "$deploy_mode" ]]; then
  node scripts/firestore-data.cjs --backup
  node scripts/deploy-rules.cjs "$deploy_mode" "$rules_hash"
  printf "\nZIP pronto para envio manual à HostGator.\n"
  exit 0
fi

printf '\nIniciando o teste local da pasta out...\n'
if [[ "$open_browser" == true ]]; then
  exec node scripts/serve-static.cjs "$port"
else
  exec node scripts/serve-static.cjs "$port" --no-open
fi
