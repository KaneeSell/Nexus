import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadEnvProfile } from '../../../src/main/engine/envLoader';

const createdDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-env-test-'));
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

describe('loadEnvProfile', () => {
  it('returns empty vars when profile is omitted or blank', () => {
    const dir = makeTempDir();
    expect(loadEnvProfile(dir)).toEqual({ loadedFile: null, loadedFiles: [], vars: {} });
    expect(loadEnvProfile(dir, null)).toEqual({ loadedFile: null, loadedFiles: [], vars: {} });
    expect(loadEnvProfile(dir, '   ')).toEqual({ loadedFile: null, loadedFiles: [], vars: {} });
  });

  it('merges layered .env files in precedence order and parses comments, quotes, and export', () => {
    const dir = makeTempDir();
    fs.writeFileSync(
      path.join(dir, '.env'),
      'BASE=from_base\nAPI_URL=https://fallback.example.com # inline comment\n',
      'utf-8'
    );
    fs.writeFileSync(path.join(dir, '.env.local'), 'LOCAL_ONLY=1\nBASE=from_local\n', 'utf-8');
    fs.writeFileSync(
      path.join(dir, '.env.staging'),
      [
        '# comment line',
        '',
        'export API_URL="https://staging.example.com"',
        "TOKEN='abc123'",
        'PLAIN=value=with=equals',
        'INVALID_LINE_WITHOUT_EQ',
        '=MISSING_KEY',
        '   =BLANK_KEY',
        'EMPTY_VAL='
      ].join('\n'),
      'utf-8'
    );
    fs.writeFileSync(path.join(dir, '.env.staging.local'), 'TOKEN=override_local\n', 'utf-8');

    expect(loadEnvProfile(dir, ' staging ')).toEqual({
      loadedFile: '.env.staging.local',
      loadedFiles: ['.env', '.env.local', '.env.staging', '.env.staging.local'],
      vars: {
        BASE: 'from_local',
        LOCAL_ONLY: '1',
        API_URL: 'https://staging.example.com',
        TOKEN: 'override_local',
        PLAIN: 'value=with=equals',
        EMPTY_VAL: ''
      }
    });
  });

  it('skips .env.local when profile is test and falls back to .env when profile file is absent', () => {
    const dir = makeTempDir();
    fs.writeFileSync(path.join(dir, '.env'), 'PORT=4000\r\n', 'utf-8');
    fs.writeFileSync(path.join(dir, '.env.local'), 'SHOULD_SKIP=1\n', 'utf-8');

    expect(loadEnvProfile(dir, 'test')).toEqual({
      loadedFile: '.env',
      loadedFiles: ['.env'],
      vars: { PORT: '4000' }
    });
  });

  it('supports findUp ancestor .env resolution bounded by stopAtDir', () => {
    const rootDir = makeTempDir();
    const nestedDir = path.join(rootDir, 'packages', 'api');
    fs.mkdirSync(nestedDir, { recursive: true });
    fs.writeFileSync(path.join(rootDir, '.env'), 'ROOT_VAR=root\nOVERRIDE=from_root\n', 'utf-8');
    fs.writeFileSync(path.join(nestedDir, '.env'), 'OVERRIDE=from_pkg\n', 'utf-8');

    const loaded = loadEnvProfile(nestedDir, 'dev', { findUp: true, stopAtDir: rootDir });
    expect(loaded.vars).toEqual({
      ROOT_VAR: 'root',
      OVERRIDE: 'from_pkg'
    });
    expect(loaded.loadedFile).toBe('.env');
    expect(loaded.loadedFiles.length).toBe(2);

    const unbounded = loadEnvProfile(nestedDir, 'dev', { findUp: true });
    expect(unbounded.vars.ROOT_VAR).toBe('root');
  });

  it('returns null when neither profile file nor .env exists and handles unreadable paths', () => {
    const dir = makeTempDir();
    expect(loadEnvProfile(dir, 'prod')).toEqual({ loadedFile: null, loadedFiles: [], vars: {} });

    fs.mkdirSync(path.join(dir, '.env.broken'));
    expect(loadEnvProfile(dir, 'broken')).toEqual({ loadedFile: null, loadedFiles: [], vars: {} });

    const rootDir = makeTempDir();
    const subDir = path.join(rootDir, 'sub');
    fs.mkdirSync(subDir);
    fs.mkdirSync(path.join(rootDir, '.env'));
    expect(loadEnvProfile(subDir, 'dev', { findUp: true, stopAtDir: rootDir })).toEqual({
      loadedFile: null,
      loadedFiles: [],
      vars: {}
    });
  });
});
