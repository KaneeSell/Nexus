# Changelog

Todas as mudanças notáveis do **Nexus** são documentadas neste arquivo seguindo o padrão [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e [Semantic Versioning](https://semver.org/lang/pt-BR/).

## [Unreleased]

## [0.10.0] - 2026-12-10

### Adicionado
- **Adapters Multi-Ecossistema e Suporte a Monorepos (`multiEcosystemAdapters.ts` + `workspaceScanner.ts`):**
  - Novos adaptadores para `Cargo.toml` (Rust), `pyproject.toml` (`uv`/`poetry`/`pip`), `go.mod` (Go), `Taskfile.yml`, `justfile`, `Makefile`, `mise.toml` e `docker-compose.yml` (`up`, `down`, `ps`, `up:<svc>`, `logs:<svc>`), além de coleta suplementar no mesmo diretório e descoberta de sub-pacotes em monorepos (`workspaces`, `pnpm-workspace.yaml`, `turbo.json`, `nx.json`).
- **Telemetria Git em Lote (`gitStatusReader.ts` + `ProjectSidebar.tsx` + `HomeScreen.tsx` + `App.tsx`):**
  - Leitura assíncrona não-bloqueante (`git status --porcelain=v2 --branch --show-stash` com pool de concorrência e retry para `index.lock`) exibindo branch, commits à frente/atrás, alterações pendentes e stash na barra lateral, header do projeto e resumo da Home.
- **Catálogo Expandido de AI CLIs, Modos `Normal | YOLO | Retomar` e Detecção de Contexto (`externalToolCatalog.ts` + `toolDetector.ts`):**
  - Novas AI CLIs (`cline`, `droid`, `kilo`, `amp`, `cn`/Continue, `goose`, `hermes`) e terminais (`alacritty`, `wezterm`), `linuxPaths` padrão (`~/.local/bin`, `~/.npm-global/bin`, `~/.cargo/bin`), caminhos Python Windows para `aider`, injeção automática de `CLAUDE_CODE_GIT_BASH_PATH` e correção de argumentos para `gnome-terminal`/`konsole`.
  - Menu `IA (N)` no cockpit e comando `/open <app> [--yolo|--resume]` na TUI com suporte a modo autônomo e retomada de sessão, além de badge de arquivos de instruções de IA (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `OPENCODE.md`, `.cursorrules`).
- **Produtividade Desktop & TUI:**
  - **Command Palette Global (`Ctrl+K`)** em `CommandPaletteDialog.tsx` para buscar e executar projetos, scripts, pipelines e ferramentas.
  - **Rodar com Opções** em `ScriptsTab.tsx` (flags/argumentos extras via `splitCommandLine` + perfil `.env` com preview do comando resolvido), ordenação (`Padrão`, `A–Z`, `Z–A`, `Recentes`) e cópia do comando completo.
  - **Botão Reiniciar** em 1 clique, filtros por stream (`stdout`/`stderr`/`system`), busca nos logs, timestamps opcionais, trava de auto-scroll e alturas ajustáveis no `RunnerConsole.tsx`.
  - **Ring Buffer, Scrollback (`[` / `]` / `PageUp` / `PageDown`) e Modo Zoom (`z`)** no console ao vivo da TUI (`NexusTuiApp.tsx`), além de sugestões por distância de Levenshtein em `nexus run` / `nexus export`.

### Melhorado
- **Motor de Execução e `.env` (`envLoader.ts` + `runnerEnv.ts` + `processRunner.ts`):**
  - Carregamento em camadas (`.env` -> `.env.local` -> `.env.<perfil>` -> `.env.<perfil>.local`) com suporte opcional a `findUp` e comentários inline.
  - Injeção automática de `node_modules/.bin` no `PATH` e `INIT_CWD` no ambiente dos processos filhos, além de `workingDir` e `timeoutMs` por etapa.

## [0.9.1] - 2026-12-10

### Corrigido
- **Workflow `Build & Release Nexus` (`.github/workflows/build.yml`):** publicação da GitHub Release endurecida com `gh release create/upload` idempotente e retentativas automáticas para evitar falha por erro transitório HTTP 500 na finalização dos ativos.

## [0.9.0] - 2026-12-10

### Adicionado
- **Design System Oficial via Google Stitch (`DESIGN.md` + `src/shared/designSystem.ts` + `src/renderer/src/theme.ts`):**
  - Avaliação comparativa autônoma de 3 modelos no Stitch Canvas (`Obsidian Command Deck`, `Swiss Editorial Monolith` e `Aurora Glass Studio`), com aprovação do **Obsidian Command Deck** (`9.72 / 10`) e paridade **Crisp Daylight Editorial** no modo claro.
  - Tipografia técnica com `Space Grotesk` (títulos), `Inter` (interface) e `JetBrains Mono` (caminhos, comandos e terminal), além de superfícies de carbono (`#070A10` / `#0D131F` / `#131B2E`) e bordas estruturais de `1px`.
- **Nova Tela Inicial (`HomeScreen.tsx`):**
  - Hero Command Launchpad com abertura direta por caminho (`C:\...` + `Explorar`), 4 cards Bento de telemetria em tempo real (`Workspaces Salvos`, `Projetos na Sessão`, `Arsenal Detectado` e `CLI Global nexus .`).
  - Painel de Workspaces Fixados e Recentes, 4 atalhos rápidos para o Criador de Projetos, lista de IDEs/CLIs de IA/Terminais detectados e guia rápido de comandos CLI/TUI copiáveis em 1 clique.
- **Alternador `Início | Cockpit` e Filtro Inteligente de Scripts:**
  - `TopBar` translúcida com emblema hexagonal Nexus, alternador segmentado de visualização e breadcrumb interativo.
  - `ScriptsTab` com busca instantânea, chips de categoria (`Dev`, `Build`, `Test`, `Lint`, `Database`, `Release`, `Outros`) e cópia rápida de comando.

### Alterado
- **Redesign Completo do Layout Desktop:** renovação visual de `App.tsx`, `TopBar.tsx`, `ProjectSidebar.tsx`, `ScriptsTab.tsx`, `PipelinesTab.tsx` (cadeia visual de etapas), `HistoryTab.tsx` (linha do tempo com barra de status lateral) e `RunnerConsole.tsx`.
- **Suíte de Testes Padronizada em Vitest:** remoção completa do Playwright E2E (`tests/e2e`, `playwright.config.ts` e `@playwright/test`), mantendo `typecheck` + `vitest run --coverage` (100% por arquivo) + `build` no `npm run verify` e nos workflows de CI/CD.

## [0.8.2] - 2026-12-10

### Alterado
- Atualização para v0.8.2.

## [0.8.1] - 2026-12-10

### Alterado
- Atualização para v0.8.1.

## [0.8.0] - 2026-12-10

### Adicionado
- **Gerenciador Completo de Recursos do Ambiente em Criar Novo Projeto (`toolRegistry.ts` + `environmentManager.ts` + `NewProjectDialog.tsx`):**
  - Verificação automática ao abrir o modal de **16 ferramentas** (`node`, `npm`, `pnpm`, `yarn`, `bun`, `git`, `python`, `pip`, `go`, `cargo`, `php`, `composer`, `java`, `dotnet`, `flutter`, `docker`), comparando a versão instalada com a última versão/LTS ao vivo.
  - Painel **Recursos do Ambiente** com filtros (`Todos`, `Desta Stack`, `Não instalados`, `Atualizações`), instalação individual (`Instalar <Ferramenta>`), atualização individual e **Atualizar todos (N)** em 1 clique.
  - Indicadores visuais nas linguagens, frameworks e gerenciadores sem bloquear a seleção; botão secundário **Apenas instalar recursos** e botão principal dinâmico (**Instalar `<Nome>` e Criar Projeto** / **Instalar Recursos (N) e Criar Projeto** em cor de alerta) que instala dependências ausentes (com refresh de `PATH` no Windows) antes de criar o projeto.

### Corrigido
- **Criador de Projetos (`scaffoldPlan.ts` + `projectScaffolder.ts`):** prevenção e recuperação automática para erros `ERESOLVE` no `npm install` (ex.: `vitest` em projetos `create-next-app` com `@types/node@^20`), incluindo `@types/node@latest` junto ao `vitest` em projetos TypeScript com scaffolder externo e reexecução automática com `--legacy-peer-deps` quando `ERESOLVE` ocorrer.

## [0.7.1] - 2026-12-10

### Alterado
- Atualização para v0.7.1.

## [0.7.0] - 2026-12-10

### Adicionado
- **Criador de Projetos — Listas Compactas, Filtros Avançados e APIs ao Vivo (`NewProjectDialog` + `registryApi.ts` + `creatorListUtils.ts`):**
  - Modal ampliado (`maxWidth="lg"`) com rolagem isolada por lista, alternador **Grade / Lista compacta**, busca instantânea, chips de categoria/linguagem, ordenação (`Populares`, `Downloads`, `A–Z`, `Templates`, `Recentes`, `Estrelas`) e paginação progressiva (`Mostrar mais (+N)`) nas abas **Montar Stack**, **Meus Templates** e **Templates Públicos**.
  - **Go Proxy API** (`proxy.golang.org`) e **NuGet FlatContainer API** (`api.nuget.org`) integradas para metadados ao vivo de Go e .NET sem depender do rate-limit do GitHub.
  - **Seletor de Versões Reais (`fetchPackageVersions`):** `Autocomplete` pesquisável no modo *Fixar versão específica* consultando versões estáveis e tags (`latest`, `lts`, `next`) diretamente no npm, PyPI, Crates.io, Packagist, Go Proxy, NuGet e GitHub Releases.
  - **Versões ao Vivo de Add-ons e Runtimes:** menus enriquecidos (2 linhas com descrição e versão atual de ORMs, estilização, auth e linters via `fetchLiveAddonVersions`) e badge de versão LTS/atual da linguagem via `endoflife.date` (`fetchRuntimeReleases`).
  - **Templates `.gitignore` Sempre Atualizados (`fetchGitignoreTemplate`):** consulta a API `toptal.com/developers/gitignore` para gerar `.gitignore` oficial por stack com fallback local offline.
  - **Starters Oficiais via npm API (`searchNpmStarters`) e Paginação GitHub Expandida:** busca até 200 repositórios do usuário (2 páginas), tópicos rápidos em 1 clique e fallback automático para starters do npm em caso de rate-limit (HTTP 403/429) no GitHub.

### Corrigido
- **CLI (`nexus`):** prioridade garantida para a entrada do Nexus no `PATH` do usuário, roteamento correto de flags globais (`--headless`, `--dry-run`, etc.) para o banco SQLite e eliminação do aviso `DEP0190` no spawn de comandos.

## [0.6.1] - 2026-11-26

### Alterado
- Atualização para v0.6.1.

## [0.6.0] - 2026-11-26

### Adicionado
- **Criador de Projetos v2 (Presets, Preflight Check, Linter, Licença, CI e Arquivos Base):**
  - **Presets Rápidos (1 clique):** 6 configurações prontas (`Next.js Fullstack`, `Hono API Moderna`, `NestJS Enterprise`, `React + Vite SPA`, `FastAPI Python`, `Node CLI Pronto`).
  - **Preflight Check de Ferramentas (`src/main/creator/preflightCheck.ts`):** verifica em tempo real se `node`, `npm`/`pnpm`/`yarn`/`bun`, `git`, `python`, `go`, `cargo`, `dotnet`, `composer` ou `flutter` estão disponíveis no PATH antes de criar o projeto.
  - **Arquivos Essenciais & Qualidade:** geração automática de `.gitignore` por ecossistema, `README.md`, `LICENSE` (`MIT` ou `Apache 2.0`), linter/formatter (`Biome` ou `ESLint + Prettier`), workflow `.github/workflows/ci.yml` opcional e testes reais executáveis (`node --test` para CLI Node.js e `pytest` para Python).
- **Testes E2E de Execução Real (`tests/e2e/project-execution.e2e.spec.ts`):** cria projetos reais pelo assistente do Electron, executa o projeto criado (`node src/index.js`), roda sua suíte de testes (`node --test`), valida `git init` e executa o script diretamente pelo Runner da interface Nexus.

## [0.5.0] - 2026-11-25

### Adicionado
- **Testes E2E Automatizados (`Playwright` + Electron + CLI):** adicionada suíte ponta a ponta em `tests/e2e/desktop-app.e2e.spec.ts` e `tests/e2e/cli.e2e.spec.ts`, integrada ao `npm run verify` e aos workflows do GitHub Actions (`CI` no Ubuntu via `xvfb-run` + Windows e `Build & Release Nexus`), garantindo validação real da interface Electron, assistente de criação de projetos, pipelines, exportação e CLI compilado.
- **Fluxo Permanente de Entrega (`AGENTS.md`, `SKILL.md`, `QUALITY_WORKFLOW.md`, `GIT_WORKFLOW.md`):** exigência explícita de testes **Vitest (100%) + E2E (Playwright)** em todo novo desenvolvimento, execução completa de todos os testes com correção até 100% verde e acompanhamento ponta a ponta no GitHub Actions.

## [0.4.0] - 2026-11-25

### Adicionado
- **Criador de Projetos (`NewProjectDialog` + `src/main/creator/`):**
  - **Montagem de Stack Progressiva:** seleção em cascata (Plataforma → Linguagem → Framework → Banco de Dados → ORM → Estilo/UI → Autenticação → Gerenciador de Pacotes → Versão `latest` ou fixada → Docker/Testes) com pré-visualização dos comandos e arquivos gerados (`.env`, `prisma/schema.prisma`, `drizzle.config.ts`, `Dockerfile`, `docker-compose.yml`).
  - **APIs de Ecossistema em Tempo Real:** consulta automática de última versão e popularidade/downloads no npm Registry + npm Downloads API, PyPI, Crates.io, Packagist e GitHub Releases com cache TTL de 15 minutos.
  - **Meus Templates do GitHub:** listagem e detecção automática de repositórios template do usuário configurado em Configurações (`githubUsername`, padrão `KaneeSell`, com suporte opcional a `githubToken` para repositórios privados), clonando com histórico limpo e atualizando o `package.json`.
  - **Templates Públicos Populares:** busca integrada na GitHub Search API ordenada por estrelas a partir da stack escolhida ou de consulta livre.

## [0.3.1] - 2026-11-24

### Corrigido
- **CI Linux (`pipelineExporter.test.ts`):** garantida cobertura de 100% de branches no `formatStepNote` independentemente do sistema operacional (Windows/Linux), adicionado teste real em `bash` para scripts `.sh` e aumentado `testTimeout` para `15000ms` em `vitest.config.ts`.

## [0.3.0] - 2026-11-24

### Adicionado
- **Personalização da Exportação de Pipelines (`ExportPipelineDialog` + CLI):** escolha entre estilo **Personalizado (Nexus)** ou **Cru (só comandos)**, pré-visualização ao vivo com cópia rápida e opções configuráveis (`confirmBeforeRun`, `pauseOnFinish`, `includeColors`, `useProjectDir` / `--portable`, `saveLogFile` / `--log`, perfil `.env` e cabeçalho personalizado).

## [0.2.0] - 2026-11-24

### Corrigido
- **TUI (`nexus` / `tui.mjs`):** removida chamada inválida de `useMemo` dentro do callback de `useInput` em `src/cli/tui/NexusTuiApp.tsx`, que causava `Minified React error #321` ao pressionar comandos no terminal, e adicionada dependência `data.detectedTools` ao `useCallback` de `executeSlashCommand`.

### Adicionado
- **Versionamento Automático & Fonte Única de Versão:** injeção da versão de `package.json` em tempo de compilação no CLI e na TUI (`__NEXUS_VERSION__` via `src/shared/version.ts`) e automação SemVer (`npm run version:bump|patch|minor|major`) baseada em Conventional Commits (`src/shared/semverBump.ts` + `scripts/bump-version.mjs`).
- **Exportação de Pipelines (`.bat`, `.ps1`, `.sh`):** botão **Exportar** na aba de Pipelines e subcomando `nexus export <pipeline> [--format bat|ps1|sh] [--out arquivo]` no CLI, gerando scripts autônomos com resumo das etapas, confirmação via `ENTER` antes de executar (`--yes` para modo direto, `--dry-run`, `--no-pause`), logs completos ao vivo e resumo final.
- **Testes Automatizados & Cobertura 100%:** adicionada suíte com Vitest + `@vitest/coverage-v8` (`vitest.config.ts`), harness para Ink 6 (`tests/helpers/renderInk.ts`) e testes com exigência de 100% de cobertura por arquivo (`lines`, `statements`, `functions`, `branches`), além de portão `npm run test:coverage` no CI/Build do GitHub Actions.
- **Fluxo Permanente de Entrega:** criados [`AGENTS.md`](AGENTS.md), a skill [`.agents/skills/nexus-delivery-flow/SKILL.md`](.agents/skills/nexus-delivery-flow/SKILL.md) e [`docs/QUALITY_WORKFLOW.md`](docs/QUALITY_WORKFLOW.md) padronizando o ciclo implementar -> testar (100%) -> `npm.cmd run verify` -> documentar -> commit atômico.

## [0.1.0] - 2026-11-24

### Adicionado
- **Aplicativo Desktop (Electron + React + MUI + Zustand):**
  - Scanner recursivo de projetos Node.js (`npm`, `pnpm`, `yarn`, `bun`) com progresso em tempo real e persistência em SQLite via Prisma 6.
  - Execução individual e em lote ordenado de scripts do `package.json` com console ao vivo e cancelamento da árvore de processos.
  - Editor visual de Pipelines com drag-and-drop (`@dnd-kit`), comandos shell livres, ações de sucesso (`onSuccessCommand`), tratamento de erro (`stop`, `continue`, `run_command`), perfis `.env` e modo `--dry-run`.
  - Detecção dinâmica de IDEs instalados (VS Code, Antigravity, Cursor, Windsurf, Zed, WebStorm), CLIs de IA (Claude Code, Gemini CLI, Codex CLI, GitHub Copilot CLI, Aider, OpenCode, Qwen) e Terminais (Windows Terminal, PowerShell, CMD).
  - Verificador de atualizações integrado consultando o GitHub Releases com opção de **Atualizar agora**, **Lembrar em 24h** e **Ignorar 7 dias**.
- **Cockpit TUI & CLI (`nexus`):**
  - Interface animada no terminal em **Ink** (`nexus` / `nexus tui`) com logo animado, 4 abas (`Projetos`, `Pipelines`, `Comandos`, `Histórico`), execução ao vivo, `/open <app>` e slash commands (`/sync`, `/run`, `/filter`, `/gui`, `/help`).
  - Persistência de comandos/scripts na tabela `ProjectCommand` do SQLite e engine de sincronização `--sync` (`-s`).
  - Comandos diretos DB-first: `nexus projects`, `nexus scripts`, `nexus pipelines`, `nexus history`, `nexus run`, além de `nexus .` e `nexus --gui` para abrir o app desktop.
- **CI/CD & Empacotamento:**
  - Workflows no GitHub Actions para CI multiplataforma (`.github/workflows/ci.yml`) e publicação automática de Releases Windows (`.exe`, `.msi`) e Linux (`AppImage`, `.deb`, `.rpm`, `.tar.gz`) ao criar tags `v*` (`.github/workflows/build.yml`).
