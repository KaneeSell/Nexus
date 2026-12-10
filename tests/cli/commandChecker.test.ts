import { beforeEach, describe, expect, it, vi } from 'vitest';

const execFileMock = vi.fn();

vi.mock('child_process', () => ({
  execFile: execFileMock
}));

describe('checkCommandVersion', () => {
  beforeEach(() => {
    execFileMock.mockReset();
  });

  it('executes .cmd/.bat shims via cmd.exe without shell:true on win32', async () => {
    execFileMock.mockImplementation((_exe, _args, _opts, cb) => {
      cb(null, '\n  11.20.0 \r\n extra line \n', '');
    });

    const { checkCommandVersion } = await import('../../src/cli/commandChecker');
    const result = await checkCommandVersion('npm.cmd', ['-v'], 'win32');

    expect(result).toBe('11.20.0');
    expect(execFileMock).toHaveBeenCalledWith(
      'cmd.exe',
      ['/d', '/s', '/c', 'npm.cmd -v'],
      { windowsHide: true },
      expect.any(Function)
    );
  });

  it('executes direct binaries without cmd.exe wrapper', async () => {
    execFileMock.mockImplementation((_exe, _args, _opts, cb) => {
      cb(null, '10.9.0\n', '');
    });

    const { checkCommandVersion } = await import('../../src/cli/commandChecker');
    const result = await checkCommandVersion('npm', ['-v'], 'linux');

    expect(result).toBe('10.9.0');
    expect(execFileMock).toHaveBeenCalledWith(
      'npm',
      ['-v'],
      { windowsHide: true },
      expect.any(Function)
    );
  });

  it('falls back to "ok" when stdout is empty on success', async () => {
    execFileMock.mockImplementation((_exe, _args, _opts, cb) => {
      cb(null, '   \r\n  ', '');
    });

    const { checkCommandVersion } = await import('../../src/cli/commandChecker');
    const result = await checkCommandVersion('bun', ['-v'], 'win32');

    expect(result).toBe('ok');
  });

  it('returns null when command execution fails', async () => {
    execFileMock.mockImplementation((_exe, _args, _opts, cb) => {
      cb(new Error('ENOENT'), '', 'not found');
    });

    const { checkCommandVersion } = await import('../../src/cli/commandChecker');
    const result = await checkCommandVersion('pnpm.cmd', ['-v'], 'win32');

    expect(result).toBeNull();
  });
});
