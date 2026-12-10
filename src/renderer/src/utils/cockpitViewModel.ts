import type {
  DetectedToolDTO,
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

export function filterScriptsByQueryAndCategory<T extends { name: string; command: string }>(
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
      script.command.toLowerCase().includes(normalizedQuery)
    );
  });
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
