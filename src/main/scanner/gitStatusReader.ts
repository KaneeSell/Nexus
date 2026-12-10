import { execFile } from 'child_process';
import type { GitRepoStatusDTO } from '../../shared/types';

export type GitExecRunner = (
  cwd: string,
  args: string[]
) => Promise<{ ok: boolean; stdout: string; stderr: string }>;

function defaultGitExecRunner(cwd: string, args: string[]): Promise<{
  ok: boolean;
  stdout: string;
  stderr: string;
}> {
  return new Promise((resolve) => {
    execFile(
      'git',
      args,
      {
        cwd,
        windowsHide: true,
        timeout: 2500,
        env: {
          ...process.env,
          GIT_OPTIONAL_LOCKS: '0'
        }
      },
      (err, stdout, stderr) => {
        resolve({
          ok: !err,
          stdout: String(stdout),
          stderr: String(stderr)
        });
      }
    );
  });
}

export function parseGitStatusPorcelainV2(
  raw: string
): Omit<GitRepoStatusDTO, 'isRepo' | 'summary'> {
  let branch = 'HEAD';
  let ahead = 0;
  let behind = 0;
  let modified = 0;
  let staged = 0;
  let untracked = 0;
  let stashCount = 0;
  let detached = false;

  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    if (!line) continue;

    if (line.startsWith('# branch.head ')) {
      const headName = line.slice('# branch.head '.length).trim();
      if (headName === '(detached)') {
        detached = true;
        branch = 'HEAD';
      } else if (headName) {
        branch = headName;
      }
      continue;
    }

    if (line.startsWith('# branch.ab ')) {
      const match = line.match(/\+(\d+)\s+-(\d+)/);
      if (match) {
        ahead = Number.parseInt(match[1], 10) || 0;
        behind = Number.parseInt(match[2], 10) || 0;
      }
      continue;
    }

    if (line.startsWith('# stash ')) {
      const n = Number.parseInt(line.slice('# stash '.length).trim(), 10);
      stashCount = Number.isNaN(n) ? 0 : n;
      continue;
    }

    if (line.startsWith('1 ') || line.startsWith('2 ') || line.startsWith('u ')) {
      const xy = line.slice(2, 4);
      if (xy.length === 2) {
        if (xy[0] !== '.') staged += 1;
        if (xy[1] !== '.') modified += 1;
      }
      continue;
    }

    if (line.startsWith('? ')) {
      untracked += 1;
    }
  }

  const clean = staged === 0 && modified === 0 && untracked === 0;
  return {
    branch,
    ahead,
    behind,
    modified,
    staged,
    untracked,
    stashCount,
    detached,
    clean
  };
}

export function formatCompactGitStatus(
  info: Omit<GitRepoStatusDTO, 'isRepo' | 'summary'>
): string {
  const parts: string[] = [info.detached ? `@${info.branch}` : info.branch];

  if (info.ahead > 0 || info.behind > 0) {
    const arrows: string[] = [];
    if (info.ahead > 0) arrows.push(`↑${info.ahead}`);
    if (info.behind > 0) arrows.push(`↓${info.behind}`);
    parts.push(arrows.join(' '));
  } else if (info.clean) {
    parts.push('≡');
  }

  const changes: string[] = [];
  if (info.staged > 0) changes.push(`+${info.staged}`);
  if (info.modified > 0) changes.push(`~${info.modified}`);
  if (info.untracked > 0) changes.push(`?${info.untracked}`);
  if (changes.length > 0) {
    parts.push(`• ${changes.join(' ')}`);
  }

  if (info.stashCount > 0) {
    parts.push(`• ⚑${info.stashCount}`);
  }

  return parts.join(' ');
}

export async function readGitRepoStatus(
  dirPath: string,
  execGit: GitExecRunner = defaultGitExecRunner,
  delayFn: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms))
): Promise<GitRepoStatusDTO | null> {
  const args = ['status', '--porcelain=v2', '--branch', '--show-stash'];
  let result = await execGit(dirPath, args);

  if (!result.ok && result.stderr.toLowerCase().includes('index.lock')) {
    await delayFn(120);
    result = await execGit(dirPath, args);
  }

  if (!result.ok) {
    return null;
  }

  const parsed = parseGitStatusPorcelainV2(result.stdout);
  return {
    isRepo: true,
    ...parsed,
    summary: formatCompactGitStatus(parsed)
  };
}

export async function readBatchGitStatus(
  paths: string[],
  concurrency = 6,
  execGit: GitExecRunner = defaultGitExecRunner
): Promise<Map<string, GitRepoStatusDTO | null>> {
  const map = new Map<string, GitRepoStatusDTO | null>();
  if (paths.length === 0) return map;

  const limit = Math.max(1, concurrency);
  let cursor = 0;

  const worker = async (): Promise<void> => {
    while (cursor < paths.length) {
      const idx = cursor;
      cursor += 1;
      const target = paths[idx];
      const status = await readGitRepoStatus(target, execGit);
      map.set(target, status);
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(limit, paths.length) }, () => worker())
  );

  return map;
}
