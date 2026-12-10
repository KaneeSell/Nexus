import { describe, expect, it } from 'vitest';
import type { DetectedToolDTO, PipelineDTO, ScannedProject, WorkspaceHistoryDTO } from '../../src/shared/types';
import {
  buildCommandPaletteItems,
  buildHomeTelemetry,
  classifyScriptCategory,
  filterCommandPaletteItems,
  filterScriptsByQueryAndCategory,
  formatRunDuration,
  sortProjectScripts,
  splitWorkspaces,
  summarizeGitProjects
} from '../../src/renderer/src/utils/cockpitViewModel';

describe('cockpitViewModel', () => {
  it('classifies scripts into semantic categories', () => {
    expect(classifyScriptCategory('dev', 'vite').category).toBe('dev');
    expect(classifyScriptCategory('unit', 'vitest run').category).toBe('test');
    expect(classifyScriptCategory('lint', 'eslint .').category).toBe('lint');
    expect(classifyScriptCategory('db:push', 'prisma db push').category).toBe('db');
    expect(classifyScriptCategory('release', 'node scripts/bump.mjs').category).toBe('release');
    expect(classifyScriptCategory('build', 'tsc && vite build').category).toBe('build');
    expect(classifyScriptCategory('clean', 'rm -rf tmp').category).toBe('other');
  });

  it('filters scripts by query and category', () => {
    const scripts = [
      { name: 'dev', command: 'electron-vite dev' },
      { name: 'test', command: 'vitest run' },
      { name: 'build', command: 'vite build' }
    ];

    expect(filterScriptsByQueryAndCategory(scripts, '', 'all')).toHaveLength(3);
    expect(filterScriptsByQueryAndCategory(scripts, 'vitest', 'all')).toEqual([scripts[1]]);
    expect(filterScriptsByQueryAndCategory(scripts, '', 'dev')).toEqual([scripts[0]]);
    expect(filterScriptsByQueryAndCategory(scripts, 'electron', 'dev')).toEqual([scripts[0]]);
    expect(filterScriptsByQueryAndCategory(scripts, 'vite', 'build')).toEqual([scripts[2]]);
    expect(filterScriptsByQueryAndCategory(scripts, 'nonexistent', 'all')).toEqual([]);
  });

  it('builds home telemetry summary accurately', () => {
    const workspaceHistory: WorkspaceHistoryDTO[] = [
      { id: 'w1', path: 'C:\\A', name: 'A', lastOpenedAt: '2026-12-10T10:00:00Z', isPinned: true },
      { id: 'w2', path: 'C:\\B', name: 'B', lastOpenedAt: '2026-12-10T09:00:00Z', isPinned: false }
    ];
    const projects: ScannedProject[] = [
      {
        id: 'p1',
        name: 'api',
        path: 'C:\\A\\api',
        adapterType: 'node',
        packageManager: 'pnpm',
        hasNodeModules: true,
        scripts: [
          { name: 'dev', command: 'tsx watch' },
          { name: 'test', command: 'vitest' }
        ]
      },
      {
        id: 'p2',
        name: 'web',
        path: 'C:\\A\\web',
        adapterType: 'node',
        packageManager: 'npm',
        hasNodeModules: false,
        scripts: [{ name: 'build', command: 'vite build' }]
      }
    ];
    const detectedTools: DetectedToolDTO[] = [
      { id: 'vscode', name: 'VS Code', category: 'ide', executable: 'code', commandName: 'code' },
      { id: 'claude', name: 'Claude Code', category: 'ai_cli', executable: 'claude', commandName: 'claude' },
      { id: 'wt', name: 'Windows Terminal', category: 'terminal', executable: 'wt', commandName: 'wt' }
    ];

    const summary = buildHomeTelemetry({
      workspaceHistory,
      projects,
      detectedTools,
      cliInstalled: true,
      appVersion: '0.9.0'
    });

    expect(summary).toEqual({
      totalWorkspaces: 2,
      pinnedWorkspaces: 1,
      sessionProjects: 2,
      totalScripts: 3,
      totalTools: 3,
      ideCount: 1,
      aiCliCount: 1,
      terminalCount: 1,
      cliInstalled: true,
      appVersion: '0.9.0'
    });

    const fallbackSummary = buildHomeTelemetry({
      workspaceHistory: [],
      projects: [],
      detectedTools: [],
      cliInstalled: false,
      appVersion: '  '
    });
    expect(fallbackSummary.appVersion).toBe('dev');
    expect(fallbackSummary.cliInstalled).toBe(false);

    const undefinedVersionSummary = buildHomeTelemetry({
      workspaceHistory: [],
      projects: [],
      detectedTools: [],
      cliInstalled: false
    });
    expect(undefinedVersionSummary.appVersion).toBe('dev');
  });

  it('splits pinned and recent workspaces', () => {
    const history: WorkspaceHistoryDTO[] = [
      { id: '1', path: 'C:\\1', name: 'One', lastOpenedAt: '2026-12-10T10:00:00Z', isPinned: true },
      { id: '2', path: 'C:\\2', name: 'Two', lastOpenedAt: '2026-12-10T10:00:00Z', isPinned: false }
    ];

    const result = splitWorkspaces(history);
    expect(result.pinned).toHaveLength(1);
    expect(result.recent).toHaveLength(1);
    expect(result.pinned[0].id).toBe('1');
    expect(result.recent[0].id).toBe('2');
  });

  it('formats run durations across in-progress, ms, seconds, and minutes', () => {
    expect(formatRunDuration('2026-12-10T10:00:00.000Z', null)).toBe('em andamento');
    expect(
      formatRunDuration('2026-12-10T10:00:00.000Z', '2026-12-10T10:00:00.450Z')
    ).toBe('450ms');
    expect(
      formatRunDuration('2026-12-10T10:00:00.000Z', '2026-12-10T10:00:05.200Z')
    ).toBe('5.2s');
    expect(
      formatRunDuration('2026-12-10T10:00:00.000Z', '2026-12-10T10:02:15.000Z')
    ).toBe('2m 15s');
  });

  it('filters scripts by source/description and sorts scripts by mode', () => {
    const scripts = [
      { name: 'zeta', command: 'echo z', source: 'Makefile', description: 'Run zeta task' },
      { name: 'alpha', command: 'echo a', source: 'package.json' },
      { name: 'beta', command: 'echo b' }
    ];

    expect(filterScriptsByQueryAndCategory(scripts, 'makefile', 'all')).toEqual([scripts[0]]);
    expect(filterScriptsByQueryAndCategory(scripts, 'zeta task', 'all')).toEqual([scripts[0]]);

    expect(sortProjectScripts(scripts, 'default').map((s) => s.name)).toEqual(['zeta', 'alpha', 'beta']);
    expect(sortProjectScripts(scripts, 'name-asc').map((s) => s.name)).toEqual(['alpha', 'beta', 'zeta']);
    expect(sortProjectScripts(scripts, 'name-desc').map((s) => s.name)).toEqual(['zeta', 'beta', 'alpha']);
    expect(
      sortProjectScripts(scripts, 'recent', { beta: 200 }).map((s) => s.name)
    ).toEqual(['beta', 'alpha', 'zeta']);
  });

  it('summarizes git repositories and builds/filters command palette items', () => {
    const projects: ScannedProject[] = [
      {
        id: 'p1',
        name: 'api',
        path: 'C:\\A\\api',
        adapterType: 'node',
        packageManager: 'pnpm',
        hasNodeModules: true,
        lastScannedAt: '2026-12-10T10:00:00.000Z',
        scripts: [{ name: 'dev', command: 'tsx watch', source: 'package.json' }],
        gitStatus: {
          isRepo: true,
          branch: 'main',
          ahead: 1,
          behind: 0,
          modified: 2,
          staged: 0,
          untracked: 0,
          stashCount: 0,
          detached: false,
          clean: false,
          summary: 'main ↑1 • ~2'
        }
      },
      {
        id: 'p2',
        name: 'web',
        path: 'C:\\A\\web',
        adapterType: 'node',
        packageManager: 'npm',
        hasNodeModules: true,
        lastScannedAt: '2026-12-10T10:00:00.000Z',
        scripts: [{ name: 'build', command: 'vite build' }],
        gitStatus: {
          isRepo: true,
          branch: 'main',
          ahead: 0,
          behind: 2,
          modified: 0,
          staged: 0,
          untracked: 0,
          stashCount: 0,
          detached: false,
          clean: true,
          summary: 'main ↓2'
        }
      },
      {
        id: 'p3',
        name: 'plain',
        path: 'C:\\A\\plain',
        adapterType: 'make',
        packageManager: 'make',
        hasNodeModules: false,
        lastScannedAt: '2026-12-10T10:00:00.000Z',
        scripts: [],
        gitStatus: null
      }
    ];

    expect(summarizeGitProjects(projects)).toEqual({
      reposCount: 2,
      dirtyCount: 1,
      aheadCount: 1,
      behindCount: 1
    });

    const pipelines: PipelineDTO[] = [
      {
        id: 'pl-1',
        projectId: 'p1',
        name: 'CI',
        description: 'Build',
        createdAt: '2026-12-10T10:00:00.000Z',
        updatedAt: '2026-12-10T10:00:00.000Z',
        steps: []
      }
    ];
    const tools: DetectedToolDTO[] = [
      { id: 'vscode', name: 'VS Code', category: 'ide', executable: 'code', commandName: 'code' },
      { id: 'claude', name: 'Claude Code', category: 'ai_cli', executable: 'claude', commandName: 'claude' },
      { id: 'wt', name: 'Windows Terminal', category: 'terminal', executable: 'wt', commandName: 'wt' }
    ];

    const items = buildCommandPaletteItems({
      projects,
      selectedProject: projects[0],
      pipelines,
      detectedTools: tools
    });
    expect(items.some((i) => i.kind === 'pipeline')).toBe(true);
    expect(items.some((i) => i.kind === 'project')).toBe(true);
    expect(items.some((i) => i.kind === 'script')).toBe(true);
    expect(items.some((i) => i.kind === 'tool' && i.toolId === 'claude')).toBe(true);
    expect(items.some((i) => i.toolId === 'wt')).toBe(false);

    expect(filterCommandPaletteItems(items, '').length).toBeGreaterThan(0);
    expect(filterCommandPaletteItems(items, 'claude api')).toHaveLength(1);
    expect(
      buildCommandPaletteItems({
        projects: [],
        selectedProject: null,
        pipelines: [{ ...pipelines[0] }],
        detectedTools: []
      })[0].subtitle
    ).toContain('Projeto');
  });
});
