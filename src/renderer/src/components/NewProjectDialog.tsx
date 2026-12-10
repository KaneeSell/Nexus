import AddIcon from '@mui/icons-material/Add';
import BuildIcon from '@mui/icons-material/Build';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ClearIcon from '@mui/icons-material/Clear';
import DownloadIcon from '@mui/icons-material/Download';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import FolderOpenIcon from '@mui/icons-material/FolderOpen';
import GitHubIcon from '@mui/icons-material/GitHub';
import GridViewIcon from '@mui/icons-material/GridView';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import PublicIcon from '@mui/icons-material/Public';
import RefreshIcon from '@mui/icons-material/Refresh';
import SearchIcon from '@mui/icons-material/Search';
import StarIcon from '@mui/icons-material/Star';
import SystemUpdateAltIcon from '@mui/icons-material/SystemUpdateAlt';
import ViewListIcon from '@mui/icons-material/ViewList';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  IconButton,
  InputAdornment,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography
} from '@mui/material';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  extractFrameworkCategories,
  extractTemplateLanguages,
  filterAndSortFrameworks,
  filterAndSortGitHubTemplates,
  filterNpmStarters,
  formatRelativeDatePtBr,
  paginateItems,
  type FrameworkSortBy,
  type TemplateSortBy
} from '../../../shared/creatorListUtils';
import {
  AUTH_OPTIONS,
  buildGithubTemplateSearchQuery,
  DATABASE_OPTIONS,
  FRAMEWORK_CATALOG,
  getAvailableAuth,
  getAvailableDatabases,
  getAvailableFrameworks,
  getAvailableLanguages,
  getAvailableOrms,
  getAvailableStyling,
  getFrameworkById,
  LANGUAGE_RUNTIME_PRODUCTS,
  LICENSE_OPTIONS,
  LINTER_OPTIONS,
  ORM_OPTIONS,
  PLATFORM_OPTIONS,
  PUBLIC_TEMPLATE_QUICK_TOPICS,
  sanitizeProjectName,
  STACK_PRESETS,
  STYLING_OPTIONS
} from '../../../shared/projectCatalog';
import {
  formatCreateButtonAction,
  getToolsForFramework,
  getToolsForLanguage
} from '../../../shared/toolRegistry';
import type {
  AuthOptionId,
  CreateProjectInput,
  CreateProjectMode,
  CreateProjectProgressEvent,
  CreateProjectResult,
  DatabaseOptionId,
  EnvironmentScanResult,
  FrameworkCatalogItem,
  GitHubTemplateDTO,
  LicenseOptionId,
  LinterOptionId,
  LivePackageMeta,
  NpmStarterPackageDTO,
  OrmOptionId,
  PackageManager,
  PackageVersionOption,
  PreflightToolStatus,
  ProjectLanguage,
  ProjectPlatform,
  ProjectVersionMode,
  RuntimeReleaseInfo,
  ScaffoldPlanPreview,
  StackPresetItem,
  StylingOptionId,
  SystemToolId,
  SystemToolStatusDTO,
  ToolActionProgressEvent
} from '../../../shared/types';
import { useNexusStore } from '../store/useNexusStore';

const PAGE_SIZE = 24;

const SELECT_MENU_PROPS = {
  PaperProps: {
    sx: { maxHeight: 320 }
  }
};

function formatDownloads(n: number | null): string | null {
  if (n === null || n <= 0) return null;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M/mês`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k/mês`;
  return `${n}/mês`;
}

function buildOptionDescriptionMap<T extends string>(
  list: Array<{ id: T; description: string }>
): Record<string, string> {
  return Object.fromEntries(list.map((item) => [item.id, item.description]));
}

const DB_DESC = buildOptionDescriptionMap(DATABASE_OPTIONS);
const ORM_DESC = buildOptionDescriptionMap(ORM_OPTIONS);
const STYLING_DESC = buildOptionDescriptionMap(STYLING_OPTIONS);
const AUTH_DESC = buildOptionDescriptionMap(AUTH_OPTIONS);
const LINTER_DESC = buildOptionDescriptionMap(LINTER_OPTIONS);
const LICENSE_DESC = buildOptionDescriptionMap(LICENSE_OPTIONS);

