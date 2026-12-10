import os from 'os';
import path from 'path';
import type { AiLaunchMode, ExternalToolCategory } from './types';

export interface ToolPathContext {
  homeDir: string;
  localAppData: string;
  appData: string;
  programFiles: string;
  systemRoot: string;
}

export interface ExternalToolCatalogItem {
  id: string;
  name: string;
  category: ExternalToolCategory;
  commandsWin: string[];
  commandsPosix: string[];
  commandName: string;
  yoloFlag?: string;
  resumeArgs?: string;
  getWindowsPaths?: (ctx: ToolPathContext) => string[];
  getLinuxPaths?: (ctx: ToolPathContext) => string[];
}

export function createToolPathContext(
  env: NodeJS.ProcessEnv = process.env,
  homeDir: string = os.homedir()
): ToolPathContext {
  return {
    homeDir,
    localAppData: env.LOCALAPPDATA || path.win32.join(homeDir, 'AppData', 'Local'),
    appData: env.APPDATA || path.win32.join(homeDir, 'AppData', 'Roaming'),
    programFiles: env.ProgramFiles || 'C:\\Program Files',
    systemRoot: env.SystemRoot || 'C:\\Windows'
  };
}

function linuxCommonPaths(ctx: ToolPathContext, binName: string): string[] {
  return [
    path.posix.join(ctx.homeDir, '.local', 'bin', binName),
    path.posix.join(ctx.homeDir, '.npm-global', 'bin', binName),
    path.posix.join(ctx.homeDir, '.cargo', 'bin', binName),
    path.posix.join('/usr/local/bin', binName),
    path.posix.join('/usr/bin', binName)
  ];
}

