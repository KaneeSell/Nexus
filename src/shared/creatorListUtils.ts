import type {
  FrameworkCatalogItem,
  GitHubTemplateDTO,
  LivePackageMeta,
  NpmStarterPackageDTO,
  StackSelectionInput
} from './types';

export type FrameworkSortBy = 'popularity' | 'downloads' | 'name';
export type TemplateSortBy = 'smart' | 'updated' | 'stars' | 'name';

export interface FilterFrameworksOptions {
  search?: string;
  category?: string;
  sortBy?: FrameworkSortBy;
  liveMeta?: Record<string, LivePackageMeta>;
}

export function extractFrameworkCategories(
  frameworks: FrameworkCatalogItem[]
): Array<{ category: string; count: number }> {
  const counts = new Map<string, number>();
  for (const fw of frameworks) {
    counts.set(fw.category, (counts.get(fw.category) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));
}

export function filterAndSortFrameworks(
  frameworks: FrameworkCatalogItem[],
  options: FilterFrameworksOptions = {}
): FrameworkCatalogItem[] {
  const query = (options.search ?? '').trim().toLowerCase();
  const category = (options.category ?? '').trim();
  const sortBy = options.sortBy ?? 'popularity';
  const liveMeta = options.liveMeta ?? {};

  const filtered = frameworks.filter((fw) => {
    if (category && category !== 'all' && fw.category !== category) {
      return false;
    }
    if (!query) return true;
    return (
      fw.name.toLowerCase().includes(query) ||
      fw.tagline.toLowerCase().includes(query) ||
      fw.category.toLowerCase().includes(query) ||
      fw.registrySource.packageName.toLowerCase().includes(query) ||
      fw.languages.some((l) => l.toLowerCase().includes(query))
    );
  });

  return filtered.slice().sort((a, b) => {
    if (sortBy === 'name') {
      return a.name.localeCompare(b.name);
    }
    if (sortBy === 'downloads') {
      const dlA = liveMeta[a.id]?.monthlyDownloads ?? -1;
      const dlB = liveMeta[b.id]?.monthlyDownloads ?? -1;
      if (dlA !== dlB) return dlB - dlA;
    }
    return b.popularityScore - a.popularityScore || a.name.localeCompare(b.name);
  });
}

export interface FilterGitHubTemplatesOptions {
  search?: string;
  language?: string;
  onlyTemplates?: boolean;
  sortBy?: TemplateSortBy;
}

export function extractTemplateLanguages(
  repos: GitHubTemplateDTO[],
  maxCount = 8
): Array<{ language: string; count: number }> {
  const counts = new Map<string, number>();
  for (const repo of repos) {
    if (!repo.language) continue;
    counts.set(repo.language, (counts.get(repo.language) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([language, count]) => ({ language, count }))
    .sort((a, b) => b.count - a.count || a.language.localeCompare(b.language))
    .slice(0, maxCount);
}

export function filterAndSortGitHubTemplates(
  repos: GitHubTemplateDTO[],
  options: FilterGitHubTemplatesOptions = {}
): GitHubTemplateDTO[] {
  const query = (options.search ?? '').trim().toLowerCase();
  const language = (options.language ?? '').trim();
  const onlyTemplates = Boolean(options.onlyTemplates);
  const sortBy = options.sortBy ?? 'smart';

  const filtered = repos.filter((repo) => {
    if (onlyTemplates && !repo.isDetectedTemplate && !repo.isTemplate) {
      return false;
    }
    if (language && language !== 'all' && repo.language !== language) {
      return false;
    }
    if (!query) return true;
    return (
      repo.fullName.toLowerCase().includes(query) ||
      (repo.description ?? '').toLowerCase().includes(query) ||
      repo.topics.some((t) => t.toLowerCase().includes(query)) ||
      (repo.language ?? '').toLowerCase().includes(query)
    );
  });

  return filtered.slice().sort((a, b) => {
    if (sortBy === 'name') {
      return a.name.localeCompare(b.name);
    }
    if (sortBy === 'stars') {
      if (a.stars !== b.stars) return b.stars - a.stars;
      return b.updatedAt.localeCompare(a.updatedAt);
    }
    if (sortBy === 'updated') {
      return b.updatedAt.localeCompare(a.updatedAt);
    }
    if (a.isTemplate !== b.isTemplate) return a.isTemplate ? -1 : 1;
    if (a.isDetectedTemplate !== b.isDetectedTemplate) return a.isDetectedTemplate ? -1 : 1;
    if (a.stars !== b.stars) return b.stars - a.stars;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export function filterNpmStarters(
  starters: NpmStarterPackageDTO[],
  search?: string
): NpmStarterPackageDTO[] {
  const query = (search ?? '').trim().toLowerCase();
  if (!query) return starters;
  return starters.filter(
    (pkg) =>
      pkg.name.toLowerCase().includes(query) ||
      (pkg.description ?? '').toLowerCase().includes(query) ||
      pkg.keywords.some((k) => k.toLowerCase().includes(query))
  );
}

export interface PaginatedResult<T> {
  visibleItems: T[];
  totalCount: number;
  hasMore: boolean;
  remainingCount: number;
}

export function paginateItems<T>(items: T[], page: number, pageSize: number): PaginatedResult<T> {
  const safePage = Math.max(1, Math.floor(page));
  const safeSize = Math.max(1, Math.floor(pageSize));
  const limit = safePage * safeSize;
  const visibleItems = items.slice(0, limit);
  const remainingCount = Math.max(0, items.length - visibleItems.length);
  return {
    visibleItems,
    totalCount: items.length,
    hasMore: remainingCount > 0,
    remainingCount
  };
}

export function formatRelativeDatePtBr(isoDate: string, nowMs = Date.now()): string | null {
  if (!isoDate) return null;
  const parsed = Date.parse(isoDate);
  if (Number.isNaN(parsed)) return null;
  const diffDays = Math.max(0, Math.floor((nowMs - parsed) / (1000 * 60 * 60 * 24)));
  if (diffDays === 0) return 'hoje';
  if (diffDays === 1) return 'ontem';
  if (diffDays < 30) return `há ${diffDays}d`;
  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `há ${diffMonths}m`;
  const diffYears = Math.floor(diffMonths / 12);
  return `há ${diffYears}a`;
}

export function buildGitignoreApiKeys(stack: StackSelectionInput): string[] {
  const keys = new Set<string>();

  if (stack.language === 'typescript' || stack.language === 'javascript') {
    keys.add('node');
    if (stack.frameworkId === 'nextjs') keys.add('nextjs');
    if (stack.frameworkId === 'nuxt') keys.add('nuxt');
  } else if (stack.language === 'python') {
    keys.add('python');
  } else if (stack.language === 'rust') {
    keys.add('rust');
  } else if (stack.language === 'go') {
    keys.add('go');
  } else if (stack.language === 'php') {
    keys.add('laravel');
  } else if (stack.language === 'java') {
    keys.add('java');
    keys.add('maven');
  } else if (stack.language === 'csharp') {
    keys.add('dotnetcore');
  } else if (stack.language === 'dart') {
    keys.add('flutter');
  }

  return Array.from(keys);
}
