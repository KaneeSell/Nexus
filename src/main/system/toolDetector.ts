import { execFile, spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import {
  buildAiCliLaunchCommand,
  buildLinuxTerminalArgs,
  createToolPathContext,
  EXTERNAL_TOOL_CATALOG,
  findExistingPath,
  getDefaultWindowsGitBashCandidates,
  type ExternalToolCatalogItem
} from '../../shared/externalToolCatalog';
import type { DetectedToolDTO, OpenWithToolOptions } from '../../shared/types';

let cachedTools: DetectedToolDTO[] | null = null;

function resolveInPath(command: string): Promise<string | null> {
  const finder = process.platform === 'win32' ? 'where.exe' : 'which';
  return new Promise((resolve) => {
    execFile(finder, [command], { windowsHide: true }, (err, stdout) => {
      if (err || !stdout) {
        resolve(null);
        return;
      }
      const firstLine = stdout
        .split(/\r?\n/)
        .map((line) => line.trim())
        .find((line) => line.length > 0);
      resolve(firstLine || null);
    });
  });
}

function toDetectedToolDTO(candidate: ExternalToolCatalogItem, executable: string): DetectedToolDTO {
  return {
    id: candidate.id,
    name: candidate.name,
    category: candidate.category,
    executable,
    commandName: candidate.commandName,
    supportsYolo: Boolean(candidate.yoloFlag),
    supportsResume: Boolean(candidate.resumeArgs)
  };
}

async function detectCandidate(candidate: ExternalToolCatalogItem): Promise<DetectedToolDTO | null> {
  const ctx = createToolPathContext();

  if (process.platform === 'win32' && candidate.getWindowsPaths) {
    for (const p of candidate.getWindowsPaths(ctx)) {
      if (fs.existsSync(p)) {
        return toDetectedToolDTO(candidate, p);
      }
    }
  }

  if (process.platform === 'linux' && candidate.getLinuxPaths) {
    for (const p of candidate.getLinuxPaths(ctx)) {
      if (fs.existsSync(p)) {
        return toDetectedToolDTO(candidate, p);
      }
    }
  }

  const commands = process.platform === 'win32' ? candidate.commandsWin : candidate.commandsPosix;
  for (const cmd of commands) {
    const found = await resolveInPath(cmd);
    if (found) {
      return toDetectedToolDTO(candidate, found);
    }
  }

  return null;
}

export async function detectInstalledTools(forceRefresh = false): Promise<DetectedToolDTO[]> {
  if (cachedTools && !forceRefresh) {
    return cachedTools;
  }

  const results = await Promise.all(EXTERNAL_TOOL_CATALOG.map((candidate) => detectCandidate(candidate)));
  cachedTools = results.filter((item): item is DetectedToolDTO => item !== null);
  return cachedTools;
}

function spawnDetached(
  command: string,
  args: string[],
  cwd: string,
  extraEnv?: Record<string, string>
): void {
  const child = spawn(command, args, {
    cwd,
    shell: false,
    detached: true,
    stdio: 'ignore',
    windowsHide: false,
    env: extraEnv ? { ...process.env, ...extraEnv } : process.env
  });
  child.unref();
}

export async function openTerminalAt(
  targetPath: string,
  initialCommand?: string,
  extraEnv?: Record<string, string>
): Promise<void> {
  const resolved = path.resolve(targetPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Diretório não encontrado: ${resolved}`);
  }

  const tools = await detectInstalledTools();

  if (process.platform === 'win32') {
    const wt = tools.find((t) => t.id === 'wt');
    if (wt) {
      const wtArgs = initialCommand
        ? ['-d', resolved, 'cmd.exe', '/k', initialCommand]
        : ['-d', resolved];
      spawnDetached(wt.executable, wtArgs, resolved, extraEnv);
      return;
    }

    const cmdArgs = initialCommand
      ? ['/c', 'start', '""', 'cmd.exe', '/k', initialCommand]
      : ['/c', 'start', '""', 'cmd.exe'];
    spawnDetached('cmd.exe', cmdArgs, resolved, extraEnv);
    return;
  }

  const linuxTerm = tools.find((t) => t.category === 'terminal');
  if (linuxTerm) {
    const termArgs = buildLinuxTerminalArgs(linuxTerm.id, resolved, initialCommand);
    spawnDetached(linuxTerm.executable, termArgs, resolved, extraEnv);
  }
}

export async function openWithTool(
  toolId: string,
  targetPath: string,
  options?: OpenWithToolOptions
): Promise<void> {
  const resolved = path.resolve(targetPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Diretório não encontrado: ${resolved}`);
  }

  const tools = await detectInstalledTools();
  const tool = tools.find((t) => t.id.toLowerCase() === toolId.toLowerCase());
  if (!tool) {
    throw new Error(`Ferramenta "${toolId}" não foi encontrada neste computador.`);
  }

  if (tool.category === 'ide') {
    const lower = tool.executable.toLowerCase();
    const isScriptShim = lower.endsWith('.cmd') || lower.endsWith('.bat') || lower.endsWith('.ps1');
    if (isScriptShim) {
      spawnDetached('cmd.exe', ['/d', '/c', 'call', tool.executable, resolved], resolved);
    } else {
      spawnDetached(tool.executable, [resolved], resolved);
    }
    return;
  }

  if (tool.category === 'ai_cli') {
    const commandToken =
      process.platform === 'win32' && tool.executable.toLowerCase().endsWith('.cmd')
        ? `"${tool.executable}"`
        : tool.commandName;

    const cmdToRun = buildAiCliLaunchCommand({
      toolId: tool.id,
      commandToken,
      mode: options?.mode,
      cwd: resolved
    });

    const extraEnv: Record<string, string> = {};
    if (
      process.platform === 'win32' &&
      tool.id === 'claude' &&
      !process.env.CLAUDE_CODE_GIT_BASH_PATH
    ) {
      const gitBash = findExistingPath(getDefaultWindowsGitBashCandidates(), fs.existsSync);
      if (gitBash) {
        extraEnv.CLAUDE_CODE_GIT_BASH_PATH = gitBash;
      }
    }

    await openTerminalAt(
      resolved,
      cmdToRun,
      Object.keys(extraEnv).length > 0 ? extraEnv : undefined
    );
    return;
  }

  if (tool.id === 'wt') {
    spawnDetached(tool.executable, ['-d', resolved], resolved);
    return;
  }

  if (tool.id === 'pwsh' || tool.id === 'powershell') {
    spawnDetached('cmd.exe', ['/c', 'start', '""', tool.executable, '-NoExit'], resolved);
    return;
  }

  if (tool.id === 'cmd') {
    spawnDetached('cmd.exe', ['/c', 'start', '""', 'cmd.exe'], resolved);
    return;
  }

  await openTerminalAt(resolved);
}
