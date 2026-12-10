import path from 'path';

export interface BuildExecutionEnvParams {
  baseEnv: NodeJS.ProcessEnv;
  extraEnv: Record<string, string>;
  cwd: string;
  platform?: NodeJS.Platform;
  extraPathDirs?: string[];
}

export function buildExecutionEnv(params: BuildExecutionEnvParams): NodeJS.ProcessEnv {
  const platform = params.platform ?? process.platform;
  const delimiter = platform === 'win32' ? ';' : ':';
  const pathKey =
    Object.keys(params.baseEnv).find((k) => k.toLowerCase() === 'path') ?? 'PATH';

  const localBin = path.join(params.cwd, 'node_modules', '.bin');
  const prependDirs = [localBin, ...(params.extraPathDirs ?? [])].filter((d) => d.trim().length > 0);
  const currentPath = params.baseEnv[pathKey] ?? '';
  const mergedPath = [...prependDirs, ...(currentPath ? [currentPath] : [])].join(delimiter);

  return {
    ...params.baseEnv,
    [pathKey]: mergedPath,
    INIT_CWD: params.cwd,
    ...params.extraEnv,
    FORCE_COLOR: '0'
  };
}
