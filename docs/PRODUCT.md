# Produto: excalidraw-icons-mcp

## O que é e para quem
Servidor MCP que deixa um agente de IA desenhar diagramas de arquitetura no Excalidraw com
ícones reais de fornecedores, num canvas ao vivo que o agente consegue ler e ajustar.
Fork que cresceu a partir de `yctimlin/mcp_excalidraw`, licença MIT.

## Quem é o cliente (quem decide, quem usa)
Quem decide: o mantenedor do repositório. Quem usa: pessoas com um cliente MCP
(Claude, Cursor, Codex) que querem diagramas de arquitetura (inferido, confirmar).

## O que é sucesso
Diagrama correto e legível em poucas chamadas, instalável por imagem de container ou clone
(inferido, confirmar).

## Ambientes
| Ambiente | URL | O que publica nele |
|---|---|---|
| Local | `http://127.0.0.1:3000` (canvas) | `npm run canvas` ou `docker compose up -d --build` |
| Imagens | `ghcr.io/iagogfe/excalidraw-icons-mcp` e `-canvas` | merge na `main` e tags `v*.*.*` (workflow Docker) |
| npm | nome reservado, nunca publicado | release publicada ou disparo manual |

Não há staging nem instância hospedada.

## Princípios (decisões que valem para tudo)
- Ícone oficial em vez de retângulo genérico.
- Poucas chamadas: criação em lote.
- O canvas é uma ferramenta local, em loopback por padrão.

## Fora do escopo
Hospedar o canvas como serviço multiusuário e redistribuir packs de ícones com licença
restrita (inferido, confirmar).
