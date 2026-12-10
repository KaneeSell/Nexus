import AddIcon from '@mui/icons-material/Add';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import CheckIcon from '@mui/icons-material/Check';
import CodeIcon from '@mui/icons-material/Code';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ExploreIcon from '@mui/icons-material/Explore';
import FolderIcon from '@mui/icons-material/Folder';
import FolderOpenIcon from '@mui/icons-material/FolderOpen';
import HubIcon from '@mui/icons-material/Hub';
import LayersIcon from '@mui/icons-material/Layers';
import PushPinIcon from '@mui/icons-material/PushPin';
import PushPinOutlinedIcon from '@mui/icons-material/PushPinOutlined';
import RocketLaunchIcon from '@mui/icons-material/RocketLaunch';
import SettingsIcon from '@mui/icons-material/Settings';
import TerminalIcon from '@mui/icons-material/Terminal';
import WorkspacesIcon from '@mui/icons-material/Workspaces';
import {
  alpha,
  Box,
  Button,
  Chip,
  Divider,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
  useTheme
} from '@mui/material';
import { type FormEvent, useMemo, useState } from 'react';
import { NEXUS_DESIGN_TOKENS, NEXUS_FONTS } from '../../../shared/designSystem';
import { useNexusStore } from '../store/useNexusStore';
import { buildHomeTelemetry, splitWorkspaces, summarizeGitProjects } from '../utils/cockpitViewModel';

const QUICK_STARTERS = [
  {
    title: 'Web & Fullstack',
    subtitle: 'Next.js, React, Vite, Tailwind & Prisma',
    icon: <LayersIcon fontSize="small" />,
    accent: '#6366F1'
  },
  {
    title: 'API & Backend Moderno',
    subtitle: 'Hono, NestJS, FastAPI, Express & SQLite',
    icon: <HubIcon fontSize="small" />,
    accent: '#38BDF8'
  },
  {
    title: 'CLI & Automação',
    subtitle: 'Node CLI, Ink TUI, Testes & GitHub Actions',
    icon: <TerminalIcon fontSize="small" />,
    accent: '#10B981'
  },
  {
    title: 'Templates & Starters',
    subtitle: 'Seus repositórios GitHub e Starters npm',
    icon: <RocketLaunchIcon fontSize="small" />,
    accent: '#F59E0B'
  }
] as const;

const CLI_CHEATSHEET = [
  { cmd: 'nexus', desc: 'Abre o cockpit TUI interativo no terminal' },
  { cmd: 'nexus .', desc: 'Abre esta interface gráfica na pasta atual' },
  { cmd: 'nexus projects --sync', desc: 'Sincroniza projetos e scripts no SQLite' },
  { cmd: 'nexus doctor', desc: 'Diagnóstico completo do ambiente e PATH' }
] as const;