export const EXTERNAL_TOOL_CATALOG: readonly ExternalToolCatalogItem[] = [
  {
    id: 'vscode',
    name: 'VS Code',
    category: 'ide',
    commandsWin: ['code.cmd', 'code'],
    commandsPosix: ['code'],
    commandName: 'code',
    getWindowsPaths: (ctx) => [
      path.win32.join(ctx.localAppData, 'Programs', 'Microsoft VS Code', 'bin', 'code.cmd'),
      path.win32.join(ctx.localAppData, 'Programs', 'Microsoft VS Code', 'Code.exe'),
      path.win32.join(ctx.programFiles, 'Microsoft VS Code', 'Code.exe')
    ],
    getLinuxPaths: (ctx) => linuxCommonPaths(ctx, 'code')
  },
  {
    id: 'antigravity',
    name: 'Antigravity',
    category: 'ide',
    commandsWin: ['antigravity.cmd', 'antigravity', 'agy'],
    commandsPosix: ['antigravity', 'agy'],
    commandName: 'antigravity',
    getWindowsPaths: (ctx) => [
      path.win32.join(ctx.localAppData, 'Programs', 'antigravity', 'Antigravity.exe'),
      path.win32.join(ctx.localAppData, 'Programs', 'Antigravity', 'Antigravity.exe'),
      path.win32.join(ctx.programFiles, 'Antigravity', 'Antigravity.exe')
    ],
    getLinuxPaths: (ctx) => linuxCommonPaths(ctx, 'antigravity')
  },
  {
    id: 'cursor',
    name: 'Cursor',
    category: 'ide',
    commandsWin: ['cursor.cmd', 'cursor'],
    commandsPosix: ['cursor'],
    commandName: 'cursor',
    getWindowsPaths: (ctx) => [
      path.win32.join(ctx.localAppData, 'Programs', 'cursor', 'Cursor.exe'),
      path.win32.join(ctx.localAppData, 'Programs', 'Cursor', 'Cursor.exe')
    ],
    getLinuxPaths: (ctx) => linuxCommonPaths(ctx, 'cursor')
  },
  {
    id: 'windsurf',
    name: 'Windsurf',
    category: 'ide',
    commandsWin: ['windsurf.cmd', 'windsurf'],
    commandsPosix: ['windsurf'],
    commandName: 'windsurf',
    getWindowsPaths: (ctx) => [
      path.win32.join(ctx.localAppData, 'Programs', 'Windsurf', 'Windsurf.exe')
    ],
    getLinuxPaths: (ctx) => linuxCommonPaths(ctx, 'windsurf')
  },
  {
    id: 'zed',
    name: 'Zed',
    category: 'ide',
    commandsWin: ['zed'],
    commandsPosix: ['zed'],
    commandName: 'zed',
    getWindowsPaths: (ctx) => [
      path.win32.join(ctx.localAppData, 'Programs', 'Zed', 'Zed.exe')
    ],
    getLinuxPaths: (ctx) => linuxCommonPaths(ctx, 'zed')
  },
  {
    id: 'webstorm',
    name: 'WebStorm',
    category: 'ide',
    commandsWin: ['webstorm64.exe', 'webstorm'],
    commandsPosix: ['webstorm'],
    commandName: 'webstorm',
    getLinuxPaths: (ctx) => linuxCommonPaths(ctx, 'webstorm')
  },
  {
    id: 'claude',
    name: 'Claude Code',
    category: 'ai_cli',
    commandsWin: ['claude'],
    commandsPosix: ['claude'],
    commandName: 'claude',
    yoloFlag: '--dangerously-skip-permissions',
    resumeArgs: '-c',
    getWindowsPaths: (ctx) => [
      path.win32.join(ctx.homeDir, '.local', 'bin', 'claude.exe'),
      path.win32.join(ctx.appData, 'npm', 'claude.cmd')
    ],
    getLinuxPaths: (ctx) => linuxCommonPaths(ctx, 'claude')
  },
  {
    id: 'gemini',
    name: 'Gemini CLI',
    category: 'ai_cli',
    commandsWin: ['gemini.cmd', 'gemini'],
    commandsPosix: ['gemini'],
    commandName: 'gemini',
    yoloFlag: '--yolo',
    resumeArgs: '--resume',
    getWindowsPaths: (ctx) => [
      path.win32.join(ctx.appData, 'npm', 'gemini.cmd')
    ],
    getLinuxPaths: (ctx) => linuxCommonPaths(ctx, 'gemini')
  },
  {
    id: 'codex',
    name: 'Codex CLI',
    category: 'ai_cli',
    commandsWin: ['codex'],
    commandsPosix: ['codex'],
    commandName: 'codex',
    yoloFlag: '--dangerously-bypass-approvals-and-sandbox',
    resumeArgs: 'resume --last',
    getWindowsPaths: (ctx) => [
      path.win32.join(ctx.localAppData, 'Programs', 'OpenAI', 'Codex', 'bin', 'codex.exe'),
      path.win32.join(ctx.appData, 'npm', 'codex.cmd')
    ],
    getLinuxPaths: (ctx) => linuxCommonPaths(ctx, 'codex')
  },
  {
    id: 'copilot',
    name: 'GitHub Copilot CLI',
    category: 'ai_cli',
    commandsWin: ['copilot'],
    commandsPosix: ['copilot'],
    commandName: 'copilot',
    yoloFlag: '--yolo',
    getWindowsPaths: (ctx) => [
      path.win32.join(ctx.localAppData, 'GitHubCopilotCLI', 'copilot.exe')
    ],
    getLinuxPaths: (ctx) => linuxCommonPaths(ctx, 'copilot')
  },
  {
    id: 'aider',
    name: 'Aider',
    category: 'ai_cli',
    commandsWin: ['aider'],
    commandsPosix: ['aider'],
    commandName: 'aider',
    yoloFlag: '--yes-always',
    resumeArgs: '--restore-chat-history',
    getWindowsPaths: (ctx) => [
      path.win32.join(ctx.homeDir, '.local', 'bin', 'aider.exe'),
      path.win32.join(ctx.localAppData, 'Programs', 'Python', 'Python313', 'Scripts', 'aider.exe'),
      path.win32.join(ctx.localAppData, 'Programs', 'Python', 'Python312', 'Scripts', 'aider.exe'),
      path.win32.join(ctx.localAppData, 'Programs', 'Python', 'Python311', 'Scripts', 'aider.exe'),
      path.win32.join(ctx.appData, 'Python', 'Python313', 'Scripts', 'aider.exe'),
      path.win32.join(ctx.appData, 'Python', 'Python312', 'Scripts', 'aider.exe'),
      path.win32.join(ctx.appData, 'Python', 'Python311', 'Scripts', 'aider.exe')
    ],
    getLinuxPaths: (ctx) => linuxCommonPaths(ctx, 'aider')
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    category: 'ai_cli',
    commandsWin: ['opencode'],
    commandsPosix: ['opencode'],
    commandName: 'opencode',
    yoloFlag: '--dangerously-skip-permissions',
    getWindowsPaths: (ctx) => [
      path.win32.join(ctx.appData, 'npm', 'opencode.cmd')
    ],
    getLinuxPaths: (ctx) => linuxCommonPaths(ctx, 'opencode')
  },
  {
    id: 'qwen',
    name: 'Qwen Code',
    category: 'ai_cli',
    commandsWin: ['qwen'],
    commandsPosix: ['qwen'],
    commandName: 'qwen',
    yoloFlag: '--yolo',
    getWindowsPaths: (ctx) => [
      path.win32.join(ctx.appData, 'npm', 'qwen.cmd')
    ],
    getLinuxPaths: (ctx) => linuxCommonPaths(ctx, 'qwen')
  },
  {
    id: 'cline',
    name: 'Cline CLI',
    category: 'ai_cli',
    commandsWin: ['cline.cmd', 'cline'],
    commandsPosix: ['cline'],
    commandName: 'cline',
    yoloFlag: '--dangerously-skip-permissions',
    getWindowsPaths: (ctx) => [
      path.win32.join(ctx.appData, 'npm', 'cline.cmd')
    ],
    getLinuxPaths: (ctx) => linuxCommonPaths(ctx, 'cline')
  },
  {
    id: 'droid',
    name: 'Factory Droid',
    category: 'ai_cli',
    commandsWin: ['droid.exe', 'droid'],
    commandsPosix: ['droid'],
    commandName: 'droid',
    yoloFlag: '--auto',
    resumeArgs: '-c',
    getWindowsPaths: (ctx) => [
      path.win32.join(ctx.homeDir, '.local', 'bin', 'droid.exe')
    ],
    getLinuxPaths: (ctx) => linuxCommonPaths(ctx, 'droid')
  },
  {
    id: 'kilo',
    name: 'Kilo Code CLI',
    category: 'ai_cli',
    commandsWin: ['kilo.cmd', 'kilo'],
    commandsPosix: ['kilo'],
    commandName: 'kilo',
    yoloFlag: '--auto',
    getWindowsPaths: (ctx) => [
      path.win32.join(ctx.appData, 'npm', 'kilo.cmd')
    ],
    getLinuxPaths: (ctx) => linuxCommonPaths(ctx, 'kilo')
  },
  {
    id: 'amp',
    name: 'Amp CLI',
    category: 'ai_cli',
    commandsWin: ['amp.cmd', 'amp'],
    commandsPosix: ['amp'],
    commandName: 'amp',
    getWindowsPaths: (ctx) => [
      path.win32.join(ctx.appData, 'npm', 'amp.cmd')
    ],
    getLinuxPaths: (ctx) => linuxCommonPaths(ctx, 'amp')
  },
  {
    id: 'continue',
    name: 'Continue CLI',
    category: 'ai_cli',
    commandsWin: ['cn.cmd', 'cn'],
    commandsPosix: ['cn'],
    commandName: 'cn',
    getWindowsPaths: (ctx) => [
      path.win32.join(ctx.appData, 'npm', 'cn.cmd')
    ],
    getLinuxPaths: (ctx) => linuxCommonPaths(ctx, 'cn')
  },
  {
    id: 'goose',
    name: 'Goose CLI',
    category: 'ai_cli',
    commandsWin: ['goose.exe', 'goose'],
    commandsPosix: ['goose'],
    commandName: 'goose',
    getLinuxPaths: (ctx) => linuxCommonPaths(ctx, 'goose')
  },
  {
    id: 'hermes',
    name: 'Hermes Agent',
    category: 'ai_cli',
    commandsWin: ['hermes.exe', 'hermes.cmd', 'hermes'],
    commandsPosix: ['hermes'],
    commandName: 'hermes',
    yoloFlag: '--yolo',
    resumeArgs: '--resume',
    getLinuxPaths: (ctx) => linuxCommonPaths(ctx, 'hermes')
  },
  {
    id: 'wt',
    name: 'Windows Terminal',
    category: 'terminal',
    commandsWin: ['wt.exe', 'wt'],
    commandsPosix: [],
    commandName: 'wt',
    getWindowsPaths: (ctx) => [
      path.win32.join(ctx.localAppData, 'Microsoft', 'WindowsApps', 'wt.exe')
    ]
  },
  {
    id: 'pwsh',
    name: 'PowerShell 7',
    category: 'terminal',
    commandsWin: ['pwsh.exe', 'pwsh'],
    commandsPosix: ['pwsh'],
    commandName: 'pwsh'
  },
  {
    id: 'powershell',
    name: 'Windows PowerShell',
    category: 'terminal',
    commandsWin: ['powershell.exe'],
    commandsPosix: [],
    commandName: 'powershell',
    getWindowsPaths: (ctx) => [
      path.win32.join(
        ctx.systemRoot,
        'System32',
        'WindowsPowerShell',
        'v1.0',
        'powershell.exe'
      )
    ]
  },
  {
    id: 'cmd',
    name: 'Prompt de Comando (CMD)',
    category: 'terminal',
    commandsWin: ['cmd.exe'],
    commandsPosix: [],
    commandName: 'cmd',
    getWindowsPaths: (ctx) => [
      path.win32.join(ctx.systemRoot, 'System32', 'cmd.exe')
    ]
  },
  {
    id: 'alacritty',
    name: 'Alacritty',
    category: 'terminal',
    commandsWin: ['alacritty.exe', 'alacritty'],
    commandsPosix: ['alacritty'],
    commandName: 'alacritty'
  },
  {
    id: 'wezterm',
    name: 'WezTerm',
    category: 'terminal',
    commandsWin: ['wezterm.exe', 'wezterm'],
    commandsPosix: ['wezterm'],
    commandName: 'wezterm'
  },
  {
    id: 'gnome-terminal',
    name: 'GNOME Terminal',
    category: 'terminal',
    commandsWin: [],
    commandsPosix: ['gnome-terminal'],
    commandName: 'gnome-terminal'
  },
  {
    id: 'konsole',
    name: 'Konsole',
    category: 'terminal',
    commandsWin: [],
    commandsPosix: ['konsole'],
    commandName: 'konsole'
  },
  {
    id: 'x-terminal-emulator',
    name: 'Terminal do Sistema',
    category: 'terminal',
    commandsWin: [],
    commandsPosix: ['x-terminal-emulator'],
    commandName: 'x-terminal-emulator'
  }
];

