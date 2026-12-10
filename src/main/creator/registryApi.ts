import { buildGitignoreApiKeys } from '../../shared/creatorListUtils';
import {
  ADDON_REGISTRY_SOURCES,
  getFrameworkById,
  LANGUAGE_RUNTIME_PRODUCTS
} from '../../shared/projectCatalog';
import type {
  FrameworkCatalogItem,
  GitHubTemplateDTO,
  LivePackageMeta,
  NpmStarterPackageDTO,
  PackageVersionOption,
  ProjectLanguage,
  RegistryProvider,
  RuntimeReleaseInfo,
  StackSelectionInput
} from '../../shared/types';

const CACHE_TTL_MS = 15 * 60 * 1000;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const packageCache = new Map<string, CacheEntry<LivePackageMeta>>();
const versionsCache = new Map<string, CacheEntry<PackageVersionOption[]>>();
const addonVersionsCache = new Map<string, CacheEntry<Record<string, string>>>();
const runtimeReleasesCache = new Map<string, CacheEntry<Record<ProjectLanguage, RuntimeReleaseInfo>>>();
const gitignoreCache = new Map<string, CacheEntry<string | null>>();
const userTemplatesCache = new Map<string, CacheEntry<GitHubTemplateDTO[]>>();
const publicSearchCache = new Map<string, CacheEntry<GitHubTemplateDTO[]>>();
const npmStartersCache = new Map<string, CacheEntry<NpmStarterPackageDTO[]>>();

export function clearRegistryCache(): void {
  packageCache.clear();
  versionsCache.clear();
  addonVersionsCache.clear();
  runtimeReleasesCache.clear();
  gitignoreCache.clear();
  userTemplatesCache.clear();
  publicSearchCache.clear();
  npmStartersCache.clear();
}

export interface ApiCallDeps {
  fetchFn?: typeof fetch;
  token?: string | null;
  forceRefresh?: boolean;
  now?: () => number;
}

interface RawGitHubRepo {
  id: number;
  name: string;
  full_name: string;
  owner?: { login?: string };
  description?: string | null;
  html_url: string;
  clone_url: string;
  default_branch?: string;
  language?: string | null;
  stargazers_count?: number;
  topics?: string[];
  updated_at?: string;
  is_template?: boolean;
  private?: boolean;
}

const TEMPLATE_KEYWORD_RE = /\b(template|starter|boilerplate|scaffold)\b/i;
const TEMPLATE_PREFIX_SUFFIX_RE = /(^template-|[-_]template$|^starter-|[-_]starter$)/i;

export function isDetectedTemplateRepo(repo: {
  name: string;
  description?: string | null;
  topics?: string[];
  is_template?: boolean;
}): boolean {
  if (repo.is_template) return true;
  if (TEMPLATE_KEYWORD_RE.test(repo.name) || TEMPLATE_PREFIX_SUFFIX_RE.test(repo.name)) {
    return true;
  }
  if (repo.description && TEMPLATE_KEYWORD_RE.test(repo.description)) {
    return true;
  }
  if (repo.topics && repo.topics.some((t) => TEMPLATE_KEYWORD_RE.test(t))) {
    return true;
  }
  return false;
}

function mapGitHubRepo(repo: RawGitHubRepo): GitHubTemplateDTO {
  const topics = Array.isArray(repo.topics) ? repo.topics : [];
  return {
    id: repo.id,
    name: repo.name,
    fullName: repo.full_name,
    owner: repo.owner?.login ?? repo.full_name.split('/')[0],
    description: repo.description ?? null,
    htmlUrl: repo.html_url,
    cloneUrl: repo.clone_url,
    defaultBranch: repo.default_branch ?? 'main',
    language: repo.language ?? null,
    stars: repo.stargazers_count ?? 0,
    topics,
    updatedAt: repo.updated_at ?? '',
    isTemplate: Boolean(repo.is_template),
    isDetectedTemplate: isDetectedTemplateRepo({
      name: repo.name,
      description: repo.description,
      topics,
      is_template: repo.is_template
    }),
    isPrivate: Boolean(repo.private)
  };
}

