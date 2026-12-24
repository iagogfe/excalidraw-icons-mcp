# Design: excalidraw-icons-mcp

## Fonte de verdade visual (protótipo, Figma, artifact)
A UI é o componente Excalidraw (`frontend/src/App.tsx`) com uma barra própria de status e
sincronização. Não há protótipo à parte.

## Marca (cores, fontes, logo)
Sem marca própria. Cores e formas dos diagramas seguem `src/diagramConventions.ts`, por domínio.

## Regras (ex.: confirmação pelo modal do site, nunca alert do navegador)
- Confirmação usa modal da própria página, nunca `alert`/`confirm` (inferido, confirmar).
- Ícone oficial entra sozinho, com o rótulo abaixo, sem caixa de fundo.

## Telas que o cliente vê
O canvas e as imagens exportadas.
