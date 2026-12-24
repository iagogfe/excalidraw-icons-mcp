---
name: verify
description: Use antes de dizer que uma mudança neste repo está pronta, ao terminar uma feature, bug ou ajuste visual, ou quando pedirem para testar, validar ou conferir o app rodando.
---

# Verify (excalidraw-icons-mcp)

1. `bash scripts/verify.sh`. Tem que terminar com PASS. Sem Chromium, os testes de navegador
   falham: instale com `npx playwright install chromium`.
2. Mudou o canvas: `KEEP=1 bash scripts/verify.sh`, abrir a URL impressa no navegador e tirar
   screenshot em desktop e 390px. Olhar o screenshot antes de dizer pronto. Depois derrubar
   com o comando que o script imprime.
3. Mudou desenho de diagrama: exportar PNG e olhar cada diagrama em resolução cheia.
4. Depois do merge: conferir o run do workflow Docker e o teste de fumaça.

Falhou → corrigir e rodar de novo. Não entregue com FAIL nem sem ter rodado.