export function NewProjectDialog() {
  const open = useNexusStore((s) => s.newProjectOpen);
  const setOpen = useNexusStore((s) => s.setNewProjectOpen);
  const currentTarget = useNexusStore((s) => s.currentTarget);
  const defaultWorkspacePath = useNexusStore((s) => s.defaultWorkspacePath);
  const githubUsername = useNexusStore((s) => s.githubUsername);
  const scanTarget = useNexusStore((s) => s.scanTarget);

  const [modeTab, setModeTab] = useState<number>(0);

  // Stack selection state
  const [platform, setPlatform] = useState<ProjectPlatform>('web');
  const [language, setLanguage] = useState<ProjectLanguage>('typescript');
  const [frameworkId, setFrameworkId] = useState<string>('nextjs');
  const [database, setDatabase] = useState<DatabaseOptionId>('sqlite');
  const [orm, setOrm] = useState<OrmOptionId>('prisma');
  const [styling, setStyling] = useState<StylingOptionId>('tailwind');
  const [auth, setAuth] = useState<AuthOptionId>('none');
  const [packageManager, setPackageManager] = useState<PackageManager>('npm');
  const [versionMode, setVersionMode] = useState<ProjectVersionMode>('latest');
  const [pinnedVersion, setPinnedVersion] = useState<string>('');
  const [linter, setLinter] = useState<LinterOptionId>('none');
  const [license, setLicense] = useState<LicenseOptionId>('mit');
  const [projectDescription, setProjectDescription] = useState<string>('');
  const [includeDocker, setIncludeDocker] = useState<boolean>(false);
  const [includeTests, setIncludeTests] = useState<boolean>(false);
  const [includeCi, setIncludeCi] = useState<boolean>(false);
  const [preflight, setPreflight] = useState<PreflightToolStatus[]>([]);

  // Framework list controls
  const [fwSearch, setFwSearch] = useState<string>('');
  const [fwCategory, setFwCategory] = useState<string>('all');
  const [fwShowAllEcosystems, setFwShowAllEcosystems] = useState<boolean>(false);
  const [fwSortBy, setFwSortBy] = useState<FrameworkSortBy>('popularity');
  const [fwViewMode, setFwViewMode] = useState<'grid' | 'compact'>('grid');

  // Live registry metadata, versions, add-ons & runtimes
  const [liveMeta, setLiveMeta] = useState<Record<string, LivePackageMeta>>({});
  const [loadingMeta, setLoadingMeta] = useState<boolean>(false);
  const [packageVersions, setPackageVersions] = useState<PackageVersionOption[]>([]);
  const [loadingVersions, setLoadingVersions] = useState<boolean>(false);
  const [addonVersions, setAddonVersions] = useState<Record<string, string>>({});
  const [runtimeReleases, setRuntimeReleases] = useState<
    Partial<Record<ProjectLanguage, RuntimeReleaseInfo>>
  >({});

  // User GitHub templates state + list controls
  const [userSearchName, setUserSearchName] = useState<string>(githubUsername || 'KaneeSell');
  const [includeAllRepos, setIncludeAllRepos] = useState<boolean>(false);
  const [userTemplates, setUserTemplates] = useState<GitHubTemplateDTO[]>([]);
  const [loadingUserTemplates, setLoadingUserTemplates] = useState<boolean>(false);
  const [userTemplatesError, setUserTemplatesError] = useState<string | null>(null);
  const [selectedUserTemplate, setSelectedUserTemplate] = useState<GitHubTemplateDTO | null>(null);
  const [userFilterText, setUserFilterText] = useState<string>('');
  const [userLangFilter, setUserLangFilter] = useState<string>('all');
  const [userSortBy, setUserSortBy] = useState<TemplateSortBy>('smart');
  const [userViewMode, setUserViewMode] = useState<'grid' | 'compact'>('grid');
  const [userPage, setUserPage] = useState<number>(1);

  // Public GitHub templates & npm starters state + list controls
  const [publicSource, setPublicSource] = useState<'github' | 'npm'>('github');
  const [publicQuery, setPublicQuery] = useState<string>('nextjs prisma sqlite typescript');
  const [publicTemplates, setPublicTemplates] = useState<GitHubTemplateDTO[]>([]);
  const [npmStarters, setNpmStarters] = useState<NpmStarterPackageDTO[]>([]);
  const [loadingPublicTemplates, setLoadingPublicTemplates] = useState<boolean>(false);
  const [publicTemplatesError, setPublicTemplatesError] = useState<string | null>(null);
  const [selectedPublicTemplate, setSelectedPublicTemplate] = useState<GitHubTemplateDTO | null>(
    null
  );
  const [publicLangFilter, setPublicLangFilter] = useState<string>('all');
  const [publicSortBy, setPublicSortBy] = useState<'stars' | 'updated'>('stars');
  const [publicViewMode, setPublicViewMode] = useState<'grid' | 'compact'>('grid');
  const [publicPage, setPublicPage] = useState<number>(1);

  // Shared destination & execution state
  const [projectName, setProjectName] = useState<string>('meu-novo-projeto');
  const [parentDir, setParentDir] = useState<string>('');
  const [initGit, setInitGit] = useState<boolean>(true);
  const [installDeps, setInstallDeps] = useState<boolean>(true);
  const [autoOpenInNexus, setAutoOpenInNexus] = useState<boolean>(true);

  const [previewOpen, setPreviewOpen] = useState<boolean>(false);
  const [previewPlan, setPreviewPlan] = useState<ScaffoldPlanPreview | null>(null);

  const [creating, setCreating] = useState<boolean>(false);
  const [progress, setProgress] = useState<CreateProjectProgressEvent | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [result, setResult] = useState<CreateProjectResult | null>(null);

  // Environment / system tools manager state
  const [envScan, setEnvScan] = useState<EnvironmentScanResult | null>(null);
  const [loadingEnv, setLoadingEnv] = useState<boolean>(false);
  const [envOpen, setEnvOpen] = useState<boolean>(false);
  const [envFilter, setEnvFilter] = useState<'all' | 'stack' | 'missing' | 'outdated'>('all');
  const [managingTools, setManagingTools] = useState<boolean>(false);
  const [toolProgress, setToolProgress] = useState<ToolActionProgressEvent | null>(null);
  const [toolError, setToolError] = useState<string | null>(null);

  const availableLanguages = useMemo(() => getAvailableLanguages(platform), [platform]);
  const availableFrameworks = useMemo(
    () => getAvailableFrameworks(platform, language),
    [platform, language]
  );
  const baseFrameworkPool = useMemo(
    () => (fwShowAllEcosystems ? FRAMEWORK_CATALOG : availableFrameworks),
    [fwShowAllEcosystems, availableFrameworks]
  );
  const frameworkCategories = useMemo(
    () => extractFrameworkCategories(baseFrameworkPool),
    [baseFrameworkPool]
  );
  const displayedFrameworks = useMemo(
    () =>
      filterAndSortFrameworks(baseFrameworkPool, {
        search: fwSearch,
        category: fwCategory,
        sortBy: fwSortBy,
        liveMeta
      }),
    [baseFrameworkPool, fwSearch, fwCategory, fwSortBy, liveMeta]
  );

  const selectedFramework = useMemo(() => getFrameworkById(frameworkId), [frameworkId]);
  const availableDatabases = useMemo(() => getAvailableDatabases(frameworkId), [frameworkId]);
  const availableOrms = useMemo(
    () => getAvailableOrms(frameworkId, database),
    [frameworkId, database]
  );
  const availableStyling = useMemo(() => getAvailableStyling(frameworkId), [frameworkId]);
  const availableAuth = useMemo(() => getAvailableAuth(frameworkId), [frameworkId]);
  const sanitizedName = useMemo(() => sanitizeProjectName(projectName), [projectName]);

  // User templates derived filtered + paginated lists
  const userTemplateLanguages = useMemo(
    () => extractTemplateLanguages(userTemplates, 6),
    [userTemplates]
  );
  const filteredUserTemplates = useMemo(
    () =>
      filterAndSortGitHubTemplates(userTemplates, {
        search: userFilterText,
        language: userLangFilter,
        sortBy: userSortBy
      }),
    [userTemplates, userFilterText, userLangFilter, userSortBy]
  );
  const pagedUserTemplates = useMemo(
    () => paginateItems(filteredUserTemplates, userPage, PAGE_SIZE),
    [filteredUserTemplates, userPage]
  );

  // Public templates derived filtered + paginated lists
  const publicTemplateLanguages = useMemo(
    () => extractTemplateLanguages(publicTemplates, 6),
    [publicTemplates]
  );
  const filteredPublicTemplates = useMemo(
    () =>
      filterAndSortGitHubTemplates(publicTemplates, {
        language: publicLangFilter,
        sortBy: publicSortBy === 'updated' ? 'updated' : 'stars'
      }),
    [publicTemplates, publicLangFilter, publicSortBy]
  );
  const pagedPublicTemplates = useMemo(
    () => paginateItems(filteredPublicTemplates, publicPage, PAGE_SIZE),
    [filteredPublicTemplates, publicPage]
  );
  const filteredNpmStarters = useMemo(
    () => filterNpmStarters(npmStarters, ''),
    [npmStarters]
  );

  // Keep parentDir & githubUsername synced when opening dialog
  useEffect(() => {
    if (!open) return;
    setParentDir((prev) => prev || currentTarget || defaultWorkspacePath || '');
    setUserSearchName(githubUsername || 'KaneeSell');
    setResult(null);
    setProgress(null);
    setLogs([]);
  }, [open, currentTarget, defaultWorkspacePath, githubUsername]);

  // Progressive cascading auto-corrections
  useEffect(() => {
    if (!availableLanguages.some((l) => l.id === language)) {
      setLanguage(availableLanguages[0]?.id ?? 'typescript');
    }
  }, [availableLanguages, language]);

  useEffect(() => {
    if (!availableFrameworks.some((f) => f.id === frameworkId)) {
      setFrameworkId(availableFrameworks[0]?.id ?? 'nextjs');
    }
  }, [availableFrameworks, frameworkId]);

  useEffect(() => {
    if (fwCategory !== 'all' && !frameworkCategories.some((c) => c.category === fwCategory)) {
      setFwCategory('all');
    }
  }, [fwCategory, frameworkCategories]);

  useEffect(() => {
    if (!availableDatabases.some((d) => d.id === database)) {
      setDatabase(availableDatabases[0]?.id ?? 'none');
    }
  }, [availableDatabases, database]);

  useEffect(() => {
    if (!availableOrms.some((o) => o.id === orm)) {
      setOrm(availableOrms[0]?.id ?? 'none');
    }
  }, [availableOrms, orm]);

  useEffect(() => {
    if (!availableStyling.some((s) => s.id === styling)) {
      setStyling(availableStyling[0]?.id ?? 'none');
    }
  }, [availableStyling, styling]);

  useEffect(() => {
    if (!availableAuth.some((a) => a.id === auth)) {
      setAuth(availableAuth[0]?.id ?? 'none');
    }
  }, [availableAuth, auth]);

  useEffect(() => {
    if (selectedFramework && !selectedFramework.supportedPackageManagers.includes(packageManager)) {
      setPackageManager(selectedFramework.supportedPackageManagers[0] ?? 'npm');
    }
  }, [selectedFramework, packageManager]);

  // Fetch live package versions for visible frameworks
  const loadLiveMetaForVisible = useCallback(
    async (force = false) => {
      const ids = baseFrameworkPool.map((f) => f.id);
      if (ids.length === 0) return;
      setLoadingMeta(true);
      try {
        const fetched = await window.nexus.fetchLiveStackMeta(ids, force);
        setLiveMeta((prev) => ({ ...prev, ...fetched }));
      } catch {
        // ignore transient network failures
      } finally {
        setLoadingMeta(false);
      }
    },
    [baseFrameworkPool]
  );

  useEffect(() => {
    if (open && modeTab === 0) {
      void loadLiveMetaForVisible(false);
    }
  }, [open, modeTab, loadLiveMetaForVisible]);

  // Fetch live add-on versions & runtime LTS releases on dialog open
  useEffect(() => {
    if (!open || modeTab !== 0) return;
    let cancelled = false;
    void window.nexus
      .fetchLiveAddonVersions(false)
      .then((versions) => {
        if (!cancelled) setAddonVersions(versions);
      })
      .catch(() => {});
    void window.nexus
      .fetchRuntimeReleases(false)
      .then((releases) => {
        if (!cancelled) setRuntimeReleases(releases);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, modeTab]);

  // Fetch published versions when user picks "Fixar versão específica"
  useEffect(() => {
    if (!open || versionMode !== 'pinned') return;
    let cancelled = false;
    setLoadingVersions(true);
    void window.nexus
      .fetchPackageVersions(frameworkId, false)
      .then((opts) => {
        if (!cancelled) setPackageVersions(opts);
      })
      .catch(() => {
        if (!cancelled) setPackageVersions([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingVersions(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, versionMode, frameworkId]);

  // Load user's GitHub templates when opening Tab 1
  const loadUserTemplates = useCallback(
    async (force = false) => {
      setLoadingUserTemplates(true);
      setUserTemplatesError(null);
      try {
        const repos = await window.nexus.listUserGitHubTemplates(userSearchName, {
          includeAllRepos,
          forceRefresh: force
        });
        setUserTemplates(repos);
        setUserPage(1);
        if (repos.length > 0 && !selectedUserTemplate) {
          setSelectedUserTemplate(repos[0]);
        }
      } catch (err) {
        setUserTemplatesError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoadingUserTemplates(false);
      }
    },
    [userSearchName, includeAllRepos, selectedUserTemplate]
  );

  useEffect(() => {
    if (open && modeTab === 1) {
      void loadUserTemplates(false);
    }
  }, [open, modeTab, loadUserTemplates]);

  const runPublicSearch = useCallback(
    async (queryToRun: string, force = false) => {
      setLoadingPublicTemplates(true);
      setPublicTemplatesError(null);
      setPublicPage(1);
      try {
        if (publicSource === 'npm') {
          const pkgs = await window.nexus.searchNpmStarters(queryToRun, force);
          setNpmStarters(pkgs);
        } else {
          const repos = await window.nexus.searchPublicGitHubTemplates(queryToRun, {
            forceRefresh: force,
            sort: publicSortBy
          });
          setPublicTemplates(repos);
        }
      } catch (err) {
        setPublicTemplatesError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoadingPublicTemplates(false);
      }
    },
    [publicSource, publicSortBy]
  );

  useEffect(() => {
    if (open && modeTab === 2) {
      if (publicSource === 'github' && publicTemplates.length === 0 && !loadingPublicTemplates) {
        void runPublicSearch(publicQuery, false);
      } else if (publicSource === 'npm' && npmStarters.length === 0 && !loadingPublicTemplates) {
        void runPublicSearch(publicQuery, false);
      }
    }
  }, [
    open,
    modeTab,
    publicSource,
    publicTemplates.length,
    npmStarters.length,
    loadingPublicTemplates,
    publicQuery,
    runPublicSearch
  ]);

  // Listen to creation & tool action progress events
  useEffect(() => {
    if (!open) return;
    const offCreate = window.nexus.onCreateProjectProgress((ev) => {
      setProgress(ev);
      if (ev.chunk) {
        setLogs((prev) => [...prev.slice(-250), ev.chunk!]);
      }
    });
    const offTool = window.nexus.onToolActionProgress((ev) => {
      setToolProgress(ev);
      if (ev.chunk) {
        setLogs((prev) => [...prev.slice(-250), ev.chunk!]);
      }
    });
    return () => {
      offCreate();
      offTool();
    };
  }, [open]);

  const loadEnvironmentScan = useCallback(async (force = false) => {
    setLoadingEnv(true);
    try {
      const scan = await window.nexus.scanSystemEnvironment(force);
      setEnvScan(scan);
    } catch {
      // ignore transient scan errors
    } finally {
      setLoadingEnv(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      setToolError(null);
      setToolProgress(null);
      void loadEnvironmentScan(false);
    }
  }, [open, loadEnvironmentScan]);

  const activeMode: CreateProjectMode =
    modeTab === 1 ? 'github-template' : modeTab === 2 ? 'public-template' : 'stack';

  const currentInput: CreateProjectInput = useMemo(() => {
    const template =
      activeMode === 'github-template'
        ? selectedUserTemplate
        : activeMode === 'public-template'
          ? selectedPublicTemplate
          : null;

    return {
      mode: activeMode,
      projectName,
      parentDir,
      initGit,
      installDeps,
      packageManager,
      stack:
        activeMode === 'stack'
          ? {
              platform,
              language,
              frameworkId,
              database,
              orm,
              styling,
              auth,
              packageManager,
              versionMode,
              pinnedVersion: pinnedVersion.trim() || liveMeta[frameworkId]?.latestVersion || null,
              linter,
              license,
              description: projectDescription.trim() || undefined,
              author: githubUsername || undefined,
              includeDocker,
              includeTests,
              includeCi
            }
          : undefined,
      templateRepo: template
        ? {
            fullName: template.fullName,
            cloneUrl: template.cloneUrl,
            defaultBranch: template.defaultBranch
          }
        : undefined
    };
  }, [
    activeMode,
    projectName,
    parentDir,
    initGit,
    installDeps,
    packageManager,
    platform,
    language,
    frameworkId,
    database,
    orm,
    styling,
    auth,
    versionMode,
    pinnedVersion,
    liveMeta,
    linter,
    license,
    projectDescription,
    githubUsername,
    includeDocker,
    includeTests,
    includeCi,
    selectedUserTemplate,
    selectedPublicTemplate
  ]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void window.nexus
      .checkCreatorPreflight(currentInput)
      .then((statuses) => {
        if (!cancelled) setPreflight(statuses);
      })
      .catch(() => {
        if (!cancelled) setPreflight([]);
      });
    return () => {
      cancelled = true;
    };
  }, [open, currentInput]);

  useEffect(() => {
    if (!open || !previewOpen || !parentDir.trim()) return;
    let cancelled = false;
    void window.nexus
      .previewProjectPlan(currentInput)
      .then((plan) => {
        if (!cancelled) setPreviewPlan(plan);
      })
      .catch(() => {
        if (!cancelled) setPreviewPlan(null);
      });
    return () => {
      cancelled = true;
    };
  }, [open, previewOpen, currentInput, parentDir]);

  const handlePickParentDir = async (): Promise<void> => {
    const picked = await window.nexus.pickFolder();
    if (picked) {
      setParentDir(picked);
    }
  };

  const handleApplyPreset = (preset: StackPresetItem): void => {
    const s = preset.stack;
    setPlatform(s.platform);
    setLanguage(s.language);
    setFrameworkId(s.frameworkId);
    setDatabase(s.database);
    setOrm(s.orm);
    setStyling(s.styling);
    setAuth(s.auth);
    setPackageManager(s.packageManager);
    setVersionMode(s.versionMode);
    setLinter(s.linter ?? 'none');
    setLicense(s.license ?? 'mit');
    setIncludeDocker(Boolean(s.includeDocker));
    setIncludeTests(Boolean(s.includeTests));
    setIncludeCi(Boolean(s.includeCi));
  };

  const handleSelectFramework = (fw: FrameworkCatalogItem): void => {
    if (fwShowAllEcosystems) {
      if (!fw.platforms.includes(platform)) {
        setPlatform(fw.platforms[0]);
      }
      if (!fw.languages.includes(language)) {
        setLanguage(fw.languages[0]);
      }
    }
    setFrameworkId(fw.id);
    setPinnedVersion('');
  };

  const handleSearchTemplatesForStack = (): void => {
    const query = buildGithubTemplateSearchQuery({
      platform,
      language,
      frameworkId,
      database,
      orm,
      styling,
      auth
    });
    setPublicSource('github');
    setPublicQuery(query);
    setModeTab(2);
    void runPublicSearch(query, false);
  };

  const toolStatusMap = useMemo(() => {
    const map = new Map<SystemToolId, SystemToolStatusDTO>();
    for (const tool of envScan?.tools ?? []) {
      map.set(tool.id, tool);
    }
    return map;
  }, [envScan]);

  const missingRequiredTools = useMemo(() => {
    const missing: Array<{ id: SystemToolId; name: string }> = [];
    for (const item of preflight) {
      if (item.required && !item.available) {
        const id = item.tool as SystemToolId;
        const meta = toolStatusMap.get(id);
        missing.push({ id, name: meta?.name ?? item.tool });
      }
    }
    return missing;
  }, [preflight, toolStatusMap]);

  const outdatedStackTools = useMemo(() => {
    const outdated: SystemToolStatusDTO[] = [];
    for (const item of preflight) {
      if (item.available) {
        const meta = toolStatusMap.get(item.tool as SystemToolId);
        if (meta && meta.status === 'outdated') {
          outdated.push(meta);
        }
      }
    }
    return outdated;
  }, [preflight, toolStatusMap]);

  const outdatedAllTools = useMemo(
    () => (envScan?.tools ?? []).filter((t) => t.status === 'outdated'),
    [envScan]
  );

  const filteredEnvTools = useMemo(() => {
    const all = envScan?.tools ?? [];
    if (envFilter === 'missing') return all.filter((t) => t.status === 'missing');
    if (envFilter === 'outdated') return all.filter((t) => t.status === 'outdated');
    if (envFilter === 'stack') {
      const stackIds = new Set(preflight.map((p) => p.tool as SystemToolId));
      return all.filter((t) => stackIds.has(t.id));
    }
    return all;
  }, [envScan, envFilter, preflight]);

  const createBtnMeta = useMemo(
    () => formatCreateButtonAction(missingRequiredTools),
    [missingRequiredTools]
  );

  const canCreate =
    !creating &&
    !managingTools &&
    Boolean(projectName.trim()) &&
    Boolean(parentDir.trim()) &&
    (activeMode === 'stack' ||
      (activeMode === 'github-template' && Boolean(selectedUserTemplate)) ||
      (activeMode === 'public-template' && Boolean(selectedPublicTemplate)));

  const refreshPreflightNow = useCallback(async () => {
    try {
      const statuses = await window.nexus.checkCreatorPreflight(currentInput);
      setPreflight(statuses);
    } catch {
      // ignore
    }
  }, [currentInput]);

  const handleInstallTools = async (toolIds: SystemToolId[]): Promise<boolean> => {
    if (toolIds.length === 0) return true;
    setManagingTools(true);
    setToolError(null);
    setLogs([]);
    try {
      const res = await window.nexus.installSystemTools(toolIds);
      setEnvScan(res.environment);
      await refreshPreflightNow();
      if (!res.ok) {
        setToolError(res.error ?? 'Falha ao instalar recursos.');
        return false;
      }
      return true;
    } catch (err) {
      setToolError(err instanceof Error ? err.message : String(err));
      return false;
    } finally {
      setManagingTools(false);
    }
  };

  const handleUpdateTools = async (toolIds: SystemToolId[]): Promise<void> => {
    if (toolIds.length === 0) return;
    setManagingTools(true);
    setToolError(null);
    setLogs([]);
    try {
      const res = await window.nexus.updateSystemTools(toolIds);
      setEnvScan(res.environment);
      await refreshPreflightNow();
      if (!res.ok) {
        setToolError(res.error ?? 'Falha ao atualizar recursos.');
      }
    } catch (err) {
      setToolError(err instanceof Error ? err.message : String(err));
    } finally {
      setManagingTools(false);
    }
  };

  const handleCreate = async (): Promise<void> => {
    setResult(null);
    setToolError(null);

    if (missingRequiredTools.length > 0) {
      const installedOk = await handleInstallTools(missingRequiredTools.map((t) => t.id));
      if (!installedOk) return;
    }

    setCreating(true);
    setLogs((prev) => (missingRequiredTools.length > 0 ? prev : []));
    setProgress({
      phase: 'validating',
      message: 'Iniciando criação do projeto...',
      stepIndex: 0,
      totalSteps: 1
    });

    try {
      const res = await window.nexus.createProject(currentInput);
      setResult(res);
      if (res.ok && res.projectPath && autoOpenInNexus) {
        await scanTarget(res.projectPath);
        setOpen(false);
      }
    } catch (err) {
      setResult({
        ok: false,
        error: err instanceof Error ? err.message : String(err)
      });
    } finally {
      setCreating(false);
    }
  };

  const handleSelectNpmStarter = (pkg: NpmStarterPackageDTO): void => {
    if (!pkg.cloneUrl || !pkg.fullName) return;
    setSelectedPublicTemplate({
      id: Math.abs(pkg.name.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7)),
      name: pkg.name,
      fullName: pkg.fullName,
      owner: pkg.fullName.split('/')[0],
      description: pkg.description,
      htmlUrl: pkg.repositoryUrl ?? pkg.npmUrl,
      cloneUrl: pkg.cloneUrl,
      defaultBranch: 'main',
      language: 'TypeScript',
      stars: pkg.monthlyDownloadsScore,
      topics: pkg.keywords.slice(0, 5),
      updatedAt: pkg.updatedAt,
      isTemplate: false,
      isDetectedTemplate: true,
      isPrivate: false
    });
  };

  const renderRichMenuItem = (
    id: string,
    label: string,
    description: string,
    versionBadge?: string
  ) => (
    <MenuItem key={id} value={id} aria-label={label}>
      <Box sx={{ width: '100%', py: 0.25 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
          <Typography variant="body2" fontWeight={600}>
            {label}
          </Typography>
          {versionBadge && (
            <Chip size="small" label={`v${versionBadge}`} variant="outlined" sx={{ height: 18, fontSize: '0.68rem' }} />
          )}
        </Box>
        <Typography variant="caption" color="text.secondary" display="block" noWrap>
          {description}
        </Typography>
      </Box>
    </MenuItem>
  );

  const renderTemplateCard = (
    repo: GitHubTemplateDTO,
    selected: boolean,
    onSelect: () => void,
    compact: boolean
  ) => {
    const updatedLabel = formatRelativeDatePtBr(repo.updatedAt);

    if (compact) {
      return (
        <Paper
          key={repo.id}
          variant="outlined"
          sx={{
            borderColor: selected ? 'primary.main' : 'divider',
            bgcolor: selected ? 'action.selected' : 'background.paper'
          }}
        >
          <CardActionArea onClick={onSelect} sx={{ px: 1.5, py: 0.9 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0, flex: 1 }}>
                <Typography variant="body2" fontWeight={700} noWrap>
                  {repo.fullName}
                </Typography>
                {repo.isTemplate && (
                  <Chip size="small" color="success" label="Template" sx={{ height: 18, fontSize: '0.68rem' }} />
                )}
                {repo.description && (
                  <Typography variant="caption" color="text.secondary" noWrap sx={{ flex: 1 }}>
                    — {repo.description}
                  </Typography>
                )}
              </Box>
              <Stack direction="row" spacing={0.5} alignItems="center" flexShrink={0}>
                {repo.language && (
                  <Chip size="small" label={repo.language} variant="outlined" sx={{ height: 20, fontSize: '0.7rem' }} />
                )}
                {repo.stars > 0 && (
                  <Chip
                    size="small"
                    icon={<StarIcon sx={{ fontSize: 13 }} />}
                    label={repo.stars.toLocaleString('pt-BR')}
                    variant="outlined"
                    sx={{ height: 20, fontSize: '0.7rem' }}
                  />
                )}
                {updatedLabel && (
                  <Typography variant="caption" color="text.secondary">
                    {updatedLabel}
                  </Typography>
                )}
                <Tooltip title="Abrir no GitHub">
                  <IconButton
                    size="small"
                    onClick={(e) => {
                      e.stopPropagation();
                      void window.nexus.openExternalUrl(repo.htmlUrl);
                    }}
                  >
                    <OpenInNewIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Stack>
            </Box>
          </CardActionArea>
        </Paper>
      );
    }

    return (
      <Card
        key={repo.id}
        variant="outlined"
        sx={{
          borderColor: selected ? 'primary.main' : 'divider',
          bgcolor: selected ? 'action.selected' : 'background.paper',
          height: '100%'
        }}
      >
        <CardActionArea onClick={onSelect} sx={{ p: 1.25, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'space-between' }}>
          <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
              <Typography variant="subtitle2" fontWeight={700} noWrap sx={{ minWidth: 0, flex: 1 }}>
                {repo.fullName}
              </Typography>
              <Stack direction="row" spacing={0.5} alignItems="center" flexShrink={0}>
                {repo.stars > 0 && (
                  <Chip
                    size="small"
                    icon={<StarIcon sx={{ fontSize: 13 }} />}
                    label={repo.stars.toLocaleString('pt-BR')}
                    variant="outlined"
                    sx={{ height: 20, fontSize: '0.7rem' }}
                  />
                )}
                <Tooltip title="Abrir no GitHub">
                  <IconButton
                    size="small"
                    onClick={(e) => {
                      e.stopPropagation();
                      void window.nexus.openExternalUrl(repo.htmlUrl);
                    }}
                  >
                    <OpenInNewIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Stack>
            </Box>

            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                mt: 0.5,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                minHeight: '2.4em'
              }}
            >
              {repo.description || 'Sem descrição'}
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 0.5, mt: 1, flexWrap: 'wrap' }}>
            <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
              {repo.isTemplate ? (
                <Chip size="small" color="success" label="Template oficial" sx={{ height: 20, fontSize: '0.68rem' }} />
              ) : repo.isDetectedTemplate ? (
                <Chip size="small" color="primary" variant="outlined" label="Template detectado" sx={{ height: 20, fontSize: '0.68rem' }} />
              ) : null}
              {repo.isPrivate && (
                <Chip size="small" variant="outlined" label="Privado" sx={{ height: 20, fontSize: '0.68rem' }} />
              )}
              {repo.language && (
                <Chip size="small" variant="outlined" label={repo.language} sx={{ height: 20, fontSize: '0.68rem' }} />
              )}
              {repo.topics.slice(0, 2).map((t) => (
                <Chip key={t} size="small" label={`#${t}`} sx={{ height: 20, fontSize: '0.68rem' }} />
              ))}
            </Stack>
            {updatedLabel && (
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                {updatedLabel}
              </Typography>
            )}
          </Box>
        </CardActionArea>
      </Card>
    );
  };

  const activeRuntimeInfo = runtimeReleases[language];
  const runtimeLabel = LANGUAGE_RUNTIME_PRODUCTS[language]?.label ?? language;

  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!creating) setOpen(false);
      }}
      fullWidth
      maxWidth="lg"
    >
      <DialogTitle sx={{ pb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <AddIcon color="primary" />
            <Typography variant="h6" fontWeight={700}>
              Criar Novo Projeto
            </Typography>
          </Box>
          <Tabs value={modeTab} onChange={(_e, v: number) => setModeTab(v)}>
            <Tab label="Montar Stack" />
            <Tab icon={<GitHubIcon fontSize="small" />} iconPosition="start" label="Meus Templates" />
            <Tab icon={<PublicIcon fontSize="small" />} iconPosition="start" label="Templates Públicos" />
          </Tabs>
        </Box>
      </DialogTitle>

      <DialogContent dividers>
        <Stack spacing={2}>
          <Paper variant="outlined" sx={{ p: 1.25 }}>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 1
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <BuildIcon fontSize="small" color="primary" />
                <Typography variant="subtitle2" fontWeight={700}>
                  Recursos do Ambiente
                </Typography>
                {loadingEnv && !envScan ? (
                  <Chip size="small" label="Verificando ferramentas..." variant="outlined" />
                ) : envScan ? (
                  <>
                    <Chip
                      size="small"
                      color="success"
                      variant="outlined"
                      label={`${envScan.counts.ready} prontos`}
                    />
                    {envScan.counts.outdated > 0 && (
                      <Chip
                        size="small"
                        color="info"
                        variant="outlined"
                        label={`${envScan.counts.outdated} atualizações`}
                      />
                    )}
                    {envScan.counts.missing > 0 && (
                      <Chip
                        size="small"
                        color="warning"
                        variant="outlined"
                        label={`${envScan.counts.missing} ausentes`}
                      />
                    )}
                  </>
                ) : null}
              </Box>

              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                {outdatedAllTools.length > 0 && (
                  <Button
                    size="small"
                    variant="contained"
                    color="info"
                    startIcon={
                      managingTools ? <CircularProgress size={14} /> : <SystemUpdateAltIcon />
                    }
                    disabled={managingTools || creating}
                    onClick={() => void handleUpdateTools(outdatedAllTools.map((t) => t.id))}
                  >
                    Atualizar todos ({outdatedAllTools.length})
                  </Button>
                )}
                <Tooltip title="Reescanear ferramentas instaladas">
                  <span>
                    <IconButton
                      size="small"
                      disabled={loadingEnv || managingTools}
                      onClick={() => void loadEnvironmentScan(true)}
                    >
                      <RefreshIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
                <Button
                  size="small"
                  variant="outlined"
                  endIcon={envOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                  onClick={() => setEnvOpen((v) => !v)}
                >
                  Gerenciar recursos
                </Button>
              </Stack>
            </Box>

            <Collapse in={envOpen}>
              <Divider sx={{ my: 1.25 }} />
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 1.25 }}>
                {(
                  [
                    ['all', `Todos (${envScan?.tools.length ?? 0})`],
                    ['stack', 'Desta Stack'],
                    ['missing', `Não instalados (${envScan?.counts.missing ?? 0})`],
                    ['outdated', `Atualizações (${envScan?.counts.outdated ?? 0})`]
                  ] as const
                ).map(([id, label]) => (
                  <Chip
                    key={id}
                    size="small"
                    label={label}
                    color={envFilter === id ? 'primary' : 'default'}
                    variant={envFilter === id ? 'filled' : 'outlined'}
                    onClick={() => setEnvFilter(id)}
                  />
                ))}
              </Stack>

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr' },
                  gap: 1,
                  maxHeight: 230,
                  overflowY: 'auto',
                  pr: 0.5
                }}
              >
                {filteredEnvTools.map((tool) => (
                  <Paper
                    key={tool.id}
                    variant="outlined"
                    sx={{
                      p: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1,
                      borderColor:
                        tool.status === 'missing'
                          ? 'warning.main'
                          : tool.status === 'outdated'
                            ? 'info.main'
                            : 'divider'
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" fontWeight={700} noWrap>
                        {tool.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" display="block" noWrap>
                        {tool.installed
                          ? tool.status === 'outdated'
                            ? `v${tool.installedVersion ?? '?'} → v${tool.latestVersion ?? '?'}`
                            : `v${tool.installedVersion ?? 'ok'}`
                          : `Não instalado (v${tool.latestVersion ?? 'latest'})`}
                      </Typography>
                    </Box>

                    {tool.status === 'missing' ? (
                      <Button
                        size="small"
                        variant="contained"
                        color="warning"
                        startIcon={<DownloadIcon fontSize="small" />}
                        disabled={managingTools || creating}
                        onClick={() => void handleInstallTools([tool.id])}
                        sx={{ flexShrink: 0 }}
                      >
                        Instalar {tool.name}
                      </Button>
                    ) : tool.status === 'outdated' ? (
                      <Button
                        size="small"
                        variant="outlined"
                        color="info"
                        startIcon={<SystemUpdateAltIcon fontSize="small" />}
                        disabled={managingTools || creating}
                        onClick={() => void handleUpdateTools([tool.id])}
                        sx={{ flexShrink: 0 }}
                      >
                        Atualizar
                      </Button>
                    ) : (
                      <Chip
                        size="small"
                        color="success"
                        variant="outlined"
                        label="Pronto"
                        sx={{ height: 22 }}
                      />
                    )}
                  </Paper>
                ))}
              </Box>
            </Collapse>
          </Paper>

          {modeTab === 0 && (
            <>
              <Box>
                <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ mb: 0.75, display: 'block' }}>
                  PRESETS RÁPIDOS (1 CLIQUE)
                </Typography>
                <Stack direction="row" spacing={1} sx={{ overflowX: 'auto', pb: 0.5 }}>
                  {STACK_PRESETS.map((preset) => (
                    <Tooltip key={preset.id} title={preset.description}>
                      <Chip
                        size="small"
                        label={`${preset.name} (${preset.badge})`}
                        variant={
                          frameworkId === preset.stack.frameworkId &&
                          language === preset.stack.language
                            ? 'filled'
                            : 'outlined'
                        }
                        color="secondary"
                        onClick={() => handleApplyPreset(preset)}
                        sx={{ flexShrink: 0 }}
                      />
                    </Tooltip>
                  ))}
                </Stack>
              </Box>

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
                  gap: 1.5
                }}
              >
                <Box>
                  <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ mb: 0.75, display: 'block' }}>
                    1. PLATAFORMA
                  </Typography>
                  <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                    {PLATFORM_OPTIONS.map((opt) => (
                      <Chip
                        key={opt.id}
                        size="small"
                        label={opt.label}
                        color={platform === opt.id ? 'primary' : 'default'}
                        variant={platform === opt.id ? 'filled' : 'outlined'}
                        onClick={() => setPlatform(opt.id)}
                      />
                    ))}
                  </Stack>
                </Box>

                <Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.75 }}>
                    <Typography variant="caption" fontWeight={700} color="text.secondary">
                      2. LINGUAGEM DISPONÍVEL
                    </Typography>
                    {activeRuntimeInfo && (
                      <Chip
                        size="small"
                        variant="outlined"
                        color={activeRuntimeInfo.source === 'live' ? 'success' : 'default'}
                        label={
                          activeRuntimeInfo.ltsVersion
                            ? `${runtimeLabel} LTS v${activeRuntimeInfo.ltsVersion}`
                            : `${runtimeLabel} v${activeRuntimeInfo.latestVersion}`
                        }
                        sx={{ height: 20, fontSize: '0.68rem' }}
                      />
                    )}
                  </Box>
                  <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                    {availableLanguages.map((opt) => {
                      const langTools = getToolsForLanguage(opt.id);
                      const missingForLang = langTools.filter(
                        (tid) => toolStatusMap.get(tid)?.installed === false
                      );
                      const hasMissing = envScan !== null && missingForLang.length > 0;
                      const chip = (
                        <Chip
                          key={opt.id}
                          size="small"
                          icon={hasMissing ? <WarningAmberIcon fontSize="small" /> : undefined}
                          label={opt.label}
                          color={language === opt.id ? 'primary' : hasMissing ? 'warning' : 'default'}
                          variant={language === opt.id ? 'filled' : 'outlined'}
                          onClick={() => setLanguage(opt.id)}
                        />
                      );
                      return hasMissing ? (
                        <Tooltip
                          key={opt.id}
                          title={`Requer instalação: ${missingForLang
                            .map((id) => toolStatusMap.get(id)?.name ?? id)
                            .join(', ')}`}
                        >
                          <span>{chip}</span>
                        </Tooltip>
                      ) : (
                        chip
                      );
                    })}
                  </Stack>
                </Box>
              </Box>

              <Box>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 1 }}>
                  <Typography variant="caption" fontWeight={700} color="text.secondary">
                    3. FRAMEWORK / RUNTIME ({displayedFrameworks.length} de {baseFrameworkPool.length})
                  </Typography>

                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                    <Chip
                      size="small"
                      label="Todos os ecossistemas"
                      color={fwShowAllEcosystems ? 'primary' : 'default'}
                      variant={fwShowAllEcosystems ? 'filled' : 'outlined'}
                      onClick={() => setFwShowAllEcosystems((v) => !v)}
                    />
                    <ToggleButtonGroup
                      size="small"
                      exclusive
                      value={fwViewMode}
                      onChange={(_e, next: 'grid' | 'compact' | null) => next && setFwViewMode(next)}
                    >
                      <ToggleButton value="grid" aria-label="Grade de frameworks">
                        <GridViewIcon fontSize="small" />
                      </ToggleButton>
                      <ToggleButton value="compact" aria-label="Lista compacta de frameworks">
                        <ViewListIcon fontSize="small" />
                      </ToggleButton>
                    </ToggleButtonGroup>
                    <Button
                      size="small"
                      startIcon={loadingMeta ? <CircularProgress size={14} /> : <RefreshIcon />}
                      onClick={() => void loadLiveMetaForVisible(true)}
                      disabled={loadingMeta}
                    >
                      Atualizar versões
                    </Button>
                  </Stack>
                </Box>

                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
                  <TextField
                    size="small"
                    placeholder="Filtrar frameworks por nome, pacote ou recurso..."
                    value={fwSearch}
                    onChange={(e) => setFwSearch(e.target.value)}
                    sx={{ minWidth: 250, flex: 1 }}
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <SearchIcon fontSize="small" color="action" />
                          </InputAdornment>
                        ),
                        endAdornment: fwSearch ? (
                          <InputAdornment position="end">
                            <IconButton size="small" onClick={() => setFwSearch('')}>
                              <ClearIcon fontSize="small" />
                            </IconButton>
                          </InputAdornment>
                        ) : undefined
                      }
                    }}
                  />
                  <Stack direction="row" spacing={0.5}>
                    {(
                      [
                        ['popularity', 'Populares'],
                        ['downloads', 'Downloads'],
                        ['name', 'A–Z']
                      ] as const
                    ).map(([id, label]) => (
                      <Chip
                        key={id}
                        size="small"
                        label={label}
                        color={fwSortBy === id ? 'primary' : 'default'}
                        variant={fwSortBy === id ? 'filled' : 'outlined'}
                        onClick={() => setFwSortBy(id)}
                      />
                    ))}
                  </Stack>
                </Stack>

                {frameworkCategories.length > 1 && (
                  <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
                    <Chip
                      size="small"
                      label={`Todas (${baseFrameworkPool.length})`}
                      color={fwCategory === 'all' ? 'primary' : 'default'}
                      variant={fwCategory === 'all' ? 'filled' : 'outlined'}
                      onClick={() => setFwCategory('all')}
                    />
                    {frameworkCategories.map((c) => (
                      <Chip
                        key={c.category}
                        size="small"
                        label={`${c.category} (${c.count})`}
                        color={fwCategory === c.category ? 'primary' : 'default'}
                        variant={fwCategory === c.category ? 'filled' : 'outlined'}
                        onClick={() => setFwCategory(c.category)}
                      />
                    ))}
                  </Stack>
                )}

                {displayedFrameworks.length === 0 ? (
                  <Alert severity="info">
                    Nenhum framework encontrado para o filtro atual. Limpe a busca ou ative{' '}
                    <strong>Todos os ecossistemas</strong>.
                  </Alert>
                ) : fwViewMode === 'compact' ? (
                  <Stack spacing={0.75} sx={{ maxHeight: 270, overflowY: 'auto', pr: 0.5 }}>
                    {displayedFrameworks.map((fw) => {
                      const meta = liveMeta[fw.id];
                      const downloadsLabel = formatDownloads(meta?.monthlyDownloads ?? null);
                      const isSelected = frameworkId === fw.id;
                      const fwMissingTool =
                        envScan === null
                          ? null
                          : getToolsForFramework(fw.id).find(
                              (tid) => toolStatusMap.get(tid)?.installed === false
                            ) ?? null;
                      return (
                        <Paper
                          key={fw.id}
                          variant="outlined"
                          sx={{
                            borderColor: isSelected ? 'primary.main' : 'divider',
                            bgcolor: isSelected ? 'action.selected' : 'background.paper'
                          }}
                        >
                          <CardActionArea onClick={() => handleSelectFramework(fw)} sx={{ px: 1.5, py: 0.85 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0, flex: 1 }}>
                                <Typography variant="body2" fontWeight={700} noWrap>
                                  {fw.name}
                                </Typography>
                                <Chip size="small" label={fw.category} variant="outlined" sx={{ height: 18, fontSize: '0.68rem' }} />
                                <Typography variant="caption" color="text.secondary" noWrap sx={{ flex: 1 }}>
                                  {fw.tagline}
                                </Typography>
                              </Box>
                              <Stack direction="row" spacing={0.5} alignItems="center" flexShrink={0}>
                                {downloadsLabel && (
                                  <Typography variant="caption" color="primary.main">
                                    {downloadsLabel}
                                  </Typography>
                                )}
                                {meta?.latestVersion && (
                                  <Chip
                                    size="small"
                                    color="primary"
                                    variant="outlined"
                                    label={`v${meta.latestVersion}`}
                                    sx={{ height: 20, fontSize: '0.68rem' }}
                                  />
                                )}
                              </Stack>
                            </Box>
                          </CardActionArea>
                        </Paper>
                      );
                    })}
                  </Stack>
                ) : (
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr' },
                      gap: 1,
                      maxHeight: 270,
                      overflowY: 'auto',
                      pr: 0.5
                    }}
                  >
                    {displayedFrameworks.map((fw) => {
                      const meta = liveMeta[fw.id];
                      const downloadsLabel = formatDownloads(meta?.monthlyDownloads ?? null);
                      const isSelected = frameworkId === fw.id;
                      const fwMissingTool =
                        envScan === null
                          ? null
                          : getToolsForFramework(fw.id).find(
                              (tid) => toolStatusMap.get(tid)?.installed === false
                            ) ?? null;
                      return (
                        <Card
                          key={fw.id}
                          variant="outlined"
                          sx={{
                            borderColor: isSelected ? 'primary.main' : 'divider',
                            bgcolor: isSelected ? 'action.selected' : 'background.paper'
                          }}
                        >
                          <CardActionArea onClick={() => handleSelectFramework(fw)} sx={{ height: '100%' }}>
                            <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}>
                              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 0.75 }}>
                                <Typography variant="subtitle2" fontWeight={700} noWrap>
                                  {fw.name}
                                </Typography>
                                <Stack direction="row" spacing={0.5} alignItems="center" flexShrink={0}>
                                  {fw.recommended && (
                                    <Chip size="small" color="success" variant="outlined" label="Popular" sx={{ height: 18, fontSize: '0.66rem' }} />
                                  )}
                                  {meta?.latestVersion && (
                                    <Chip
                                      size="small"
                                      color="primary"
                                      variant="outlined"
                                      label={`v${meta.latestVersion}`}
                                      sx={{ height: 18, fontSize: '0.66rem' }}
                                    />
                                  )}
                                </Stack>
                              </Box>
                              <Typography
                                variant="caption"
                                color="text.secondary"
                                sx={{
                                  mt: 0.5,
                                  display: '-webkit-box',
                                  WebkitLineClamp: 2,
                                  WebkitBoxOrient: 'vertical',
                                  overflow: 'hidden',
                                  minHeight: '2.4em'
                                }}
                              >
                                {fw.tagline}
                              </Typography>
                              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 0.5, gap: 0.5 }}>
                                <Typography variant="caption" color="text.secondary" noWrap>
                                  {fw.category}
                                </Typography>
                                <Stack direction="row" spacing={0.5} alignItems="center">
                                  {fwMissingTool && (
                                    <Chip
                                      size="small"
                                      color="warning"
                                      variant="outlined"
                                      label={`Falta: ${toolStatusMap.get(fwMissingTool)?.name ?? fwMissingTool}`}
                                      sx={{ height: 18, fontSize: '0.65rem' }}
                                    />
                                  )}
                                  {downloadsLabel && (
                                    <Typography variant="caption" color="primary.main" noWrap>
                                      {downloadsLabel}
                                    </Typography>
                                  )}
                                  {meta?.homepage && (
                                    <Tooltip title="Site oficial">
                                      <IconButton
                                        size="small"
                                        sx={{ p: 0.25 }}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          void window.nexus.openExternalUrl(meta.homepage!);
                                        }}
                                      >
                                        <OpenInNewIcon sx={{ fontSize: 13 }} />
                                      </IconButton>
                                    </Tooltip>
                                  )}
                                </Stack>
                              </Box>
                            </CardContent>
                          </CardActionArea>
                        </Card>
                      );
                    })}
                  </Box>
                )}
              </Box>

              <Box>
                <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ mb: 1, display: 'block' }}>
                  4. BANCO DE DADOS, ORM, ESTILO, AUTH E VERSÃO
                </Typography>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 1fr', md: '1fr 1fr 1fr 1fr' },
                    gap: 1.5
                  }}
                >
                  <FormControl size="small" fullWidth>
                    <InputLabel>Banco de Dados</InputLabel>
                    <Select
                      label="Banco de Dados"
                      value={database}
                      renderValue={(val) =>
                        availableDatabases.find((d) => d.id === val)?.label ?? val
                      }
                      MenuProps={SELECT_MENU_PROPS}
                      onChange={(e) => setDatabase(e.target.value as DatabaseOptionId)}
                    >
                      {availableDatabases.map((db) =>
                        renderRichMenuItem(db.id, db.label, DB_DESC[db.id] ?? '')
                      )}
                    </Select>
                  </FormControl>

                  <FormControl
                    size="small"
                    fullWidth
                    disabled={availableOrms.length <= 1 && availableOrms[0]?.id === 'none'}
                  >
                    <InputLabel>ORM / Driver</InputLabel>
                    <Select
                      label="ORM / Driver"
                      value={orm}
                      renderValue={(val) => availableOrms.find((o) => o.id === val)?.label ?? val}
                      MenuProps={SELECT_MENU_PROPS}
                      onChange={(e) => setOrm(e.target.value as OrmOptionId)}
                    >
                      {availableOrms.map((o) =>
                        renderRichMenuItem(o.id, o.label, ORM_DESC[o.id] ?? '', addonVersions[o.id])
                      )}
                    </Select>
                  </FormControl>

                  <FormControl size="small" fullWidth disabled={availableStyling.length <= 1}>
                    <InputLabel>Estilização / UI</InputLabel>
                    <Select
                      label="Estilização / UI"
                      value={styling}
                      renderValue={(val) =>
                        availableStyling.find((s) => s.id === val)?.label ?? val
                      }
                      MenuProps={SELECT_MENU_PROPS}
                      onChange={(e) => setStyling(e.target.value as StylingOptionId)}
                    >
                      {availableStyling.map((s) =>
                        renderRichMenuItem(
                          s.id,
                          s.label,
                          STYLING_DESC[s.id] ?? '',
                          addonVersions[s.id]
                        )
                      )}
                    </Select>
                  </FormControl>

                  <FormControl size="small" fullWidth disabled={availableAuth.length <= 1}>
                    <InputLabel>Autenticação</InputLabel>
                    <Select
                      label="Autenticação"
                      value={auth}
                      renderValue={(val) => availableAuth.find((a) => a.id === val)?.label ?? val}
                      MenuProps={SELECT_MENU_PROPS}
                      onChange={(e) => setAuth(e.target.value as AuthOptionId)}
                    >
                      {availableAuth.map((a) =>
                        renderRichMenuItem(a.id, a.label, AUTH_DESC[a.id] ?? '', addonVersions[a.id])
                      )}
                    </Select>
                  </FormControl>

                  <FormControl
                    size="small"
                    fullWidth
                    disabled={!selectedFramework || selectedFramework.supportedPackageManagers.length <= 1}
                  >
                    <InputLabel>Gerenciador</InputLabel>
                    <Select
                      label="Gerenciador"
                      value={packageManager}
                      onChange={(e) => setPackageManager(e.target.value as PackageManager)}
                    >
                      {(selectedFramework?.supportedPackageManagers ?? ['npm']).map((pm) => {
                        const pmMeta = toolStatusMap.get(pm as SystemToolId);
                        const pmDesc = !pmMeta
                          ? 'Gerenciador de pacotes'
                          : !pmMeta.installed
                            ? 'Não instalado (será instalado automaticamente)'
                            : pmMeta.status === 'outdated'
                              ? `v${pmMeta.installedVersion ?? '?'} (atualização v${pmMeta.latestVersion} disponível)`
                              : `Instalado (v${pmMeta.installedVersion ?? 'ok'})`;
                        return renderRichMenuItem(
                          pm,
                          pm,
                          pmDesc,
                          pmMeta?.installed ? pmMeta.installedVersion ?? undefined : undefined
                        );
                      })}
                    </Select>
                  </FormControl>

                  <FormControl size="small" fullWidth>
                    <InputLabel>Versão</InputLabel>
                    <Select
                      label="Versão"
                      value={versionMode}
                      onChange={(e) => setVersionMode(e.target.value as ProjectVersionMode)}
                    >
                      <MenuItem value="latest" aria-label="Última versão (latest)">
                        Última versão (latest)
                      </MenuItem>
                      <MenuItem value="pinned" aria-label="Fixar versão específica">
                        Fixar versão específica
                      </MenuItem>
                    </Select>
                  </FormControl>

                  <FormControl size="small" fullWidth>
                    <InputLabel>Linter / Formatter</InputLabel>
                    <Select
                      label="Linter / Formatter"
                      value={linter}
                      renderValue={(val) => LINTER_OPTIONS.find((l) => l.id === val)?.label ?? val}
                      MenuProps={SELECT_MENU_PROPS}
                      onChange={(e) => setLinter(e.target.value as LinterOptionId)}
                    >
                      {LINTER_OPTIONS.map((l) =>
                        renderRichMenuItem(
                          l.id,
                          l.label,
                          LINTER_DESC[l.id] ?? '',
                          addonVersions[l.id]
                        )
                      )}
                    </Select>
                  </FormControl>

                  <FormControl size="small" fullWidth>
                    <InputLabel>Licença</InputLabel>
                    <Select
                      label="Licença"
                      value={license}
                      renderValue={(val) => LICENSE_OPTIONS.find((l) => l.id === val)?.label ?? val}
                      MenuProps={SELECT_MENU_PROPS}
                      onChange={(e) => setLicense(e.target.value as LicenseOptionId)}
                    >
                      {LICENSE_OPTIONS.map((lic) =>
                        renderRichMenuItem(lic.id, lic.label, LICENSE_DESC[lic.id] ?? '')
                      )}
                    </Select>
                  </FormControl>
                </Box>

                {versionMode === 'pinned' && (
                  <Autocomplete
                    freeSolo
                    size="small"
                    sx={{ mt: 1.5 }}
                    loading={loadingVersions}
                    options={packageVersions}
                    getOptionLabel={(opt) => (typeof opt === 'string' ? opt : opt.version)}
                    inputValue={pinnedVersion}
                    onInputChange={(_e, newVal) => setPinnedVersion(newVal)}
                    renderOption={(props, opt) => (
                      <Box component="li" {...props} key={opt.version} sx={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                        <Typography variant="body2" fontFamily="monospace">
                          {opt.version}
                        </Typography>
                        {opt.tag && (
                          <Chip size="small" label={opt.tag} color="primary" variant="outlined" sx={{ height: 18, fontSize: '0.68rem' }} />
                        )}
                      </Box>
                    )}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label="Versão fixada (selecione da lista ao vivo ou digite)"
                        placeholder={liveMeta[frameworkId]?.latestVersion ?? 'Ex: 15.1.0'}
                      />
                    )}
                  />
                )}

                <TextField
                  size="small"
                  fullWidth
                  sx={{ mt: 1.5 }}
                  label="Descrição (opcional)"
                  placeholder="Ex: API REST com Prisma e SQLite"
                  value={projectDescription}
                  onChange={(e) => setProjectDescription(e.target.value)}
                />

                <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap" sx={{ mt: 1 }}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={includeDocker}
                        onChange={(e) => setIncludeDocker(e.target.checked)}
                      />
                    }
                    label="Incluir Dockerfile / docker-compose"
                  />
                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={includeTests}
                        onChange={(e) => setIncludeTests(e.target.checked)}
                      />
                    }
                    label="Incluir setup de testes"
                  />
                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={includeCi}
                        onChange={(e) => setIncludeCi(e.target.checked)}
                      />
                    }
                    label="Incluir GitHub Actions CI"
                  />
                  <Box sx={{ flexGrow: 1 }} />
                  <Button
                    size="small"
                    variant="text"
                    startIcon={<SearchIcon />}
                    onClick={handleSearchTemplatesForStack}
                  >
                    Buscar templates públicos desta stack
                  </Button>
                </Stack>
              </Box>
            </>
          )}

          {modeTab === 1 && (
            <Stack spacing={1.5}>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <TextField
                  size="small"
                  label="Usuário do GitHub"
                  value={userSearchName}
                  onChange={(e) => setUserSearchName(e.target.value)}
                  sx={{ minWidth: 200 }}
                />
                <Button
                  variant="outlined"
                  startIcon={loadingUserTemplates ? <CircularProgress size={14} /> : <RefreshIcon />}
                  onClick={() => void loadUserTemplates(true)}
                  disabled={loadingUserTemplates}
                >
                  Buscar no GitHub
                </Button>
                <FormControlLabel
                  control={
                    <Switch
                      size="small"
                      checked={includeAllRepos}
                      onChange={(e) => setIncludeAllRepos(e.target.checked)}
                    />
                  }
                  label="Mostrar todos os repositórios"
                />
                <Box sx={{ flexGrow: 1 }} />
                <Typography variant="caption" color="text.secondary" fontWeight={600}>
                  Exibindo {pagedUserTemplates.visibleItems.length} de {filteredUserTemplates.length}
                </Typography>
                <ToggleButtonGroup
                  size="small"
                  exclusive
                  value={userViewMode}
                  onChange={(_e, next: 'grid' | 'compact' | null) => next && setUserViewMode(next)}
                >
                  <ToggleButton value="grid" aria-label="Grade de repositórios">
                    <GridViewIcon fontSize="small" />
                  </ToggleButton>
                  <ToggleButton value="compact" aria-label="Lista compacta de repositórios">
                    <ViewListIcon fontSize="small" />
                  </ToggleButton>
                </ToggleButtonGroup>
              </Stack>

              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <TextField
                  size="small"
                  placeholder="Filtrar repositórios por nome, descrição ou tópico..."
                  value={userFilterText}
                  onChange={(e) => {
                    setUserFilterText(e.target.value);
                    setUserPage(1);
                  }}
                  sx={{ minWidth: 240, flex: 1 }}
                  slotProps={{
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <SearchIcon fontSize="small" color="action" />
                        </InputAdornment>
                      ),
                      endAdornment: userFilterText ? (
                        <InputAdornment position="end">
                          <IconButton size="small" onClick={() => setUserFilterText('')}>
                            <ClearIcon fontSize="small" />
                          </IconButton>
                        </InputAdornment>
                      ) : undefined
                    }
                  }}
                />
                <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                  {(
                    [
                      ['smart', 'Templates'],
                      ['updated', 'Recentes'],
                      ['stars', 'Estrelas'],
                      ['name', 'A–Z']
                    ] as const
                  ).map(([id, label]) => (
                    <Chip
                      key={id}
                      size="small"
                      label={label}
                      color={userSortBy === id ? 'primary' : 'default'}
                      variant={userSortBy === id ? 'filled' : 'outlined'}
                      onClick={() => setUserSortBy(id)}
                    />
                  ))}
                </Stack>
              </Stack>

              {userTemplateLanguages.length > 0 && (
                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                  <Chip
                    size="small"
                    label={`Todas (${userTemplates.length})`}
                    color={userLangFilter === 'all' ? 'primary' : 'default'}
                    variant={userLangFilter === 'all' ? 'filled' : 'outlined'}
                    onClick={() => {
                      setUserLangFilter('all');
                      setUserPage(1);
                    }}
                  />
                  {userTemplateLanguages.map((item) => (
                    <Chip
                      key={item.language}
                      size="small"
                      label={`${item.language} (${item.count})`}
                      color={userLangFilter === item.language ? 'primary' : 'default'}
                      variant={userLangFilter === item.language ? 'filled' : 'outlined'}
                      onClick={() => {
                        setUserLangFilter(item.language);
                        setUserPage(1);
                      }}
                    />
                  ))}
                </Stack>
              )}

              {userTemplatesError && <Alert severity="error">{userTemplatesError}</Alert>}

              {!loadingUserTemplates && userTemplates.length === 0 && !userTemplatesError && (
                <Alert severity="info">
                  Nenhum repositório template detectado para <strong>{userSearchName}</strong>.
                  Ative &quot;Mostrar todos os repositórios&quot; ou marque um repositório como
                  Template no GitHub.
                </Alert>
              )}

              {userViewMode === 'compact' ? (
                <Stack spacing={0.75} sx={{ maxHeight: 360, overflowY: 'auto', pr: 0.5 }}>
                  {pagedUserTemplates.visibleItems.map((repo) =>
                    renderTemplateCard(
                      repo,
                      selectedUserTemplate?.id === repo.id,
                      () => setSelectedUserTemplate(repo),
                      true
                    )
                  )}
                </Stack>
              ) : (
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
                    gap: 1,
                    maxHeight: 360,
                    overflowY: 'auto',
                    pr: 0.5
                  }}
                >
                  {pagedUserTemplates.visibleItems.map((repo) =>
                    renderTemplateCard(
                      repo,
                      selectedUserTemplate?.id === repo.id,
                      () => setSelectedUserTemplate(repo),
                      false
                    )
                  )}
                </Box>
              )}

              {pagedUserTemplates.hasMore && (
                <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                  <Button size="small" onClick={() => setUserPage((p) => p + 1)}>
                    Mostrar mais (+{pagedUserTemplates.remainingCount})
                  </Button>
                </Box>
              )}
            </Stack>
          )}

          {modeTab === 2 && (
            <Stack spacing={1.5}>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <Chip
                  size="small"
                  icon={<GitHubIcon fontSize="small" />}
                  label="Repositórios GitHub"
                  color={publicSource === 'github' ? 'primary' : 'default'}
                  variant={publicSource === 'github' ? 'filled' : 'outlined'}
                  onClick={() => setPublicSource('github')}
                />
                <Chip
                  size="small"
                  icon={<PublicIcon fontSize="small" />}
                  label="Starters Oficiais (npm API)"
                  color={publicSource === 'npm' ? 'primary' : 'default'}
                  variant={publicSource === 'npm' ? 'filled' : 'outlined'}
                  onClick={() => setPublicSource('npm')}
                />
                <Box sx={{ flexGrow: 1 }} />
                {publicSource === 'github' && (
                  <>
                    <Typography variant="caption" color="text.secondary" fontWeight={600}>
                      Exibindo {pagedPublicTemplates.visibleItems.length} de {filteredPublicTemplates.length}
                    </Typography>
                    <ToggleButtonGroup
                      size="small"
                      exclusive
                      value={publicViewMode}
                      onChange={(_e, next: 'grid' | 'compact' | null) =>
                        next && setPublicViewMode(next)
                      }
                    >
                      <ToggleButton value="grid" aria-label="Grade de templates públicos">
                        <GridViewIcon fontSize="small" />
                      </ToggleButton>
                      <ToggleButton value="compact" aria-label="Lista compacta de templates públicos">
                        <ViewListIcon fontSize="small" />
                      </ToggleButton>
                    </ToggleButtonGroup>
                  </>
                )}
              </Stack>

              <Stack direction="row" spacing={0.75} sx={{ overflowX: 'auto', pb: 0.5 }}>
                {PUBLIC_TEMPLATE_QUICK_TOPICS.map((topic) => (
                  <Chip
                    key={topic.id}
                    size="small"
                    label={topic.label}
                    variant={publicQuery === topic.query ? 'filled' : 'outlined'}
                    color="secondary"
                    onClick={() => {
                      setPublicQuery(topic.query);
                      void runPublicSearch(topic.query, false);
                    }}
                    sx={{ flexShrink: 0 }}
                  />
                ))}
              </Stack>

              <Stack direction="row" spacing={1}>
                <TextField
                  size="small"
                  fullWidth
                  label="Buscar templates populares no GitHub ou starters npm (ex: nextjs prisma, fastapi, tauri)"
                  value={publicQuery}
                  onChange={(e) => setPublicQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void runPublicSearch(publicQuery, true);
                  }}
                />
                <Button
                  variant="contained"
                  startIcon={loadingPublicTemplates ? <CircularProgress size={14} /> : <SearchIcon />}
                  onClick={() => void runPublicSearch(publicQuery, true)}
                  disabled={loadingPublicTemplates}
                >
                  Buscar
                </Button>
              </Stack>

              {publicSource === 'github' && (
                <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" flexWrap="wrap" useFlexGap>
                  <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                    <Chip
                      size="small"
                      label={`Todas (${publicTemplates.length})`}
                      color={publicLangFilter === 'all' ? 'primary' : 'default'}
                      variant={publicLangFilter === 'all' ? 'filled' : 'outlined'}
                      onClick={() => {
                        setPublicLangFilter('all');
                        setPublicPage(1);
                      }}
                    />
                    {publicTemplateLanguages.map((item) => (
                      <Chip
                        key={item.language}
                        size="small"
                        label={`${item.language} (${item.count})`}
                        color={publicLangFilter === item.language ? 'primary' : 'default'}
                        variant={publicLangFilter === item.language ? 'filled' : 'outlined'}
                        onClick={() => {
                          setPublicLangFilter(item.language);
                          setPublicPage(1);
                        }}
                      />
                    ))}
                  </Stack>

                  <Stack direction="row" spacing={0.5}>
                    <Chip
                      size="small"
                      label="Mais estrelas"
                      color={publicSortBy === 'stars' ? 'primary' : 'default'}
                      variant={publicSortBy === 'stars' ? 'filled' : 'outlined'}
                      onClick={() => setPublicSortBy('stars')}
                    />
                    <Chip
                      size="small"
                      label="Mais recentes"
                      color={publicSortBy === 'updated' ? 'primary' : 'default'}
                      variant={publicSortBy === 'updated' ? 'filled' : 'outlined'}
                      onClick={() => setPublicSortBy('updated')}
                    />
                  </Stack>
                </Stack>
              )}

              {publicTemplatesError && <Alert severity="error">{publicTemplatesError}</Alert>}

              {publicSource === 'github' ? (
                <>
                  {publicViewMode === 'compact' ? (
                    <Stack spacing={0.75} sx={{ maxHeight: 360, overflowY: 'auto', pr: 0.5 }}>
                      {pagedPublicTemplates.visibleItems.map((repo) =>
                        renderTemplateCard(
                          repo,
                          selectedPublicTemplate?.id === repo.id,
                          () => setSelectedPublicTemplate(repo),
                          true
                        )
                      )}
                    </Stack>
                  ) : (
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
                        gap: 1,
                        maxHeight: 360,
                        overflowY: 'auto',
                        pr: 0.5
                      }}
                    >
                      {pagedPublicTemplates.visibleItems.map((repo) =>
                        renderTemplateCard(
                          repo,
                          selectedPublicTemplate?.id === repo.id,
                          () => setSelectedPublicTemplate(repo),
                          false
                        )
                      )}
                    </Box>
                  )}

                  {pagedPublicTemplates.hasMore && (
                    <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                      <Button size="small" onClick={() => setPublicPage((p) => p + 1)}>
                        Mostrar mais (+{pagedPublicTemplates.remainingCount})
                      </Button>
                    </Box>
                  )}
                </>
              ) : (
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
                    gap: 1,
                    maxHeight: 360,
                    overflowY: 'auto',
                    pr: 0.5
                  }}
                >
                  {filteredNpmStarters.map((pkg) => {
                    const isSelected = Boolean(
                      pkg.fullName && selectedPublicTemplate?.fullName === pkg.fullName
                    );
                    const selectable = Boolean(pkg.cloneUrl && pkg.fullName);
                    return (
                      <Card
                        key={pkg.name}
                        variant="outlined"
                        sx={{
                          borderColor: isSelected ? 'primary.main' : 'divider',
                          bgcolor: isSelected ? 'action.selected' : 'background.paper',
                          opacity: selectable ? 1 : 0.72
                        }}
                      >
                        <CardActionArea
                          disabled={!selectable}
                          onClick={() => handleSelectNpmStarter(pkg)}
                          sx={{ p: 1.25, height: '100%' }}
                        >
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                            <Typography variant="subtitle2" fontWeight={700} noWrap>
                              {pkg.name}
                            </Typography>
                            <Stack direction="row" spacing={0.5} alignItems="center">
                              <Chip size="small" color="primary" variant="outlined" label={`v${pkg.version}`} sx={{ height: 18, fontSize: '0.68rem' }} />
                              <Tooltip title="Abrir no npm">
                                <IconButton
                                  size="small"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void window.nexus.openExternalUrl(pkg.npmUrl);
                                  }}
                                >
                                  <OpenInNewIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            </Stack>
                          </Box>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{
                              mt: 0.5,
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden'
                            }}
                          >
                            {pkg.description || 'Sem descrição'}
                          </Typography>
                          <Typography variant="caption" color={selectable ? 'success.main' : 'text.secondary'} display="block" sx={{ mt: 0.5 }}>
                            {selectable ? `GitHub: ${pkg.fullName}` : 'Sem repositório GitHub vinculável'}
                          </Typography>
                        </CardActionArea>
                      </Card>
                    );
                  })}
                </Box>
              )}
            </Stack>
          )}

          <Divider />

          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 1 }}>
              <Typography variant="caption" fontWeight={700} color="text.secondary">
                DESTINO E OPÇÕES DE CRIAÇÃO
              </Typography>
              {preflight.length > 0 && (
                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                  {preflight.map((item) => (
                    <Tooltip
                      key={item.tool}
                      title={
                        item.available
                          ? `${item.tool}: ${item.version}`
                          : `${item.tool} não encontrado no PATH`
                      }
                    >
                      <Chip
                        size="small"
                        color={item.available ? 'success' : 'warning'}
                        variant="outlined"
                        label={`${item.tool} ${item.available ? '✓' : '!'}`}
                      />
                    </Tooltip>
                  ))}
                </Stack>
              )}
            </Box>

            {missingRequiredTools.length > 0 && (
              <Alert
                severity="warning"
                sx={{ mb: 1.5 }}
                action={
                  <Button
                    size="small"
                    color="inherit"
                    variant="outlined"
                    startIcon={<DownloadIcon fontSize="small" />}
                    disabled={managingTools || creating}
                    onClick={() =>
                      void handleInstallTools(missingRequiredTools.map((t) => t.id))
                    }
                  >
                    Apenas instalar recursos
                  </Button>
                }
              >
                Recursos ausentes para este projeto:{' '}
                <strong>{missingRequiredTools.map((t) => t.name).join(', ')}</strong>. Você pode
                instalar apenas os recursos agora ou clicar no botão abaixo para instalar e criar o
                projeto automaticamente.
              </Alert>
            )}

            {missingRequiredTools.length === 0 && outdatedStackTools.length > 0 && (
              <Alert
                severity="info"
                sx={{ mb: 1.5 }}
                action={
                  <Button
                    size="small"
                    color="inherit"
                    variant="outlined"
                    startIcon={<SystemUpdateAltIcon fontSize="small" />}
                    disabled={managingTools || creating}
                    onClick={() =>
                      void handleUpdateTools(outdatedStackTools.map((t) => t.id))
                    }
                  >
                    Atualizar recursos da stack
                  </Button>
                }
              >
                Atualizações disponíveis para esta stack:{' '}
                {outdatedStackTools
                  .map((t) => `${t.name} (v${t.installedVersion} → v${t.latestVersion})`)
                  .join(', ')}
                .
              </Alert>
            )}
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: '1fr 1.6fr' },
                gap: 1.5
              }}
            >
              <TextField
                size="small"
                label="Nome do projeto"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                helperText={`Pasta: ${sanitizedName}`}
              />
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
                <TextField
                  size="small"
                  fullWidth
                  label="Pasta pai de destino"
                  placeholder="Ex: C:\Projetos\Pessoais"
                  value={parentDir}
                  onChange={(e) => setParentDir(e.target.value)}
                />
                <Button
                  variant="outlined"
                  startIcon={<FolderOpenIcon />}
                  onClick={() => void handlePickParentDir()}
                  sx={{ whiteSpace: 'nowrap', height: 40 }}
                >
                  Escolher
                </Button>
              </Box>
            </Box>

            <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap" sx={{ mt: 1 }}>
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={installDeps}
                    onChange={(e) => setInstallDeps(e.target.checked)}
                  />
                }
                label="Instalar dependências automaticamente"
              />
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={initGit}
                    onChange={(e) => setInitGit(e.target.checked)}
                  />
                }
                label="Inicializar repositório Git"
              />
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={autoOpenInNexus}
                    onChange={(e) => setAutoOpenInNexus(e.target.checked)}
                  />
                }
                label="Abrir projeto no Nexus ao concluir"
              />
              <Box sx={{ flexGrow: 1 }} />
              <Button
                size="small"
                endIcon={previewOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                onClick={() => setPreviewOpen((v) => !v)}
              >
                Pré-visualizar plano
              </Button>
            </Stack>

            <Collapse in={previewOpen}>
              {previewPlan && (
                <Box
                  sx={{
                    mt: 1,
                    p: 1.5,
                    borderRadius: 1,
                    bgcolor: 'action.hover',
                    fontFamily: 'monospace',
                    fontSize: '0.78rem'
                  }}
                >
                  <Typography variant="caption" fontWeight={700} display="block" gutterBottom>
                    Destino: {previewPlan.targetDir}
                  </Typography>
                  {previewPlan.commands.map((c, i) => (
                    <div key={`${c.label}-${i}`}>
                      [{i + 1}] {c.command}
                    </div>
                  ))}
                  {previewPlan.files.length > 0 && (
                    <Box sx={{ mt: 0.75 }}>
                      Arquivos gerados: {previewPlan.files.map((f) => f.relativePath).join(', ')}
                    </Box>
                  )}
                </Box>
              )}
            </Collapse>
          </Box>

          {(creating || managingTools || progress || toolProgress || toolError || result) && (
            <Box sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                <Typography variant="subtitle2" fontWeight={700}>
                  {managingTools
                    ? toolProgress?.message ?? 'Gerenciando recursos...'
                    : progress?.message ??
                      toolProgress?.message ??
                      (result?.ok ? 'Concluído' : toolError ? 'Erro nos recursos' : 'Erro')}
                </Typography>
                {(result?.ok || (!managingTools && toolProgress?.phase === 'done' && !result)) && (
                  <CheckCircleIcon color="success" fontSize="small" />
                )}
              </Box>
              {(creating || managingTools) && <LinearProgress sx={{ mb: 1 }} />}
              {logs.length > 0 && (
                <Box
                  sx={{
                    maxHeight: 140,
                    overflowY: 'auto',
                    p: 1,
                    borderRadius: 1,
                    bgcolor: 'background.default',
                    fontFamily: 'monospace',
                    fontSize: '0.75rem',
                    whiteSpace: 'pre-wrap'
                  }}
                >
                  {logs.join('')}
                </Box>
              )}
              {toolError && (
                <Alert severity="error" sx={{ mt: 1 }}>
                  {toolError}
                </Alert>
              )}
              {result && !result.ok && (
                <Alert severity="error" sx={{ mt: 1 }}>
                  {result.error}
                </Alert>
              )}
              {result?.ok && (
                <Alert
                  severity="success"
                  sx={{ mt: 1 }}
                  action={
                    result.projectPath ? (
                      <Stack direction="row" spacing={0.5}>
                        <Button
                          size="small"
                          color="inherit"
                          onClick={() => void window.nexus.openInTerminal(result.projectPath!)}
                        >
                          Terminal
                        </Button>
                        <Button
                          size="small"
                          color="inherit"
                          onClick={() => {
                            void scanTarget(result.projectPath!).then(() => setOpen(false));
                          }}
                        >
                          Abrir no Nexus
                        </Button>
                      </Stack>
                    ) : undefined
                  }
                >
                  Projeto criado em <code>{result.projectPath}</code>
                </Alert>
              )}
            </Box>
          )}
        </Stack>
      </DialogContent>

      <DialogActions>
        <Button onClick={() => setOpen(false)} disabled={creating || managingTools}>
          Fechar
        </Button>
        <Button
          variant="contained"
          color={createBtnMeta.needsInstall ? 'warning' : 'primary'}
          startIcon={
            creating || managingTools ? (
              <CircularProgress size={16} />
            ) : createBtnMeta.needsInstall ? (
              <DownloadIcon />
            ) : (
              <AddIcon />
            )
          }
          disabled={!canCreate}
          onClick={() => void handleCreate()}
        >
          {managingTools
            ? 'Instalando recursos...'
            : creating
              ? 'Criando projeto...'
              : createBtnMeta.label}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
