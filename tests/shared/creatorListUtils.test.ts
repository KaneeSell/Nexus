import { describe, expect, it } from 'vitest';
import {
  buildGitignoreApiKeys,
  extractFrameworkCategories,
  extractTemplateLanguages,
  filterAndSortFrameworks,
  filterAndSortGitHubTemplates,
  filterNpmStarters,
  formatRelativeDatePtBr,
  paginateItems
} from '../../src/shared/creatorListUtils';
import { FRAMEWORK_CATALOG } from '../../src/shared/projectCatalog';
import type {
  GitHubTemplateDTO,
  LivePackageMeta,
  NpmStarterPackageDTO,
  StackSelectionInput
} from '../../src/shared/types';

function makeRepo(overrides: Partial<GitHubTemplateDTO>): GitHubTemplateDTO {
  return {
    id: 1,
    name: 'repo',
    fullName: 'user/repo',
    owner: 'user',
    description: null,
    htmlUrl: 'https://github.com/user/repo',
    cloneUrl: 'https://github.com/user/repo.git',
    defaultBranch: 'main',
    language: null,
    stars: 0,
    topics: [],
    updatedAt: '2026-10-01T00:00:00Z',
    isTemplate: false,
    isDetectedTemplate: false,
    isPrivate: false,
    ...overrides
  };
}

