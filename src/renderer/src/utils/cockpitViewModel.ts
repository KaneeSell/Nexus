import type {
  DetectedToolDTO,
  PipelineDTO,
  ScannedProject,
  WorkspaceHistoryDTO
} from '../../../shared/types';

export type ScriptCategory = 'dev' | 'build' | 'test' | 'lint' | 'db' | 'release' | 'other';

export interface ScriptCategoryMeta {
  category: ScriptCategory;
  label: string;
  color: 'info' | 'primary' | 'success' | 'warning' | 'secondary' | 'default';
}

const SCRIPT_CATEGORY_META: Record<ScriptCategory, ScriptCategoryMeta> = {
  dev: { category: 'dev', label: 'Dev', color: 'info' },
  build: { category: 'build', label: 'Build', color: 'primary' },
  test: { category: 'test', label: 'Test', color: 'success' },
  lint: { category: 'lint', label: 'Lint', color: 'warning' },
  db: { category: 'db', label: 'Database', color: 'secondary' },
  release: { category: 'release', label: 'Release', color: 'primary' },
  other: { category: 'other', label: 'Script', color: 'default' }
};

function detectCategoryFromText(text: string): ScriptCategory | null {
  if (/\b(dev|start|serve|preview|watch|tui)\b/.test(text)) return 'dev';
  if (/\b(test|vitest|jest|mocha|spec|coverage)\b/.test(text)) return 'test';
  if (/\b(build|compile|bundle|package|pack)\b/.test(text)) return 'build';
  if (/\b(lint|format|prettier|eslint|biome|typecheck|tsc|check)\b/.test(text)) return 'lint';
  if (/\b(prisma|migrate|db|seed|drizzle|knex)\b/.test(text)) return 'db';
  if (/\b(release|version|publish|deploy|dist)\b/.test(text)) return 'release';
  return null;
}

export function classifyScriptCategory(scriptName: string, command: string): ScriptCategoryMeta {
  const category =
    detectCategoryFromText(scriptName.toLowerCase()) ??
    detectCategoryFromText(command.toLowerCase()) ??
    'other';
  return SCRIPT_CATEGORY_META[category];
}

export function filterScriptsByQueryAndCategory<
  T extends { name: string; command: string; source?: string; description?: string }
>(
  scripts: T[],
  query: string,
  category: ScriptCategory | 'all'
): T[] {
  const normalizedQuery = query.trim().toLowerCase();

  return scripts.filter((script) => {
    if (category !== 'all') {
      const meta = classifyScriptCategory(script.name, script.command);
      if (meta.category !== category) return false;
    }

    if (!normalizedQuery) return true;
    return (
      script.name.toLowerCase().includes(normalizedQuery) ||
      script.command.toLowerCase().includes(normalizedQuery) ||
      (script.source ?? '').toLowerCase().includes(normalizedQuery) ||
      (script.description ?? '').toLowerCase().includes(normalizedQuery)
    );
  });
}

export type ScriptSortMode = 'default' | 'name-asc' | 'name-desc' | 'recent';

export function sortProjectScripts<T extends { name: string }>(
  scripts: T[],
  mode: ScriptSortMode,
  lastExecutedMap: Record<string, number> = {}
): T[] {
  if (mode === 'default') return scripts;
  const copy = [...scripts];
  if (mode === 'name-asc') {
    return copy.sort((a, b) => a.name.localeCompare(b.name));
  }
  if (mode === 'name-desc') {
    return copy.sort((a, b) => b.name.localeCompare(a.name));
  }
  return copy.sort((a, b) => {
    const timeDiff = (lastExecutedMap[b.name] ?? 0) - (lastExecutedMap[a.name] ?? 0);
    if (timeDiff !== 0) return timeDiff;
    return a.name.localeCompare(b.name);
  });
}

export interface GitSessionSummary {
  reposCount: number;
  dirtyCount: number;
  aheadCount: number;
  behindCount: number;
}

export function summarizeGitProjects(projects: ScannedProject[]): GitSessionSummary {
  let reposCount = 0;
  let dirtyCount = 0;
  let aheadCount = 0;
  let behindCount = 0;

  for (const proj of projects) {
    const git = proj.gitStatus;
    if (!git?.isRepo) continue;
    reposCount += 1;
    if (!git.clean) dirtyCount += 1;
    if (git.ahead > 0) aheadCount += 1;
    if (git.behind > 0) behindCount += 1;
  }

  return { reposCount, dirtyCount, aheadCount, behindCount };
}

export interface CommandPaletteItem {
  id: string;
  kind: 'project' | 'script' | 'pipeline' | 'tool';
  title: string;
  subtitle: string;
  badge: string;
  projectId?: string;
  scriptName?: string;
  pipelineId?: string;
  toolId?: string;
  keywords: string;
}

