# excalidraw-icons-mcp

Cada linha deste arquivo existe porque um agente errou ou erraria isso. Errou de novo →
linha nova ou script. Linha que não previne erro → apagar. Conhecimento de feature vai
para `docs/`, lido quando a tarefa toca o assunto.

MCP server for Excalidraw with vendor-icon search (AWS/Azure/GCP/OCI/Kubernetes),
plus a canvas server the MCP talks to over HTTP. TypeScript, Node >= 20, npm.
Public repository, MIT.

- Install: `npm ci`
- Type check: `npm run type-check`
- Build: `npm run build` (frontend via Vite, server via tsc)
- Run locally: `npm run canvas` then point an MCP client at `dist/index.js`
- Tests: the `test:*` scripts are standalone probes (`scripts/*.mjs`), not a
  suite. There is no `npm test` yet — adding one is the single highest-value
  change to this repo's CI.
- Linter: none. The style gate is the only automated style check.

Distribution is by container image (`ghcr.io/iagogfe/excalidraw-icons-mcp` and
`-canvas`) and by cloning. The npm package name is reserved in `package.json`
but has never been published.

## CI

Five workflows, all self-contained (the fifth, `npm-publish.yml`, runs on release
or manual dispatch). The style gate is vendored under
`.github/actions/gate-estilo`, and changes to it have to be carried across by
hand when the shared implementation changes.

- `ci.yml` — build matrix (Node 20/22/24), testes determinísticos, E2E Playwright e style gate
- `security.yml` — Gitleaks, osv-scanner, Semgrep, CodeQL
- `docker.yml` — Hadolint, build, Trivy, publish to ghcr.io
- `scorecard.yml` — OpenSSF Scorecard (public repositories only)

Actions are pinned by full SHA with the version in a trailing comment; tags are
mutable and were the vector of the tj-actions and trivy-action attacks.
Dependabot bumps both together.

## Conventions

Rules tagged **[gate]** are measured on every PR by
`.github/actions/gate-estilo`, which compares this branch against the base and
fails if the count got worse. Old debt never blocks — only what the PR adds.
Where the gate threshold differs from the rule, the rule is the target and the
threshold is the point where you get interrupted. To exclude vendored or
generated code, list the globs in a `.gate-estilo-ignore` file at the root;
this repo does not need one today.

On a pull request from a fork the token is read-only, so the gate cannot post
its comment. It still runs and still fails — the table goes to the job summary.

The CI runs `test:ci` on Node 22 and `test:e2e:ci` with Chromium. The individual
`test:*` scripts remain useful for local feedback, while the style gate covers
the repository-wide heuristics described below. Comments, dependency design
and structure still depend on review rather than an automated rule.

## Verificação obrigatória

- Antes de dizer pronto: testes + `bash scripts/verify.sh` (skill `verify` em `.claude/skills/`).
- Mudou a UI do canvas: screenshot desktop e 390px em `http://127.0.0.1:<porta>`.
- Depois do merge, conferir o run do workflow Docker antes de dizer "publicado".

## Onde estão as coisas

- Produto e decisões: `docs/PRODUCT.md`. Segurança: `docs/SECURITY.md`. Design: `docs/DESIGN.md`.
- Não há staging nem app hospedado: merge na `main` publica as duas imagens no ghcr.io.

## Gotchas que já causaram erro

