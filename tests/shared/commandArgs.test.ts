import { describe, expect, it } from 'vitest';
import {
  buildPackageManagerScriptCmd,
  isDirectCommandSource,
  levenshteinDistance,
  resolveExecutableStepCommand,
  splitCommandLine,
  suggestClosestTargets
} from '../../src/shared/commandArgs';

describe('commandArgs', () => {
  it('splits command lines preserving quoted arguments and escapes', () => {
    expect(splitCommandLine('')).toEqual([]);
    expect(splitCommandLine('   ')).toEqual([]);
    expect(splitCommandLine('vitest run --reporter="verbose" --grep \'unit test\'')).toEqual([
      'vitest',
      'run',
      '--reporter=verbose',
      '--grep',
      'unit test'
    ]);
    expect(splitCommandLine('echo hello\\ world "escaped\\"quote" trailing\\')).toEqual([
      'echo',
      'hello world',
      'escaped"quote',
      'trailing\\'
    ]);
  });

  it('detects direct command sources vs package.json', () => {
    expect(isDirectCommandSource(undefined)).toBe(false);
    expect(isDirectCommandSource(null)).toBe(false);
    expect(isDirectCommandSource('   ')).toBe(false);
    expect(isDirectCommandSource('package.json')).toBe(false);
    expect(isDirectCommandSource('package.json (preview)')).toBe(false);
    expect(isDirectCommandSource('Makefile')).toBe(true);
    expect(isDirectCommandSource('justfile')).toBe(true);
    expect(isDirectCommandSource('docker-compose.yml')).toBe(true);
  });

  it('builds package manager script commands across win32 and linux with extraArgs', () => {
    expect(buildPackageManagerScriptCmd('npm', 'dev', null, 'win32')).toBe('npm.cmd run dev');
    expect(buildPackageManagerScriptCmd('npm', 'dev', null, 'linux')).toBe('npm run dev');
    expect(buildPackageManagerScriptCmd('npm', 'test', '--watch', 'linux')).toBe(
      'npm run test -- --watch'
    );
    expect(buildPackageManagerScriptCmd('npm', 'test', '-- --watch', 'win32')).toBe(
      'npm.cmd run test -- --watch'
    );
    expect(buildPackageManagerScriptCmd('npm', 'test', '--', 'linux')).toBe('npm run test --');
    expect(buildPackageManagerScriptCmd('pnpm', 'build', '--filter web', 'win32')).toBe(
      'pnpm run build --filter web'
    );
    expect(buildPackageManagerScriptCmd('yarn', 'lint', '', 'linux')).toBe('yarn lint');
    expect(buildPackageManagerScriptCmd('bun', 'start', '--hot', 'linux')).toBe(
      'bun run start --hot'
    );
  });

  it('resolves executable steps for both script and direct command sources', () => {
    expect(
      resolveExecutableStepCommand({
        packageManager: 'pnpm',
        name: 'dev',
        command: 'vite',
        platform: 'linux'
      })
    ).toEqual({
      kind: 'script',
      shellCommand: 'pnpm run dev'
    });

    expect(
      resolveExecutableStepCommand({
        packageManager: 'make',
        name: 'build',
        command: 'make build',
        source: 'Makefile',
        extraArgs: '-j4',
        platform: 'linux'
      })
    ).toEqual({
      kind: 'command',
      shellCommand: 'make build -j4'
    });

    expect(
      resolveExecutableStepCommand({
        packageManager: 'npm',
        name: 'echo',
        command: 'echo ok',
        kind: 'command',
        platform: 'win32'
      })
    ).toEqual({
      kind: 'command',
      shellCommand: 'echo ok'
    });
  });

  it('computes levenshtein distance and suggests closest targets', () => {
    expect(levenshteinDistance('build', 'build')).toBe(0);
    expect(levenshteinDistance('', 'abc')).toBe(3);
    expect(levenshteinDistance('abc', '')).toBe(3);
    expect(levenshteinDistance('buld', 'build')).toBe(1);
    expect(levenshteinDistance('abc', 'abcdef')).toBe(3);

    expect(suggestClosestTargets('', ['build', 'dev'])).toEqual([]);
    expect(suggestClosestTargets('build', [])).toEqual([]);
    expect(suggestClosestTargets('build', ['build'], 3, 0)).toEqual([]);

    expect(suggestClosestTargets('buld', ['build', 'build:prod', 'lint', 'typecheck', 'build'])).toEqual([
      'build'
    ]);
    expect(suggestClosestTargets('dev', ['dev', 'dev:api', 'dev:web', 'test'], 3, 2)).toEqual([
      'dev',
      'dev:api'
    ]);
    expect(suggestClosestTargets('zzzzzz', ['build', 'test'], 2)).toEqual([]);
  });
});
