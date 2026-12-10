import { execFile } from 'child_process';
import {
  buildToolInstallCommand,
  buildToolUpdateCommand,
  evaluateToolHealth,
  expandAndOrderToolsForAction,
  getSystemToolEntry,
  SYSTEM_TOOL_CATALOG
} from '../../shared/toolRegistry';
import type {
  EnvironmentScanResult,
  FrameworkCatalogItem,
  RegistryProvider,
  SystemToolId,
  SystemToolStatusDTO,
  ToolActionProgressEvent,
  ToolActionResult
} from '../../shared/types';
import { defaultRunVersionCheck } from './preflightCheck';
import { defaultExecCommand, type ExecCommandFn } from './projectScaffolder';
import { fetchRuntimeReleases, fetchSinglePackageMeta, type ApiCallDeps } from './registryApi';

const ENV_CACHE_TTL_MS = 5 * 60 * 1000;

let cachedScan: { value: EnvironmentScanResult; expiresAt: number } | null = null;

export function clearEnvironmentCache(): void {
  cachedScan = null;
}

export interface EnvironmentManagerDeps {
  runVersionCheck?: (tool: string) => Promise<string | null>;
  execCommand?: ExecCommandFn;
  platform?: NodeJS.Platform;
  now?: () => number;
  forceRefresh?: boolean;
  apiDeps?: ApiCallDeps;
  readWindowsSystemPath?: () => Promise<string>;
}

function makeDummyPkgItem(
  id: string,
  provider: RegistryProvider,
  packageName: string
): FrameworkCatalogItem {
  return {
    id: `tool:${id}`,
    name: id,
    tagline: '',
    platforms: ['cli'],
    languages: ['typescript'],
    category: 'tool',
    popularityScore: 0,
    registrySource: { provider, packageName },
    supportedDatabases: ['none'],
    supportedOrms: ['none'],
    supportedStyling: ['none'],
    supportedAuth: ['none'],
    supportedPackageManagers: ['npm'],
    githubSearchKeywords: []
  };
}

async function fetchToolLatestVersions(
  apiDeps: ApiCallDeps = {}
): Promise<Partial<Record<SystemToolId, string>>> {
  const [runtimes, npmMeta, pnpmMeta, yarnMeta, bunMeta, pipMeta, gitMeta, composerMeta] =
    await Promise.all([
      fetchRuntimeReleases(apiDeps),
      fetchSinglePackageMeta(makeDummyPkgItem('npm', 'npm', 'npm'), apiDeps),
      fetchSinglePackageMeta(makeDummyPkgItem('pnpm', 'npm', 'pnpm'), apiDeps),
      fetchSinglePackageMeta(makeDummyPkgItem('yarn', 'npm', 'yarn'), apiDeps),
      fetchSinglePackageMeta(makeDummyPkgItem('bun', 'npm', 'bun'), apiDeps),
      fetchSinglePackageMeta(makeDummyPkgItem('pip', 'pypi', 'pip'), apiDeps),
      fetchSinglePackageMeta(makeDummyPkgItem('git', 'github', 'git-for-windows/git'), apiDeps),
      fetchSinglePackageMeta(makeDummyPkgItem('composer', 'github', 'composer/composer'), apiDeps)
    ]);

  const map: Partial<Record<SystemToolId, string>> = {};
  map.node = runtimes.typescript.ltsVersion || runtimes.typescript.latestVersion;
  map.python = runtimes.python.latestVersion;
  map.go = runtimes.go.latestVersion;
  map.cargo = runtimes.rust.latestVersion;
  map.php = runtimes.php.latestVersion;
  map.java = runtimes.java.ltsVersion || runtimes.java.latestVersion;
  map.dotnet = runtimes.csharp.ltsVersion || runtimes.csharp.latestVersion;
  map.flutter = runtimes.dart.latestVersion;
  if (npmMeta.latestVersion) map.npm = npmMeta.latestVersion;
  if (pnpmMeta.latestVersion) map.pnpm = pnpmMeta.latestVersion;
  if (yarnMeta.latestVersion) map.yarn = yarnMeta.latestVersion;
  if (bunMeta.latestVersion) map.bun = bunMeta.latestVersion;
  if (pipMeta.latestVersion) map.pip = pipMeta.latestVersion;
  if (gitMeta.latestVersion) map.git = gitMeta.latestVersion.replace(/\.windows\.\d+$/i, '');
  if (composerMeta.latestVersion) map.composer = composerMeta.latestVersion;

  return map;
}

