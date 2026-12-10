import os from 'node:os';
import { describe, expect, it, vi } from 'vitest';
import {
  formatCompactGitStatus,
  parseGitStatusPorcelainV2,
  readBatchGitStatus,
  readGitRepoStatus
} from '../../../src/main/scanner/gitStatusReader';

describe('gitStatusReader', () => {
  it('parses porcelain v2 output with branch, ahead/behind, staged, modified, untracked, and stash', () => {
    const raw = [
      '# branch.oid abc123',
      '# branch.head feat/nexus',
      '# branch.upstream origin/feat/nexus',
      '# branch.ab +2 -1',
      '# stash 3',
      '1 M. N... 100644 100644 100644 aaa bbb src/a.ts',
      '2 .M N... 100644 100644 100644 ccc ddd R100 src/b.ts\tsrc/b2.ts',
      'u UU N... 100644 100644 100644 100644 aaa bbb ccc src/c.ts',
      '? untracked.txt',
      ''
    ].join('\n');

    const parsed = parseGitStatusPorcelainV2(raw);
    expect(parsed).toEqual({
      branch: 'feat/nexus',
      ahead: 2,
      behind: 1,
      staged: 2,
      modified: 2,
      untracked: 1,
      stashCount: 3,
      detached: false,
      clean: false
    });
    expect(formatCompactGitStatus(parsed)).toBe('feat/nexus ↑2 ↓1 • +2 ~2 ?1 • ⚑3');
  });

  it('handles detached HEAD, clean repo, and malformed ab/stash lines', () => {
    const raw = [
      '# branch.head ',
      '# branch.head (detached)',
      '# branch.ab invalid',
      '# stash not-a-number',
      '1  '
    ].join('\n');

    const parsed = parseGitStatusPorcelainV2(raw);
    expect(parsed).toEqual({
      branch: 'HEAD',
      ahead: 0,
      behind: 0,
      staged: 0,
      modified: 0,
      untracked: 0,
      stashCount: 0,
      detached: true,
      clean: true
    });
    expect(formatCompactGitStatus(parsed)).toBe('@HEAD ≡');
    expect(
      formatCompactGitStatus({
        branch: 'main',
        ahead: 2,
        behind: 0,
        staged: 0,
        modified: 0,
        untracked: 0,
        stashCount: 0,
        detached: false,
        clean: true
      })
    ).toBe('main ↑2');
    expect(
      formatCompactGitStatus({
        branch: 'main',
        ahead: 0,
        behind: 1,
        staged: 0,
        modified: 1,
        untracked: 0,
        stashCount: 0,
        detached: false,
        clean: false
      })
    ).toBe('main ↓1 • ~1');
    expect(
      formatCompactGitStatus({
        branch: 'main',
        ahead: 0,
        behind: 0,
        staged: 0,
        modified: 1,
        untracked: 0,
        stashCount: 0,
        detached: false,
        clean: false
      })
    ).toBe('main • ~1');
  });

  it('retries once on index.lock and returns null for non-git folders', async () => {
    const execLockThenOk = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        stdout: '',
        stderr: 'fatal: Unable to create .git/index.lock: File exists'
      })
      .mockResolvedValueOnce({
        ok: true,
        stdout: '# branch.head main\n# branch.ab +0 -0\n',
        stderr: ''
      });

    const delayFn = vi.fn().mockResolvedValue(undefined);
    const status = await readGitRepoStatus('/repo', execLockThenOk, delayFn);
    expect(delayFn).toHaveBeenCalledWith(120);
    expect(status).toEqual({
      isRepo: true,
      branch: 'main',
      ahead: 0,
      behind: 0,
      modified: 0,
      staged: 0,
      untracked: 0,
      stashCount: 0,
      detached: false,
      clean: true,
      summary: 'main ≡'
    });

    const execLockDefaultDelay = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, stdout: '', stderr: 'index.lock' })
      .mockResolvedValueOnce({ ok: true, stdout: '# branch.head main\n', stderr: '' });
    expect((await readGitRepoStatus('/repo', execLockDefaultDelay))?.branch).toBe('main');

    const execFail = vi.fn().mockResolvedValue({
      ok: false,
      stdout: '',
      stderr: 'fatal: not a git repository'
    });
    expect(await readGitRepoStatus('/not-git', execFail, delayFn)).toBeNull();

    const realRepoStatus = await readGitRepoStatus(process.cwd());
    expect(realRepoStatus?.isRepo).toBe(true);
    expect(await readGitRepoStatus(os.tmpdir())).toBeNull();
  });

  it('reads batch git statuses with bounded concurrency', async () => {
    expect(await readBatchGitStatus([])).toEqual(new Map());

    const execMock = vi.fn(async (cwd: string) => ({
      ok: cwd !== '/bad',
      stdout: `# branch.head ${cwd === '/a' ? 'main' : 'dev'}\n`,
      stderr: cwd === '/bad' ? 'not a repo' : ''
    }));

    const result = await readBatchGitStatus(['/a', '/b', '/bad'], 2, execMock);
    expect(result.get('/a')?.branch).toBe('main');
    expect(result.get('/b')?.branch).toBe('dev');
    expect(result.get('/bad')).toBeNull();
  });
});
