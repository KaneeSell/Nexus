import AccountTreeIcon from '@mui/icons-material/AccountTree';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import CheckIcon from '@mui/icons-material/Check';
import CodeIcon from '@mui/icons-material/Code';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import FolderOpenIcon from '@mui/icons-material/FolderOpen';
import HistoryIcon from '@mui/icons-material/History';
import HomeIcon from '@mui/icons-material/Home';
import TerminalIcon from '@mui/icons-material/Terminal';
import {
  alpha,
  Box,
  Button,
  Chip,
  CssBaseline,
  Divider,
  IconButton,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  ThemeProvider,
  Tooltip,
  Typography
} from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import {
  getPackageManagerMeta,
  NEXUS_DESIGN_TOKENS,
  NEXUS_FONTS
} from '../../shared/designSystem';
import type { PipelineDTO, SavePipelineInput } from '../../shared/types';
import { HistoryTab } from './components/HistoryTab';
import { HomeScreen } from './components/HomeScreen';
import { CommandPaletteDialog } from './components/CommandPaletteDialog';
import { NewProjectDialog } from './components/NewProjectDialog';
import { PipelineEditorDialog } from './components/PipelineEditorDialog';
import { PipelinesTab } from './components/PipelinesTab';
import { ProjectSidebar } from './components/ProjectSidebar';
import { RunnerConsole } from './components/RunnerConsole';
import { ScanProgressBanner } from './components/ScanProgressBanner';
import { ScriptsTab } from './components/ScriptsTab';
import { SettingsDialog } from './components/SettingsDialog';
import { TopBar } from './components/TopBar';
import { UpdateBanner } from './components/UpdateBanner';
import { useNexusStore } from './store/useNexusStore';
import { createNexusTheme } from './theme';

