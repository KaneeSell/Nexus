import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearRegistryCache,
  fetchGitignoreTemplate,
  fetchLiveAddonVersions,
  fetchLiveStackMeta,
  fetchPackageVersions,
  fetchRuntimeReleases,
  fetchSinglePackageMeta,
  isDetectedTemplateRepo,
  listUserGitHubTemplates,
  searchNpmStarters,
  searchPublicGitHubTemplates
} from '../../../src/main/creator/registryApi';
import { getFrameworkById } from '../../../src/shared/projectCatalog';

function jsonResponse(body: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: async () => body,
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body))
  } as unknown as Response;
}

function textResponse(body: string, ok = true, status = 200): Response {
  return {
    ok,
    status,
    text: async () => body,
    json: async () => ({})
  } as unknown as Response;
}

describe('registryApi', () => {
  beforeEach(() => {
    clearRegistryCache();
  });

  it('detects template repositories by flag, name, description, or topics', () => {
    expect(isDetectedTemplateRepo({ name: 'foo', is_template: true })).toBe(true);
    expect(isDetectedTemplateRepo({ name: 'template-next-prisma-auth-mui' })).toBe(true);
    expect(isDetectedTemplateRepo({ name: 'my-app', description: 'A clean starter kit' })).toBe(
      true
    );
    expect(isDetectedTemplateRepo({ name: 'my-app', topics: ['boilerplate'] })).toBe(true);
    expect(isDetectedTemplateRepo({ name: 'Nexus', description: 'App', topics: ['electron'] })).toBe(
      false
    );
  });

  it('fetches npm metadata + monthly downloads and caches results', async () => {
    const nextFw = getFrameworkById('nextjs')!;
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes('registry.npmjs.org')) {
        return jsonResponse({ version: '15.2.0', description: 'The React Framework', homepage: 'https://nextjs.org' });
      }
      return jsonResponse({ downloads: 25000000 });
    }) as unknown as typeof fetch;

    const first = await fetchSinglePackageMeta(nextFw, { fetchFn: fetchMock, now: () => 1000 });
    expect(first).toMatchObject({
      frameworkId: 'nextjs',
      latestVersion: '15.2.0',
      monthlyDownloads: 25000000,
      source: 'live'
    });

    // Cached hit
    const cached = await fetchSinglePackageMeta(nextFw, { fetchFn: fetchMock, now: () => 2000 });
    expect(cached.latestVersion).toBe('15.2.0');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Expired cache hit
    const expired = await fetchSinglePackageMeta(nextFw, {
      fetchFn: fetchMock,
      now: () => 1000 + 20 * 60 * 1000
    });
    expect(expired.latestVersion).toBe('15.2.0');
    expect(fetchMock).toHaveBeenCalledTimes(4);

    // Force refresh when downloads endpoint returns non-number
    const fetchMock2 = vi.fn(async (url: string) => {
      if (url.includes('registry.npmjs.org')) {
        return jsonResponse({ version: '15.2.1' });
      }
      return jsonResponse({}, false, 500);
    }) as unknown as typeof fetch;

    const refreshed = await fetchSinglePackageMeta(nextFw, {
      fetchFn: fetchMock2,
      forceRefresh: true,
      now: () => 3000
    });
    expect(refreshed.latestVersion).toBe('15.2.1');
    expect(refreshed.monthlyDownloads).toBeNull();

    // Default fetch & Date.now fallback branches
    clearRegistryCache();
    vi.stubGlobal('fetch', fetchMock);
    try {
      const viaGlobals = await fetchSinglePackageMeta(nextFw);
      expect(viaGlobals.latestVersion).toBe('15.2.0');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('fetches pypi, crates, packagist, go, nuget, github and fallback metadata', async () => {
    const fastapi = getFrameworkById('fastapi')!;
    const axum = getFrameworkById('rust-axum')!;
    const laravel = getFrameworkById('laravel')!;
    const gin = getFrameworkById('go-gin')!;
    const dotnet = getFrameworkById('dotnet-webapi')!;
    const flutter = getFrameworkById('flutter')!;

    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes('pypi.org')) {
        return jsonResponse({ info: { version: '0.115.0', summary: 'FastAPI', home_page: '' } });
      }
      if (url.includes('crates.io')) {
        return jsonResponse({
          crate: { max_stable_version: '0.8.1', recent_downloads: 900000, description: 'Axum', homepage: 'https://tokio.rs' }
        });
      }
      if (url.includes('packagist.org')) {
        return jsonResponse({
          packages: {
            'laravel/framework': [
              { version: 'dev-master' },
              { version: 'v12.0.0', description: 'Laravel', homepage: 'https://laravel.com' }
            ]
          }
        });
      }
      if (url.includes('proxy.golang.org')) {
        return jsonResponse({ Version: 'v1.10.0', Time: '2026-01-01T00:00:00Z' });
      }
      if (url.includes('api.nuget.org')) {
        return jsonResponse({ versions: ['9.0.0', '9.0.1-preview.1'] });
      }
      if (url.includes('api.github.com')) {
        return jsonResponse({ tag_name: 'v3.29.0' });
      }
      return jsonResponse({}, false, 404);
    }) as unknown as typeof fetch;

    const meta = await fetchLiveStackMeta(
      ['fastapi', 'rust-axum', 'laravel', 'go-gin', 'dotnet-webapi', 'flutter', 'unknown'],
      {
        fetchFn: fetchMock,
        token: 'ghp_test',
        now: () => 5000
      }
    );

    expect(meta.fastapi.latestVersion).toBe('0.115.0');
    expect(meta.fastapi.homepage).toBeNull();
    expect(meta['rust-axum'].latestVersion).toBe('0.8.1');
    expect(meta['rust-axum'].monthlyDownloads).toBe(900000);
    expect(meta.laravel.latestVersion).toBe('12.0.0');
    expect(meta['go-gin'].latestVersion).toBe('1.10.0');
    expect(meta['dotnet-webapi'].latestVersion).toBe('9.0.0');
    expect(meta.flutter.latestVersion).toBe('3.29.0');
    expect(meta.unknown).toBeUndefined();

    // NuGet prerelease-only fallback & Go/NuGet empty fallback
    const fetchNugetPreview = vi.fn(async () =>
      jsonResponse({ versions: ['10.0.0-rc.1'] })
    ) as unknown as typeof fetch;
    const nugetPreview = await fetchSinglePackageMeta(dotnet, {
      fetchFn: fetchNugetPreview,
      forceRefresh: true,
      now: () => 5500
    });
    expect(nugetPreview.latestVersion).toBe('10.0.0-rc.1');

    // Test crates newest_version without recent_downloads, packagist empty packages, and error fallback
    const fetchEdge = vi.fn(async (url: string) => {
      if (url.includes('registry.npmjs.org')) {
        return jsonResponse({});
      }
      if (url.includes('pypi.org')) {
        return jsonResponse({ info: {} });
      }
      if (url.includes('crates.io')) {
        return jsonResponse({ crate: {} });
      }
      if (url.includes('packagist.org')) {
        return jsonResponse({});
      }
      if (url.includes('proxy.golang.org') || url.includes('api.nuget.org')) {
        return jsonResponse({});
      }
      throw new Error('network down');
    }) as unknown as typeof fetch;

    const nextFw = getFrameworkById('nextjs')!;
    const edgeMeta = await fetchLiveStackMeta(
      [nextFw.id, fastapi.id, axum.id, laravel.id, gin.id, dotnet.id, flutter.id],
      {
        fetchFn: fetchEdge,
        forceRefresh: true,
        now: () => 6000
      }
    );
    expect(edgeMeta.nextjs.source).toBe('fallback');
    expect(edgeMeta.fastapi.source).toBe('fallback');
    expect(edgeMeta['rust-axum'].source).toBe('fallback');
    expect(edgeMeta.laravel.source).toBe('fallback');
    expect(edgeMeta['go-gin'].source).toBe('fallback');
    expect(edgeMeta['dotnet-webapi'].source).toBe('fallback');
    expect(edgeMeta.flutter.source).toBe('fallback');

    const fetchPypiNoSummary = vi.fn(async () =>
      jsonResponse({ info: { version: '0.116.0', home_page: 'https://fastapi.tiangolo.com' } })
    ) as unknown as typeof fetch;
    const pypiMeta = await fetchSinglePackageMeta(fastapi, {
      fetchFn: fetchPypiNoSummary,
      forceRefresh: true,
      now: () => 6200
    });
    expect(pypiMeta.description).toBeNull();
    expect(pypiMeta.homepage).toBe('https://fastapi.tiangolo.com');

    const fetchCratesNewest = vi.fn(async () =>
      jsonResponse({ crate: { newest_version: '0.9.0-alpha' } })
    ) as unknown as typeof fetch;
    const cratesNewest = await fetchSinglePackageMeta(axum, {
      fetchFn: fetchCratesNewest,
      forceRefresh: true,
      now: () => 6500
    });
    expect(cratesNewest.latestVersion).toBe('0.9.0-alpha');
    expect(cratesNewest.monthlyDownloads).toBeNull();

    const fetchPackagistDev = vi.fn(async () =>
      jsonResponse({ packages: { 'laravel/framework': [{ version: 'dev-main' }] } })
    ) as unknown as typeof fetch;
    const devMeta = await fetchSinglePackageMeta(laravel, {
      fetchFn: fetchPackagistDev,
      forceRefresh: true,
      now: () => 7000
    });
    expect(devMeta.latestVersion).toBe('dev-main');
  });

  it('lists user GitHub templates with sorting, filtering, caching and token auth', async () => {
    await expect(listUserGitHubTemplates('   ')).rejects.toThrow(/Informe um usuário/);

    const repos = [
      {
        id: 8,
        name: 'official-starter-0',
        full_name: 'KaneeSell/official-starter-0',
        html_url: 'https://github.com/KaneeSell/official-starter-0',
        clone_url: 'https://github.com/KaneeSell/official-starter-0.git',
        updated_at: '2026-04-01T00:00:00Z',
        is_template: true
      },
      {
        id: 1,
        name: 'Nexus',
        full_name: 'KaneeSell/Nexus',
        html_url: 'https://github.com/KaneeSell/Nexus',
        clone_url: 'https://github.com/KaneeSell/Nexus.git',
        updated_at: '2026-11-24T00:00:00Z',
        is_template: false
      },
      {
        id: 5,
        name: 'OtherRepo',
        full_name: '',
        html_url: 'https://github.com/KaneeSell/OtherRepo',
        clone_url: 'https://github.com/KaneeSell/OtherRepo.git',
        is_template: false
      },
      {
        id: 2,
        name: 'template-next-prisma-auth-mui',
        full_name: 'KaneeSell/template-next-prisma-auth-mui',
        description: 'Template: Next, Prisma, Authjs e MUI.',
        topics: ['nextjs', 'prisma'],
        html_url: 'https://github.com/KaneeSell/template-next-prisma-auth-mui',
        clone_url: 'https://github.com/KaneeSell/template-next-prisma-auth-mui.git',
        updated_at: '2026-01-11T00:00:00Z',
        is_template: false
      },
      {
        id: 4,
        name: 'starter-api',
        full_name: 'KaneeSell/starter-api',
        html_url: 'https://github.com/KaneeSell/starter-api',
        clone_url: 'https://github.com/KaneeSell/starter-api.git',
        updated_at: '2026-02-11T00:00:00Z',
        is_template: false
      },
      {
        id: 7,
        name: 'normal-repo-later',
        full_name: 'KaneeSell/normal-repo-later',
        html_url: 'https://github.com/KaneeSell/normal-repo-later',
        clone_url: 'https://github.com/KaneeSell/normal-repo-later.git',
        updated_at: '2026-12-01T00:00:00Z',
        is_template: false
      },
      {
        id: 3,
        name: 'official-starter',
        full_name: 'KaneeSell/official-starter',
        html_url: 'https://github.com/KaneeSell/official-starter',
        clone_url: 'https://github.com/KaneeSell/official-starter.git',
        updated_at: '2026-05-01T00:00:00Z',
        is_template: true,
        private: true
      },
      {
        id: 6,
        name: 'official-starter-2',
        full_name: 'KaneeSell/official-starter-2',
        html_url: 'https://github.com/KaneeSell/official-starter-2',
        clone_url: 'https://github.com/KaneeSell/official-starter-2.git',
        updated_at: '2026-06-01T00:00:00Z',
        is_template: true
      }
    ];

    const fetchMock = vi.fn(async () => jsonResponse(repos)) as unknown as typeof fetch;

    const detectedOnly = await listUserGitHubTemplates('KaneeSell', {
      fetchFn: fetchMock,
      now: () => 1000
    });
    expect(detectedOnly.map((r) => r.name)).toEqual([
      'official-starter-2',
      'official-starter',
      'official-starter-0',
      'starter-api',
      'template-next-prisma-auth-mui'
    ]);

    // Cache hit with includeAllRepos
    const allCached = await listUserGitHubTemplates('KaneeSell', {
      fetchFn: fetchMock,
      includeAllRepos: true,
      now: () => 2000
    });
    expect(allCached).toHaveLength(8);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Token-only /user/repos endpoint + HTTP error handling
    const fetchErr = vi.fn(async () => jsonResponse({}, false, 403)) as unknown as typeof fetch;
    await expect(
      listUserGitHubTemplates('', { fetchFn: fetchErr, token: 'ghp_123', forceRefresh: true })
    ).rejects.toThrow(/HTTP 403/);
  });

  it('searches public GitHub templates and handles empty/error/cache states', async () => {
    expect(await searchPublicGitHubTemplates('   ')).toEqual([]);

    const fetchMock = vi.fn(async () =>
      jsonResponse({
        items: [
          {
            id: 99,
            name: 't3-app',
            full_name: 't3-oss/create-t3-app',
            owner: { login: 't3-oss' },
            html_url: 'https://github.com/t3-oss/create-t3-app',
            clone_url: 'https://github.com/t3-oss/create-t3-app.git',
            stargazers_count: 25000,
            is_template: true
          }
        ]
      })
    ) as unknown as typeof fetch;

    const first = await searchPublicGitHubTemplates('nextjs prisma', {
      fetchFn: fetchMock,
      now: () => 1000
    });
    expect(first).toHaveLength(1);
    expect(first[0].stars).toBe(25000);

    const second = await searchPublicGitHubTemplates('nextjs prisma', {
      fetchFn: fetchMock,
      now: () => 2000
    });
    expect(second).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const fetchMockNoItems = vi.fn(async () => jsonResponse({})) as unknown as typeof fetch;
    const emptyItems = await searchPublicGitHubTemplates('nextjs template', {
      fetchFn: fetchMockNoItems,
      forceRefresh: true
    });
    expect(emptyItems).toEqual([]);

    const fetchErr = vi.fn(async () => jsonResponse({}, false, 422)) as unknown as typeof fetch;
    await expect(
      searchPublicGitHubTemplates('rust axum', { fetchFn: fetchErr, forceRefresh: true })
    ).rejects.toThrow(/HTTP 422/);
  });

  it('fetches package versions across all providers with caching and fallbacks', async () => {
    expect(await fetchPackageVersions('unknown-fw')).toEqual([]);

    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes('registry.npmjs.org')) {
        return jsonResponse({
          'dist-tags': { latest: '15.2.0', lts: '15.2.0', next: '15.3.0-canary.1' },
          versions: { '15.1.0': {}, '15.2.0': {}, '15.3.0-canary.1': {} }
        });
      }
      if (url.includes('pypi.org')) {
        return jsonResponse({
          info: { version: '0.115.0' },
          releases: { '0.114.0': [], '0.115.0': [], '0.116.0a1': [] }
        });
      }
      if (url.includes('crates.io')) {
        return jsonResponse({
          versions: [
            { num: '0.8.2', yanked: true },
            { num: '0.8.1', yanked: false, created_at: '2026-01-01T00:00:00Z' },
            { num: '0.8.0', yanked: false }
          ]
        });
      }
      if (url.includes('packagist.org')) {
        return jsonResponse({
          packages: {
            'laravel/framework': [
              { version: 'dev-master' },
              { version: 'v12.0.0', time: '2026-02-01T00:00:00Z' },
              { version: '11.9.0' }
            ]
          }
        });
      }
      if (url.includes('proxy.golang.org')) {
        return textResponse('v1.9.1\nv1.10.0-rc1\nv1.10.0\n');
      }
      if (url.includes('api.nuget.org')) {
        return jsonResponse({ versions: ['8.0.0', '9.0.0-rc.1', '9.0.0'] });
      }
      if (url.includes('api.github.com')) {
        return jsonResponse([
          { tag_name: 'v3.30.0-beta', prerelease: true },
          { tag_name: 'v3.29.0', prerelease: false, published_at: '2026-02-10T00:00:00Z' },
          { tag_name: 'v3.28.0', prerelease: false }
        ]);
      }
      return jsonResponse({}, false, 404);
    }) as unknown as typeof fetch;

    const npmVers = await fetchPackageVersions('nextjs', { fetchFn: fetchMock, now: () => 1000 });
    expect(npmVers.map((v) => v.version)).toEqual(['15.2.0', '15.1.0']);
    expect(npmVers[0].tag).toBe('latest');

    // Cache hit
    const npmCached = await fetchPackageVersions('nextjs', { fetchFn: fetchMock, now: () => 1500 });
    expect(npmCached).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const pypiVers = await fetchPackageVersions('fastapi', { fetchFn: fetchMock, now: () => 1000 });
    expect(pypiVers[0]).toMatchObject({ version: '0.115.0', tag: 'latest' });

    const cratesVers = await fetchPackageVersions('rust-axum', { fetchFn: fetchMock, now: () => 1000 });
    expect(cratesVers).toHaveLength(2);
    expect(cratesVers[0]).toMatchObject({ version: '0.8.1', tag: 'latest' });

    const packVers = await fetchPackageVersions('laravel', { fetchFn: fetchMock, now: () => 1000 });
    expect(packVers[0]).toMatchObject({ version: '12.0.0', tag: 'latest' });

    const goVers = await fetchPackageVersions('go-gin', { fetchFn: fetchMock, now: () => 1000 });
    expect(goVers[0]).toMatchObject({ version: '1.10.0', tag: 'latest' });

    const nugetVers = await fetchPackageVersions('dotnet-webapi', { fetchFn: fetchMock, now: () => 1000 });
    expect(nugetVers[0]).toMatchObject({ version: '9.0.0', tag: 'latest' });

    const ghVers = await fetchPackageVersions('flutter', { fetchFn: fetchMock, now: () => 1000 });
    expect(ghVers[0]).toMatchObject({ version: '3.29.0', tag: 'latest' });

    // Edge cases: npm prerelease-only, pypi prerelease-only, empty/error providers
    const fetchEdge = vi.fn(async (url: string) => {
      if (url.includes('registry.npmjs.org')) {
        return jsonResponse({ versions: { '1.0.0-alpha': {} } });
      }
      if (url.includes('pypi.org')) {
        return jsonResponse({ releases: { '1.0.0a1': [] } });
      }
      if (url.includes('proxy.golang.org')) {
        return textResponse('', false, 500);
      }
      if (url.includes('api.github.com')) {
        return jsonResponse({}, false, 500);
      }
      return jsonResponse({});
    }) as unknown as typeof fetch;

    const npmPre = await fetchPackageVersions('nextjs', {
      fetchFn: fetchEdge,
      forceRefresh: true
    });
    expect(npmPre[0].version).toBe('1.0.0-alpha');
    const pypiPre = await fetchPackageVersions('fastapi', {
      fetchFn: fetchEdge,
      forceRefresh: true
    });
    expect(pypiPre[0].version).toBe('1.0.0a1');
    expect(
      await fetchPackageVersions('go-gin', { fetchFn: fetchEdge, forceRefresh: true })
    ).toEqual([]);
    expect(
      await fetchPackageVersions('flutter', { fetchFn: fetchEdge, forceRefresh: true })
    ).toEqual([]);
    expect(
      await fetchPackageVersions('dotnet-webapi', { fetchFn: fetchEdge, forceRefresh: true })
    ).toEqual([]);
    expect(
      await fetchPackageVersions('rust-axum', { fetchFn: fetchEdge, forceRefresh: true })
    ).toEqual([]);
    expect(
      await fetchPackageVersions('laravel', { fetchFn: fetchEdge, forceRefresh: true })
    ).toEqual([]);

    const fetchThrow = vi.fn(async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    expect(
      await fetchPackageVersions('nextjs', { fetchFn: fetchThrow, forceRefresh: true })
    ).toEqual([]);
    expect(
      await fetchPackageVersions('fastapi', { fetchFn: fetchThrow, forceRefresh: true })
    ).toEqual([]);
    expect(
      await fetchPackageVersions('go-gin', { fetchFn: fetchThrow, forceRefresh: true })
    ).toEqual([]);

    // Global fetch fallback for fetchPackageVersions
    clearRegistryCache();
    vi.stubGlobal('fetch', fetchMock);
    try {
      const globalVers = await fetchPackageVersions('nextjs');
      expect(globalVers).toHaveLength(2);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('fetches live addon versions, runtime releases, gitignore templates and npm starters', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes('registry.npmjs.org/-/v1/search')) {
        return jsonResponse({
          objects: [
            {
              package: {
                name: 'create-t3-app',
                version: '7.38.0',
                description: 'Fullstack starter',
                keywords: ['nextjs', 'prisma'],
                date: '2026-11-01T00:00:00Z',
                links: {
                  npm: 'https://www.npmjs.com/package/create-t3-app',
                  repository: 'git+https://github.com/t3-oss/create-t3-app.git'
                }
              },
              score: { detail: { popularity: 0.91 } }
            },
            {
              package: {
                name: 'custom-starter',
                version: '1.0.0',
                links: { repository: 'https://gitlab.com/org/custom' }
              }
            },
            {
              package: {
                name: 'no-repo-starter',
                version: '1.0.0',
                links: {}
              }
            },
            {
              package: undefined
            }
          ]
        });
      }
      if (url.includes('registry.npmjs.org')) {
        return jsonResponse({ version: '6.2.0' });
      }
      if (url.includes('pypi.org')) {
        return jsonResponse({ info: { version: '2.0.38' } });
      }
      if (url.includes('crates.io')) {
        return jsonResponse({ crate: { max_stable_version: '0.8.3' } });
      }
      if (url.includes('proxy.golang.org')) {
        return jsonResponse({ Version: 'v1.25.12' });
      }
      if (url.includes('api.nuget.org')) {
        return jsonResponse({ versions: ['9.0.2'] });
      }
      if (url.includes('endoflife.date/api/nodejs.json')) {
        return jsonResponse([
          { cycle: '23', latest: '23.6.0', lts: false },
          { cycle: '22', latest: '22.14.0', lts: '2024-10-29' }
        ]);
      }
      if (url.includes('endoflife.date/api/python.json')) {
        return jsonResponse([{ cycle: '3.13', latest: '3.13.2', lts: false }]);
      }
      if (url.includes('endoflife.date/api/dart.json')) {
        return jsonResponse([{ lts: true }]);
      }
      if (url.includes('endoflife.date/api/')) {
        return jsonResponse([{ cycle: '1', lts: true }]);
      }
      if (url.includes('toptal.com/developers/gitignore/api')) {
        return textResponse('node_modules/\ndist/\n');
      }
      return jsonResponse({});
    }) as unknown as typeof fetch;

    const addons = await fetchLiveAddonVersions({ fetchFn: fetchMock, now: () => 1000 });
    expect(addons.prisma).toBe('6.2.0');
    expect(addons.gorm).toBe('1.25.12');
    const addonsCached = await fetchLiveAddonVersions({ fetchFn: fetchMock, now: () => 1500 });
    expect(addonsCached.prisma).toBe('6.2.0');

    const runtimes = await fetchRuntimeReleases({ fetchFn: fetchMock, now: () => 1000 });
    expect(runtimes.typescript).toMatchObject({
      latestVersion: '23.6.0',
      ltsVersion: '22.14.0',
      source: 'live'
    });
    expect(runtimes.python).toMatchObject({
      latestVersion: '3.13.2',
      ltsVersion: null,
      source: 'live'
    });
    expect(runtimes.go).toMatchObject({
      latestVersion: '1',
      ltsVersion: '1',
      source: 'live'
    });
    const runtimesCached = await fetchRuntimeReleases({ fetchFn: fetchMock, now: () => 1500 });
    expect(runtimesCached.typescript.latestVersion).toBe('23.6.0');

    const stack = {
      platform: 'web' as const,
      language: 'typescript' as const,
      frameworkId: 'nextjs',
      database: 'none' as const,
      orm: 'none' as const,
      styling: 'none' as const,
      auth: 'none' as const,
      packageManager: 'npm' as const,
      versionMode: 'latest' as const
    };
    const gitignore = await fetchGitignoreTemplate(stack, { fetchFn: fetchMock, now: () => 1000 });
    expect(gitignore).toContain('node_modules/');
    expect(gitignore).toContain('.env');
    const gitignoreCached = await fetchGitignoreTemplate(stack, {
      fetchFn: fetchMock,
      now: () => 1500
    });
    expect(gitignoreCached).toBe(gitignore);

    // Empty & error gitignore
    expect(await fetchGitignoreTemplate({ ...stack, language: 'unknown' as never })).toBeNull();
    const fetchErrText = vi.fn(async () => textResponse('', false, 500)) as unknown as typeof fetch;
    expect(
      await fetchGitignoreTemplate(stack, { fetchFn: fetchErrText, forceRefresh: true })
    ).toBeNull();
    const fetchEmptyText = vi.fn(async () => textResponse('   ', true, 200)) as unknown as typeof fetch;
    expect(
      await fetchGitignoreTemplate(stack, { fetchFn: fetchEmptyText, forceRefresh: true })
    ).toBeNull();
    const fetchThrow = vi.fn(async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    expect(
      await fetchGitignoreTemplate(stack, { fetchFn: fetchThrow, forceRefresh: true })
    ).toBeNull();
    expect(await fetchLiveAddonVersions({ fetchFn: fetchThrow, forceRefresh: true })).toEqual({});
    const fallbackRuntimes = await fetchRuntimeReleases({ fetchFn: fetchThrow, forceRefresh: true });
    expect(fallbackRuntimes.typescript.source).toBe('fallback');

    // Global fetch fallback for fetchRuntimeReleases
    clearRegistryCache();
    vi.stubGlobal('fetch', fetchMock);
    try {
      const globalRuntimes = await fetchRuntimeReleases();
      expect(globalRuntimes.dart.latestVersion).toBeTruthy();
      expect(globalRuntimes.dart.ltsVersion).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }

    // npm starters
    expect(await searchNpmStarters('   ')).toEqual([]);
    const starters = await searchNpmStarters('nextjs', { fetchFn: fetchMock, now: () => 1000 });
    expect(starters).toHaveLength(3);
    expect(starters[0].cloneUrl).toBe('https://github.com/t3-oss/create-t3-app.git');
    expect(starters[1].cloneUrl).toBeNull();
    const startersCached = await searchNpmStarters('nextjs', { fetchFn: fetchMock, now: () => 1500 });
    expect(startersCached).toHaveLength(3);

    const startersEmpty = await searchNpmStarters('already template', {
      fetchFn: fetchThrow,
      forceRefresh: true
    });
    expect(startersEmpty).toEqual([]);
  });

  it('paginates user GitHub repos (page 2) and falls back to npm starters on GitHub rate limit', async () => {
    const page1 = Array.from({ length: 100 }, (_, i) => ({
      id: i + 1,
      name: `template-${i + 1}`,
      full_name: `u/template-${i + 1}`,
      html_url: `https://github.com/u/template-${i + 1}`,
      clone_url: `https://github.com/u/template-${i + 1}.git`,
      updated_at: '2026-10-01T00:00:00Z',
      is_template: true
    }));
    const page2 = [
      {
        id: 101,
        name: 'template-101',
        full_name: 'u/template-101',
        html_url: 'https://github.com/u/template-101',
        clone_url: 'https://github.com/u/template-101.git',
        updated_at: '2026-11-01T00:00:00Z',
        is_template: true
      }
    ];

    const fetchPages = vi.fn(async (url: string) => {
      if (url.includes('&page=1')) return jsonResponse(page1);
      return jsonResponse(page2);
    }) as unknown as typeof fetch;

    const all = await listUserGitHubTemplates('u', { fetchFn: fetchPages, forceRefresh: true });
    expect(all).toHaveLength(101);

    const fetchEmptyPage2 = vi.fn(async (url: string) => {
      if (url.includes('&page=1')) return jsonResponse(page1);
      return jsonResponse([]);
    }) as unknown as typeof fetch;
    const onlyPage1 = await listUserGitHubTemplates('u2', {
      fetchFn: fetchEmptyPage2,
      forceRefresh: true
    });
    expect(onlyPage1).toHaveLength(100);

    // Rate limit fallback to npm starters
    const fetchRateLimit = vi.fn(async (url: string) => {
      if (url.includes('api.github.com')) return jsonResponse({}, false, 403);
      return jsonResponse({
        objects: [
          {
            package: {
              name: 'create-next-app',
              version: '15.2.0',
              description: 'Next.js starter',
              keywords: ['nextjs'],
              date: '2026-12-01T00:00:00Z',
              links: { repository: 'https://github.com/vercel/next.js' }
            },
            score: { detail: { popularity: 0.99 } }
          }
        ]
      });
    }) as unknown as typeof fetch;

    const fallback = await searchPublicGitHubTemplates('nextjs', {
      fetchFn: fetchRateLimit,
      sort: 'updated',
      language: 'TypeScript',
      forceRefresh: true
    });
    expect(fallback).toHaveLength(1);
    expect(fallback[0].fullName).toBe('vercel/next.js');

    const fetchRateLimitNoResults = vi.fn(async (url: string) => {
      if (url.includes('api.github.com')) return jsonResponse({}, false, 429);
      return jsonResponse({ objects: [] });
    }) as unknown as typeof fetch;
    await expect(
      searchPublicGitHubTemplates('empty-query-xyz', {
        fetchFn: fetchRateLimitNoResults,
        forceRefresh: true
      })
    ).rejects.toThrow(/HTTP 429/);
  });
});
