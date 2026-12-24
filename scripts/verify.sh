#!/usr/bin/env bash
# Prova de ponta a ponta: tipos, testes, navegador, imagens Docker e um fluxo MCP real.
# KEEP=1 deixa o canvas de pé para olhar no navegador.
set -euo pipefail
cd "$(dirname "$0")/.."

projeto="verify-excalidraw-$(git rev-parse --abbrev-ref HEAD | tr '[:upper:]' '[:lower:]' | tr -c 'a-z0-9\n' '-')"
compose=(docker compose -p "$projeto" -f scripts/verify.compose.yml)

falhou() {
  echo "FAIL: $1"
  exit 1
}

derrubar() {
  if [ -n "${KEEP:-}" ]; then
    echo "de pé. Derrubar: ${compose[*]} --profile mcp down -v --rmi local"
  else
    "${compose[@]}" --profile mcp down -v --rmi local >/dev/null 2>&1 || true
  fi
}

[ -d node_modules ] || npm ci || falhou "npm ci"
npm run type-check || falhou "type-check"
npm run test:ci || falhou "test:ci"
npm run test:e2e:ci || falhou "test:e2e:ci (sem Chromium? npx playwright install chromium)"

trap derrubar EXIT
"${compose[@]}" --profile mcp build || falhou "build das imagens"
"${compose[@]}" up -d canvas || falhou "subir o canvas"
url="http://$("${compose[@]}" port canvas 3000)"

pronto=
for _ in $(seq 1 60); do
  if curl -sf "$url/health" >/dev/null; then pronto=1; break; fi
  sleep 1
done
[ -n "$pronto" ] || { "${compose[@]}" logs canvas; falhou "$url/health não respondeu em 60s"; }
curl -sf "$url/" >/dev/null || falhou "página inicial do canvas"

node scripts/verify-flow.mjs "$url" "${compose[@]}" --profile mcp run --rm -T mcp || falhou "fluxo MCP"

echo "canvas: $url"
echo "PASS"
