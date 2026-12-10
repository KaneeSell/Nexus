import type {
  ProjectLanguage,
  SystemToolHealthStatus,
  SystemToolId
} from './types';

export interface SystemToolCatalogEntry {
  id: SystemToolId;
  name: string;
  category: 'runtime' | 'package-manager' | 'vcs-devops';
  installPriority: number;
  dependsOn?: SystemToolId[];
  wingetId?: string;
  linuxPkg?: string;
  npmPackage?: string;
  fallbackLatest: string;
}

export const SYSTEM_TOOL_CATALOG: SystemToolCatalogEntry[] = [
  {
    id: 'node',
    name: 'Node.js',
    category: 'runtime',
    installPriority: 10,
    wingetId: 'OpenJS.NodeJS.LTS',
    linuxPkg: 'nodejs',
    fallbackLatest: '22.14.0'
  },
  {
    id: 'npm',
    name: 'npm',
    category: 'package-manager',
    installPriority: 20,
    dependsOn: ['node'],
    npmPackage: 'npm',
    fallbackLatest: '10.9.0'
  },
  {
    id: 'pnpm',
    name: 'pnpm',
    category: 'package-manager',
    installPriority: 25,
    dependsOn: ['node'],
    wingetId: 'pnpm.pnpm',
    npmPackage: 'pnpm',
    fallbackLatest: '10.0.0'
  },
  {
    id: 'yarn',
    name: 'Yarn',
    category: 'package-manager',
    installPriority: 26,
    dependsOn: ['node'],
    wingetId: 'Yarn.Yarn',
    npmPackage: 'yarn',
    fallbackLatest: '1.22.22'
  },
  {
    id: 'bun',
    name: 'Bun',
    category: 'package-manager',
    installPriority: 27,
    wingetId: 'Oven-sh.Bun',
    npmPackage: 'bun',
    fallbackLatest: '1.2.0'
  },
  {
    id: 'git',
    name: 'Git',
    category: 'vcs-devops',
    installPriority: 15,
    wingetId: 'Git.Git',
    linuxPkg: 'git',
    fallbackLatest: '2.47.0'
  },
  {
    id: 'python',
    name: 'Python',
    category: 'runtime',
    installPriority: 30,
    wingetId: 'Python.Python.3.13',
    linuxPkg: 'python3',
    fallbackLatest: '3.13.0'
  },
  {
    id: 'pip',
    name: 'pip',
    category: 'package-manager',
    installPriority: 35,
    dependsOn: ['python'],
    linuxPkg: 'python3-pip',
    fallbackLatest: '25.0'
  },
  {
    id: 'go',
    name: 'Go',
    category: 'runtime',
    installPriority: 40,
    wingetId: 'GoLang.Go',
    linuxPkg: 'golang-go',
    fallbackLatest: '1.24.0'
  },
  {
    id: 'cargo',
    name: 'Rust (Cargo)',
    category: 'runtime',
    installPriority: 45,
    wingetId: 'Rustlang.Rustup',
    fallbackLatest: '1.85.0'
  },
  {
    id: 'php',
    name: 'PHP',
    category: 'runtime',
    installPriority: 50,
    wingetId: 'PHP.PHP.8.4',
    linuxPkg: 'php',
    fallbackLatest: '8.4.0'
  },
  {
    id: 'composer',
    name: 'Composer',
    category: 'package-manager',
    installPriority: 55,
    dependsOn: ['php'],
    wingetId: 'Composer.Composer',
    linuxPkg: 'composer',
    fallbackLatest: '2.8.0'
  },
  {
    id: 'java',
    name: 'Java (JDK)',
    category: 'runtime',
    installPriority: 60,
    wingetId: 'EclipseAdoptium.Temurin.21.JDK',
    linuxPkg: 'default-jdk',
    fallbackLatest: '21.0.0'
  },
  {
    id: 'dotnet',
    name: '.NET SDK',
    category: 'runtime',
    installPriority: 65,
    wingetId: 'Microsoft.DotNet.SDK.9',
    linuxPkg: 'dotnet-sdk-9.0',
    fallbackLatest: '9.0.0'
  },
  {
    id: 'flutter',
    name: 'Flutter',
    category: 'runtime',
    installPriority: 70,
    wingetId: 'Google.Flutter',
    fallbackLatest: '3.29.0'
  },
  {
    id: 'docker',
    name: 'Docker',
    category: 'vcs-devops',
    installPriority: 80,
    wingetId: 'Docker.DockerDesktop',
    linuxPkg: 'docker.io',
    fallbackLatest: '27.0.0'
  }
];

export function getSystemToolEntry(toolId: SystemToolId): SystemToolCatalogEntry {
  return SYSTEM_TOOL_CATALOG.find((t) => t.id === toolId)!;
}

export function extractSemverFromOutput(raw: string | null): string | null {
  if (!raw) return null;
  const match = raw.match(/(\d+\.\d+(?:\.\d+)?)/);
  return match ? match[1] : null;
}

function parseVersionParts(ver: string): number[] {
  return ver.split('.').map((part) => Number.parseInt(part, 10) || 0);
}

export function compareSemverLoose(installed: string | null, target: string | null): number {
  if (!installed || !target) return 0;
  const a = parseVersionParts(installed);
  const b = parseVersionParts(target);
  const len = b.length;
  for (let i = 0; i < len; i += 1) {
    const va = a[i] ?? 0;
    const vb = b[i];
    if (va < vb) return -1;
    if (va > vb) return 1;
  }
  return 0;
}

