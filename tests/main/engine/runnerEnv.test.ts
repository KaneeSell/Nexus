import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildExecutionEnv } from '../../../src/main/engine/runnerEnv';

describe('runnerEnv', () => {
  it('prepends node_modules/.bin and sets INIT_CWD and FORCE_COLOR on linux and win32', () => {
    const linuxEnv = buildExecutionEnv({
      baseEnv: { PATH: '/usr/bin', CUSTOM: '1' },
      extraEnv: { API_KEY: 'secret', FORCE_COLOR: '1' },
      cwd: '/repo/app',
      platform: 'linux',
      extraPathDirs: ['/opt/bin', '   ']
    });

    expect(linuxEnv.PATH).toBe(
      `${path.join('/repo/app', 'node_modules', '.bin')}:/opt/bin:/usr/bin`
    );
    expect(linuxEnv.INIT_CWD).toBe('/repo/app');
    expect(linuxEnv.API_KEY).toBe('secret');
    expect(linuxEnv.FORCE_COLOR).toBe('0');

    const winEnv = buildExecutionEnv({
      baseEnv: { Path: 'C:\\Windows\\System32' },
      extraEnv: {},
      cwd: 'C:\\Repo\\App',
      platform: 'win32'
    });

    expect(winEnv.Path).toBe(
      `${path.join('C:\\Repo\\App', 'node_modules', '.bin')};C:\\Windows\\System32`
    );

    const noPathEnv = buildExecutionEnv({
      baseEnv: {},
      extraEnv: {},
      cwd: '/repo'
    });
    expect(noPathEnv.PATH).toBe(path.join('/repo', 'node_modules', '.bin'));
  });
});