export function getExternalToolCatalogItem(toolId: string): ExternalToolCatalogItem | undefined {
  const needle = toolId.trim().toLowerCase();
  return EXTERNAL_TOOL_CATALOG.find((item) => item.id.toLowerCase() === needle);
}

export function buildAiCliLaunchCommand(params: {
  toolId: string;
  commandToken: string;
  mode?: AiLaunchMode;
  cwd: string;
}): string {
  const mode = params.mode ?? 'normal';
  if (mode === 'normal') {
    return params.commandToken;
  }

  const item = getExternalToolCatalogItem(params.toolId);
  if (!item) {
    return params.commandToken;
  }

  if (mode === 'yolo') {
    if (!item.yoloFlag) {
      return params.commandToken;
    }
    if (item.id === 'codex') {
      return `${params.commandToken} -c projects.${JSON.stringify(params.cwd)}.trust_level="trusted" ${item.yoloFlag}`;
    }
    return `${params.commandToken} ${item.yoloFlag}`;
  }

  if (item.resumeArgs) {
    return `${params.commandToken} ${item.resumeArgs}`;
  }

  return params.commandToken;
}

export function buildLinuxTerminalArgs(
  terminalId: string,
  cwd: string,
  initialCommand?: string
): string[] {
  const shellCmd = initialCommand ? `${initialCommand}; exec bash` : '';
  switch (terminalId) {
    case 'gnome-terminal':
      return initialCommand
        ? ['--working-directory', cwd, '--', 'bash', '-lc', shellCmd]
        : ['--working-directory', cwd];
    case 'konsole':
      return initialCommand
        ? ['--workdir', cwd, '-e', 'bash', '-lc', shellCmd]
        : ['--workdir', cwd];
    case 'alacritty':
      return initialCommand
        ? ['--working-directory', cwd, '-e', 'bash', '-lc', shellCmd]
        : ['--working-directory', cwd];
    case 'wezterm':
      return initialCommand
        ? ['start', '--cwd', cwd, '--', 'bash', '-lc', shellCmd]
        : ['start', '--cwd', cwd];
    default:
      return initialCommand ? ['-e', 'bash', '-lc', shellCmd] : [];
  }
}