describe('creatorListUtils', () => {
  it('extracts framework categories and filters/sorts frameworks', () => {
    const categories = extractFrameworkCategories(FRAMEWORK_CATALOG);
    expect(categories.length).toBeGreaterThan(3);
    expect(categories[0].count).toBeGreaterThanOrEqual(categories[1].count);

    const liveMeta: Record<string, LivePackageMeta> = {
      nextjs: {
        frameworkId: 'nextjs',
        packageName: 'next',
        provider: 'npm',
        latestVersion: '15.2.0',
        monthlyDownloads: 10_000_000,
        description: null,
        homepage: null,
        source: 'live',
        fetchedAt: '2026-12-01T00:00:00Z'
      },
      hono: {
        frameworkId: 'hono',
        packageName: 'hono',
        provider: 'npm',
        latestVersion: '4.7.0',
        monthlyDownloads: 5_000_000,
        description: null,
        homepage: null,
        source: 'live',
        fetchedAt: '2026-12-01T00:00:00Z'
      }
    };

    const byName = filterAndSortFrameworks(FRAMEWORK_CATALOG, { sortBy: 'name' });
    expect(byName[0].name.localeCompare(byName[1].name)).toBeLessThanOrEqual(0);

    const byDownloads = filterAndSortFrameworks(FRAMEWORK_CATALOG, {
      sortBy: 'downloads',
      liveMeta
    });
    expect(byDownloads[0].id).toBe('nextjs');
    expect(byDownloads[1].id).toBe('hono');

    const byCategory = filterAndSortFrameworks(FRAMEWORK_CATALOG, {
      category: 'CLI Tool',
      search: 'typer'
    });
    expect(byCategory.map((f) => f.id)).toEqual(['python-cli']);

    const byPackageOrLang = filterAndSortFrameworks(FRAMEWORK_CATALOG, {
      category: 'all',
      search: 'rust'
    });
    expect(byPackageOrLang.some((f) => f.id === 'rust-axum')).toBe(true);

    const tiePopularity = filterAndSortFrameworks([
      { ...FRAMEWORK_CATALOG[0], id: 'b', name: 'Beta', popularityScore: 50 },
      { ...FRAMEWORK_CATALOG[0], id: 'a', name: 'Alpha', popularityScore: 50 }
    ]);
    expect(tiePopularity.map((f) => f.name)).toEqual(['Alpha', 'Beta']);
  });

  it('extracts template languages and filters/sorts GitHub templates', () => {
    const repos: GitHubTemplateDTO[] = [
      makeRepo({
        id: 1,
        name: 'zebra',
        fullName: 'u/zebra',
        language: 'TypeScript',
        stars: 10,
        updatedAt: '2026-11-01T00:00:00Z',
        isTemplate: true,
        isDetectedTemplate: true,
        topics: ['nextjs']
      }),
      makeRepo({
        id: 2,
        name: 'alpha-starter',
        fullName: 'u/alpha-starter',
        description: 'FastAPI starter',
        language: 'Python',
        stars: 50,
        updatedAt: '2026-12-01T00:00:00Z',
        isTemplate: false,
        isDetectedTemplate: true
      }),
      makeRepo({
        id: 3,
        name: 'beta-app',
        fullName: 'u/beta-app',
        language: 'TypeScript',
        stars: 50,
        updatedAt: '2026-12-05T00:00:00Z',
        isTemplate: false,
        isDetectedTemplate: false
      }),
      makeRepo({
        id: 4,
        name: 'no-lang',
        fullName: 'u/no-lang',
        language: null,
        stars: 2,
        updatedAt: '2026-01-01T00:00:00Z'
      }),
      makeRepo({
        id: 5,
        name: 'go-app',
        fullName: 'u/go-app',
        language: 'Go',
        stars: 1,
        updatedAt: '2026-01-01T00:00:00Z'
      })
    ];

    const langs = extractTemplateLanguages(repos, 5);
    expect(langs).toEqual([
      { language: 'TypeScript', count: 2 },
      { language: 'Go', count: 1 },
      { language: 'Python', count: 1 }
    ]);

    const smart = filterAndSortGitHubTemplates(repos, { sortBy: 'smart' });
    expect(smart.map((r) => r.id)).toEqual([1, 2, 3, 4, 5]);

    const reverseOrderSmart = filterAndSortGitHubTemplates(
      [
        makeRepo({ id: 30, isTemplate: false, isDetectedTemplate: false }),
        makeRepo({ id: 31, isTemplate: false, isDetectedTemplate: true }),
        makeRepo({ id: 32, isTemplate: true, isDetectedTemplate: true })
      ],
      { sortBy: 'smart' }
    );
    expect(reverseOrderSmart.map((r) => r.id)).toEqual([32, 31, 30]);

    const onlyTemplates = filterAndSortGitHubTemplates(repos, { onlyTemplates: true });
    expect(onlyTemplates.map((r) => r.id)).toEqual([1, 2]);

    const byStars = filterAndSortGitHubTemplates(repos, { sortBy: 'stars' });
    expect(byStars.map((r) => r.id)).toEqual([3, 2, 1, 4, 5]);

    const byUpdated = filterAndSortGitHubTemplates(repos, { sortBy: 'updated' });
    expect(byUpdated[0].id).toBe(3);

    const byName = filterAndSortGitHubTemplates(repos, { sortBy: 'name' });
    expect(byName[0].name).toBe('alpha-starter');

    const byTopic = filterAndSortGitHubTemplates(repos, { search: 'nextjs', language: 'TypeScript' });
    expect(byTopic.map((r) => r.id)).toEqual([1]);

    const byLangQuery = filterAndSortGitHubTemplates(repos, { search: 'python', language: 'all' });
    expect(byLangQuery.map((r) => r.id)).toEqual([2]);

    const tieStarsSmart = filterAndSortGitHubTemplates(
      [
        makeRepo({ id: 10, stars: 5, updatedAt: '2026-01-01T00:00:00Z', isDetectedTemplate: true }),
        makeRepo({ id: 11, stars: 15, updatedAt: '2026-01-02T00:00:00Z', isDetectedTemplate: true })
      ],
      { sortBy: 'smart' }
    );
    expect(tieStarsSmart.map((r) => r.id)).toEqual([11, 10]);

    const tieSameStarsSmart = filterAndSortGitHubTemplates(
      [
        makeRepo({ id: 20, stars: 5, updatedAt: '2026-01-01T00:00:00Z' }),
        makeRepo({ id: 21, stars: 5, updatedAt: '2026-02-01T00:00:00Z' })
      ],
      { sortBy: 'smart' }
    );
    expect(tieSameStarsSmart.map((r) => r.id)).toEqual([21, 20]);
  });

  it('filters npm starters and paginates items', () => {
    const starters: NpmStarterPackageDTO[] = [
      {
        name: 'create-t3-app',
        version: '7.0.0',
        description: 'Interactive CLI to start a full-stack Next.js app',
        keywords: ['nextjs', 'prisma'],
        updatedAt: '2026-12-01T00:00:00Z',
        npmUrl: 'https://www.npmjs.com/package/create-t3-app',
        repositoryUrl: 'https://github.com/t3-oss/create-t3-app',
        cloneUrl: 'https://github.com/t3-oss/create-t3-app.git',
        fullName: 't3-oss/create-t3-app',
        monthlyDownloadsScore: 95
      },
      {
        name: 'create-vite',
        version: '6.0.0',
        description: null,
        keywords: ['vite'],
        updatedAt: '2026-12-01T00:00:00Z',
        npmUrl: 'https://www.npmjs.com/package/create-vite',
        repositoryUrl: null,
        cloneUrl: null,
        fullName: null,
        monthlyDownloadsScore: 99
      }
    ];

    expect(filterNpmStarters(starters)).toHaveLength(2);
    expect(filterNpmStarters(starters, 'prisma').map((s) => s.name)).toEqual(['create-t3-app']);
    expect(filterNpmStarters(starters, 'vite').map((s) => s.name)).toEqual(['create-vite']);

    const page1 = paginateItems([1, 2, 3, 4, 5], 1, 2);
    expect(page1).toEqual({
      visibleItems: [1, 2],
      totalCount: 5,
      hasMore: true,
      remainingCount: 3
    });
    const page3 = paginateItems([1, 2, 3, 4, 5], 3, 2);
    expect(page3.hasMore).toBe(false);
    expect(page3.remainingCount).toBe(0);
  });

  it('formats relative dates in pt-BR and builds gitignore API keys', () => {
    const now = Date.parse('2026-12-10T12:00:00Z');
    expect(formatRelativeDatePtBr('', now)).toBeNull();
    expect(formatRelativeDatePtBr('invalid-date', now)).toBeNull();
    expect(formatRelativeDatePtBr('2026-12-10T10:00:00Z', now)).toBe('hoje');
    expect(formatRelativeDatePtBr('2026-12-09T10:00:00Z', now)).toBe('ontem');
    expect(formatRelativeDatePtBr('2026-11-30T10:00:00Z', now)).toBe('há 10d');
    expect(formatRelativeDatePtBr('2026-09-01T10:00:00Z', now)).toBe('há 3m');
    expect(formatRelativeDatePtBr('2024-01-01T10:00:00Z', now)).toBe('há 2a');

    const baseStack: StackSelectionInput = {
      platform: 'web',
      language: 'typescript',
      frameworkId: 'nextjs',
      database: 'none',
      orm: 'none',
      styling: 'none',
      auth: 'none',
      packageManager: 'npm',
      versionMode: 'latest'
    };

    expect(buildGitignoreApiKeys(baseStack)).toEqual(['node', 'nextjs']);
    expect(buildGitignoreApiKeys({ ...baseStack, language: 'javascript', frameworkId: 'nuxt' })).toEqual([
      'node',
      'nuxt'
    ]);
    expect(buildGitignoreApiKeys({ ...baseStack, language: 'python' })).toEqual(['python']);
    expect(buildGitignoreApiKeys({ ...baseStack, language: 'rust' })).toEqual(['rust']);
    expect(buildGitignoreApiKeys({ ...baseStack, language: 'go' })).toEqual(['go']);
    expect(buildGitignoreApiKeys({ ...baseStack, language: 'php' })).toEqual(['laravel']);
    expect(buildGitignoreApiKeys({ ...baseStack, language: 'java' })).toEqual(['java', 'maven']);
    expect(buildGitignoreApiKeys({ ...baseStack, language: 'csharp' })).toEqual(['dotnetcore']);
    expect(buildGitignoreApiKeys({ ...baseStack, language: 'dart' })).toEqual(['flutter']);
  });
});
