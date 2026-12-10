import { describe, expect, it } from 'vitest';
import {
  buildToolInstallCommand,
  buildToolUpdateCommand,
  compareSemverLoose,
  evaluateToolHealth,
  expandAndOrderToolsForAction,
  extractSemverFromOutput,
  formatCreateButtonAction,
  getSystemToolEntry,
  getToolsForFramework,
  getToolsForLanguage,
  SYSTEM_TOOL_CATALOG
} from '../../src/shared/toolRegistry';
import type { SystemToolId } from '../../src/shared/types';

describe('toolRegistry', () => {
  it('extracts semver and compares versions loosely', () => {
    expect(extractSemverFromOutput(null)).toBeNull();
    expect(extractSemverFromOutput('ok')).toBeNull();
    expect(extractSemverFromOutput('v22.14.0')).toBe('22.14.0');
    expect(extractSemverFromOutput('Python 3.13.2')).toBe('3.13.2');
    expect(extractSemverFromOutput('go version go1.24.1 windows/amd64')).toBe('1.24.1');
    expect(extractSemverFromOutput('git version 2.47.0.windows.1')).toBe('2.47.0');

    expect(compareSemverLoose(null, '22.0.0')).toBe(0);
    expect(compareSemverLoose('22.0.0', null)).toBe(0);
    expect(compareSemverLoose('22.14.0', '22')).toBe(0);
    expect(compareSemverLoose('20.19.0', '22.14.0')).toBe(-1);
    expect(compareSemverLoose('22.15.0', '22.14.0')).toBe(1);
    expect(compareSemverLoose('22.14.0', '22.14.0')).toBe(0);
    expect(compareSemverLoose('22', '22.0.1')).toBe(-1);
    expect(compareSemverLoose('22.x', '22')).toBe(0);

    expect(evaluateToolHealth(null, '22.0.0')).toEqual({
      status: 'missing',
      installedVersion: null
    });
    expect(evaluateToolHealth('v20.0.0', '22.14.0')).toEqual({
      status: 'outdated',
      installedVersion: '20.0.0'
    });
    expect(evaluateToolHealth('v22.14.0', '22.14.0')).toEqual({
      status: 'up-to-date',
      installedVersion: '22.14.0'
    });
  });

  it('builds install and update commands for win32 and linux across all tools', () => {
    expect(buildToolInstallCommand('npm', 'win32', true).command).toBe('npm install -g npm@latest');
    expect(buildToolInstallCommand('pnpm', 'linux', true).command).toBe('npm install -g pnpm@latest');
    expect(buildToolInstallCommand('pnpm', 'win32', false).command).toContain('winget install --id pnpm.pnpm');
    expect(buildToolInstallCommand('pip', 'win32', false).command).toBe('python -m ensurepip --upgrade');
    expect(buildToolInstallCommand('pip', 'linux', false).command).toBe('python3 -m ensurepip --upgrade');
    expect(buildToolInstallCommand('python', 'win32', false).command).toContain('winget install --id Python.Python.3.13');
    expect(buildToolInstallCommand('cargo', 'linux', false).command).toContain('sh.rustup.rs');
    expect(buildToolInstallCommand('bun', 'linux', false).command).toContain('bun.sh/install');
    expect(buildToolInstallCommand('flutter', 'linux', false).command).toContain('snap install flutter');
    expect(buildToolInstallCommand('git', 'linux', false).command).toContain('apt-get install -y git');

    expect(buildToolUpdateCommand('yarn', 'win32', true).command).toBe('npm install -g yarn@latest');
    expect(buildToolUpdateCommand('bun', 'win32', false).command).toBe('bun upgrade');
    expect(buildToolUpdateCommand('pip', 'win32', false).command).toBe('python -m pip install --upgrade pip');
    expect(buildToolUpdateCommand('pip', 'linux', false).command).toBe('python3 -m pip install --upgrade pip');
    expect(buildToolUpdateCommand('cargo', 'win32', false).command).toBe('rustup update');
    expect(buildToolUpdateCommand('composer', 'linux', false).command).toBe('composer self-update');
    expect(buildToolUpdateCommand('flutter', 'win32', false).command).toBe('flutter upgrade');
    expect(buildToolUpdateCommand('node', 'win32', false).command).toContain('winget upgrade --id OpenJS.NodeJS.LTS');
    expect(buildToolUpdateCommand('git', 'linux', false).command).toContain('apt-get install --only-upgrade -y git');
  });

  it('expands dependencies, orders tools, maps languages/frameworks and formats button', () => {
    expect(SYSTEM_TOOL_CATALOG).toHaveLength(16);
    expect(getSystemToolEntry('node').name).toBe('Node.js');

    expect(
      expandAndOrderToolsForAction(['pnpm', 'git'], 'install', new Set<SystemToolId>())
    ).toEqual(['node', 'git', 'pnpm']);

    expect(
      expandAndOrderToolsForAction(['pnpm', 'node'], 'install', new Set<SystemToolId>(['node']))
    ).toEqual(['node', 'pnpm']);

    expect(
      expandAndOrderToolsForAction(['pnpm', 'node'], 'update', new Set<SystemToolId>())
    ).toEqual(['node', 'pnpm']);

    expect(getToolsForLanguage('typescript')).toEqual(['node', 'npm']);
    expect(getToolsForLanguage('javascript')).toEqual(['node', 'npm']);
    expect(getToolsForLanguage('python')).toEqual(['python', 'pip']);
    expect(getToolsForLanguage('rust')).toEqual(['cargo']);
    expect(getToolsForLanguage('go')).toEqual(['go']);
    expect(getToolsForLanguage('php')).toEqual(['php', 'composer']);
    expect(getToolsForLanguage('java')).toEqual(['java']);
    expect(getToolsForLanguage('csharp')).toEqual(['dotnet']);
    expect(getToolsForLanguage('dart')).toEqual(['flutter']);

    expect(getToolsForFramework('tauri')).toEqual(['node', 'npm', 'cargo']);
    expect(getToolsForFramework('flutter')).toEqual(['flutter']);
    expect(getToolsForFramework('nextjs')).toEqual([]);

    expect(formatCreateButtonAction([])).toEqual({ label: 'Criar Projeto', needsInstall: false });
    expect(formatCreateButtonAction([{ id: 'python', name: 'Python' }])).toEqual({
      label: 'Instalar Python e Criar Projeto',
      needsInstall: true
    });
    expect(
      formatCreateButtonAction([
        { id: 'node', name: 'Node.js' },
        { id: 'npm', name: 'npm' }
      ])
    ).toEqual({
      label: 'Instalar Recursos (2) e Criar Projeto',
      needsInstall: true
    });
  });
});