export function App() {
  const themeMode = useNexusStore((s) => s.themeMode);
  const projects = useNexusStore((s) => s.projects);
  const pipelines = useNexusStore((s) => s.pipelines);
  const runHistory = useNexusStore((s) => s.runHistory);
  const selectedProjectId = useNexusStore((s) => s.selectedProjectId);
  const currentTarget = useNexusStore((s) => s.currentTarget);
  const isScanning = useNexusStore((s) => s.isScanning);
  const detectedTools = useNexusStore((s) => s.detectedTools);
  const tabIndex = useNexusStore((s) => s.activeTab);
  const activeView = useNexusStore((s) => s.activeView);

  const initApp = useNexusStore((s) => s.initApp);
  const applyLaunchOptions = useNexusStore((s) => s.applyLaunchOptions);
  const scanTarget = useNexusStore((s) => s.scanTarget);
  const pickAndScanFolder = useNexusStore((s) => s.pickAndScanFolder);
  const savePipeline = useNexusStore((s) => s.savePipeline);
  const setTabIndex = useNexusStore((s) => s.setActiveTab);
  const setActiveView = useNexusStore((s) => s.setActiveView);
  const setCommandPaletteOpen = useNexusStore((s) => s.setCommandPaletteOpen);
  const handleScanProgress = useNexusStore((s) => s.handleScanProgress);
  const handleRunLog = useNexusStore((s) => s.handleRunLog);
  const handleRunStatus = useNexusStore((s) => s.handleRunStatus);
  const handleStepStatus = useNexusStore((s) => s.handleStepStatus);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPipeline, setEditingPipeline] = useState<PipelineDTO | null>(null);
  const [prefillScripts, setPrefillScripts] = useState<string[] | undefined>(undefined);
  const [ideMenuAnchor, setIdeMenuAnchor] = useState<HTMLElement | null>(null);
  const [aiMenuAnchor, setAiMenuAnchor] = useState<HTMLElement | null>(null);
  const [copiedPath, setCopiedPath] = useState(false);

  const ideTools = useMemo(
    () => detectedTools.filter((t) => t.category === 'ide'),
    [detectedTools]
  );
  const aiCliTools = useMemo(
    () => detectedTools.filter((t) => t.category === 'ai_cli'),
    [detectedTools]
  );

  const theme = useMemo(() => createNexusTheme(themeMode), [themeMode]);
  const tokens = NEXUS_DESIGN_TOKENS[themeMode];

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId]
  );

  useEffect(() => {
    const offScan = window.nexus.onScanProgress(handleScanProgress);
    const offLog = window.nexus.onRunLog(handleRunLog);
    const offStatus = window.nexus.onRunStatus(handleRunStatus);
    const offStep = window.nexus.onStepStatus(handleStepStatus);
    const offOpenTarget = window.nexus.onOpenTarget((targetPath) => {
      void scanTarget(targetPath);
    });
    const offLaunchOptions = window.nexus.onLaunchOptions((options) => {
      void applyLaunchOptions(options);
    });

    void initApp();

    return () => {
      offScan();
      offLog();
      offStatus();
      offStep();
      offOpenTarget();
      offLaunchOptions();
    };
  }, [
    applyLaunchOptions,
    handleRunLog,
    handleRunStatus,
    handleScanProgress,
    handleStepStatus,
    initApp,
    scanTarget
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!useNexusStore.getState().commandPaletteOpen);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setCommandPaletteOpen]);

  const handleOpenNewPipeline = (scriptsPrefill?: string[]): void => {
    setEditingPipeline(null);
    setPrefillScripts(scriptsPrefill);
    setEditorOpen(true);
  };

  const handleEditPipeline = (pipeline: PipelineDTO): void => {
    setEditingPipeline(pipeline);
    setPrefillScripts(undefined);
    setEditorOpen(true);
  };

  const handleSavePipeline = async (input: SavePipelineInput): Promise<void> => {
    await savePipeline(input);
    setTabIndex(1);
  };

  const handleCopyProjectPath = async (projectPath: string): Promise<void> => {
    await navigator.clipboard.writeText(projectPath);
    setCopiedPath(true);
    setTimeout(() => setCopiedPath(false), 1800);
  };

  const showHomeScreen = activeView === 'home' || (!currentTarget && !isScanning);
  const showSidebar = !showHomeScreen || projects.length > 0;

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box
        sx={{
          height: '100vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          bgcolor: 'background.default'
        }}
      >
        <TopBar />
        <UpdateBanner />
        <ScanProgressBanner />

        <Box sx={{ flex: 1, display: 'flex', minHeight: 0 }}>
          {showSidebar && <ProjectSidebar />}

          <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <Box sx={{ flex: 1, overflowY: 'auto', p: { xs: 2, md: 3 } }}>
              {showHomeScreen ? (
                <HomeScreen />
              ) : !selectedProject ? (
                <Paper
                  variant="outlined"
                  sx={{
                    p: 4,
                    textAlign: 'center',
                    maxWidth: 560,
                    mx: 'auto',
                    mt: 4,
                    borderRadius: 3
                  }}
                >
                  <Typography variant="h6" gutterBottom>
                    {isScanning ? 'Analisando workspace...' : 'Nenhum projeto encontrado nesta pasta'}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                    {isScanning
                      ? 'Consultando diretórios e indexando scripts e pipelines no SQLite...'
                      : 'Selecione um projeto na barra lateral, escolha outra pasta ou volte para a tela inicial.'}
                  </Typography>
                  {!isScanning && (
                    <Stack direction="row" spacing={1} justifyContent="center">
                      <Button
                        variant="outlined"
                        startIcon={<HomeIcon />}
                        onClick={() => setActiveView('home')}
                      >
                        Voltar ao Início
                      </Button>
                      <Button
                        variant="contained"
                        startIcon={<FolderOpenIcon />}
                        onClick={() => void pickAndScanFolder()}
                      >
                        Abrir Outra Pasta
                      </Button>
                    </Stack>
                  )}
                </Paper>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.25 }}>
                  {/* Project Cockpit Hero Header */}
                  <Paper
                    variant="outlined"
                    sx={{
                      p: 2.5,
                      borderRadius: 2.5,
                      backgroundImage: tokens.heroGlow
                    }}
                  >
                    <Box
                      sx={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        flexWrap: 'wrap',
                        gap: 2
                      }}
                    >
                      <Box sx={{ minWidth: 0 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 0.75 }}>
                          <Typography variant="h5" fontWeight={700}>
                            {selectedProject.name}
                          </Typography>
                          {selectedProject.version && (
                            <Chip
                              size="small"
                              label={`v${selectedProject.version}`}
                              sx={{ fontFamily: NEXUS_FONTS.mono, fontSize: '0.72rem' }}
                            />
                          )}
                          {(() => {
                            const pmMeta = getPackageManagerMeta(selectedProject.packageManager);
                            return (
                              <Chip
                                size="small"
                                label={pmMeta.label}
                                sx={{
                                  fontFamily: NEXUS_FONTS.mono,
                                  fontSize: '0.72rem',
                                  color: pmMeta.color,
                                  bgcolor: pmMeta.tint,
                                  border: `1px solid ${alpha(pmMeta.color, 0.32)}`
                                }}
                              />
                            );
                          })()}
                          {selectedProject.adapterType === 'node' && (
                            <Chip
                              size="small"
                              variant="outlined"
                              color={selectedProject.hasNodeModules ? 'success' : 'warning'}
                              label={
                                selectedProject.hasNodeModules
                                  ? 'node_modules pronto'
                                  : 'sem node_modules'
                              }
                            />
                          )}
                          {selectedProject.gitStatus?.isRepo && (
                            <Chip
                              size="small"
                              variant="outlined"
                              color={selectedProject.gitStatus.clean ? 'success' : 'warning'}
                              label={selectedProject.gitStatus.summary}
                              sx={{ fontFamily: NEXUS_FONTS.mono, fontSize: '0.72rem' }}
                            />
                          )}
                          {selectedProject.agentContextFiles &&
                            selectedProject.agentContextFiles.length > 0 && (
                              <Tooltip
                                title={`Instruções de IA detectadas: ${selectedProject.agentContextFiles.join(', ')}`}
                              >
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  color="secondary"
                                  label={selectedProject.agentContextFiles[0]}
                                  sx={{ fontFamily: NEXUS_FONTS.mono, fontSize: '0.7rem' }}
                                />
                              </Tooltip>
                            )}
                        </Box>

                        {selectedProject.description && (
                          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                            {selectedProject.description}
                          </Typography>
                        )}

                        <Box
                          sx={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 0.5,
                            px: 1,
                            py: 0.35,
                            borderRadius: 1.5,
                            bgcolor: alpha(tokens.canvasBg, 0.7),
                            border: `1px solid ${tokens.borderSubtle}`
                          }}
                        >
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ fontFamily: NEXUS_FONTS.mono }}
                          >
                            {selectedProject.path}
                          </Typography>
                          <Tooltip title={copiedPath ? 'Caminho copiado!' : 'Copiar caminho'}>
                            <IconButton
                              size="small"
                              onClick={() => void handleCopyProjectPath(selectedProject.path)}
                              sx={{ p: 0.35 }}
                            >
                              {copiedPath ? (
                                <CheckIcon sx={{ fontSize: 13 }} color="success" />
                              ) : (
                                <ContentCopyIcon sx={{ fontSize: 13 }} />
                              )}
                            </IconButton>
                          </Tooltip>
                        </Box>
                      </Box>

                      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                        {ideTools.length <= 1 ? (
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<CodeIcon />}
                            onClick={() =>
                              void (ideTools[0]
                                ? window.nexus.openWithTool(ideTools[0].id, selectedProject.path)
                                : window.nexus.openInVSCode(selectedProject.path))
                            }
                          >
                            {ideTools[0]?.name ?? 'VS Code'}
                          </Button>
                        ) : (
                          <>
                            <Button
                              size="small"
                              variant="outlined"
                              startIcon={<CodeIcon />}
                              endIcon={<ArrowDropDownIcon />}
                              onClick={(e) => setIdeMenuAnchor(e.currentTarget)}
                            >
                              Abrir em IDE
                            </Button>
                            <Menu
                              anchorEl={ideMenuAnchor}
                              open={Boolean(ideMenuAnchor)}
                              onClose={() => setIdeMenuAnchor(null)}
                            >
                              {ideTools.map((tool) => (
                                <MenuItem
                                  key={tool.id}
                                  onClick={() => {
                                    setIdeMenuAnchor(null);
                                    void window.nexus.openWithTool(tool.id, selectedProject.path);
                                  }}
                                >
                                  {tool.name}
                                </MenuItem>
                              ))}
                            </Menu>
                          </>
                        )}

                        {aiCliTools.length > 0 && (
                          <>
                            <Button
                              size="small"
                              variant="outlined"
                              color="secondary"
                              startIcon={<AutoAwesomeIcon />}
                              endIcon={<ArrowDropDownIcon />}
                              onClick={(e) => setAiMenuAnchor(e.currentTarget)}
                            >
                              IA ({aiCliTools.length})
                            </Button>
                            <Menu
                              anchorEl={aiMenuAnchor}
                              open={Boolean(aiMenuAnchor)}
                              onClose={() => setAiMenuAnchor(null)}
                            >
                              {aiCliTools.map((tool) => (
                                <MenuItem
                                  key={tool.id}
                                  onClick={() => {
                                    setAiMenuAnchor(null);
                                    void window.nexus.openWithTool(tool.id, selectedProject.path);
                                  }}
                                  sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}
                                >
                                  <span>
                                    {tool.name} ({tool.commandName})
                                  </span>
                                  <Stack direction="row" spacing={0.5}>
                                    {tool.supportsYolo && (
                                      <Chip
                                        size="small"
                                        label="YOLO"
                                        color="warning"
                                        variant="outlined"
                                        clickable
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setAiMenuAnchor(null);
                                          void window.nexus.openWithTool(
                                            tool.id,
                                            selectedProject.path,
                                            { mode: 'yolo' }
                                          );
                                        }}
                                        sx={{ height: 20, fontSize: '0.64rem' }}
                                      />
                                    )}
                                    {tool.supportsResume && (
                                      <Chip
                                        size="small"
                                        label="Retomar"
                                        color="info"
                                        variant="outlined"
                                        clickable
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setAiMenuAnchor(null);
                                          void window.nexus.openWithTool(
                                            tool.id,
                                            selectedProject.path,
                                            { mode: 'resume' }
                                          );
                                        }}
                                        sx={{ height: 20, fontSize: '0.64rem' }}
                                      />
                                    )}
                                  </Stack>
                                </MenuItem>
                              ))}
                            </Menu>
                          </>
                        )}

                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<TerminalIcon />}
                          onClick={() => void window.nexus.openInTerminal(selectedProject.path)}
                        >
                          Terminal
                        </Button>
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<FolderOpenIcon />}
                          onClick={() => void window.nexus.openInExplorer(selectedProject.path)}
                        >
                          Explorer
                        </Button>
                      </Stack>
                    </Box>

                    <Divider sx={{ my: 1.75 }} />

                    <Tabs
                      value={tabIndex}
                      onChange={(_e, next: number) => setTabIndex(next)}
                      sx={{ minHeight: 40 }}
                    >
                      <Tab
                        icon={<TerminalIcon sx={{ fontSize: 16 }} />}
                        iconPosition="start"
                        label={`Scripts (${selectedProject.scripts.length})`}
                      />
                      <Tab
                        icon={<AccountTreeIcon sx={{ fontSize: 16 }} />}
                        iconPosition="start"
                        label={`Pipelines (${pipelines.length})`}
                      />
                      <Tab
                        icon={<HistoryIcon sx={{ fontSize: 16 }} />}
                        iconPosition="start"
                        label={`Histórico (${runHistory.length})`}
                      />
                    </Tabs>
                  </Paper>

                  {tabIndex === 0 && (
                    <ScriptsTab
                      project={selectedProject}
                      onCreatePipelineFromScripts={(scripts) => handleOpenNewPipeline(scripts)}
                    />
                  )}
                  {tabIndex === 1 && (
                    <PipelinesTab
                      projectId={selectedProject.id}
                      onCreateNew={() => handleOpenNewPipeline()}
                      onEdit={handleEditPipeline}
                    />
                  )}
                  {tabIndex === 2 && <HistoryTab />}
                </Box>
              )}
            </Box>

            <RunnerConsole />
          </Box>
        </Box>

        {selectedProject && (
          <PipelineEditorDialog
            open={editorOpen}
            projectId={selectedProject.id}
            scripts={selectedProject.scripts}
            initialPipeline={editingPipeline}
            prefillScripts={prefillScripts}
            onClose={() => setEditorOpen(false)}
            onSave={handleSavePipeline}
          />
        )}

        <SettingsDialog />
        <NewProjectDialog />
        <CommandPaletteDialog />
      </Box>
    </ThemeProvider>
  );
}