export function buildCommandPaletteItems(input: {
  projects: ScannedProject[];
  selectedProject: ScannedProject | null;
  pipelines: PipelineDTO[];
  detectedTools: DetectedToolDTO[];
}): CommandPaletteItem[] {
  const items: CommandPaletteItem[] = [];

  for (const pl of input.pipelines) {
    items.push({
      id: `pipeline:${pl.id}`,
      kind: 'pipeline',
      title: pl.name,
      subtitle: `${pl.steps.length} etapa(s) · ${input.selectedProject?.name ?? 'Projeto'}`,
      badge: 'Pipeline',
      pipelineId: pl.id,
      keywords: `${pl.name} ${pl.description} pipeline`
    });
  }

  for (const proj of input.projects) {
    items.push({
      id: `project:${proj.id}`,
      kind: 'project',
      title: proj.name,
      subtitle: proj.path,
      badge: proj.packageManager,
      projectId: proj.id,
      keywords: `${proj.name} ${proj.path} ${proj.packageManager} projeto`
    });

    for (const sc of proj.scripts) {
      items.push({
        id: `script:${proj.id}:${sc.name}`,
        kind: 'script',
        title: `${sc.name}`,
        subtitle: `${proj.name} · ${sc.command}`,
        badge: sc.source ?? proj.packageManager,
        projectId: proj.id,
        scriptName: sc.name,
        keywords: `${sc.name} ${sc.command} ${proj.name} ${sc.source ?? ''}`
      });
    }
  }

  if (input.selectedProject) {
    for (const tool of input.detectedTools) {
      if (tool.category === 'terminal') continue;
      items.push({
        id: `tool:${tool.id}`,
        kind: 'tool',
        title: `Abrir ${input.selectedProject.name} em ${tool.name}`,
        subtitle: tool.executable,
        badge: tool.category === 'ide' ? 'IDE' : 'IA CLI',
        toolId: tool.id,
        keywords: `${tool.name} ${tool.commandName} ${input.selectedProject.name} abrir`
      });
    }
  }

  return items;
}

export function filterCommandPaletteItems(
  items: CommandPaletteItem[],
  query: string,
  limit = 25
): CommandPaletteItem[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return items.slice(0, limit);
  }
  const tokens = q.split(/\s+/).filter(Boolean);
  return items
    .filter((item) => {
      const hay = `${item.title} ${item.subtitle} ${item.badge} ${item.keywords}`.toLowerCase();
      return tokens.every((tok) => hay.includes(tok));
    })
    .slice(0, limit);
}

export interface HomeTelemetrySummary {
  totalWorkspaces: number;
  pinnedWorkspaces: number;
  sessionProjects: number;
  totalScripts: number;
  totalTools: number;
  ideCount: number;
  aiCliCount: number;
  terminalCount: number;
  cliInstalled: boolean;
  appVersion: string;
}

export function buildHomeTelemetry(input: {
  workspaceHistory: WorkspaceHistoryDTO[];
  projects: ScannedProject[];
  detectedTools: DetectedToolDTO[];
  cliInstalled: boolean;
  appVersion?: string | null;
}): HomeTelemetrySummary {
  const pinnedWorkspaces = input.workspaceHistory.filter((w) => w.isPinned).length;
  const totalScripts = input.projects.reduce((acc, p) => acc + p.scripts.length, 0);
  const ideCount = input.detectedTools.filter((t) => t.category === 'ide').length;
  const aiCliCount = input.detectedTools.filter((t) => t.category === 'ai_cli').length;
  const terminalCount = input.detectedTools.filter((t) => t.category === 'terminal').length;

  return {
    totalWorkspaces: input.workspaceHistory.length,
    pinnedWorkspaces,
    sessionProjects: input.projects.length,
    totalScripts,
    totalTools: input.detectedTools.length,
    ideCount,
    aiCliCount,
    terminalCount,
    cliInstalled: input.cliInstalled,
    appVersion: input.appVersion?.trim() || 'dev'
  };
}

export function splitWorkspaces(history: WorkspaceHistoryDTO[]): {
  pinned: WorkspaceHistoryDTO[];
  recent: WorkspaceHistoryDTO[];
} {
  return {
    pinned: history.filter((item) => item.isPinned),
    recent: history.filter((item) => !item.isPinned)
  };
}

export function formatRunDuration(startedAt: string, finishedAt: string | null): string {
  if (!finishedAt) return 'em andamento';
  const ms = Math.max(0, new Date(finishedAt).getTime() - new Date(startedAt).getTime());
  if (ms < 1000) return `${ms}ms`;
  const totalSeconds = ms / 1000;
  if (totalSeconds < 60) return `${totalSeconds.toFixed(1)}s`;
  const minutes = Math.floor(totalSeconds / 60);
  const remainderSeconds = Math.round(totalSeconds % 60);
  return `${minutes}m ${remainderSeconds}s`;
}
