import { describe, expect, it } from 'vitest';
import {
  AGENT_CONTEXT_FILES,
  buildAiCliLaunchCommand,
  buildLinuxTerminalArgs,
  createToolPathContext,
  detectProjectAgentFiles,
  EXTERNAL_TOOL_CATALOG,
  findExistingPath,
  getDefaultWindowsGitBashCandidates,
  getExternalToolCatalogItem
} from '../../src/shared/externalToolCatalog';

describe('externalToolCatalog', () => {
  it('builds tool path context with explicit env and fallback values', () => {
    const explicit = createToolPathContext(
      {
        LOCALAPPDATA: 'D:\\Local',
        APPDATA: 'D:\\Roaming',
        ProgramFiles: 'D:\\Program Files',
        SystemRoot: 'D:\\Windows'
      },
      'D:\\Users\\Dev'
    );
    expect(explicit).toEqual({
      homeDir: 'D:\\Users\\Dev',
      localAppData: 'D:\\Local',
      appData: 'D:\\Roaming',
      programFiles: 'D:\\Program Files',
      systemRoot: 'D:\\Windows'
    });

    const fallback = createToolPathContext({}, '/home/dev');
    expect(fallback.localAppData).toContain('AppData');
    expect(fallback.appData).toContain('AppData');
    expect(fallback.programFiles).toBe('C:\\Program Files');
    expect(fallback.systemRoot).toBe('C:\\Windows');
  });

  it('evaluates windows and linux path builders across the catalog', () => {
    const ctx = createToolPathContext(
      {
        LOCALAPPDATA: 'C:\\Users\\Dev\\AppData\\Local',
        APPDATA: 'C:\\Users\\Dev\\AppData\\Roaming',
        ProgramFiles: 'C:\\Program Files',
        SystemRoot: 'C:\\Windows'
      },
      '/home/dev'
    );

    for (const item of EXTERNAL_TOOL_CATALOG) {
      if (item.getWindowsPaths) {
        expect(item.getWindowsPaths(ctx).length).toBeGreaterThan(0);
      }
      if (item.getLinuxPaths) {
        expect(item.getLinuxPaths(ctx).length).toBeGreaterThan(0);
      }
    }

    expect(getExternalToolCatalogItem('CLAUDE')?.yoloFlag).toBe('--dangerously-skip-permissions');
    expect(getExternalToolCatalogItem('unknown-tool')).toBeUndefined();
  });

  it('builds AI CLI launch commands for normal, yolo, and resume modes', () => {
    expect(
      buildAiCliLaunchCommand({
        toolId: 'claude',
        commandToken: 'claude',
        cwd: 'C:\\Repo'
      })
    ).toBe('claude');

    expect(
      buildAiCliLaunchCommand({
        toolId: 'unknown',
        commandToken: 'custom-ai',
        mode: 'yolo',
        cwd: '/repo'
      })
    ).toBe('custom-ai');

    expect(
      buildAiCliLaunchCommand({
        toolId: 'claude',
        commandToken: '"C:\\npm\\claude.cmd"',
        mode: 'yolo',
        cwd: 'C:\\Repo'
      })
    ).toBe('"C:\\npm\\claude.cmd" --dangerously-skip-permissions');

    expect(
      buildAiCliLaunchCommand({
        toolId: 'codex',
        commandToken: 'codex',
        mode: 'yolo',
        cwd: 'C:\\Repo'
      })
    ).toBe('codex -c projects."C:\\\\Repo".trust_level="trusted" --dangerously-bypass-approvals-and-sandbox');

    expect(
      buildAiCliLaunchCommand({
        toolId: 'amp',
        commandToken: 'amp',
        mode: 'yolo',
        cwd: '/repo'
      })
    ).toBe('amp');

    expect(
      buildAiCliLaunchCommand({
        toolId: 'gemini',
        commandToken: 'gemini',
        mode: 'resume',
        cwd: '/repo'
      })
    ).toBe('gemini --resume');

    expect(
      buildAiCliLaunchCommand({
        toolId: 'amp',
        commandToken: 'amp',
        mode: 'resume',
        cwd: '/repo'
      })
    ).toBe('amp');
  });

  it('builds Linux terminal arguments per emulator', () => {
    expect(buildLinuxTerminalArgs('gnome-terminal', '/repo')).toEqual([
      '--working-directory',
      '/repo'
    ]);
    expect(buildLinuxTerminalArgs('gnome-terminal', '/repo', 'claude')).toEqual([
      '--working-directory',
      '/repo',
      '--',
      'bash',
      '-lc',
      'claude; exec bash'
    ]);
    expect(buildLinuxTerminalArgs('konsole', '/repo')).toEqual(['--workdir', '/repo']);
    expect(buildLinuxTerminalArgs('konsole', '/repo', 'gemini')).toEqual([
      '--workdir',
      '/repo',
      '-e',
      'bash',
      '-lc',
      'gemini; exec bash'
    ]);
    expect(buildLinuxTerminalArgs('alacritty', '/repo')).toEqual([
      '--working-directory',
      '/repo'
    ]);
    expect(buildLinuxTerminalArgs('alacritty', '/repo', 'aider')).toEqual([
      '--working-directory',
      '/repo',
      '-e',
      'bash',
      '-lc',
      'aider; exec bash'
    ]);
    expect(buildLinuxTerminalArgs('wezterm', '/repo')).toEqual(['start', '--cwd', '/repo']);
    expect(buildLinuxTerminalArgs('wezterm', '/repo', 'codex')).toEqual([
      'start',
      '--cwd',
      '/repo',
      '--',
      'bash',
      '-lc',
      'codex; exec bash'
    ]);
    expect(buildLinuxTerminalArgs('x-terminal-emulator', '/repo')).toEqual([]);
    expect(buildLinuxTerminalArgs('x-terminal-emulator', '/repo', 'opencode')).toEqual([
      '-e',
      'bash',
      '-lc',
      'opencode; exec bash'
    ]);
  });

  it('finds Windows Git Bash candidates and project agent context files', () => {
    const withLocal = getDefaultWindowsGitBashCandidates({
      ProgramFiles: 'C:\\Program Files',
      'ProgramFiles(x86)': 'C:\\Program Files (x86)',
      LOCALAPPDATA: 'C:\\Users\\Dev\\AppData\\Local'
    });
    expect(withLocal).toHaveLength(3);
    expect(withLocal[2]).toContain('Programs\\Git\\bin\\bash.exe');

    const withoutLocal = getDefaultWindowsGitBashCandidates({});
    expect(withoutLocal).toHaveLength(2);

    expect(findExistingPath(withLocal, (p) => p.includes('x86'))).toBe(withLocal[1]);
    expect(findExistingPath(withLocal, () => false)).toBeNull();

    expect(AGENT_CONTEXT_FILES).toContain('AGENTS.md');
    const detected = detectProjectAgentFiles('/repo', (p) =>
      p.endsWith('AGENTS.md') || p.endsWith('CLAUDE.md')
    );
    expect(detected).toEqual(['AGENTS.md', 'CLAUDE.md']);
  });
});
