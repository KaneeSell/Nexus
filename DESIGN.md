# Nexus Design System — Obsidian Command Deck (Stitch Approved)

> **Status:** Approved via Stitch Canvas Multiverse Evaluation (`9.72 / 10`)  
> **Primary Model:** `Model A: Obsidian Command Deck` (com paridade **Crisp Daylight Editorial** no modo claro)

---

## 1. Visual Theme & Physical Metaphor

O **Nexus** é um orquestrador local de projetos, scripts, pipelines e stacks (Electron + React + MUI v7 + SQLite). A metáfora física é um **Command Deck de Engenharia de Precisão**: superfícies escuras em carbono obsidiana (`#070A10` → `#0D131F` → `#131B2E`), separadas por bordas estruturais de `1px` em ardósia translúcida, com telemetria em tempo real, indicadores pulsantes de execução e contraste rigoroso para caminhos de diretório, comandos de terminal e streams `stdout`/`stderr`.

No modo claro (**Crisp Daylight Editorial**), a mesma arquitetura espacial preserva bordas de `1px`, tipografia técnica e o poço de terminal escuro (`#0B101B`) para manter leitura imediata de logs.

---

## 2. Color Palette & Material Tokens

### Dark Mode — Obsidian Command Deck (Padrão)
| Token | Valor | Uso |
| :--- | :--- | :--- |
| `canvasBg` | `#070A10` | Fundo principal da janela e área de rolagem |
| `surfaceBg` | `#0D131F` | Sidebar, cards, diálogos, tabs container |
| `elevatedBg` | `#131B2E` | Menus, superfícies em hover, chips elevados |
| `glassBg` | `rgba(13, 19, 31, 0.84)` | TopBar translúcida com `backdrop-filter: blur(12px)` |
| `terminalBg` | `#06090F` | Console de execução (`RunnerConsole`) e previews de script |
| `borderSubtle` | `rgba(148, 163, 184, 0.14)` | Bordas estruturais de `1px` entre painéis e cards |
| `borderStrong` | `rgba(99, 102, 241, 0.38)` | Estados ativos, foco e cards selecionados |
| `primary` | `#6366F1` (hover `#818CF8`) | CTA primário, indicador de aba/projeto ativo, glow |
| `secondary` | `#38BDF8` | Telemetria, badges de IA CLI, destaques informativos |
| `success` | `#10B981` | Execuções concluídas, CLI no PATH, `node_modules` ok |
| `warning` | `#F59E0B` | Avisos, `sem node_modules`, cancelamentos |
| `error` | `#F43F5E` | Falhas em pipelines/scripts e `stderr` |
| `textPrimary` | `#F1F5F9` | Títulos e texto principal |
| `textSecondary` | `#94A3B8` | Metadados, descrições e rótulos auxiliares |

### Light Mode — Crisp Daylight Editorial
| Token | Valor | Uso |
| :--- | :--- | :--- |
| `canvasBg` | `#F4F7FB` | Fundo principal claro |
| `surfaceBg` | `#FFFFFF` | Cards, sidebar, diálogos |
| `elevatedBg` | `#EEF2F8` | Cabeçalhos de tabela e chips sutis |
| `glassBg` | `rgba(255, 255, 255, 0.88)` | TopBar translúcida |
| `terminalBg` | `#0B101B` | Poço de console preservado em alto contraste |
| `borderSubtle` | `rgba(15, 23, 42, 0.10)` | Bordas estruturais |
| `primary` | `#4F46E5` | Acento índigo de alto contraste |

---

## 3. Typography Hierarchy & Font Stack

- **Display / Headlines (`Space Grotesk`):** Títulos de herói (`h4`/`h5`), nome do projeto no Cockpit, contadores de KPI e marca `NEXUS`. Tracking negativo (`-0.015em` a `-0.025em`).
- **UI & Body (`Inter`):** Textos, botões, tabelas, descrições e formulários (`14px` base, `textTransform: none`, `fontWeight: 600` em ações).
- **Monospace / Telemetry (`JetBrains Mono`, fallback `Cascadia Code` / `Consolas`):** Caminhos de diretório, comandos de `package.json`, `overline` uppercase (`0.08em`), números tabulares (`tabular-nums`) e saída do `RunnerConsole`.

---

## 4. Spatial Layout & Component Architecture

1. **TopBar (`56px` sticky glass):** Emblema hexagonal Nexus, alternador segmentado **Início | Cockpit**, breadcrumb do workspace atual com reescanear rápido, pílula pulsante de execução ativa, CTAs `Novo Projeto` / `Abrir Pasta`, alternância de tema e configurações.
2. **Tela Inicial (`HomeScreen`):**
   - Hero Launchpad com gradiente radial índigo/ciano + grade arquitetônica `32px`, barra de abertura direta por caminho (`C:\...` + `Explorar`) e ações principais.
   - Strip Bento com **4 cards de telemetria** (`Workspaces`, `Projetos na Sessão`, `Arsenal Detectado`, `CLI Global nexus .`).
   - Grid 2 colunas: Workspaces Fixados & Recentes + Atalhos de Criação Rápida à esquerda; Arsenal Local Detectado (IDEs, CLIs de IA, Terminais) + Comandos Rápidos CLI/TUI à direita.
3. **Cockpit do Projeto (`App` + `ProjectSidebar` + Tabs + `RunnerConsole`):**
   - Sidebar `300px` com busca com botão de limpeza, indicador lateral de `3px` no projeto ativo, chips coloridos por gerenciador de pacotes (`pnpm`, `npm`, `yarn`, `bun`) e dock de Workspaces.
   - Hero Card do Projeto com status de dependências, cópia rápida de caminho e launcher de IDE/IA/Terminal/Explorer.
   - `ScriptsTab` com filtro instantâneo por texto e chips de categoria (`Dev`, `Build`, `Test`, `Lint`, `Database`, `Release`), além do compositor visual de execução em lote.
   - `PipelinesTab` com cadeia visual de etapas (`01 → 02 → 03`) e política de erro explícita.
   - `RunnerConsole` acoplado ao rodapé em `#06090F` com contador de linhas, status por etapa e controles rápidos.