export async function scanSystemEnvironment(
  deps: EnvironmentManagerDeps = {}
): Promise<EnvironmentScanResult> {
  const now = deps.now ?? Date.now;
  const nowMs = now();

  if (!deps.forceRefresh && cachedScan && cachedScan.expiresAt > nowMs) {
    return cachedScan.value;
  }

  const runVersionCheck = deps.runVersionCheck ?? defaultRunVersionCheck;
  const platform = deps.platform ?? process.platform;

  const rawPairs: Array<readonly [SystemToolId, string | null]> = [];
  const batchSize = 4;
  const checkPromise = (async () => {
    for (let i = 0; i < SYSTEM_TOOL_CATALOG.length; i += batchSize) {
      const batch = SYSTEM_TOOL_CATALOG.slice(i, i + batchSize);
      const batchResults = await Promise.all(
        batch.map(async (entry) => [entry.id, await runVersionCheck(entry.id)] as const)
      );
      rawPairs.push(...batchResults);
    }
  })();

  const [, latestMap] = await Promise.all([
    checkPromise,
    fetchToolLatestVersions(deps.apiDeps)
  ]);

  const rawById = new Map<SystemToolId, string | null>(rawPairs);
  const hasNpm = rawById.get('npm') !== null;

  const tools: SystemToolStatusDTO[] = SYSTEM_TOOL_CATALOG.map((entry) => {
    const rawVersion = rawById.get(entry.id) ?? null;
    const latestVersion = latestMap[entry.id] ?? entry.fallbackLatest;
    const { status, installedVersion } = evaluateToolHealth(rawVersion, latestVersion);
    return {
      id: entry.id,
      name: entry.name,
      category: entry.category,
      installed: rawVersion !== null,
      rawVersion,
      installedVersion,
      latestVersion,
      status,
      installCommand: buildToolInstallCommand(entry.id, platform, hasNpm).command,
      updateCommand: buildToolUpdateCommand(entry.id, platform, hasNpm).command
    };
  });

  const counts = {
    ready: tools.filter((t) => t.status === 'up-to-date').length,
    outdated: tools.filter((t) => t.status === 'outdated').length,
    missing: tools.filter((t) => t.status === 'missing').length
  };

  const result: EnvironmentScanResult = {
    tools,
    checkedAt: new Date(nowMs).toISOString(),
    counts
  };
  cachedScan = { value: result, expiresAt: nowMs + ENV_CACHE_TTL_MS };
  return result;
}

export function defaultReadWindowsSystemPath(
  execFileFn: typeof execFile = execFile
): Promise<string> {
  return new Promise((resolve) => {
    execFileFn(
      'powershell.exe',
      [
        '-NoProfile',
        '-ExecutionPolicy',
        'Bypass',
        '-Command',
        "[Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')"
      ],
      { windowsHide: true },
      (err, stdout) => {
        if (err) {
          resolve('');
          return;
        }
        resolve(stdout.trim());
      }
    );
  });
}

