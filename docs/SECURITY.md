# Segurança: excalidraw-icons-mcp

Preset: médio (inferido, confirmar): há upload e leitura/escrita de arquivo local, sem login.
Política de reporte: `SECURITY.md` na raiz.

## O que protegemos
Os arquivos da máquina de quem roda o MCP, o conteúdo dos diagramas (podem descrever
infraestrutura privada) e a cadeia de publicação das imagens e do pacote.

## Quem é o atacante
- Uma página aberta no navegador de quem roda o canvas, falando com `127.0.0.1`.
- Alguém na rede quando o canvas sobe com `HOST=0.0.0.0` (Docker).
- Conteúdo malicioso vindo de fora: biblioteca da comunidade, SVG do Iconify, `.excalidraw` importado.
- Dependência ou GitHub Action comprometida.

## O que NÃO é preocupação aqui
- Não há conta, login, pagamento nem dado de usuário persistido: o estado é em memória.
- TLS no canvas em loopback. Quem expuser na rede coloca um proxy na frente.
- Autenticação dentro do canvas, enquanto ele for ferramenta local de um usuário (inferido, confirmar).

## Regras
- Padrão é escutar só em `127.0.0.1` (`test:bind`). Não mudar o padrão.
- Caminho vindo de ferramenta MCP passa por `sanitizeFilePath`. Nome de cache passa por `cachePath`.
- Não acrescentar CORS aberto.
- Actions pinadas por SHA. Imagem roda sem root. Gates de CI e segurança antes de publicar.

## Lacunas conhecidas
- O WebSocket confere o `Origin` (`src/utils/wsOrigin.ts`). Cliente sem `Origin` é aceito, e a API REST segue sem autenticação.

## Diferenças do preset
Sem hash de senha, rate limit de login nem auditoria de admin: não existem essas superfícies.
