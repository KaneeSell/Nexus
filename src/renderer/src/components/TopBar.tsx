import AddIcon from '@mui/icons-material/Add';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import FolderOpenIcon from '@mui/icons-material/FolderOpen';
import GridViewIcon from '@mui/icons-material/GridView';
import HomeIcon from '@mui/icons-material/Home';
import LightModeIcon from '@mui/icons-material/LightMode';
import PlayCircleIcon from '@mui/icons-material/PlayCircle';
import RefreshIcon from '@mui/icons-material/Refresh';
import SearchIcon from '@mui/icons-material/Search';
import SettingsIcon from '@mui/icons-material/Settings';
import {
  alpha,
  AppBar,
  Box,
  Button,
  Chip,
  IconButton,
  Toolbar,
  Tooltip,
  Typography,
  useTheme
} from '@mui/material';
import { NEXUS_DESIGN_TOKENS, NEXUS_FONTS } from '../../../shared/designSystem';
import { useNexusStore } from '../store/useNexusStore';

export function TopBar() {
  const theme = useTheme();
  const tokens = NEXUS_DESIGN_TOKENS[theme.palette.mode === 'dark' ? 'dark' : 'light'];

  const currentTarget = useNexusStore((s) => s.currentTarget);
  const projects = useNexusStore((s) => s.projects);
  const isScanning = useNexusStore((s) => s.isScanning);
  const themeMode = useNexusStore((s) => s.themeMode);
  const activeRun = useNexusStore((s) => s.activeRun);
  const activeView = useNexusStore((s) => s.activeView);
  const appInfo = useNexusStore((s) => s.appInfo);

  const pickAndScanFolder = useNexusStore((s) => s.pickAndScanFolder);
  const scanTarget = useNexusStore((s) => s.scanTarget);
  const toggleTheme = useNexusStore((s) => s.toggleTheme);
  const setConsoleExpanded = useNexusStore((s) => s.setConsoleExpanded);
  const setSettingsOpen = useNexusStore((s) => s.setSettingsOpen);
  const setNewProjectOpen = useNexusStore((s) => s.setNewProjectOpen);
  const setCommandPaletteOpen = useNexusStore((s) => s.setCommandPaletteOpen);
  const setActiveView = useNexusStore((s) => s.setActiveView);

  return (
    <AppBar
      position="sticky"
      color="default"
      elevation={0}
      sx={{
        borderBottom: 1,
        borderColor: 'divider',
        bgcolor: tokens.glassBg,
        backdropFilter: 'blur(12px)'
      }}
    >
      <Toolbar variant="dense" sx={{ gap: 1.25, minHeight: 56, px: { xs: 1.5, md: 2 } }}>
        {/* Nexus Geometric Emblem & Brand */}
        <Box
          onClick={() => setActiveView('home')}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            cursor: 'pointer',
            pr: 0.5
          }}
        >
          <Box
            sx={{
              width: 30,
              height: 30,
              borderRadius: 1.5,
              bgcolor: tokens.elevatedBg,
              border: `1px solid ${tokens.borderSubtle}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 2L20.66 7V17L12 22L3.34 17V7L12 2Z"
                stroke={tokens.primary}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              <path
                d="M12 6.5L16.76 9.25V14.75L12 17.5L7.24 14.75V9.25L12 6.5Z"
                stroke={tokens.secondary}
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="12" r="2" fill={tokens.success} />
            </svg>
          </Box>
          <Typography
            variant="subtitle1"
            fontWeight={700}
            sx={{ fontFamily: NEXUS_FONTS.display, letterSpacing: '-0.01em' }}
          >
            NEXUS
          </Typography>
          {appInfo?.version && (
            <Chip
              size="small"
              label={`v${appInfo.version}`}
              sx={{
                height: 20,
                fontSize: '0.65rem',
                fontFamily: NEXUS_FONTS.mono,
                bgcolor: alpha(tokens.primary, 0.12),
                color: tokens.primary
              }}
            />
          )}
        </Box>

        {/* Segmented Home / Cockpit View Switcher */}
        <Box
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            p: 0.35,
            borderRadius: 2,
            bgcolor: tokens.canvasBg,
            border: `1px solid ${tokens.borderSubtle}`
          }}
        >
          <Button
            size="small"
            startIcon={<HomeIcon sx={{ fontSize: 15 }} />}
            onClick={() => setActiveView('home')}
            sx={{
              px: 1.25,
              py: 0.35,
              minHeight: 28,
              fontSize: '0.76rem',
              borderRadius: 1.5,
              color: activeView === 'home' ? 'text.primary' : 'text.secondary',
              bgcolor: activeView === 'home' ? tokens.elevatedBg : 'transparent',
              '&:hover': {
                bgcolor: activeView === 'home' ? tokens.elevatedBg : alpha(tokens.elevatedBg, 0.5)
              }
            }}
          >
            Início
          </Button>
          <Button
            size="small"
            startIcon={<GridViewIcon sx={{ fontSize: 15 }} />}
            onClick={() => setActiveView('workspace')}
            disabled={!currentTarget && !isScanning}
            sx={{
              px: 1.25,
              py: 0.35,
              minHeight: 28,
              fontSize: '0.76rem',
              borderRadius: 1.5,
              color: activeView === 'workspace' ? 'text.primary' : 'text.secondary',
              bgcolor: activeView === 'workspace' ? tokens.elevatedBg : 'transparent',
              '&:hover': {
                bgcolor:
                  activeView === 'workspace' ? tokens.elevatedBg : alpha(tokens.elevatedBg, 0.5)
              }
            }}
          >
            {projects.length > 0 ? `Cockpit (${projects.length})` : 'Cockpit'}
          </Button>
        </Box>

        {/* Current Workspace Breadcrumb */}
        {currentTarget ? (
          <Box sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center', gap: 0.5 }}>
            <Tooltip title={`Workspace ativo: ${currentTarget}`}>
              <Chip
                size="small"
                variant="outlined"
                label={currentTarget}
                onClick={() => setActiveView('workspace')}
                sx={{
                  maxWidth: 340,
                  fontFamily: NEXUS_FONTS.mono,
                  fontSize: '0.72rem',
                  bgcolor: alpha(tokens.elevatedBg, 0.65),
                  cursor: 'pointer'
                }}
              />
            </Tooltip>
            <Tooltip title="Reescanear pasta atual">
              <span>
                <IconButton
                  size="small"
                  onClick={() => void scanTarget(currentTarget)}
                  disabled={isScanning}
                >
                  <RefreshIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
          </Box>
        ) : (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: { xs: 'none', md: 'block' }, fontFamily: NEXUS_FONTS.mono }}
          >
            nenhuma pasta aberta
          </Typography>
        )}

        <Box sx={{ flexGrow: 1 }} />

        <Tooltip title="Busca rápida global (Ctrl+K)">
          <Chip
            size="small"
            icon={<SearchIcon sx={{ fontSize: 14 }} />}
            label="Ctrl+K"
            variant="outlined"
            onClick={() => setCommandPaletteOpen(true)}
            sx={{
              cursor: 'pointer',
              fontFamily: NEXUS_FONTS.mono,
              fontSize: '0.7rem',
              display: { xs: 'none', sm: 'inline-flex' }
            }}
          />
        </Tooltip>

        {activeRun && (
          <Chip
            size="small"
            icon={<PlayCircleIcon />}
            color={
              activeRun.status === 'running'
                ? 'primary'
                : activeRun.status === 'success'
                  ? 'success'
                  : activeRun.status === 'cancelled'
                    ? 'warning'
                    : 'error'
            }
            label={
              activeRun.status === 'running'
                ? `Executando: ${activeRun.title}`
                : `${activeRun.title} (${activeRun.status})`
            }
            onClick={() => setConsoleExpanded(true)}
            sx={{ cursor: 'pointer', fontFamily: NEXUS_FONTS.mono, fontSize: '0.72rem' }}
          />
        )}

        <Button
          size="small"
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setNewProjectOpen(true)}
        >
          Novo Projeto
        </Button>

        <Button
          size="small"
          variant="outlined"
          startIcon={<FolderOpenIcon />}
          onClick={() => void pickAndScanFolder()}
          disabled={isScanning}
        >
          Abrir Pasta
        </Button>

        <Tooltip title={themeMode === 'dark' ? 'Modo claro' : 'Modo escuro'}>
          <IconButton size="small" onClick={() => void toggleTheme()}>
            {themeMode === 'dark' ? (
              <LightModeIcon fontSize="small" />
            ) : (
              <DarkModeIcon fontSize="small" />
            )}
          </IconButton>
        </Tooltip>

        <Tooltip title="Configurações (Inicialização e CLI nexus .)">
          <IconButton size="small" onClick={() => setSettingsOpen(true)}>
            <SettingsIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Toolbar>
    </AppBar>
  );
}