export function HomeScreen() {
  const theme = useTheme();
  const tokens = NEXUS_DESIGN_TOKENS[theme.palette.mode === 'dark' ? 'dark' : 'light'];

  const workspaceHistory = useNexusStore((s) => s.workspaceHistory);
  const projects = useNexusStore((s) => s.projects);
  const currentTarget = useNexusStore((s) => s.currentTarget);
  const detectedTools = useNexusStore((s) => s.detectedTools);
  const cliStatus = useNexusStore((s) => s.cliStatus);
  const appInfo = useNexusStore((s) => s.appInfo);
  const defaultWorkspacePath = useNexusStore((s) => s.defaultWorkspacePath);

  const scanTarget = useNexusStore((s) => s.scanTarget);
  const pickAndScanFolder = useNexusStore((s) => s.pickAndScanFolder);
  const togglePinWorkspace = useNexusStore((s) => s.togglePinWorkspace);
  const removeWorkspaceHistory = useNexusStore((s) => s.removeWorkspaceHistory);
  const setNewProjectOpen = useNexusStore((s) => s.setNewProjectOpen);
  const setSettingsOpen = useNexusStore((s) => s.setSettingsOpen);
  const setActiveView = useNexusStore((s) => s.setActiveView);

  const [directPath, setDirectPath] = useState(currentTarget ?? defaultWorkspacePath ?? '');
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  const telemetry = useMemo(
    () =>
      buildHomeTelemetry({
        workspaceHistory,
        projects,
        detectedTools,
        cliInstalled: Boolean(cliStatus?.installed),
        appVersion: appInfo?.version
      }),
    [workspaceHistory, projects, detectedTools, cliStatus?.installed, appInfo?.version]
  );

  const gitSummary = useMemo(() => summarizeGitProjects(projects), [projects]);

  const { pinned, recent } = useMemo(() => splitWorkspaces(workspaceHistory), [workspaceHistory]);
  const orderedWorkspaces = useMemo(() => [...pinned, ...recent].slice(0, 8), [pinned, recent]);

  const ideTools = useMemo(() => detectedTools.filter((t) => t.category === 'ide'), [detectedTools]);
  const aiCliTools = useMemo(
    () => detectedTools.filter((t) => t.category === 'ai_cli'),
    [detectedTools]
  );
  const terminalTools = useMemo(
    () => detectedTools.filter((t) => t.category === 'terminal'),
    [detectedTools]
  );

  const handleExploreSubmit = (e: FormEvent): void => {
    e.preventDefault();
    const target = directPath.trim();
    if (target) {
      void scanTarget(target);
    } else {
      void pickAndScanFolder();
    }
  };

  const handleCopyCommand = async (cmd: string): Promise<void> => {
    await navigator.clipboard.writeText(cmd);
    setCopiedCmd(cmd);
    setTimeout(() => setCopiedCmd((prev) => (prev === cmd ? null : prev)), 1800);
  };

  return (
    <Box
      sx={{
        maxWidth: 1280,
        mx: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: 2.5
      }}
    >
      {/* Hero Command Launchpad */}
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 2.5, md: 3.5 },
          borderRadius: 3,
          position: 'relative',
          overflow: 'hidden',
          backgroundImage: `${tokens.heroGlow}, linear-gradient(to right, ${tokens.gridLine} 1px, transparent 1px), linear-gradient(to bottom, ${tokens.gridLine} 1px, transparent 1px)`,
          backgroundSize: '100% 100%, 32px 32px, 32px 32px',
          borderColor: tokens.borderSubtle
        }}
      >
        <Box
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', lg: 'row' },
            justifyContent: 'space-between',
            alignItems: { xs: 'stretch', lg: 'flex-end' },
            gap: 2.5,
            mb: 3
          }}
        >
          <Box sx={{ maxWidth: 660 }}>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 1.25 }}>
              <Chip
                size="small"
                label={`COMMAND DECK · v${telemetry.appVersion}`}
                sx={{
                  fontFamily: NEXUS_FONTS.mono,
                  fontSize: '0.68rem',
                  color: tokens.secondary,
                  bgcolor: alpha(tokens.secondary, 0.12),
                  border: `1px solid ${alpha(tokens.secondary, 0.28)}`
                }}
              />
              <Chip
                size="small"
                label="SQLite Local · Offline-First"
                sx={{
                  fontFamily: NEXUS_FONTS.mono,
                  fontSize: '0.68rem',
                  color: tokens.success,
                  bgcolor: alpha(tokens.success, 0.12),
                  border: `1px solid ${alpha(tokens.success, 0.28)}`
                }}
              />
            </Stack>

            <Typography
              variant="h4"
              sx={{
                fontWeight: 700,
                fontSize: { xs: '1.55rem', md: '1.95rem' },
                lineHeight: 1.15,
                mb: 1
              }}
            >
              Orquestre projetos, pipelines e stacks em um único cockpit.
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 590 }}>
              Escaneie workspaces locais, execute scripts em sequência, crie projetos multi-stack e
              abra qualquer repositório direto na sua IDE ou CLI de IA favorita.
            </Typography>
          </Box>

          {/* Direct Path Launch Bar */}
          <Box
            component="form"
            onSubmit={handleExploreSubmit}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              p: 0.75,
              borderRadius: 2,
              bgcolor: alpha(tokens.canvasBg, 0.9),
              border: `1px solid ${tokens.borderSubtle}`,
              width: { xs: '100%', lg: 460 }
            }}
          >
            <TextField
              size="small"
              fullWidth
              placeholder="C:\Projetos\Pessoais ou caminho do repo..."
              value={directPath}
              onChange={(e) => setDirectPath(e.target.value)}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <TerminalIcon sx={{ fontSize: 18, color: tokens.secondary }} />
                    </InputAdornment>
                  ),
                  sx: {
                    fontFamily: NEXUS_FONTS.mono,
                    fontSize: '0.8rem',
                    bgcolor: 'transparent',
                    '& fieldset': { border: 'none' }
                  }
                }
              }}
            />
            <Button
              type="submit"
              variant="contained"
              startIcon={<ExploreIcon />}
              sx={{ whiteSpace: 'nowrap', px: 2 }}
            >
              Explorar
            </Button>
          </Box>
        </Box>

        {/* Primary Action Row */}
        <Stack direction="row" spacing={1.25} flexWrap="wrap" useFlexGap sx={{ mb: 3 }}>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setNewProjectOpen(true)}
          >
            Novo Projeto
          </Button>
          <Button
            variant="outlined"
            startIcon={<FolderOpenIcon />}
            onClick={() => void pickAndScanFolder()}
          >
            Selecionar Pasta
          </Button>
          <Button
            variant="outlined"
            startIcon={<SettingsIcon />}
            onClick={() => setSettingsOpen(true)}
          >
            Configurar Inicialização e CLI
          </Button>
          {currentTarget && (
            <Button
              variant="outlined"
              color="secondary"
              endIcon={<ArrowForwardIcon />}
              onClick={() => setActiveView('workspace')}
            >
              Ir para o Cockpit ({projects.length})
            </Button>
          )}
        </Stack>

        {/* 4 Bento KPI Telemetry Cards */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr 1fr', lg: 'repeat(4, 1fr)' },
            gap: 1.5
          }}
        >
          <Paper
            variant="outlined"
            sx={{
              p: 1.75,
              borderRadius: 2,
              bgcolor: alpha(tokens.elevatedBg, 0.72),
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 1
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                Workspaces Salvos
              </Typography>
              <WorkspacesIcon sx={{ fontSize: 18, color: tokens.secondary }} />
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <Typography variant="h5" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {telemetry.totalWorkspaces}
              </Typography>
              <Typography
                variant="caption"
                sx={{ fontFamily: NEXUS_FONTS.mono, color: tokens.success }}
              >
                {telemetry.pinnedWorkspaces} fixado(s)
              </Typography>
            </Box>
          </Paper>

          <Paper
            variant="outlined"
            sx={{
              p: 1.75,
              borderRadius: 2,
              bgcolor: alpha(tokens.elevatedBg, 0.72),
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 1
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                Projetos na Sessão
              </Typography>
              <LayersIcon sx={{ fontSize: 18, color: tokens.primary }} />
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <Typography variant="h5" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {telemetry.sessionProjects}
              </Typography>
              <Typography
                variant="caption"
                sx={{ fontFamily: NEXUS_FONTS.mono, color: tokens.secondary }}
              >
                {gitSummary.reposCount > 0
                  ? `${gitSummary.reposCount} Git (${gitSummary.dirtyCount} pend.)`
                  : `${telemetry.totalScripts} script(s)`}
              </Typography>
            </Box>
          </Paper>

          <Paper
            variant="outlined"
            sx={{
              p: 1.75,
              borderRadius: 2,
              bgcolor: alpha(tokens.elevatedBg, 0.72),
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 1
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                Arsenal Detectado
              </Typography>
              <CodeIcon sx={{ fontSize: 18, color: tokens.secondary }} />
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <Typography variant="h5" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {telemetry.totalTools}
              </Typography>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontFamily: NEXUS_FONTS.mono }}
              >
                {telemetry.ideCount} IDEs · {telemetry.aiCliCount} IAs
              </Typography>
            </Box>
          </Paper>

          <Paper
            variant="outlined"
            onClick={() => setSettingsOpen(true)}
            sx={{
              p: 1.75,
              borderRadius: 2,
              bgcolor: alpha(tokens.elevatedBg, 0.72),
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 1,
              cursor: 'pointer',
              '&:hover': { borderColor: tokens.borderStrong }
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                CLI Global (nexus .)
              </Typography>
              <TerminalIcon
                sx={{
                  fontSize: 18,
                  color: telemetry.cliInstalled ? tokens.success : tokens.warning
                }}
              />
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <Typography
                variant="subtitle1"
                fontWeight={700}
                sx={{ color: telemetry.cliInstalled ? tokens.success : tokens.warning }}
              >
                {telemetry.cliInstalled ? 'Ativo no PATH' : 'Não registrado'}
              </Typography>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontFamily: NEXUS_FONTS.mono }}
              >
                config →
              </Typography>
            </Box>
          </Paper>
        </Box>
      </Paper>

      {/* Main 2-Column Bento Body */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: '7fr 5fr' },
          gap: 2.5,
          alignItems: 'start'
        }}
      >
        {/* Left Column: Workspaces + Quick Stack Starters */}
        <Stack spacing={2.5}>
          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                mb: 2
              }}
            >
              <Box>
                <Typography variant="subtitle1" fontWeight={700}>
                  Workspaces Fixados e Recentes
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Clique em qualquer workspace para escanear e abrir no Cockpit
                </Typography>
              </Box>
              <Button
                size="small"
                variant="outlined"
                startIcon={<FolderOpenIcon fontSize="small" />}
                onClick={() => void pickAndScanFolder()}
              >
                Abrir Pasta
              </Button>
            </Box>

            {orderedWorkspaces.length === 0 ? (
              <Paper
                variant="outlined"
                sx={{
                  p: 3,
                  textAlign: 'center',
                  bgcolor: alpha(tokens.elevatedBg, 0.45),
                  borderStyle: 'dashed'
                }}
              >
                <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                  Nenhum workspace salvo ainda
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  Selecione uma pasta com seus projetos (ex: <code>C:\Projetos\Pessoais</code>) ou
                  crie um novo projeto do zero.
                </Typography>
                <Stack direction="row" spacing={1} justifyContent="center">
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<AddIcon />}
                    onClick={() => setNewProjectOpen(true)}
                  >
                    Criar Primeiro Projeto
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<FolderOpenIcon />}
                    onClick={() => void pickAndScanFolder()}
                  >
                    Selecionar Pasta
                  </Button>
                </Stack>
              </Paper>
            ) : (
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                  gap: 1.25
                }}
              >
                {orderedWorkspaces.map((item) => {
                  const isActive = currentTarget === item.path;
                  return (
                    <Paper
                      key={item.id}
                      variant="outlined"
                      onClick={() => void scanTarget(item.path)}
                      sx={{
                        p: 1.5,
                        borderRadius: 2,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: 1,
                        bgcolor: isActive
                          ? alpha(tokens.primary, 0.1)
                          : alpha(tokens.elevatedBg, 0.48),
                        borderColor: isActive ? tokens.borderStrong : tokens.borderSubtle,
                        '&:hover': {
                          borderColor: tokens.borderStrong,
                          bgcolor: alpha(tokens.elevatedBg, 0.85)
                        }
                      }}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.25, minWidth: 0 }}>
                        <Box
                          sx={{
                            mt: 0.25,
                            p: 0.75,
                            borderRadius: 1.5,
                            bgcolor: alpha(
                              item.isPinned ? tokens.primary : tokens.secondary,
                              0.14
                            ),
                            color: item.isPinned ? tokens.primary : tokens.secondary,
                            display: 'flex'
                          }}
                        >
                          {item.isPinned ? (
                            <PushPinIcon sx={{ fontSize: 16 }} />
                          ) : (
                            <FolderIcon sx={{ fontSize: 16 }} />
                          )}
                        </Box>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2" fontWeight={700} noWrap>
                            {item.name}
                          </Typography>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            noWrap
                            display="block"
                            sx={{ fontFamily: NEXUS_FONTS.mono, fontSize: '0.7rem' }}
                          >
                            {item.path}
                          </Typography>
                        </Box>
                      </Box>

                      <Box
                        sx={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Tooltip title={item.isPinned ? 'Desafixar' : 'Fixar workspace'}>
                          <IconButton
                            size="small"
                            onClick={() => void togglePinWorkspace(item.id)}
                          >
                            {item.isPinned ? (
                              <PushPinIcon sx={{ fontSize: 15 }} color="primary" />
                            ) : (
                              <PushPinOutlinedIcon sx={{ fontSize: 15 }} />
                            )}
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Remover do histórico">
                          <IconButton
                            size="small"
                            onClick={() => void removeWorkspaceHistory(item.id)}
                          >
                            <DeleteOutlineIcon sx={{ fontSize: 15 }} />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </Paper>
                  );
                })}
              </Box>
            )}
          </Paper>

          {/* Quick Stack Creator Cards */}
          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                mb: 2
              }}
            >
              <Box>
                <Typography variant="subtitle1" fontWeight={700}>
                  Início Rápido — Criar Novo Projeto
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Assistente com versões ao vivo, preflight de ferramentas e presets 1-clique
                </Typography>
              </Box>
              <Button size="small" variant="contained" onClick={() => setNewProjectOpen(true)}>
                Abrir Assistente
              </Button>
            </Box>

            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                gap: 1.25
              }}
            >
              {QUICK_STARTERS.map((starter) => (
                <Paper
                  key={starter.title}
                  variant="outlined"
                  onClick={() => setNewProjectOpen(true)}
                  sx={{
                    p: 1.5,
                    borderRadius: 2,
                    cursor: 'pointer',
                    bgcolor: alpha(tokens.elevatedBg, 0.45),
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.25,
                    '&:hover': {
                      borderColor: alpha(starter.accent, 0.55),
                      bgcolor: alpha(starter.accent, 0.08)
                    }
                  }}
                >
                  <Box
                    sx={{
                      p: 1,
                      borderRadius: 1.5,
                      bgcolor: alpha(starter.accent, 0.14),
                      color: starter.accent,
                      display: 'flex'
                    }}
                  >
                    {starter.icon}
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={700}>
                      {starter.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {starter.subtitle}
                    </Typography>
                  </Box>
                </Paper>
              ))}
            </Box>
          </Paper>
        </Stack>

        {/* Right Column: Detected Tools + CLI/TUI Quick Guide */}
        <Stack spacing={2.5}>
          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
              <AutoAwesomeIcon sx={{ fontSize: 18, color: tokens.secondary }} />
              <Typography variant="subtitle1" fontWeight={700}>
                Arsenal Local Detectado
              </Typography>
            </Box>

            {detectedTools.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                Nenhuma IDE, CLI de IA ou terminal adicional detectado automaticamente neste
                ambiente.
              </Typography>
            ) : (
              <Stack spacing={1.5}>
                {ideTools.length > 0 && (
                  <Box>
                    <Typography
                      variant="overline"
                      color="text.secondary"
                      display="block"
                      sx={{ mb: 0.5 }}
                    >
                      IDEs ({ideTools.length})
                    </Typography>
                    <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                      {ideTools.map((tool) => (
                        <Chip
                          key={tool.id}
                          size="small"
                          icon={<CodeIcon sx={{ fontSize: 14 }} />}
                          label={tool.name}
                          variant="outlined"
                        />
                      ))}
                    </Stack>
                  </Box>
                )}

                {aiCliTools.length > 0 && (
                  <Box>
                    <Typography
                      variant="overline"
                      color="text.secondary"
                      display="block"
                      sx={{ mb: 0.5 }}
                    >
                      CLIs de IA ({aiCliTools.length})
                    </Typography>
                    <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                      {aiCliTools.map((tool) => (
                        <Chip
                          key={tool.id}
                          size="small"
                          color="secondary"
                          variant="outlined"
                          icon={<AutoAwesomeIcon sx={{ fontSize: 14 }} />}
                          label={`${tool.name} (${tool.commandName})`}
                        />
                      ))}
                    </Stack>
                  </Box>
                )}

                {terminalTools.length > 0 && (
                  <Box>
                    <Typography
                      variant="overline"
                      color="text.secondary"
                      display="block"
                      sx={{ mb: 0.5 }}
                    >
                      Terminais ({terminalTools.length})
                    </Typography>
                    <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                      {terminalTools.map((tool) => (
                        <Chip
                          key={tool.id}
                          size="small"
                          icon={<TerminalIcon sx={{ fontSize: 14 }} />}
                          label={tool.name}
                          variant="outlined"
                        />
                      ))}
                    </Stack>
                  </Box>
                )}
              </Stack>
            )}
          </Paper>

          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
              <TerminalIcon sx={{ fontSize: 18, color: tokens.primary }} />
              <Typography variant="subtitle1" fontWeight={700}>
                Atalhos CLI & Cockpit TUI
              </Typography>
            </Box>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.75 }}>
              Use o mesmo banco SQLite pelo terminal ou direto da barra de endereços do Explorer.
            </Typography>

            <Stack spacing={1}>
              {CLI_CHEATSHEET.map((item) => {
                const isCopied = copiedCmd === item.cmd;
                return (
                  <Box
                    key={item.cmd}
                    sx={{
                      p: 1.15,
                      borderRadius: 1.5,
                      bgcolor: tokens.terminalBg,
                      border: `1px solid ${tokens.borderSubtle}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography
                        variant="caption"
                        display="block"
                        sx={{
                          fontFamily: NEXUS_FONTS.mono,
                          color: '#7DD3FC',
                          fontWeight: 600
                        }}
                      >
                        $ {item.cmd}
                      </Typography>
                      <Typography variant="caption" sx={{ color: '#94A3B8', fontSize: '0.7rem' }}>
                        {item.desc}
                      </Typography>
                    </Box>
                    <Tooltip title={isCopied ? 'Copiado!' : 'Copiar comando'}>
                      <IconButton
                        size="small"
                        onClick={() => void handleCopyCommand(item.cmd)}
                        sx={{ color: isCopied ? '#10B981' : '#94A3B8' }}
                      >
                        {isCopied ? (
                          <CheckIcon sx={{ fontSize: 15 }} />
                        ) : (
                          <ContentCopyIcon sx={{ fontSize: 15 }} />
                        )}
                      </IconButton>
                    </Tooltip>
                  </Box>
                );
              })}
            </Stack>

            <Divider sx={{ my: 1.75 }} />
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="caption" color="text.secondary">
                {cliStatus?.installed
                  ? 'Comando global pronto no PATH do usuário.'
                  : 'Registre o comando global nas Configurações.'}
              </Typography>
              <Button size="small" onClick={() => setSettingsOpen(true)}>
                Configurar CLI
              </Button>
            </Box>
          </Paper>
        </Stack>
      </Box>
    </Box>
  );
}
