import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearEnvironmentCache,
  defaultReadWindowsSystemPath,
  refreshProcessPathFromSystem,
  runSystemToolsAction,
  scanSystemEnvironment
} from '../../../src/main/creator/environmentManager';
import { clearRegistryCache } from '../../../src/main/creator/registryApi';
import type { ToolActionProgressEvent } from '../../../src/shared/types';

function jsonResponse(body: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body)
  } as unknown as Response;
}

describe('environmentManager', () => {
  beforeEach(() => {
    clearEnvironmentCache();
    clearRegistryCache();
  });

  it('scans all 16 tools, evaluates health using live APIs, and caches results', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes('endoflife.date/api/nodejs.json')) {
        return jsonResponse([{ cycle: '22', latest: '22.14.0', lts: true }]);
      }
      if (url.includes('endoflife.date/api/python.json')) {
        return jsonResponse([{ cycle: '3.13', latest: '3.13.2', lts: false }]);
      }
      if (url.includes('endoflife.date/api/')) {
        return jsonResponse([{ cycle: '1', latest: '1.0.0', lts: false }]);
      }
      if (url.includes('registry.npmjs.org/npm/latest')) {
        return jsonResponse({ version: '11.1.0' });
      }
      if (url.includes('registry.npmjs.org/')) {
        return jsonResponse({ version: '10.0.0' });
      }
      if (url.includes('pypi.org/pypi/pip/json')) {
        return jsonResponse({ info: { version: '25.0.1' } });
      }
      if (url.includes('api.github.com/repos/git-for-windows/git')) {
        return jsonResponse({ tag_name: 'v2.48.1.windows.1' });
      }
      if (url.includes('api.github.com/repos/composer/composer')) {
        return jsonResponse({ tag_name: 'v2.8.5' });
      }
      return jsonResponse({});
    }) as unknown as typeof fetch;

    const runVersionCheck = vi.fn(async (tool: string) => {
      if (tool === 'node') return 'v22.14.0';
      if (tool === 'npm') return '10.9.0';
      if (tool === 'git') return 'git version 2.48.1.windows.1';
      return null;
    });

    const first = await scanSystemEnvironment({
      runVersionCheck,
      platform: 'win32',
      now: () => 1000,
      apiDeps: { fetchFn: fetchMock, now: () => 1000 }
    });

    expect(first.tools).toHaveLength(16);
    expect(first.counts.ready).toBe(2);
    expect(first.counts.outdated).toBe(1);
    expect(first.counts.missing).toBe(13);

    const npmTool = first.tools.find((t) => t.id === 'npm')!;
    expect(npmTool.status).toBe('outdated');
    expect(npmTool.installedVersion).toBe('10.9.0');
    expect(npmTool.latestVersion).toBe('11.1.0');

    // Cache hit
    const cached = await scanSystemEnvironment({
      runVersionCheck,
      platform: 'win32',
      now: () => 2000
    });
    expect(cached).toBe(first);
    expect(runVersionCheck).toHaveBeenCalledTimes(16);

    // Offline fallback when live APIs fail
    const fetchThrow = vi.fn(async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    const offline = await scanSystemEnvironment({
      runVersionCheck: async () => null,
      forceRefresh: true,
      now: () => 3000,
      apiDeps: { fetchFn: fetchThrow, forceRefresh: true }
    });
    expect(offline.counts.missing).toBe(16);
  });

  it('refreshes process PATH on win32 and handles non-win32 / empty / error cases', async () => {
    await refreshProcessPathFromSystem({ platform: 'linux' });

    const prevPath = process.env.Path;
    const prevPATH = process.env.PATH;
    try {
      await refreshProcessPathFromSystem({
        platform: 'win32',
        readWindowsSystemPath: async () => ''
      });

      await refreshProcessPathFromSystem({
        platform: 'win32',
        readWindowsSystemPath: async () => 'C:\\Custom\\Bin;;D:\\Tools\\Bin'
      });
      expect(process.env.Path).toContain('C:\\Custom\\Bin');
      expect(process.env.PATH).toContain('D:\\Tools\\Bin');

      // Exercise defaultReadWindowsSystemPath safely on current OS + error branch
      const sysPath = await defaultReadWindowsSystemPath();
      expect(typeof sysPath).toBe('string');

      const okPath = await defaultReadWindowsSystemPath(((
        _exe: string,
        _args: string[],
        _opts: unknown,
        cb: (err: Error | null, stdout: string) => void
      ) => {
        cb(null, '  C:\\Win\\Bin  ');
      }) as unknown as typeof import('child_process').execFile);
      expect(okPath).toBe('C:\\Win\\Bin');

      const errPath = await defaultReadWindowsSystemPath(((
        _exe: string,
        _args: string[],
        _opts: unknown,
        cb: (err: Error | null, stdout: string) => void
      ) => {
        cb(new Error('ps failed'), '');
      }) as unknown as typeof import('child_process').execFile);
      expect(errPath).toBe('');

      // Default deps for refreshProcessPathFromSystem (both current OS and forced win32)
      await refreshProcessPathFromSystem();
      await refreshProcessPathFromSystem({ platform: 'win32', readWindowsSystemPath: async () => '' });

      // Test empty process.env.Path and PATH fallback
      delete process.env.Path;
      delete process.env.PATH;
      await refreshProcessPathFromSystem({
        platform: 'win32',
        readWindowsSystemPath: async () => 'C:\\OnlyNew'
      });
      expect(process.env.Path).toBe('C:\\OnlyNew');

      process.env.Path = '';
      process.env.PATH = 'D:\\OnlyUpper';
      await refreshProcessPathFromSystem({
        platform: 'win32',
        readWindowsSystemPath: async () => 'C:\\Merged'
      });
      expect(process.env.PATH).toContain('D:\\OnlyUpper');

      // Default deps for refreshProcessPathFromSystem & scanSystemEnvironment
      await refreshProcessPathFromSystem();
      clearEnvironmentCache();
      vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({})) as unknown as typeof fetch);
      try {
        const defaultScan = await scanSystemEnvironment({ forceRefresh: true });
        expect(defaultScan.tools).toHaveLength(16);
      } finally {
        vi.unstubAllGlobals();
      }
    } finally {
      process.env.Path = prevPath;
      process.env.PATH = prevPATH;
    }
  });

  it('installs and updates tools in dependency order, streams progress and handles failures', async () => {
    const installed = new Set<string>(['git']);
    const runVersionCheck = vi.fn(async (tool: string) => {
      if (installed.has(tool)) return tool === 'node' ? 'v22.14.0' : '10.0.0';
      return null;
    });
    const execCommand = vi.fn(
      async (
        cmd: string,
        _cwd: string,
        onChunk: (stream: 'stdout' | 'stderr', chunk: string) => void
      ) => {
        onChunk('stdout', `executed: ${cmd}\n`);
        if (cmd.includes('OpenJS.NodeJS.LTS')) {
          installed.add('node');
          installed.add('npm');
        }
        if (cmd.includes('pnpm@latest')) {
          installed.add('pnpm');
        }
        return { exitCode: 0 };
      }
    );

    const events: ToolActionProgressEvent[] = [];
    const fetchOffline = vi.fn(async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;

    // Empty list shortcut
    const noopRes = await runSystemToolsAction('install', [], undefined, {
      runVersionCheck,
      apiDeps: { fetchFn: fetchOffline, forceRefresh: true }
    });
    expect(noopRes.ok).toBe(true);

    // Install pnpm when node & npm are missing -> auto-expands to node -> pnpm
    clearEnvironmentCache();
    const installRes = await runSystemToolsAction(
      'install',
      ['pnpm'],
      (ev) => events.push(ev),
      {
        runVersionCheck,
        execCommand,
        platform: 'win32',
        readWindowsSystemPath: async () => '',
        apiDeps: { fetchFn: fetchOffline, forceRefresh: true }
      }
    );
    expect(installRes.ok).toBe(true);
    expect(execCommand.mock.calls.map((c) => c[0])).toEqual([
      'winget install --id OpenJS.NodeJS.LTS -e --accept-source-agreements --accept-package-agreements',
      'npm install -g pnpm@latest'
    ]);
    expect(events.some((e) => e.phase === 'done')).toBe(true);

    // Install node when npm check still returns null (covers checkNpm === null branch)
    const nullNpmCheck = vi.fn(async () => null);
    const nodeOnlyRes = await runSystemToolsAction('install', ['node'], undefined, {
      runVersionCheck: nullNpmCheck,
      execCommand: vi.fn(async () => ({ exitCode: 0 })),
      platform: 'win32',
      readWindowsSystemPath: async () => '',
      apiDeps: { fetchFn: fetchOffline, forceRefresh: true }
    });
    expect(nodeOnlyRes.ok).toBe(true);

    // Install node with default runVersionCheck fallback (when node is not installed in a mocked env)
    clearEnvironmentCache();
    const defaultNodeInstall = await runSystemToolsAction('install', ['node'], undefined, {
      execCommand: vi.fn(async () => ({ exitCode: 0 })),
      platform: 'linux',
      apiDeps: { fetchFn: fetchOffline, forceRefresh: true }
    });
    expect(defaultNodeInstall.ok).toBe(true);

    // Update success + failure branch
    const updateOk = await runSystemToolsAction(
      'update',
      ['pnpm'],
      (ev) => events.push(ev),
      {
        runVersionCheck,
        execCommand,
        platform: 'win32',
        readWindowsSystemPath: async () => '',
        apiDeps: { fetchFn: fetchOffline, forceRefresh: true }
      }
    );
    expect(updateOk.ok).toBe(true);

    const failExec = vi.fn(async () => ({ exitCode: 1 }));
    const failRes = await runSystemToolsAction(
      'update',
      ['git'],
      (ev) => events.push(ev),
      {
        runVersionCheck,
        execCommand: failExec,
        platform: 'win32',
        apiDeps: { fetchFn: fetchOffline, forceRefresh: true }
      }
    );
    expect(failRes.ok).toBe(false);
    expect(failRes.error).toContain('Falha ao atualizar Git');

    const failInstall = await runSystemToolsAction('install', ['python'], undefined, {
      runVersionCheck,
      execCommand: failExec,
      platform: 'win32',
      apiDeps: { fetchFn: fetchOffline, forceRefresh: true }
    });
    expect(failInstall.ok).toBe(false);
    expect(failInstall.error).toContain('Falha ao instalar Python');
  });
});
