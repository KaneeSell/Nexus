import ClearIcon from '@mui/icons-material/Clear';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import FolderIcon from '@mui/icons-material/Folder';
import FolderOpenIcon from '@mui/icons-material/FolderOpen';
import HistoryIcon from '@mui/icons-material/History';
import PushPinIcon from '@mui/icons-material/PushPin';
import PushPinOutlinedIcon from '@mui/icons-material/PushPinOutlined';
import SearchIcon from '@mui/icons-material/Search';
import TerminalIcon from '@mui/icons-material/Terminal';
import {
  alpha,
  Box,
  Button,
  Chip,
  Divider,
  IconButton,
  InputAdornment,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  TextField,
  Tooltip,
  Typography,
  useTheme
} from '@mui/material';
import { useMemo, useState } from 'react';
import {
  getPackageManagerMeta,
  NEXUS_DESIGN_TOKENS,
  NEXUS_FONTS
} from '../../../shared/designSystem';
import { useNexusStore } from '../store/useNexusStore';

export function ProjectSidebar() {
  const theme = useTheme();
  const tokens = NEXUS_DESIGN_TOKENS[theme.palette.mode === 'dark' ? 'dark' : 'light'];

  const [search, setSearch] = useState('');
  const projects = useNexusStore((s) => s.projects);
  const selectedProjectId = useNexusStore((s) => s.selectedProjectId);
  const workspaceHistory = useNexusStore((s) => s.workspaceHistory);
  const currentTarget = useNexusStore((s) => s.currentTarget);
  const selectProject = useNexusStore((s) => s.selectProject);
  const scanTarget = useNexusStore((s) => s.scanTarget);
  const pickAndScanFolder = useNexusStore((s) => s.pickAndScanFolder);
  const togglePinWorkspace = useNexusStore((s) => s.togglePinWorkspace);
  const removeWorkspaceHistory = useNexusStore((s) => s.removeWorkspaceHistory);

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return projects;
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(query) ||
        p.path.toLowerCase().includes(query) ||
        p.packageManager.toLowerCase().includes(query)
    );
  }, [projects, search]);

  return (
    <Box
      sx={{
        width: 300,
        minWidth: 270,
        borderRight: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        display: 'flex',
        flexDirection: 'column',
        height: '100%'
      }}
    >
      <Box sx={{ p: 1.5, pb: 1 }}>
        <TextField
          fullWidth
          size="small"
          placeholder="Filtrar projetos..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" color="action" />
                </InputAdornment>
              ),
              endAdornment: search ? (
                <InputAdornment position="end">
                  <IconButton size="small" onClick={() => setSearch('')} aria-label="Limpar filtro">
                    <ClearIcon sx={{ fontSize: 15 }} />
                  </IconButton>
                </InputAdornment>
              ) : undefined
            }
          }}
        />
      </Box>

      <Box
        sx={{
          px: 1.5,
          pb: 0.75,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}
      >
        <Typography variant="overline" color="text.secondary">
          Projetos ({filteredProjects.length})
        </Typography>
      </Box>

      <List dense sx={{ flex: 1, overflowY: 'auto', px: 1 }}>
        {filteredProjects.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ px: 1.5, py: 2 }}>
            Nenhum projeto encontrado.
          </Typography>
        ) : (
          filteredProjects.map((project) => {
            const isSelected = project.id === selectedProjectId;
            const pmMeta = getPackageManagerMeta(project.packageManager);
            return (
              <ListItemButton
                key={project.id}
                selected={isSelected}
                onClick={() => void selectProject(project.id)}
                sx={{
                  borderRadius: 2,
                  mb: 0.5,
                  position: 'relative',
                  border: `1px solid ${isSelected ? tokens.borderStrong : 'transparent'}`,
                  bgcolor: isSelected ? alpha(tokens.primary, 0.1) : 'transparent',
                  '&::before': isSelected
                    ? {
                        content: '""',
                        position: 'absolute',
                        left: 0,
                        top: 6,
                        bottom: 6,
                        width: 3,
                        borderRadius: 2,
                        bgcolor: tokens.primary
                      }
                    : undefined
                }}
              >
                <ListItemIcon sx={{ minWidth: 32 }}>
                  <TerminalIcon fontSize="small" color={isSelected ? 'primary' : 'action'} />
                </ListItemIcon>
                <ListItemText
                  primary={
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                      <Typography variant="body2" fontWeight={600} noWrap sx={{ flex: 1 }}>
                        {project.name}
                      </Typography>
                      <Chip
                        size="small"
                        label={pmMeta.label}
                        sx={{
                          height: 18,
                          fontSize: '0.64rem',
                          fontFamily: NEXUS_FONTS.mono,
                          color: pmMeta.color,
                          bgcolor: pmMeta.tint,
                          border: `1px solid ${alpha(pmMeta.color, 0.28)}`
                        }}
                      />
                    </Box>
                  }
                  secondary={
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.2, mt: 0.2 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ fontFamily: NEXUS_FONTS.mono, fontSize: '0.68rem' }}
                        >
                          {project.scripts.length} script(s)
                        </Typography>
                        {project.adapterType === 'node' && !project.hasNodeModules && (
                          <Box
                            component="span"
                            sx={{
                              width: 6,
                              height: 6,
                              borderRadius: '50%',
                              bgcolor: tokens.warning,
                              display: 'inline-block'
                            }}
                            title="sem node_modules"
                          />
                        )}
                      </Box>
                      {project.gitStatus?.isRepo && (
                        <Typography
                          variant="caption"
                          noWrap
                          sx={{
                            fontFamily: NEXUS_FONTS.mono,
                            fontSize: '0.64rem',
                            color: project.gitStatus.clean ? tokens.success : tokens.warning
                          }}
                        >
                          {project.gitStatus.summary}
                        </Typography>
                      )}
                    </Box>
                  }
                />
              </ListItemButton>
            );
          })
        )}
      </List>

      <Divider />
      <Box sx={{ p: 1.25, maxHeight: 230, overflowY: 'auto' }}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            mb: 0.75,
            px: 0.5
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <HistoryIcon sx={{ fontSize: 15 }} color="action" />
            <Typography variant="overline" color="text.secondary">
              Workspaces
            </Typography>
          </Box>
          <Button
            size="small"
            startIcon={<FolderOpenIcon sx={{ fontSize: 14 }} />}
            onClick={() => void pickAndScanFolder()}
            sx={{ py: 0, px: 1, fontSize: '0.72rem' }}
          >
            Adicionar
          </Button>
        </Box>

        {workspaceHistory.length === 0 ? (
          <Typography variant="caption" color="text.secondary" sx={{ px: 0.5 }}>
            Nenhuma pasta recente salva ainda.
          </Typography>
        ) : (
          <List dense disablePadding>
            {workspaceHistory.slice(0, 8).map((item) => (
              <ListItem
                key={item.id}
                disablePadding
                secondaryAction={
                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <Tooltip title={item.isPinned ? 'Desafixar' : 'Fixar workspace'}>
                      <IconButton
                        edge="end"
                        size="small"
                        onClick={() => void togglePinWorkspace(item.id)}
                      >
                        {item.isPinned ? (
                          <PushPinIcon sx={{ fontSize: 14 }} color="primary" />
                        ) : (
                          <PushPinOutlinedIcon sx={{ fontSize: 14 }} />
                        )}
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Remover do histórico">
                      <IconButton
                        edge="end"
                        size="small"
                        onClick={() => void removeWorkspaceHistory(item.id)}
                      >
                        <DeleteOutlineIcon sx={{ fontSize: 14 }} />
                      </IconButton>
                    </Tooltip>
                  </Box>
                }
              >
                <ListItemButton
                  selected={currentTarget === item.path}
                  onClick={() => void scanTarget(item.path)}
                  sx={{ borderRadius: 1.5, py: 0.35, pr: 7 }}
                >
                  <ListItemIcon sx={{ minWidth: 26 }}>
                    <FolderIcon
                      sx={{ fontSize: 15 }}
                      color={item.isPinned ? 'primary' : 'action'}
                    />
                  </ListItemIcon>
                  <ListItemText
                    primary={
                      <Typography variant="caption" fontWeight={600} noWrap display="block">
                        {item.name}
                      </Typography>
                    }
                    secondary={
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        noWrap
                        display="block"
                        sx={{ fontFamily: NEXUS_FONTS.mono, fontSize: '0.66rem' }}
                      >
                        {item.path}
                      </Typography>
                    }
                  />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        )}
      </Box>
    </Box>
  );
}