export async function refreshProcessPathFromSystem(
  deps: EnvironmentManagerDeps = {}
): Promise<void> {
  const platform = deps.platform ?? process.platform;
  if (platform !== 'win32') return;

  const readPath = deps.readWindowsSystemPath ?? defaultReadWindowsSystemPath;
  const fresh = await readPath();
  if (!fresh) return;

  const current = process.env.Path || process.env.PATH || '';
  const merged = new Set<string>();
  for (const part of [...fresh.split(';'), ...current.split(';')]) {
    const trimmed = part.trim();
    if (trimmed) merged.add(trimmed);
  }
  const joined = Array.from(merged).join(';');
  process.env.Path = joined;
  process.env.PATH = joined;
}

export async function runSystemToolsAction(
  action: 'install' | 'update',
  toolIds: SystemToolId[],
  onProgress?: (ev: ToolActionProgressEvent) => void,
  deps: EnvironmentManagerDeps = {}
): Promise<ToolActionResult> {
  const execCommand = deps.execCommand ?? defaultExecCommand;
  const runVersionCheck = deps.runVersionCheck ?? defaultRunVersionCheck;
  const platform = deps.platform ?? process.platform;
  const currentEnv = await scanSystemEnvironment({ ...deps, runVersionCheck });
  const installedSet = new Set<SystemToolId>(
    currentEnv.tools.filter((t) => t.installed).map((t) => t.id)
  );

  const ordered = expandAndOrderToolsForAction(toolIds, action, installedSet);
  if (ordered.length === 0) {
    return { ok: true, environment: currentEnv };
  }

  const totalSteps = ordered.length + 1;
  let hasNpm = installedSet.has('npm');

  for (let i = 0; i < ordered.length; i += 1) {
    const toolId = ordered[i];
    const entry = getSystemToolEntry(toolId);
    const cmdInfo =
      action === 'install'
        ? buildToolInstallCommand(toolId, platform, hasNpm)
        : buildToolUpdateCommand(toolId, platform, hasNpm);

    const stepIndex = i + 1;
    onProgress?.({
      phase: action === 'install' ? 'installing' : 'updating',
      toolId,
      message: `${cmdInfo.label}...`,
      stepIndex,
      totalSteps,
      stream: 'system',
      chunk: `> ${cmdInfo.command}\n`
    });

    const res = await execCommand(cmdInfo.command, process.cwd(), (stream, chunk) => {
      onProgress?.({
        phase: action === 'install' ? 'installing' : 'updating',
        toolId,
        message: `${cmdInfo.label}...`,
        stepIndex,
        totalSteps,
        stream,
        chunk
      });
    });

    if (res.exitCode !== 0) {
      const msg = `Falha ao ${action === 'install' ? 'instalar' : 'atualizar'} ${entry.name} (código ${res.exitCode}).`;
      onProgress?.({
        phase: 'error',
        toolId,
        message: msg,
        stepIndex,
        totalSteps,
        stream: 'stderr',
        chunk: `${msg}\n`
      });
      clearEnvironmentCache();
      const updatedEnv = await scanSystemEnvironment({ ...deps, forceRefresh: true });
      return { ok: false, error: msg, environment: updatedEnv };
    }

    if (toolId === 'node') {
      await refreshProcessPathFromSystem(deps);
      const checkNpm = await runVersionCheck('npm');
      if (checkNpm !== null) hasNpm = true;
    }
  }

  onProgress?.({
    phase: 'refreshing-path',
    message: 'Atualizando PATH e verificando ferramentas...',
    stepIndex: totalSteps,
    totalSteps,
    stream: 'system',
    chunk: 'Atualizando PATH do processo e revalidando versões...\n'
  });

  await refreshProcessPathFromSystem(deps);
  clearEnvironmentCache();
  const finalEnv = await scanSystemEnvironment({ ...deps, forceRefresh: true });

  onProgress?.({
    phase: 'done',
    message:
      action === 'install'
        ? 'Recursos instalados e verificados!'
        : 'Recursos atualizados com sucesso!',
    stepIndex: totalSteps,
    totalSteps,
    stream: 'system',
    chunk: 'Ambiente verificado.\n'
  });

  return { ok: true, environment: finalEnv };
}
