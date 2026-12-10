import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CargoAdapter,
  collectSupplementalScripts,
  DockerComposeAdapter,
  GoModAdapter,
  isMonorepoRoot,
  JustfileAdapter,
  MakefileAdapter,
  MiseTomlAdapter,
  parseDockerComposeServices,
  parseJustfileRecipes,
  parseMakefileTargets,
  parseMiseTomlTasks,
  parseTaskfileYaml,
  PyProjectAdapter,
  TaskfileAdapter
} from '../../../src/main/adapters/multiEcosystemAdapters';

const createdDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-multi-adapter-'));
  createdDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (createdDirs.length > 0) {
    const dir = createdDirs.pop();
    if (dir) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('multiEcosystemAdapters parsers', () => {
  it('parses Makefile targets with ## descriptions and ignores variables/dot targets', () => {
    const content = [
      '# header comment',
      'CC := gcc',
      'FOO = bar',
      '.PHONY: build test',
      '',
      'build: ## Compilar projeto',
      '\techo building',
      '%.o: %.c',
      '\techo pattern',
      'test: build',
      '\techo testing',
      'build: duplicate',
      'not-a-target-line'
    ].join('\n');

    expect(parseMakefileTargets(content)).toEqual([
      {
        name: 'build',
        command: 'make build',
        source: 'Makefile',
        kind: 'command',
        description: 'Compilar projeto'
      },
      {
        name: 'test',
        command: 'make test',
        source: 'Makefile',
        kind: 'command'
      }
    ]);
  });

  it('parses justfile recipes, doc comments, [doc] attributes, and ignores private recipes', () => {
    const content = [
      'set shell := ["bash", "-uc"]',
      'alias b := build',
      'version := "1.0.0"',
      '',
      '# Build the project',
      '#   ',
      '@build target="all":',
      '  echo building',
      '',
      '[doc("Run unit tests")]',
      '[linux]',
      'test:',
      '  cargo test',
      '',
      '[private]',
      'secret:',
      '  echo secret',
      '',
      '_helper:',
      '  echo helper',
      '',
      'plain_line_reset'
    ].join('\n');

    expect(parseJustfileRecipes(content)).toEqual([
      {
        name: 'build',
        command: 'just build',
        source: 'justfile',
        kind: 'command',
        description: 'Build the project'
      },
      {
        name: 'test',
        command: 'just test',
        source: 'justfile',
        kind: 'command',
        description: 'Run unit tests'
      }
    ]);
  });

  it('parses Taskfile.yml tasks, descriptions, and skips internal tasks', () => {
    const content = [
      "version: '3'",
      'vars:',
      '  FOO: bar',
      'tasks:',
      '    orphan_line_before_task',
      '  not_a_task_without_colon',
      '  build:',
      '    desc: Build app unquoted',
      '    cmds:',
      '      - go build .',
      '  helper:',
      '    internal: true',
      '    cmd: echo hidden',
      '  test:',
      "    summary: 'Run tests'",
      '    cmd: go test ./...',
      'output: dist'
    ].join('\n');

    expect(parseTaskfileYaml(content)).toEqual([
      {
        name: 'build',
        command: 'task build',
        source: 'Taskfile.yml',
        kind: 'command',
        description: 'Build app unquoted'
      },
      {
        name: 'test',
        command: 'task test',
        source: 'Taskfile.yml',
        kind: 'command',
        description: 'Run tests'
      }
    ]);
  });

  it('parses mise.toml tasks from [tasks] and [tasks.<name>] sections', () => {
    const content = [
      '[tools]',
      'node = "22"',
      '',
      '[tasks]',
      'lint = "eslint ."',
      'lint = "ruff"',
      'invalid_line_without_equals',
      '',
      '[tasks.build]',
      'description = "Compile bundle"',
      'run = "npm run build"',
      '',
      '[tasks.build]',
      'description = "Compile bundle"',
      '',
      '[tasks."test:unit"]',
      "description = 'Run vitest'"
    ].join('\n');

    expect(parseMiseTomlTasks(content)).toEqual([
      {
        name: 'lint',
        command: 'mise run lint',
        source: 'mise.toml',
        kind: 'command'
      },
      {
        name: 'build',
        command: 'mise run build',
        source: 'mise.toml',
        kind: 'command',
        description: 'Compile bundle'
      },
      {
        name: 'test:unit',
        command: 'mise run test:unit',
        source: 'mise.toml',
        kind: 'command',
        description: 'Run vitest'
      }
    ]);
  });

  it('parses docker-compose services and returns empty when no services exist', () => {
    expect(parseDockerComposeServices('version: "3"\nvolumes:\n  data:\n')).toEqual([]);

    const content = [
      'services:',
      '  api:',
      '    image: node:22',
      '  api:',
      '    image: node:22',
      '  invalid_service_line',
      '  postgres:',
      '    image: postgres:16',
      'volumes:',
      '  pgdata:'
    ].join('\n');

    const parsed = parseDockerComposeServices(content, 'compose.yaml');
    expect(parsed.map((s) => s.name)).toEqual([
      'up',
      'down',
      'ps',
      'up:api',
      'logs:api',
      'up:postgres',
      'logs:postgres'
    ]);
    expect(parsed[0].source).toBe('compose.yaml');
  });
});

describe('multiEcosystemAdapters classes and workspace helpers', () => {
  it('inspects Cargo.toml with and without main.rs', async () => {
    const adapter = new CargoAdapter();
    const dir = makeTempDir();
    expect(await adapter.detect(dir)).toBe(false);
    expect(await adapter.inspect(dir)).toBeNull();

    fs.writeFileSync(
      path.join(dir, 'Cargo.toml'),
      '[package]\nname = "nexus-rust"\nversion = "0.2.0"\ndescription = "Rust service"\n',
      'utf-8'
    );
    fs.mkdirSync(path.join(dir, 'src'));
    fs.writeFileSync(path.join(dir, 'src', 'main.rs'), 'fn main() {}', 'utf-8');

    expect(await adapter.detect(dir)).toBe(true);
    const info = await adapter.inspect(dir);
    expect(info).toMatchObject({
      name: 'nexus-rust',
      adapterType: 'cargo',
      packageManager: 'cargo',
      version: '0.2.0',
      description: 'Rust service',
      hasNodeModules: false
    });
    expect(info?.scripts.map((s) => s.name)).toEqual(['run', 'check', 'build', 'test', 'clippy']);

    const libDir = makeTempDir();
    fs.writeFileSync(path.join(libDir, 'Cargo.toml'), '[workspace]\nmembers = ["crates/*"]\n', 'utf-8');
    const libInfo = await adapter.inspect(libDir);
    expect(libInfo?.name).toBe(path.basename(libDir));
    expect(libInfo?.scripts.map((s) => s.name)).toEqual(['check', 'build', 'test', 'clippy']);
  });

  it('inspects pyproject.toml across uv, poetry, and pip', async () => {
    const adapter = new PyProjectAdapter();
    const emptyDir = makeTempDir();
    expect(await adapter.detect(emptyDir)).toBe(false);
    expect(await adapter.inspect(emptyDir)).toBeNull();

    const uvDir = makeTempDir();
    fs.writeFileSync(
      path.join(uvDir, 'pyproject.toml'),
      [
        '[project]',
        'name = "uv-app"',
        'version = "1.0.0"',
        'description = "FastAPI"',
        '[project.scripts]',
        'serve = "app:main"',
        '[tool.ruff]',
        'line-length = 100'
      ].join('\n'),
      'utf-8'
    );
    fs.writeFileSync(path.join(uvDir, 'uv.lock'), '', 'utf-8');
    fs.mkdirSync(path.join(uvDir, 'tests'));

    const uvInfo = await adapter.inspect(uvDir);
    expect(uvInfo?.packageManager).toBe('uv');
    expect(uvInfo?.scripts.map((s) => s.command)).toEqual([
      'uv run serve',
      'uv run pytest',
      'uv run ruff check .'
    ]);

    const poetryDir = makeTempDir();
    fs.writeFileSync(
      path.join(poetryDir, 'pyproject.toml'),
      '[tool.poetry]\nname = "poetry-app"\n[tool.poetry.scripts]\ncli = "pkg:cli"\n',
      'utf-8'
    );
    fs.writeFileSync(path.join(poetryDir, 'poetry.lock'), '', 'utf-8');
    const poetryInfo = await adapter.inspect(poetryDir);
    expect(poetryInfo?.packageManager).toBe('poetry');
    expect(poetryInfo?.scripts[0].command).toBe('poetry run cli');

    const pipDir = makeTempDir();
    fs.writeFileSync(
      path.join(pipDir, 'pyproject.toml'),
      [
        '[project]',
        'version = "0.1.0"',
        '[project.scripts]',
        'invalid_line',
        'cli = "pkg:cli"',
        '[tool.poetry.scripts]',
        'cli = "pkg:cli"'
      ].join('\n'),
      'utf-8'
    );
    const pipInfo = await adapter.inspect(pipDir);
    expect(pipInfo?.packageManager).toBe('pip');
    expect(pipInfo?.name).toBe(path.basename(pipDir));
    expect(pipInfo?.scripts.map((s) => s.name)).toEqual(['cli']);

    const blankNameDir = makeTempDir();
    fs.writeFileSync(path.join(blankNameDir, 'pyproject.toml'), '[project]\nname = "  "\n', 'utf-8');
    expect((await adapter.inspect(blankNameDir))?.name).toBe(path.basename(blankNameDir));
  });

  it('inspects go.mod with and without main.go', async () => {
    const adapter = new GoModAdapter();
    const dir = makeTempDir();
    expect(await adapter.detect(dir)).toBe(false);
    expect(await adapter.inspect(dir)).toBeNull();

    fs.writeFileSync(path.join(dir, 'go.mod'), 'module github.com/acme/svc\n\ngo 1.24\n', 'utf-8');
    fs.writeFileSync(path.join(dir, 'main.go'), 'package main', 'utf-8');
    const info = await adapter.inspect(dir);
    expect(info?.name).toBe('svc');
    expect(info?.packageManager).toBe('go');
    expect(info?.scripts.map((s) => s.name)).toEqual(['run', 'build', 'test', 'vet']);

    const libDir = makeTempDir();
    fs.writeFileSync(path.join(libDir, 'go.mod'), 'go 1.24\n', 'utf-8');
    const libInfo = await adapter.inspect(libDir);
    expect(libInfo?.name).toBe(path.basename(libDir));
    expect(libInfo?.scripts.map((s) => s.name)).toEqual(['build', 'test', 'vet']);
  });

  it('inspects Taskfile, Justfile, Makefile, Mise, and DockerCompose standalone adapters', async () => {
    const dir = makeTempDir();
    const taskAdapter = new TaskfileAdapter();
    const justAdapter = new JustfileAdapter();
    const makeAdapter = new MakefileAdapter();
    const miseAdapter = new MiseTomlAdapter();
    const dockerAdapter = new DockerComposeAdapter();

    for (const ad of [taskAdapter, justAdapter, makeAdapter, miseAdapter, dockerAdapter]) {
      expect(await ad.detect(dir)).toBe(false);
      expect(await ad.inspect(dir)).toBeNull();
    }

    fs.writeFileSync(path.join(dir, 'Taskfile.yml'), 'tasks:\n  hello:\n    cmd: echo hi\n', 'utf-8');
    fs.writeFileSync(path.join(dir, 'justfile'), 'hello:\n  echo hi\n', 'utf-8');
    fs.writeFileSync(path.join(dir, 'Makefile'), 'hello:\n\techo hi\n', 'utf-8');
    fs.writeFileSync(path.join(dir, 'mise.toml'), '[tasks]\nhello = "echo hi"\n', 'utf-8');
    fs.writeFileSync(path.join(dir, 'docker-compose.yml'), 'services:\n  web:\n    image: nginx\n', 'utf-8');

    expect((await taskAdapter.inspect(dir))?.packageManager).toBe('task');
    expect((await justAdapter.inspect(dir))?.packageManager).toBe('just');
    expect((await makeAdapter.inspect(dir))?.packageManager).toBe('make');
    expect((await miseAdapter.inspect(dir))?.packageManager).toBe('mise');
    expect((await dockerAdapter.inspect(dir))?.packageManager).toBe('docker');

    const existing = new Set<string>(['hello', 'task:hello']);
    const supplemental = await collectSupplementalScripts(dir, 'node', existing);
    expect(supplemental.some((s) => s.name === 'just:hello')).toBe(true);
    expect(supplemental.some((s) => s.name === 'make:hello')).toBe(true);
    expect(supplemental.some((s) => s.name === 'mise:hello')).toBe(true);
    expect(supplemental.some((s) => s.name === 'up:web')).toBe(true);

    const dupExisting = new Set<string>(['hello', 'just:hello']);
    const deduped = await collectSupplementalScripts(dir, 'node', dupExisting);
    expect(deduped.some((s) => s.name === 'just:hello')).toBe(false);

    const skipTask = await collectSupplementalScripts(dir, 'task', new Set<string>());
    expect(skipTask.some((s) => s.source === 'Taskfile.yml')).toBe(false);

    const unreadableDir = makeTempDir();
    fs.mkdirSync(path.join(unreadableDir, 'Taskfile.yml'));
    expect(await new TaskfileAdapter().inspect(unreadableDir)).toBeNull();
    expect(await collectSupplementalScripts(unreadableDir, 'node', new Set<string>())).toEqual([]);
  });

  it('detects monorepo root markers accurately', async () => {
    const empty = makeTempDir();
    expect(await isMonorepoRoot(empty)).toBe(false);

    const pnpmWs = makeTempDir();
    fs.writeFileSync(path.join(pnpmWs, 'pnpm-workspace.yaml'), 'packages:\n  - apps/*\n', 'utf-8');
    expect(await isMonorepoRoot(pnpmWs)).toBe(true);

    const pkgArray = makeTempDir();
    fs.writeFileSync(
      path.join(pkgArray, 'package.json'),
      JSON.stringify({ workspaces: ['packages/*'] }),
      'utf-8'
    );
    expect(await isMonorepoRoot(pkgArray)).toBe(true);

    const pkgObj = makeTempDir();
    fs.writeFileSync(
      path.join(pkgObj, 'package.json'),
      JSON.stringify({ workspaces: { packages: ['apps/*'] } }),
      'utf-8'
    );
    expect(await isMonorepoRoot(pkgObj)).toBe(true);

    const invalidPkg = makeTempDir();
    fs.writeFileSync(path.join(invalidPkg, 'package.json'), '{bad json', 'utf-8');
    expect(await isMonorepoRoot(invalidPkg)).toBe(false);

    const regularPkg = makeTempDir();
    fs.writeFileSync(path.join(regularPkg, 'package.json'), '{"name":"single"}', 'utf-8');
    expect(await isMonorepoRoot(regularPkg)).toBe(false);
  });
});
