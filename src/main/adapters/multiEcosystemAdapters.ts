import fs from 'fs/promises';
import path from 'path';
import type { ProjectScript, ProjectToolManager } from '../../shared/types';
import type { InspectedProjectInfo, ProjectAdapter } from './types';

async function fileExists(targetPath: string): Promise<boolean> {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function readTextIfExists(targetPath: string): Promise<string | null> {
  try {
    return await fs.readFile(targetPath, 'utf-8');
  } catch {
    return null;
  }
}

async function findFirstExistingFile(
  dirPath: string,
  candidates: readonly string[]
): Promise<{ fileName: string; fullPath: string } | null> {
  for (const fileName of candidates) {
    const fullPath = path.join(dirPath, fileName);
    if (await fileExists(fullPath)) {
      return { fileName, fullPath };
    }
  }
  return null;
}

export function parseMakefileTargets(content: string): ProjectScript[] {
  const scripts: ProjectScript[] = [];
  const seen = new Set<string>();
  const lines = content.split(/\r?\n/);

  for (const rawLine of lines) {
    if (!rawLine || /^\s/.test(rawLine)) continue;
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    if (/^[A-Za-z0-9_.-]+\s*(?::=|\?=|\+=|=)/.test(trimmed)) continue;

    const match = trimmed.match(/^([A-Za-z0-9_.-]+)\s*:([^=].*)?$/);
    if (!match) continue;

    const name = match[1];
    if (name.startsWith('.') || name.includes('%') || name.includes('$')) continue;
    if (seen.has(name)) continue;

    seen.add(name);
    const commentIdx = rawLine.indexOf('##');
    const description = commentIdx >= 0 ? rawLine.slice(commentIdx + 2).trim() : undefined;

    scripts.push({
      name,
      command: `make ${name}`,
      source: 'Makefile',
      kind: 'command',
      ...(description ? { description } : {})
    });
  }

  return scripts;
}

export function parseJustfileRecipes(content: string): ProjectScript[] {
  const scripts: ProjectScript[] = [];
  const seen = new Set<string>();
  const lines = content.split(/\r?\n/);

  let pendingDoc: string | undefined;
  let isPrivate = false;

  for (const rawLine of lines) {
    if (/^\s/.test(rawLine)) {
      continue;
    }

    const trimmed = rawLine.trim();
    if (!trimmed) {
      pendingDoc = undefined;
      isPrivate = false;
      continue;
    }

    if (trimmed.startsWith('#')) {
      pendingDoc = trimmed.replace(/^#+\s*/, '').trim() || pendingDoc;
      continue;
    }

    const docAttr = trimmed.match(/^\[doc\((['"])(.*?)\1\)\]$/);
    if (docAttr) {
      pendingDoc = docAttr[2].trim();
      continue;
    }

    if (trimmed === '[private]') {
      isPrivate = true;
      continue;
    }

    if (trimmed.startsWith('[')) {
      continue;
    }

    if (
      /^(alias|set|export|mod|import)\b/.test(trimmed) ||
      /^[A-Za-z0-9_-]+\s*:=/.test(trimmed)
    ) {
      pendingDoc = undefined;
      isPrivate = false;
      continue;
    }

    const recipeMatch = trimmed.match(/^@?([A-Za-z][A-Za-z0-9_-]*)(?:\s+[^:]*)?:/);
    if (recipeMatch) {
      const name = recipeMatch[1];
      if (!isPrivate && !name.startsWith('_') && !seen.has(name)) {
        seen.add(name);
        scripts.push({
          name,
          command: `just ${name}`,
          source: 'justfile',
          kind: 'command',
          ...(pendingDoc ? { description: pendingDoc } : {})
        });
      }
      pendingDoc = undefined;
      isPrivate = false;
      continue;
    }

    pendingDoc = undefined;
    isPrivate = false;
  }

  return scripts;
}

function stripYamlQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2)
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

export function parseTaskfileYaml(content: string): ProjectScript[] {
  const lines = content.split(/\r?\n/);
  let inTasks = false;
  let currentTask: { name: string; description?: string; internal?: boolean } | null = null;
  const collected: Array<{ name: string; description?: string; internal?: boolean }> = [];

  const flushTask = (): void => {
    if (currentTask && !currentTask.internal) {
      collected.push(currentTask);
    }
    currentTask = null;
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const indent = rawLine.length - rawLine.trimStart().length;
    if (indent === 0) {
      if (inTasks) {
        flushTask();
      }
      inTasks = /^tasks\s*:/.test(trimmed);
      continue;
    }

    if (!inTasks) continue;

    if (indent === 2) {
      const taskMatch = trimmed.match(/^([A-Za-z0-9_.:-]+)\s*:(.*)$/);
      if (taskMatch) {
        flushTask();
        currentTask = { name: taskMatch[1] };
      }
      continue;
    }

    if (currentTask && indent >= 4) {
      const descMatch = trimmed.match(/^(?:desc|summary)\s*:\s*(.+)$/);
      if (descMatch) {
        currentTask.description = stripYamlQuotes(descMatch[1]);
        continue;
      }
      if (/^internal\s*:\s*true\b/i.test(trimmed)) {
        currentTask.internal = true;
      }
    }
  }

  flushTask();

  return collected.map((item) => ({
    name: item.name,
    command: `task ${item.name}`,
    source: 'Taskfile.yml',
    kind: 'command',
    ...(item.description ? { description: item.description } : {})
  }));
}

export function parseMiseTomlTasks(content: string): ProjectScript[] {
  const lines = content.split(/\r?\n/);
  const taskMap = new Map<string, { name: string; description?: string }>();
  let currentSection = '';

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const sectionMatch = trimmed.match(/^\[([^\]]+)\]$/);
    if (sectionMatch) {
      currentSection = sectionMatch[1].trim();
      if (currentSection.startsWith('tasks.')) {
        const taskName = currentSection.slice('tasks.'.length).replace(/^["']|["']$/g, '');
        if (taskName && !taskMap.has(taskName)) {
          taskMap.set(taskName, { name: taskName });
        }
      }
      continue;
    }

    if (currentSection === 'tasks') {
      const kv = trimmed.match(/^([A-Za-z0-9_.:-]+)\s*=/);
      if (kv) {
        const taskName = kv[1];
        if (!taskMap.has(taskName)) {
          taskMap.set(taskName, { name: taskName });
        }
      }
      continue;
    }

    if (currentSection.startsWith('tasks.')) {
      const taskName = currentSection.slice('tasks.'.length).replace(/^["']|["']$/g, '');
      const descMatch = trimmed.match(/^description\s*=\s*(.+)$/);
      if (descMatch && taskName) {
        taskMap.set(taskName, {
          name: taskName,
          description: stripYamlQuotes(descMatch[1])
        });
      }
    }
  }

  return Array.from(taskMap.values()).map((item) => ({
    name: item.name,
    command: `mise run ${item.name}`,
    source: 'mise.toml',
    kind: 'command',
    ...(item.description ? { description: item.description } : {})
  }));
}

export function parseDockerComposeServices(
  content: string,
  fileName = 'docker-compose.yml'
): ProjectScript[] {
  const lines = content.split(/\r?\n/);
  let inServices = false;
  const services: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const indent = rawLine.length - rawLine.trimStart().length;
    if (indent === 0) {
      inServices = /^services\s*:/.test(trimmed);
      continue;
    }

    if (inServices && indent === 2) {
      const svcMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\s*:/);
      if (svcMatch && !services.includes(svcMatch[1])) {
        services.push(svcMatch[1]);
      }
    }
  }

  if (services.length === 0) {
    return [];
  }

  const scripts: ProjectScript[] = [
    {
      name: 'up',
      command: 'docker compose up -d',
      source: fileName,
      kind: 'command',
      description: 'Iniciar todos os serviços em background'
    },
    {
      name: 'down',
      command: 'docker compose down',
      source: fileName,
      kind: 'command',
      description: 'Parar e remover containers do Compose'
    },
    {
      name: 'ps',
      command: 'docker compose ps',
      source: fileName,
      kind: 'command',
      description: 'Listar status dos serviços'
    }
  ];

  for (const svc of services) {
    scripts.push(
      {
        name: `up:${svc}`,
        command: `docker compose up -d ${svc}`,
        source: fileName,
        kind: 'command',
        description: `Iniciar serviço ${svc}`
      },
      {
        name: `logs:${svc}`,
        command: `docker compose logs -f ${svc}`,
        source: fileName,
        kind: 'command',
        description: `Acompanhar logs de ${svc}`
      }
    );
  }

  return scripts;
}

function parseTomlField(content: string, sectionPrefix: string, key: string): string | undefined {
  const lines = content.split(/\r?\n/);
  let inSection = false;
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const sec = trimmed.match(/^\[([^\]]+)\]$/);
    if (sec) {
      inSection = sec[1].trim() === sectionPrefix;
      continue;
    }
    if (inSection) {
      const m = trimmed.match(new RegExp(`^${key}\\s*=\\s*(.+)$`));
      if (m) return stripYamlQuotes(m[1]);
    }
  }
  return undefined;
}

function parseTomlSectionKeys(content: string, sectionName: string): string[] {
  const lines = content.split(/\r?\n/);
  let inSection = false;
  const keys: string[] = [];
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const sec = trimmed.match(/^\[([^\]]+)\]$/);
    if (sec) {
      inSection = sec[1].trim() === sectionName;
      continue;
    }
    if (inSection) {
      const m = trimmed.match(/^([A-Za-z0-9_.-]+)\s*=/);
      if (m) keys.push(m[1]);
    }
  }
  return keys;
}

export class CargoAdapter implements ProjectAdapter {
  readonly id = 'cargo';
  readonly label = 'Rust (Cargo.toml)';

  async detect(dirPath: string): Promise<boolean> {
    return fileExists(path.join(dirPath, 'Cargo.toml'));
  }

  async inspect(dirPath: string): Promise<InspectedProjectInfo | null> {
    const content = await readTextIfExists(path.join(dirPath, 'Cargo.toml'));
    if (content === null) return null;

    const pkgName = parseTomlField(content, 'package', 'name');
    const version = parseTomlField(content, 'package', 'version');
    const description = parseTomlField(content, 'package', 'description');
    const hasMain =
      (await fileExists(path.join(dirPath, 'src', 'main.rs'))) || /\[\[bin\]\]/.test(content);

    const scripts: ProjectScript[] = [
      { name: 'check', command: 'cargo check', source: 'Cargo.toml', kind: 'command' },
      { name: 'build', command: 'cargo build', source: 'Cargo.toml', kind: 'command' },
      { name: 'test', command: 'cargo test', source: 'Cargo.toml', kind: 'command' },
      { name: 'clippy', command: 'cargo clippy', source: 'Cargo.toml', kind: 'command' }
    ];

    if (hasMain) {
      scripts.unshift({ name: 'run', command: 'cargo run', source: 'Cargo.toml', kind: 'command' });
    }

    return {
      name: pkgName?.trim() || path.basename(dirPath),
      path: dirPath,
      adapterType: this.id,
      packageManager: 'cargo',
      version,
      description,
      hasNodeModules: false,
      scripts
    };
  }
}

export class PyProjectAdapter implements ProjectAdapter {
  readonly id = 'python';
  readonly label = 'Python (pyproject.toml)';

  async detect(dirPath: string): Promise<boolean> {
    return fileExists(path.join(dirPath, 'pyproject.toml'));
  }

  async inspect(dirPath: string): Promise<InspectedProjectInfo | null> {
    const content = await readTextIfExists(path.join(dirPath, 'pyproject.toml'));
    if (content === null) return null;

    const pm: ProjectToolManager = (await fileExists(path.join(dirPath, 'uv.lock')))
      ? 'uv'
      : (await fileExists(path.join(dirPath, 'poetry.lock')))
        ? 'poetry'
        : 'pip';

    const prefix = pm === 'uv' ? 'uv run ' : pm === 'poetry' ? 'poetry run ' : '';
    const name =
      parseTomlField(content, 'project', 'name') ??
      parseTomlField(content, 'tool.poetry', 'name') ??
      path.basename(dirPath);
    const version =
      parseTomlField(content, 'project', 'version') ??
      parseTomlField(content, 'tool.poetry', 'version');
    const description =
      parseTomlField(content, 'project', 'description') ??
      parseTomlField(content, 'tool.poetry', 'description');

    const entryScripts = [
      ...parseTomlSectionKeys(content, 'project.scripts'),
      ...parseTomlSectionKeys(content, 'tool.poetry.scripts')
    ];

    const scripts: ProjectScript[] = [];
    const seen = new Set<string>();
    for (const entry of entryScripts) {
      if (seen.has(entry)) continue;
      seen.add(entry);
      scripts.push({
        name: entry,
        command: `${prefix}${entry}`,
        source: 'pyproject.toml',
        kind: 'command'
      });
    }

    const hasTestsDir = await fileExists(path.join(dirPath, 'tests'));
    if (hasTestsDir || /\bpytest\b/.test(content)) {
      scripts.push({
        name: 'test',
        command: `${prefix}pytest`,
        source: 'pyproject.toml',
        kind: 'command'
      });
    }

    if (/\[tool\.ruff/.test(content)) {
      scripts.push({
        name: 'lint',
        command: `${prefix}ruff check .`,
        source: 'pyproject.toml',
        kind: 'command'
      });
    }

    return {
      name: name.trim() || path.basename(dirPath),
      path: dirPath,
      adapterType: this.id,
      packageManager: pm,
      version,
      description,
      hasNodeModules: false,
      scripts
    };
  }
}

export class GoModAdapter implements ProjectAdapter {
  readonly id = 'go';
  readonly label = 'Go (go.mod)';

  async detect(dirPath: string): Promise<boolean> {
    return fileExists(path.join(dirPath, 'go.mod'));
  }

  async inspect(dirPath: string): Promise<InspectedProjectInfo | null> {
    const content = await readTextIfExists(path.join(dirPath, 'go.mod'));
    if (content === null) return null;

    const moduleMatch = content.match(/^module\s+(\S+)/m);
    const moduleName = moduleMatch ? moduleMatch[1].split('/').pop() : undefined;
    const hasMain = await fileExists(path.join(dirPath, 'main.go'));

    const scripts: ProjectScript[] = [
      { name: 'build', command: 'go build ./...', source: 'go.mod', kind: 'command' },
      { name: 'test', command: 'go test ./...', source: 'go.mod', kind: 'command' },
      { name: 'vet', command: 'go vet ./...', source: 'go.mod', kind: 'command' }
    ];

    if (hasMain) {
      scripts.unshift({ name: 'run', command: 'go run .', source: 'go.mod', kind: 'command' });
    }

    return {
      name: moduleName?.trim() || path.basename(dirPath),
      path: dirPath,
      adapterType: this.id,
      packageManager: 'go',
      hasNodeModules: false,
      scripts
    };
  }
}

const TASKFILE_NAMES = ['Taskfile.yml', 'Taskfile.yaml'] as const;
const JUSTFILE_NAMES = ['justfile', 'Justfile', '.justfile'] as const;
const MAKEFILE_NAMES = ['Makefile', 'makefile'] as const;
const MISE_NAMES = ['mise.toml', '.mise.toml'] as const;
const COMPOSE_NAMES = [
  'docker-compose.yml',
  'docker-compose.yaml',
  'compose.yml',
  'compose.yaml'
] as const;

async function inspectTextAdapterFile(
  dirPath: string,
  candidates: readonly string[],
  adapterId: string,
  packageManager: ProjectToolManager,
  parseFn: (content: string, fileName: string) => ProjectScript[]
): Promise<InspectedProjectInfo | null> {
  const found = await findFirstExistingFile(dirPath, candidates);
  if (!found) return null;
  const content = await readTextIfExists(found.fullPath);
  if (content === null) return null;

  return {
    name: path.basename(dirPath),
    path: dirPath,
    adapterType: adapterId,
    packageManager,
    hasNodeModules: false,
    scripts: parseFn(content, found.fileName)
  };
}

export class TaskfileAdapter implements ProjectAdapter {
  readonly id = 'task';
  readonly label = 'Taskfile (go-task)';

  async detect(dirPath: string): Promise<boolean> {
    return (await findFirstExistingFile(dirPath, TASKFILE_NAMES)) !== null;
  }

  async inspect(dirPath: string): Promise<InspectedProjectInfo | null> {
    return inspectTextAdapterFile(dirPath, TASKFILE_NAMES, this.id, 'task', (c) =>
      parseTaskfileYaml(c)
    );
  }
}

export class JustfileAdapter implements ProjectAdapter {
  readonly id = 'just';
  readonly label = 'Just (justfile)';

  async detect(dirPath: string): Promise<boolean> {
    return (await findFirstExistingFile(dirPath, JUSTFILE_NAMES)) !== null;
  }

  async inspect(dirPath: string): Promise<InspectedProjectInfo | null> {
    return inspectTextAdapterFile(dirPath, JUSTFILE_NAMES, this.id, 'just', (c) =>
      parseJustfileRecipes(c)
    );
  }
}

export class MakefileAdapter implements ProjectAdapter {
  readonly id = 'make';
  readonly label = 'Makefile';

  async detect(dirPath: string): Promise<boolean> {
    return (await findFirstExistingFile(dirPath, MAKEFILE_NAMES)) !== null;
  }

  async inspect(dirPath: string): Promise<InspectedProjectInfo | null> {
    return inspectTextAdapterFile(dirPath, MAKEFILE_NAMES, this.id, 'make', (c) =>
      parseMakefileTargets(c)
    );
  }
}

export class MiseTomlAdapter implements ProjectAdapter {
  readonly id = 'mise';
  readonly label = 'Mise (mise.toml)';

  async detect(dirPath: string): Promise<boolean> {
    return (await findFirstExistingFile(dirPath, MISE_NAMES)) !== null;
  }

  async inspect(dirPath: string): Promise<InspectedProjectInfo | null> {
    return inspectTextAdapterFile(dirPath, MISE_NAMES, this.id, 'mise', (c) =>
      parseMiseTomlTasks(c)
    );
  }
}

export class DockerComposeAdapter implements ProjectAdapter {
  readonly id = 'docker';
  readonly label = 'Docker Compose';

  async detect(dirPath: string): Promise<boolean> {
    return (await findFirstExistingFile(dirPath, COMPOSE_NAMES)) !== null;
  }

  async inspect(dirPath: string): Promise<InspectedProjectInfo | null> {
    return inspectTextAdapterFile(dirPath, COMPOSE_NAMES, this.id, 'docker', (c, fileName) =>
      parseDockerComposeServices(c, fileName)
    );
  }
}

export const MULTI_ECOSYSTEM_ADAPTERS: ProjectAdapter[] = [
  new CargoAdapter(),
  new PyProjectAdapter(),
  new GoModAdapter(),
  new TaskfileAdapter(),
  new JustfileAdapter(),
  new MakefileAdapter(),
  new MiseTomlAdapter(),
  new DockerComposeAdapter()
];

export async function collectSupplementalScripts(
  dirPath: string,
  primaryAdapterId: string,
  existingNames: Set<string>
): Promise<ProjectScript[]> {
  const sources: Array<{
    adapterId: string;
    prefix: string;
    files: readonly string[];
    parse: (content: string, fileName: string) => ProjectScript[];
  }> = [
    {
      adapterId: 'task',
      prefix: 'task',
      files: TASKFILE_NAMES,
      parse: (content) => parseTaskfileYaml(content)
    },
    {
      adapterId: 'just',
      prefix: 'just',
      files: JUSTFILE_NAMES,
      parse: (content) => parseJustfileRecipes(content)
    },
    {
      adapterId: 'make',
      prefix: 'make',
      files: MAKEFILE_NAMES,
      parse: (content) => parseMakefileTargets(content)
    },
    {
      adapterId: 'mise',
      prefix: 'mise',
      files: MISE_NAMES,
      parse: (content) => parseMiseTomlTasks(content)
    },
    {
      adapterId: 'docker',
      prefix: 'compose',
      files: COMPOSE_NAMES,
      parse: (content, fileName) => parseDockerComposeServices(content, fileName)
    }
  ];

  const extra: ProjectScript[] = [];

  for (const src of sources) {
    if (src.adapterId === primaryAdapterId) continue;
    const found = await findFirstExistingFile(dirPath, src.files);
    if (!found) continue;
    const content = await readTextIfExists(found.fullPath);
    if (!content) continue;

    for (const item of src.parse(content, found.fileName)) {
      const candidateName = existingNames.has(item.name)
        ? `${src.prefix}:${item.name}`
        : item.name;
      if (existingNames.has(candidateName)) continue;
      existingNames.add(candidateName);
      extra.push({ ...item, name: candidateName });
    }
  }

  return extra;
}

export async function isMonorepoRoot(dirPath: string): Promise<boolean> {
  if (
    (await fileExists(path.join(dirPath, 'pnpm-workspace.yaml'))) ||
    (await fileExists(path.join(dirPath, 'turbo.json'))) ||
    (await fileExists(path.join(dirPath, 'nx.json')))
  ) {
    return true;
  }

  const pkgContent = await readTextIfExists(path.join(dirPath, 'package.json'));
  if (!pkgContent) return false;

  try {
    const pkg = JSON.parse(pkgContent) as {
      workspaces?: unknown;
    };
    if (Array.isArray(pkg.workspaces) && pkg.workspaces.length > 0) {
      return true;
    }
    if (
      pkg.workspaces &&
      typeof pkg.workspaces === 'object' &&
      Array.isArray((pkg.workspaces as { packages?: unknown }).packages) &&
      ((pkg.workspaces as { packages: unknown[] }).packages.length > 0)
    ) {
      return true;
    }
  } catch {
    return false;
  }

  return false;
}
