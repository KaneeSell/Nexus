import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const execFileMock = vi.fn();
const existsSyncMock = vi.fn();
const readlinkSyncMock = vi.fn();
const mkdirSyncMock = vi.fn();
const chmodSyncMock = vi.fn();
const unlinkSyncMock = vi.fn();
const symlinkSyncMock = vi.fn();

const appMock = { isPackaged: false };

vi.mock('electron', () => ({
  app: appMock
}));

vi.mock('child_process', () => ({
  execFile: execFileMock
}));

vi.mock('fs', () => ({
  default: {
    existsSync: existsSyncMock,
    readlinkSync: readlinkSyncMock,
    mkdirSync: mkdirSyncMock,
    chmodSync: chmodSyncMock,
    unlinkSync: unlinkSyncMock,
    symlinkSync: symlinkSyncMock
  },
  existsSync: existsSyncMock,
  readlinkSync: readlinkSyncMock,
  mkdirSync: mkdirSyncMock,
  chmodSync: chmodSyncMock,
  unlinkSync: unlinkSyncMock,
  symlinkSync: symlinkSyncMock
}));

const originalPlatform = process.platform;
const originalResourcesPath = process.resourcesPath;

function setPlatform(p: NodeJS.Platform) {
  Object.defineProperty(process, 'platform', { value: p, configurable: true });
}

describe('cliManager', () => {
  beforeEach(() => {
    vi.resetModules();
    appMock.isPackaged = false;
    execFileMock.mockReset();
    existsSyncMock.mockReset();
    readlinkSyncMock.mockReset();
    mkdirSyncMock.mockReset();
    chmodSyncMock.mockReset();
    unlinkSyncMock.mockReset();
    symlinkSyncMock.mockReset();
  });

  afterEach(() => {
    setPlatform(originalPlatform);
    Object.defineProperty(process, 'resourcesPath', {
      value: originalResourcesPath,
      configurable: true
    });
  });

  it('handles win32 getCliStatus, installCliToPath (prepend & dedupe), and uninstallCliFromPath', async () => {
    setPlatform('win32');
    appMock.isPackaged = true;
    Object.defineProperty(process, 'resourcesPath', {
      value: 'C:\\Apps\\Nexus\\resources',
      configurable: true
    });

    const expectedBinDir = path.join('C:\\Apps\\Nexus\\resources', 'bin');
    let userPath = `C:\\Users\\Test\\AppData\\Roaming\\npm;${expectedBinDir}\\`;

    existsSyncMock.mockReturnValue(true);
    execFileMock.mockImplementation((_exe, args, _opts, cb) => {
      const cmd = String(args[4] ?? '');
      if (cmd.includes('GetEnvironmentVariable')) {
        cb(null, userPath, '');
        return;
      }
      const match = /SetEnvironmentVariable\('Path', '([^']*)'/.exec(cmd);
      if (match) {
        userPath = match[1];
      }
      cb(null, '', '');
    });

    const { getCliStatus, installCliToPath, uninstallCliFromPath } = await import(
      '../../../src/main/system/cliManager'
    );

    const initial = await getCliStatus();
    expect(initial).toEqual({
      installed: true,
      binDir: expectedBinDir,
      commandPath: path.join(expectedBinDir, 'nexus.cmd'),
      isPackaged: true
    });

    const afterInstall = await installCliToPath();
    expect(afterInstall.installed).toBe(true);
    expect(userPath).toBe(`${expectedBinDir};C:\\Users\\Test\\AppData\\Roaming\\npm`);

    const afterUninstall = await uninstallCliFromPath();
    expect(afterUninstall.installed).toBe(false);
    expect(userPath).toBe('C:\\Users\\Test\\AppData\\Roaming\\npm');
  });

  it('handles win32 empty user PATH and PowerShell failures gracefully', async () => {
    setPlatform('win32');
    appMock.isPackaged = false;
    existsSyncMock.mockReturnValue(true);

    execFileMock.mockImplementationOnce((_exe, _args, _opts, cb) => {
      cb(null, '   ', '');
    });

    const { getCliStatus } = await import('../../../src/main/system/cliManager');
    const emptyStatus = await getCliStatus();
    expect(emptyStatus.installed).toBe(false);

    execFileMock.mockImplementationOnce((_exe, _args, _opts, cb) => {
      cb(new Error('ps failed'), '', '  access denied  ');
    });
    const errStatus = await getCliStatus();
    expect(errStatus.installed).toBe(false);

    execFileMock.mockImplementationOnce((_exe, _args, _opts, cb) => {
      cb(new Error('raw error'), '', '');
    });
    const errFallbackStatus = await getCliStatus();
    expect(errFallbackStatus.installed).toBe(false);
  });

  it('handles linux symlink install, status, fallback existsSync, and uninstall', async () => {
    setPlatform('linux');
    appMock.isPackaged = true;
    const resourcesRoot = path.join(path.parse(os.homedir()).root, 'opt', 'nexus', 'resources');
    Object.defineProperty(process, 'resourcesPath', {
      value: resourcesRoot,
      configurable: true
    });

    const symlinkPath = path.join(os.homedir(), '.local', 'bin', 'nexus');
    const targetScript = path.join(resourcesRoot, 'bin', 'nexus');

    existsSyncMock.mockReturnValue(true);
    readlinkSyncMock.mockReturnValue(targetScript);
    unlinkSyncMock.mockImplementation(() => {
      throw new Error('ENOENT');
    });

    const { getCliStatus, installCliToPath, uninstallCliFromPath } = await import(
      '../../../src/main/system/cliManager'
    );

    const installedStatus = await installCliToPath();
    expect(chmodSyncMock).toHaveBeenCalledWith(targetScript, 0o755);
    expect(symlinkSyncMock).toHaveBeenCalledWith(targetScript, symlinkPath);
    expect(installedStatus).toEqual({
      installed: true,
      binDir: path.dirname(symlinkPath),
      commandPath: symlinkPath,
      isPackaged: true
    });

    appMock.isPackaged = false;
    existsSyncMock.mockReturnValue(false);
    readlinkSyncMock.mockImplementation(() => {
      throw new Error('not a symlink');
    });
    const devUninstalled = await installCliToPath();
    expect(devUninstalled.installed).toBe(false);

    const afterUninstall = await uninstallCliFromPath();
    expect(afterUninstall.installed).toBe(false);
  });

  it('returns uninstalled on non-win32/non-linux platforms (darwin)', async () => {
    setPlatform('darwin');
    existsSyncMock.mockReturnValue(false);

    const { getCliStatus, installCliToPath, uninstallCliFromPath } = await import(
      '../../../src/main/system/cliManager'
    );

    expect((await getCliStatus()).installed).toBe(false);
    expect((await installCliToPath()).installed).toBe(false);
    expect((await uninstallCliFromPath()).installed).toBe(false);
  });
});