function buildGitHubHeaders(token?: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'Nexus-Project-Creator'
  };
  const trimmed = token?.trim();
  if (trimmed) {
    headers.Authorization = `Bearer ${trimmed}`;
  }
  return headers;
}

function makeFallbackMeta(item: FrameworkCatalogItem, nowMs: number): LivePackageMeta {
  return {
    frameworkId: item.id,
    packageName: item.registrySource.packageName,
    provider: item.registrySource.provider,
    latestVersion: null,
    monthlyDownloads: null,
    description: null,
    homepage: null,
    source: 'fallback',
    fetchedAt: new Date(nowMs).toISOString()
  };
}

async function safeFetchJson<T>(
  fetchFn: typeof fetch,
  url: string,
  headers?: Record<string, string>
): Promise<T | null> {
  try {
    const res = await fetchFn(url, {
      headers: {
        'User-Agent': 'Nexus-Project-Creator',
        ...headers
      },
      signal: AbortSignal.timeout(7000)
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchSinglePackageMeta(
  item: FrameworkCatalogItem,
  deps: ApiCallDeps = {}
): Promise<LivePackageMeta> {
  const fetchFn = deps.fetchFn ?? fetch;
  const now = deps.now ?? Date.now;
  const nowMs = now();
  const cacheKey = `${item.id}:${item.registrySource.provider}:${item.registrySource.packageName}`;

  if (!deps.forceRefresh) {
    const cached = packageCache.get(cacheKey);
    if (cached && cached.expiresAt > nowMs) {
      return cached.value;
    }
  }

  const pkg = item.registrySource.packageName;
  const provider = item.registrySource.provider;
  let result: LivePackageMeta | null = null;

  if (provider === 'npm') {
    const [latestData, downloadsData] = await Promise.all([
      safeFetchJson<{ version?: string; description?: string; homepage?: string }>(
        fetchFn,
        `https://registry.npmjs.org/${encodeURIComponent(pkg)}/latest`
      ),
      safeFetchJson<{ downloads?: number }>(
        fetchFn,
        `https://api.npmjs.org/downloads/point/last-month/${encodeURIComponent(pkg)}`
      )
    ]);

    if (latestData?.version) {
      result = {
        frameworkId: item.id,
        packageName: pkg,
        provider,
        latestVersion: latestData.version,
        monthlyDownloads:
          typeof downloadsData?.downloads === 'number' ? downloadsData.downloads : null,
        description: latestData.description ?? null,
        homepage: latestData.homepage ?? null,
        source: 'live',
        fetchedAt: new Date(nowMs).toISOString()
      };
    }
  } else if (provider === 'pypi') {
    const data = await safeFetchJson<{
      info?: { version?: string; summary?: string; home_page?: string };
    }>(fetchFn, `https://pypi.org/pypi/${encodeURIComponent(pkg)}/json`);
    if (data?.info?.version) {
      result = {
        frameworkId: item.id,
        packageName: pkg,
        provider,
        latestVersion: data.info.version,
        monthlyDownloads: null,
        description: data.info.summary ?? null,
        homepage: data.info.home_page || null,
        source: 'live',
        fetchedAt: new Date(nowMs).toISOString()
      };
    }
  } else if (provider === 'crates') {
    const data = await safeFetchJson<{
      crate?: {
        max_stable_version?: string;
        newest_version?: string;
        recent_downloads?: number;
        description?: string;
        homepage?: string;
      };
    }>(fetchFn, `https://crates.io/api/v1/crates/${encodeURIComponent(pkg)}`);
    const ver = data?.crate?.max_stable_version || data?.crate?.newest_version;
    if (ver) {
      result = {
        frameworkId: item.id,
        packageName: pkg,
        provider,
        latestVersion: ver,
        monthlyDownloads:
          typeof data?.crate?.recent_downloads === 'number' ? data.crate.recent_downloads : null,
        description: data?.crate?.description ?? null,
        homepage: data?.crate?.homepage ?? null,
        source: 'live',
        fetchedAt: new Date(nowMs).toISOString()
      };
    }
  } else if (provider === 'packagist') {
    const data = await safeFetchJson<{
      packages?: Record<string, Array<{ version?: string; description?: string; homepage?: string }>>;
    }>(fetchFn, `https://repo.packagist.org/p2/${pkg}.json`);
    const versions = data?.packages?.[pkg] ?? [];
    const stable = versions.find((v) => v.version && !/dev|alpha|beta|rc/i.test(v.version));
    const chosen = stable ?? versions[0];
    if (chosen?.version) {
      result = {
        frameworkId: item.id,
        packageName: pkg,
        provider,
        latestVersion: chosen.version.replace(/^v/i, ''),
        monthlyDownloads: null,
        description: chosen.description ?? null,
        homepage: chosen.homepage ?? null,
        source: 'live',
        fetchedAt: new Date(nowMs).toISOString()
      };
    }
  } else if (provider === 'go') {
    const data = await safeFetchJson<{ Version?: string; Time?: string }>(
      fetchFn,
      `https://proxy.golang.org/${pkg}/@latest`
    );
    if (data?.Version) {
      result = {
        frameworkId: item.id,
        packageName: pkg,
        provider,
        latestVersion: data.Version.replace(/^v/i, ''),
        monthlyDownloads: null,
        description: null,
        homepage: `https://pkg.go.dev/${pkg}`,
        source: 'live',
        fetchedAt: new Date(nowMs).toISOString()
      };
    }
  } else if (provider === 'nuget') {
    const lowerId = pkg.toLowerCase();
    const data = await safeFetchJson<{ versions?: string[] }>(
      fetchFn,
      `https://api.nuget.org/v3-flatcontainer/${encodeURIComponent(lowerId)}/index.json`
    );
    const versions = data?.versions ?? [];
    const stable = versions.filter((v) => !/-/.test(v));
    const chosen = stable[stable.length - 1] ?? versions[versions.length - 1];
    if (chosen) {
      result = {
        frameworkId: item.id,
        packageName: pkg,
        provider,
        latestVersion: chosen,
        monthlyDownloads: null,
        description: null,
        homepage: `https://www.nuget.org/packages/${pkg}`,
        source: 'live',
        fetchedAt: new Date(nowMs).toISOString()
      };
    }
  } else {
    const data = await safeFetchJson<{
      tag_name?: string;
      html_url?: string;
      name?: string;
    }>(
      fetchFn,
      `https://api.github.com/repos/${pkg}/releases/latest`,
      buildGitHubHeaders(deps.token)
    );
    if (data?.tag_name) {
      result = {
        frameworkId: item.id,
        packageName: pkg,
        provider,
        latestVersion: data.tag_name.replace(/^v/i, ''),
        monthlyDownloads: null,
        description: data.name ?? null,
        homepage: data.html_url ?? null,
        source: 'live',
        fetchedAt: new Date(nowMs).toISOString()
      };
    }
  }

  const finalMeta = result ?? makeFallbackMeta(item, nowMs);
  packageCache.set(cacheKey, { value: finalMeta, expiresAt: nowMs + CACHE_TTL_MS });
  return finalMeta;
}

export async function fetchLiveStackMeta(
  frameworkIds: string[],
  deps: ApiCallDeps = {}
): Promise<Record<string, LivePackageMeta>> {
  const items = frameworkIds
    .map((id) => getFrameworkById(id))
    .filter((item): item is FrameworkCatalogItem => Boolean(item));

  const entries = await Promise.all(
    items.map(async (item) => [item.id, await fetchSinglePackageMeta(item, deps)] as const)
  );
  return Object.fromEntries(entries);
}

async function fetchSingleVersionList(
  provider: RegistryProvider,
  pkg: string,
  deps: ApiCallDeps
): Promise<PackageVersionOption[]> {
  const fetchFn = deps.fetchFn ?? fetch;

  if (provider === 'npm') {
    const data = await safeFetchJson<{
      'dist-tags'?: Record<string, string>;
      versions?: Record<string, unknown>;
    }>(fetchFn, `https://registry.npmjs.org/${encodeURIComponent(pkg)}`, {
      Accept: 'application/vnd.npm.install-v1+json'
    });
    if (!data?.versions) return [];
    const tagByVersion = new Map<string, string>();
    for (const [tag, ver] of Object.entries(data['dist-tags'] ?? {})) {
      if (!tagByVersion.has(ver)) tagByVersion.set(ver, tag);
    }
    const allVersions = Object.keys(data.versions);
    const stable = allVersions.filter((v) => !v.includes('-'));
    const recent = (stable.length > 0 ? stable : allVersions).slice(-25).reverse();
    return recent.map((version) => ({
      version,
      tag: tagByVersion.get(version) ?? null
    }));
  }

  if (provider === 'pypi') {
    const data = await safeFetchJson<{
      info?: { version?: string };
      releases?: Record<string, Array<{ upload_time_iso_8601?: string }>>;
    }>(fetchFn, `https://pypi.org/pypi/${encodeURIComponent(pkg)}/json`);
    if (!data?.releases) return [];
    const latest = data.info?.version ?? null;
    const keys = Object.keys(data.releases).filter((v) => !/[a-zA-Z]/.test(v));
    const chosen = (keys.length > 0 ? keys : Object.keys(data.releases)).slice(-20).reverse();
    return chosen.map((version) => ({
      version,
      tag: version === latest ? 'latest' : null
    }));
  }

  if (provider === 'crates') {
    const data = await safeFetchJson<{
      versions?: Array<{ num?: string; yanked?: boolean; created_at?: string }>;
    }>(fetchFn, `https://crates.io/api/v1/crates/${encodeURIComponent(pkg)}/versions`);
    const list = (data?.versions ?? []).filter((v) => v.num && !v.yanked).slice(0, 20);
    return list.map((v, idx) => ({
      version: v.num!,
      tag: idx === 0 ? 'latest' : null,
      publishedAt: v.created_at ?? null
    }));
  }

  if (provider === 'packagist') {
    const data = await safeFetchJson<{
      packages?: Record<string, Array<{ version?: string; time?: string }>>;
    }>(fetchFn, `https://repo.packagist.org/p2/${pkg}.json`);
    const list = (data?.packages?.[pkg] ?? [])
      .filter((v) => v.version && !/dev|alpha|beta|rc/i.test(v.version))
      .slice(0, 20);
    return list.map((v, idx) => ({
      version: v.version!.replace(/^v/i, ''),
      tag: idx === 0 ? 'latest' : null,
      publishedAt: v.time ?? null
    }));
  }

  if (provider === 'go') {
    try {
      const res = await fetchFn(`https://proxy.golang.org/${pkg}/@v/list`, {
        headers: { 'User-Agent': 'Nexus-Project-Creator' },
        signal: AbortSignal.timeout(7000)
      });
      if (!res.ok) return [];
      const text = await res.text();
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && !l.includes('-'));
      return lines
        .slice(-20)
        .reverse()
        .map((v, idx) => ({
          version: v.replace(/^v/i, ''),
          tag: idx === 0 ? 'latest' : null
        }));
    } catch {
      return [];
    }
  }

  if (provider === 'nuget') {
    const data = await safeFetchJson<{ versions?: string[] }>(
      fetchFn,
      `https://api.nuget.org/v3-flatcontainer/${encodeURIComponent(pkg.toLowerCase())}/index.json`
    );
    const list = (data?.versions ?? []).filter((v) => !v.includes('-')).slice(-20).reverse();
    return list.map((version, idx) => ({
      version,
      tag: idx === 0 ? 'latest' : null
    }));
  }

  const releases = await safeFetchJson<
    Array<{ tag_name?: string; published_at?: string; prerelease?: boolean }>
  >(
    fetchFn,
    `https://api.github.com/repos/${pkg}/releases?per_page=20`,
    buildGitHubHeaders(deps.token)
  );
  return (releases ?? [])
    .filter((r) => r.tag_name && !r.prerelease)
    .map((r, idx) => ({
      version: r.tag_name!.replace(/^v/i, ''),
      tag: idx === 0 ? 'latest' : null,
      publishedAt: r.published_at ?? null
    }));
}

export async function fetchPackageVersions(
  frameworkId: string,
  deps: ApiCallDeps = {}
): Promise<PackageVersionOption[]> {
  const item = getFrameworkById(frameworkId);
  if (!item) return [];

  const now = deps.now ?? Date.now;
  const nowMs = now();
  const cacheKey = `versions:${item.id}`;

  if (!deps.forceRefresh) {
    const cached = versionsCache.get(cacheKey);
    if (cached && cached.expiresAt > nowMs) {
      return cached.value;
    }
  }

  const options = await fetchSingleVersionList(
    item.registrySource.provider,
    item.registrySource.packageName,
    deps
  );
  versionsCache.set(cacheKey, { value: options, expiresAt: nowMs + CACHE_TTL_MS });
  return options;
}

async function fetchAddonLatestVersion(
  provider: RegistryProvider,
  packageName: string,
  deps: ApiCallDeps
): Promise<string | null> {
  const meta = await fetchSinglePackageMeta(
    {
      id: `addon:${packageName}`,
      name: packageName,
      tagline: '',
      platforms: ['web'],
      languages: ['typescript'],
      category: 'addon',
      popularityScore: 0,
      registrySource: { provider, packageName },
      supportedDatabases: ['none'],
      supportedOrms: ['none'],
      supportedStyling: ['none'],
      supportedAuth: ['none'],
      supportedPackageManagers: ['npm'],
      githubSearchKeywords: []
    },
    deps
  );
  return meta.latestVersion;
}

export async function fetchLiveAddonVersions(
  deps: ApiCallDeps = {}
): Promise<Record<string, string>> {
  const now = deps.now ?? Date.now;
  const nowMs = now();
  const cacheKey = 'addons:all';

  if (!deps.forceRefresh) {
    const cached = addonVersionsCache.get(cacheKey);
    if (cached && cached.expiresAt > nowMs) {
      return cached.value;
    }
  }

  const entries = await Promise.all(
    Object.entries(ADDON_REGISTRY_SOURCES).map(async ([addonId, src]) => {
      const version = await fetchAddonLatestVersion(src.provider, src.packageName, deps);
      return [addonId, version] as const;
    })
  );

  const result: Record<string, string> = {};
  for (const [addonId, version] of entries) {
    if (version) result[addonId] = version;
  }
  addonVersionsCache.set(cacheKey, { value: result, expiresAt: nowMs + CACHE_TTL_MS });
  return result;
}

export async function fetchRuntimeReleases(
  deps: ApiCallDeps = {}
): Promise<Record<ProjectLanguage, RuntimeReleaseInfo>> {
  const fetchFn = deps.fetchFn ?? fetch;
  const now = deps.now ?? Date.now;
  const nowMs = now();
  const cacheKey = 'runtimes:all';

  if (!deps.forceRefresh) {
    const cached = runtimeReleasesCache.get(cacheKey);
    if (cached && cached.expiresAt > nowMs) {
      return cached.value;
    }
  }

  const uniqueProducts = new Map<string, string>();
  for (const meta of Object.values(LANGUAGE_RUNTIME_PRODUCTS)) {
    uniqueProducts.set(meta.product, meta.fallbackVersion);
  }

  const productData = new Map<
    string,
    { latestVersion: string; ltsVersion: string | null; source: 'live' | 'fallback' }
  >();

  await Promise.all(
    Array.from(uniqueProducts.entries()).map(async ([product, fallback]) => {
      const cycles = await safeFetchJson<
        Array<{ cycle?: string; latest?: string; lts?: boolean | string }>
      >(fetchFn, `https://endoflife.date/api/${encodeURIComponent(product)}.json`);

      if (Array.isArray(cycles) && cycles.length > 0) {
        const latestCycle = cycles[0];
        const ltsCycle = cycles.find((c) => Boolean(c.lts));
        productData.set(product, {
          latestVersion: latestCycle.latest || latestCycle.cycle || fallback,
          ltsVersion: ltsCycle ? ltsCycle.latest || ltsCycle.cycle || null : null,
          source: 'live'
        });
      } else {
        productData.set(product, {
          latestVersion: fallback,
          ltsVersion: null,
          source: 'fallback'
        });
      }
    })
  );

  const result = {} as Record<ProjectLanguage, RuntimeReleaseInfo>;
  for (const [lang, meta] of Object.entries(LANGUAGE_RUNTIME_PRODUCTS) as Array<
    [ProjectLanguage, (typeof LANGUAGE_RUNTIME_PRODUCTS)[ProjectLanguage]]
  >) {
    const info = productData.get(meta.product)!;
    result[lang] = {
      language: lang,
      product: meta.product,
      latestVersion: info.latestVersion,
      ltsVersion: info.ltsVersion,
      source: info.source
    };
  }

  runtimeReleasesCache.set(cacheKey, { value: result, expiresAt: nowMs + CACHE_TTL_MS });
  return result;
}

export async function fetchGitignoreTemplate(
  stack: StackSelectionInput,
  deps: ApiCallDeps = {}
): Promise<string | null> {
  const fetchFn = deps.fetchFn ?? fetch;
  const now = deps.now ?? Date.now;
  const nowMs = now();
  const keys = buildGitignoreApiKeys(stack);
  if (keys.length === 0) return null;

  const cacheKey = `gitignore:${keys.join(',')}`;
  if (!deps.forceRefresh) {
    const cached = gitignoreCache.get(cacheKey);
    if (cached && cached.expiresAt > nowMs) {
      return cached.value;
    }
  }

  try {
    const res = await fetchFn(
      `https://www.toptal.com/developers/gitignore/api/${encodeURIComponent(keys.join(','))}`,
      {
        headers: { 'User-Agent': 'Nexus-Project-Creator' },
        signal: AbortSignal.timeout(4000)
      }
    );
    if (!res.ok) {
      gitignoreCache.set(cacheKey, { value: null, expiresAt: nowMs + CACHE_TTL_MS });
      return null;
    }
    const text = await res.text();
    const trimmed = text.trim();
    if (!trimmed) {
      gitignoreCache.set(cacheKey, { value: null, expiresAt: nowMs + CACHE_TTL_MS });
      return null;
    }
    const extra = ['# Nexus local environment & SQLite', '.env', '.env.local', '*.db'].join('\n');
    const combined = `${trimmed}\n\n${extra}\n`;
    gitignoreCache.set(cacheKey, { value: combined, expiresAt: nowMs + CACHE_TTL_MS });
    return combined;
  } catch {
    return null;
  }
}

function normalizeNpmRepoUrl(rawUrl?: string | null): {
  repositoryUrl: string | null;
  cloneUrl: string | null;
  fullName: string | null;
} {
  if (!rawUrl) return { repositoryUrl: null, cloneUrl: null, fullName: null };
  const cleaned = rawUrl.replace(/^git\+/, '').replace(/\.git$/i, '');
  const match = cleaned.match(/github\.com\/([^/]+\/[^/#?]+)/i);
  if (!match) {
    return { repositoryUrl: cleaned, cloneUrl: null, fullName: null };
  }
  const fullName = match[1];
  return {
    repositoryUrl: `https://github.com/${fullName}`,
    cloneUrl: `https://github.com/${fullName}.git`,
    fullName
  };
}

export async function searchNpmStarters(
  query: string,
  deps: ApiCallDeps = {}
): Promise<NpmStarterPackageDTO[]> {
  const fetchFn = deps.fetchFn ?? fetch;
  const now = deps.now ?? Date.now;
  const nowMs = now();
  const cleanQuery = query.trim();
  if (!cleanQuery) return [];

  const searchText = /\b(starter|template|create|boilerplate)\b/i.test(cleanQuery)
    ? cleanQuery
    : `${cleanQuery} template starter`;
  const cacheKey = `npm-starters:${searchText.toLowerCase()}`;

  if (!deps.forceRefresh) {
    const cached = npmStartersCache.get(cacheKey);
    if (cached && cached.expiresAt > nowMs) {
      return cached.value;
    }
  }

  const data = await safeFetchJson<{
    objects?: Array<{
      package?: {
        name: string;
        version: string;
        description?: string;
        keywords?: string[];
        date?: string;
        links?: { npm?: string; repository?: string };
      };
      score?: { detail?: { popularity?: number } };
    }>;
  }>(
    fetchFn,
    `https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(searchText)}&size=24`
  );

  const mapped: NpmStarterPackageDTO[] = (data?.objects ?? [])
    .filter((obj) => Boolean(obj.package?.name))
    .map((obj) => {
      const pkg = obj.package!;
      const repoInfo = normalizeNpmRepoUrl(pkg.links?.repository);
      return {
        name: pkg.name,
        version: pkg.version,
        description: pkg.description ?? null,
        keywords: Array.isArray(pkg.keywords) ? pkg.keywords : [],
        updatedAt: pkg.date ?? '',
        npmUrl: pkg.links?.npm ?? `https://www.npmjs.com/package/${encodeURIComponent(pkg.name)}`,
        repositoryUrl: repoInfo.repositoryUrl,
        cloneUrl: repoInfo.cloneUrl,
        fullName: repoInfo.fullName,
        monthlyDownloadsScore: Math.round((obj.score?.detail?.popularity ?? 0) * 100)
      };
    });

  npmStartersCache.set(cacheKey, { value: mapped, expiresAt: nowMs + CACHE_TTL_MS });
  return mapped;
}

export async function listUserGitHubTemplates(
  username: string,
  options: ApiCallDeps & { includeAllRepos?: boolean } = {}
): Promise<GitHubTemplateDTO[]> {
  const fetchFn = options.fetchFn ?? fetch;
  const now = options.now ?? Date.now;
  const nowMs = now();
  const cleanUser = username.trim();
  const hasToken = Boolean(options.token?.trim());

  if (!cleanUser && !hasToken) {
    throw new Error('Informe um usuário do GitHub ou configure um token.');
  }

  const cacheKey = `user:${cleanUser.toLowerCase()}:${hasToken ? 'auth' : 'pub'}`;
  let allMapped: GitHubTemplateDTO[] | null = null;

  if (!options.forceRefresh) {
    const cached = userTemplatesCache.get(cacheKey);
    if (cached && cached.expiresAt > nowMs) {
      allMapped = cached.value;
    }
  }

  if (!allMapped) {
    const baseUrl =
      hasToken && !cleanUser
        ? 'https://api.github.com/user/repos?per_page=100&sort=updated&affiliation=owner'
        : `https://api.github.com/users/${encodeURIComponent(cleanUser)}/repos?per_page=100&sort=updated`;

    const headers = buildGitHubHeaders(options.token);
    const res1 = await fetchFn(`${baseUrl}&page=1`, {
      headers,
      signal: AbortSignal.timeout(9000)
    });

    if (!res1.ok) {
      throw new Error(`Falha ao consultar repositórios do GitHub (HTTP ${res1.status}).`);
    }

    const page1 = (await res1.json()) as RawGitHubRepo[];
    let rawRepos = page1;

    if (page1.length === 100) {
      const page2 = await safeFetchJson<RawGitHubRepo[]>(fetchFn, `${baseUrl}&page=2`, headers);
      if (Array.isArray(page2) && page2.length > 0) {
        rawRepos = [...page1, ...page2];
      }
    }

    allMapped = rawRepos.map(mapGitHubRepo).sort((a, b) => {
      if (a.isTemplate !== b.isTemplate) return a.isTemplate ? -1 : 1;
      if (a.isDetectedTemplate !== b.isDetectedTemplate) return a.isDetectedTemplate ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });

    userTemplatesCache.set(cacheKey, { value: allMapped, expiresAt: nowMs + CACHE_TTL_MS });
  }

  return options.includeAllRepos
    ? allMapped
    : allMapped.filter((repo) => repo.isDetectedTemplate);
}

export async function searchPublicGitHubTemplates(
  query: string,
  options: ApiCallDeps & { sort?: 'stars' | 'updated'; language?: string | null } = {}
): Promise<GitHubTemplateDTO[]> {
  const fetchFn = options.fetchFn ?? fetch;
  const now = options.now ?? Date.now;
  const nowMs = now();
  const cleanQuery = query.trim();

  if (!cleanQuery) {
    return [];
  }

  const sort = options.sort === 'updated' ? 'updated' : 'stars';
  const langFilter = options.language?.trim();
  const baseQuery = TEMPLATE_KEYWORD_RE.test(cleanQuery)
    ? cleanQuery
    : `${cleanQuery} (template OR starter OR boilerplate)`;
  const finalQuery = langFilter ? `${baseQuery} language:${langFilter}` : baseQuery;
  const cacheKey = `search:${sort}:${finalQuery.toLowerCase()}`;

  if (!options.forceRefresh) {
    const cached = publicSearchCache.get(cacheKey);
    if (cached && cached.expiresAt > nowMs) {
      return cached.value;
    }
  }

  const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(finalQuery)}&sort=${sort}&order=desc&per_page=30`;
  const res = await fetchFn(url, {
    headers: buildGitHubHeaders(options.token),
    signal: AbortSignal.timeout(9000)
  });

  if (res.status === 403 || res.status === 429) {
    const starters = await searchNpmStarters(cleanQuery, options);
    const fallbackRepos = starters
      .filter((s) => Boolean(s.cloneUrl && s.fullName))
      .map((s, idx): GitHubTemplateDTO => ({
        id: 9_000_000 + idx,
        name: s.name,
        fullName: s.fullName!,
        owner: s.fullName!.split('/')[0],
        description: s.description,
        htmlUrl: s.repositoryUrl!,
        cloneUrl: s.cloneUrl!,
        defaultBranch: 'main',
        language: 'TypeScript',
        stars: s.monthlyDownloadsScore,
        topics: s.keywords.slice(0, 5),
        updatedAt: s.updatedAt,
        isTemplate: false,
        isDetectedTemplate: true,
        isPrivate: false
      }));
    if (fallbackRepos.length > 0) {
      publicSearchCache.set(cacheKey, { value: fallbackRepos, expiresAt: nowMs + CACHE_TTL_MS });
      return fallbackRepos;
    }
    throw new Error(`Falha na busca de templates públicos no GitHub (HTTP ${res.status}).`);
  }

  if (!res.ok) {
    throw new Error(`Falha na busca de templates públicos no GitHub (HTTP ${res.status}).`);
  }

  const payload = (await res.json()) as { items?: RawGitHubRepo[] };
  const mapped = (payload.items ?? []).map(mapGitHubRepo);
  publicSearchCache.set(cacheKey, { value: mapped, expiresAt: nowMs + CACHE_TTL_MS });
  return mapped;
}