export function evaluateToolHealth(
  rawOutput: string | null,
  latestVersion: string | null
): { status: SystemToolHealthStatus; installedVersion: string | null } {
  if (rawOutput === null) {
    return { status: 'missing', installedVersion: null };
  }
  const installedVersion = extractSemverFromOutput(rawOutput);
  if (installedVersion && latestVersion && compareSemverLoose(installedVersion, latestVersion) < 0) {
    return { status: 'outdated', installedVersion };
  }
  return { status: 'up-to-date', installedVersion };
}

export function buildToolInstallCommand(
  toolId: SystemToolId,
  platform: NodeJS.Platform,
  hasNpm: boolean
): { label: string; command: string } {
  const entry = getSystemToolEntry(toolId);

  if ((toolId === 'npm' || toolId === 'pnpm' || toolId === 'yarn') && hasNpm) {
    return {
      label: `Instalar ${entry.name} via npm`,
      command: `npm install -g ${entry.npmPackage}@latest`
    };
  }

  if (toolId === 'pip') {
    return {
      label: 'Instalar pip via Python',
      command:
        platform === 'win32'
          ? 'python -m ensurepip --upgrade'
          : 'python3 -m ensurepip --upgrade'
    };
  }

  if (platform === 'win32') {
    return {
      label: `Instalar ${entry.name} via winget`,
      command: `winget install --id ${entry.wingetId} -e --accept-source-agreements --accept-package-agreements`
    };
  }

  if (toolId === 'cargo') {
    return {
      label: 'Instalar Rust (Cargo) via rustup',
      command: 'curl --proto "=https" --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y'
    };
  }

  if (toolId === 'bun') {
    return {
      label: 'Instalar Bun',
      command: 'curl -fsSL https://bun.sh/install | bash'
    };
  }

  if (toolId === 'flutter') {
    return {
      label: 'Instalar Flutter via snap',
      command: 'sudo -n snap install flutter --classic'
    };
  }

  return {
    label: `Instalar ${entry.name} via apt`,
    command: `sudo -n apt-get update && sudo -n apt-get install -y ${entry.linuxPkg}`
  };
}

export function buildToolUpdateCommand(
  toolId: SystemToolId,
  platform: NodeJS.Platform,
  hasNpm: boolean
): { label: string; command: string } {
  const entry = getSystemToolEntry(toolId);

  if ((toolId === 'npm' || toolId === 'pnpm' || toolId === 'yarn') && hasNpm) {
    return {
      label: `Atualizar ${entry.name}`,
      command: `npm install -g ${entry.npmPackage}@latest`
    };
  }

  if (toolId === 'bun') {
    return { label: 'Atualizar Bun', command: 'bun upgrade' };
  }
  if (toolId === 'pip') {
    return {
      label: 'Atualizar pip',
      command:
        platform === 'win32'
          ? 'python -m pip install --upgrade pip'
          : 'python3 -m pip install --upgrade pip'
    };
  }
  if (toolId === 'cargo') {
    return { label: 'Atualizar Rust (Cargo)', command: 'rustup update' };
  }
  if (toolId === 'composer') {
    return { label: 'Atualizar Composer', command: 'composer self-update' };
  }
  if (toolId === 'flutter') {
    return { label: 'Atualizar Flutter', command: 'flutter upgrade' };
  }

  if (platform === 'win32') {
    return {
      label: `Atualizar ${entry.name} via winget`,
      command: `winget upgrade --id ${entry.wingetId} -e --accept-source-agreements --accept-package-agreements`
    };
  }

  return {
    label: `Atualizar ${entry.name} via apt`,
    command: `sudo -n apt-get update && sudo -n apt-get install --only-upgrade -y ${entry.linuxPkg}`
  };
}

export function expandAndOrderToolsForAction(
  toolIds: SystemToolId[],
  action: 'install' | 'update',
  installedSet: Set<SystemToolId>
): SystemToolId[] {
  const result = new Set<SystemToolId>();

  const visit = (id: SystemToolId): void => {
    const entry = getSystemToolEntry(id);
    if (action === 'install' && entry.dependsOn) {
      for (const dep of entry.dependsOn) {
        if (!installedSet.has(dep)) {
          visit(dep);
        }
      }
    }
    result.add(id);
  };

  for (const id of toolIds) {
    visit(id);
  }

  return Array.from(result).sort(
    (a, b) => getSystemToolEntry(a).installPriority - getSystemToolEntry(b).installPriority
  );
}

export function getToolsForLanguage(language: ProjectLanguage): SystemToolId[] {
  switch (language) {
    case 'typescript':
    case 'javascript':
      return ['node', 'npm'];
    case 'python':
      return ['python', 'pip'];
    case 'rust':
      return ['cargo'];
    case 'go':
      return ['go'];
    case 'php':
      return ['php', 'composer'];
    case 'java':
      return ['java'];
    case 'csharp':
      return ['dotnet'];
    case 'dart':
      return ['flutter'];
  }
}

export function getToolsForFramework(frameworkId: string): SystemToolId[] {
  if (frameworkId === 'tauri') {
    return ['node', 'npm', 'cargo'];
  }
  if (frameworkId === 'flutter') {
    return ['flutter'];
  }
  return [];
}

export function formatCreateButtonAction(
  missingRequiredTools: Array<{ id: SystemToolId; name: string }>
): { label: string; needsInstall: boolean } {
  if (missingRequiredTools.length === 0) {
    return { label: 'Criar Projeto', needsInstall: false };
  }
  if (missingRequiredTools.length === 1) {
    return {
      label: `Instalar ${missingRequiredTools[0].name} e Criar Projeto`,
      needsInstall: true
    };
  }
  return {
    label: `Instalar Recursos (${missingRequiredTools.length}) e Criar Projeto`,
    needsInstall: true
  };
}