- `POST /api/elements/sync` apaga tudo e grava o que a aba mandou: aba desatualizada some com elementos.
- Seta presa (`startElementId`/`endElementId`) num elemento `line` quebra o frontend e o sync apaga o batch. Use `points` sem bind.
- Seta carregada com `points[0] != [0,0]` some no primeiro arraste (`test:arrow-drag`).
- Mermaid só converte no navegador: `npm run build` não prova bump de dependência, rode `test:e2e:ci`.
- Não rode `npm audit fix --force`: ele rebaixa o Excalidraw (breaking). Use `overrides` no `package.json`.
- Packs AWS/Azure/GCP/OCI em `icons/` são do usuário: nunca commitar (licença).
- Import/export de arquivo só dentro de `EXCALIDRAW_EXPORT_DIR` (padrão: cwd).
- Teste de fumaça resolve a imagem por `sha-<40 chars>`: manter `format=long` no `docker.yml`.
- O pacote npm `mcp-excalidraw-server` é de outra pessoa: nome e versão vêm do `package.json`.
- `docs/` e `.claude/` são ignorados: arquivo novo versionado ali precisa de exceção no `.gitignore`.
- O compose da raiz fixa `container_name` e a porta 3000: para testar use `scripts/verify.compose.yml`.

## Tarefas: Linear (fixo)

Linear, time `Labs (LAB)`, projeto `excalidraw-icons-mcp` (id `0dc8097c-5a5e-4be7-b0c0-fb350976152a`).
Todo trabalho tem card antes de começar. Card vai para In Progress quando o agente
começa, e para Done com o link da PR quando o merge entra. Branch e título da PR levam
o id (`LAB-123`). Texto do card em português simples: o board pode ser mostrado ao cliente.

## Code style

- Functions: 4-20 lines. Split if longer. **[gate]** — counted above 60 NLOC.
  The gate measures NLOC, not physical lines, so comments never make a
  function "long".
- Files: under 500 lines. Split by responsibility. **[gate]**
- One thing per function, one responsibility per module (SRP).
- Names: specific and unique. Avoid `data`, `handler`, `Manager`. **[gate]** —
  those three names are counted where they are declared, not where used.
  Prefer names that return <5 grep hits in the codebase.
- Types: explicit. No `any`, no `Dict`, no untyped functions. **[gate]** —
  the gate counts lines containing `any`, `@ts-ignore` or `@ts-expect-error`.
  Lines, not occurrences: `function f(x: any): any` counts once.
- No code duplication. Extract shared logic into a function/module.
  **[gate, informational]** — reported, never blocking: near-identical and
  identical blocks are hard to tell apart, and the wrong abstraction costs
  more than the duplication.
- Early returns over nested ifs. Max 2 levels of indentation. **[gate]** —
  approximated by cyclomatic complexity above 10, which is the closest thing
  a parser can measure.
- Exception messages must include the offending value and expected shape.

## Comments

- Keep your own comments. Don't strip them on refactor — they carry
  intent and provenance.
- Write WHY, not WHAT. Skip `// increment counter` above `i++`.
- Docstrings on public functions: intent + one usage example.
- Reference issue numbers / commit SHAs when a line exists because
  of a specific bug or upstream constraint.

## Tests

- Tests run with a single command: see the header of this file.
- Every new function gets a test. Bug fixes get a regression test.
- Mock external I/O (API, DB, filesystem) with named fake classes,
  not inline stubs.
- Tests must be F.I.R.S.T: fast, independent, repeatable,
  self-validating, timely.

## Dependencies

- Inject dependencies through constructor/parameter, not global/import.
- Wrap third-party libs behind a thin interface owned by this project.

## Structure

- Follow the framework's convention (Rails, Django, Next.js, etc.).
- Prefer small focused modules over god files.
- Predictable paths: controller/model/view, src/lib/test, etc.

## Formatting

- Use the language default formatter (`cargo fmt`, `gofmt`, `prettier`,
  `black`, `rubocop -A`). Don't discuss style beyond that.

## Logging

- Structured JSON when logging for debugging / observability.
- Plain text only for user-facing CLI output. **[gate]** — `console.log`
  outside the CLI directories is counted.

## Continuous Learning (fixo)

Mistake, wrong assumption, failed command or user correction → find the root cause. If it
will recur, add one concise rule: errors go to "Gotchas" here, feature knowledge to `docs/`.
Improve an existing rule instead of duplicating it. Skip one-off incidents. Over ~150 lines:
move feature knowledge to `docs/` and consolidate.