export function getDefaultWindowsGitBashCandidates(
  env: NodeJS.ProcessEnv = process.env
): string[] {
  const programFiles = env.ProgramFiles || 'C:\\Program Files';
  const programFilesX86 = env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
  const localAppData = env.LOCALAPPDATA || '';
  const candidates = [
    path.win32.join(programFiles, 'Git', 'bin', 'bash.exe'),
    path.win32.join(programFilesX86, 'Git', 'bin', 'bash.exe')
  ];
  if (localAppData) {
    candidates.push(path.win32.join(localAppData, 'Programs', 'Git', 'bin', 'bash.exe'));
  }
  return candidates;
}

export function findExistingPath(
  candidates: string[],
  existsFn: (targetPath: string) => boolean
): string | null {
  for (const candidate of candidates) {
    if (existsFn(candidate)) {
      return candidate;
    }
  }
  return null;
}

export const AGENT_CONTEXT_FILES = [
  'AGENTS.md',
  'CLAUDE.md',
  'GEMINI.md',
  'OPENCODE.md',
  '.cursorrules',
  '.github/copilot-instructions.md'
] as const;

export function detectProjectAgentFiles(
  dirPath: string,
  existsFn: (targetPath: string) => boolean
): string[] {
  return AGENT_CONTEXT_FILES.filter((rel) => existsFn(path.join(dirPath, rel)));
}
