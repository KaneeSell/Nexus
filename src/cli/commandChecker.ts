import { execFile } from 'child_process';

export function checkCommandVersion(
  cmd: string,
  args: string[],
  platform: NodeJS.Platform = process.platform
): Promise<string | null> {
  return new Promise((resolve) => {
    const isWindowsBatch = platform === 'win32' && /\.(cmd|bat)$/i.test(cmd);
    const executable = isWindowsBatch ? 'cmd.exe' : cmd;
    const execArgs = isWindowsBatch ? ['/d', '/s', '/c', [cmd, ...args].join(' ')] : args;

    execFile(executable, execArgs, { windowsHide: true }, (err, stdout) => {
      if (err) {
        resolve(null);
        return;
      }
      const firstLine = stdout
        .trim()
        .split(/\r?\n/)
        .map((line) => line.trim())
        .find((line) => line.length > 0);
      resolve(firstLine || 'ok');
    });
  });
}
