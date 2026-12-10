import AccountTreeIcon from '@mui/icons-material/AccountTree';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import FolderIcon from '@mui/icons-material/Folder';
import SearchIcon from '@mui/icons-material/Search';
import TerminalIcon from '@mui/icons-material/Terminal';
import {
  Box,
  Chip,
  Dialog,
  DialogContent,
  InputAdornment,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  TextField,
  Typography
} from '@mui/material';
import { type KeyboardEvent, useEffect, useMemo, useState } from 'react';
import { NEXUS_FONTS } from '../../../shared/designSystem';
import { useNexusStore } from '../store/useNexusStore';
import {
  buildCommandPaletteItems,
  filterCommandPaletteItems,
  type CommandPaletteItem
} from '../utils/cockpitViewModel';

export function CommandPaletteDialog() {
  const open = useNexusStore((s) => s.commandPaletteOpen);
  const setOpen = useNexusStore((s) => s.setCommandPaletteOpen);
  const projects = useNexusStore((s) => s.projects);
  const selectedProjectId = useNexusStore((s) => s.selectedProjectId);
  const pipelines = useNexusStore((s) => s.pipelines);
  const detectedTools = useNexusStore((s) => s.detectedTools);

  const selectProject = useNexusStore((s) => s.selectProject);
  const runSingleScript = useNexusStore((s) => s.runSingleScript);
  const runPipeline = useNexusStore((s) => s.runPipeline);
  const setActiveTab = useNexusStore((s) => s.setActiveTab);

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId]
  );

  const allItems = useMemo(
    () =>
      buildCommandPaletteItems({
        projects,
        selectedProject,
        pipelines,
        detectedTools
      }),
    [projects, selectedProject, pipelines, detectedTools]
  );

  const filteredItems = useMemo(
    () => filterCommandPaletteItems(allItems, query, 25),
    [allItems, query]
  );

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [open]);

  useEffect(() => {
    if (selectedIndex >= filteredItems.length) {
      setSelectedIndex(Math.max(0, filteredItems.length - 1));
    }
  }, [filteredItems.length, selectedIndex]);

  const executeItem = async (item: CommandPaletteItem): Promise<void> => {
    setOpen(false);

    if (item.kind === 'project' && item.projectId) {
      await selectProject(item.projectId);
      setActiveTab(0);
      return;
    }

    if (item.kind === 'script' && item.projectId && item.scriptName) {
      const proj = projects.find((p) => p.id === item.projectId);
      if (proj) {
        if (proj.id !== selectedProjectId) {
          await selectProject(proj.id);
        }
        setActiveTab(0);
        await runSingleScript(proj, item.scriptName);
      }
      return;
    }

    if (item.kind === 'pipeline' && item.pipelineId) {
      setActiveTab(1);
      await runPipeline(item.pipelineId);
      return;
    }

    if (item.kind === 'tool' && item.toolId && selectedProject) {
      await window.nexus.openWithTool(item.toolId, selectedProject.path);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredItems.length > 0) {
        setSelectedIndex((prev) => (prev + 1) % filteredItems.length);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredItems.length > 0) {
        setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
      }
      return;
    }
    if (e.key === 'Enter' && filteredItems[selectedIndex]) {
      e.preventDefault();
      void executeItem(filteredItems[selectedIndex]);
    }
  };

  const renderIcon = (kind: CommandPaletteItem['kind']) => {
    if (kind === 'project') return <FolderIcon fontSize="small" color="primary" />;
    if (kind === 'pipeline') return <AccountTreeIcon fontSize="small" color="secondary" />;
    if (kind === 'tool') return <AutoAwesomeIcon fontSize="small" color="warning" />;
    return <TerminalIcon fontSize="small" color="success" />;
  };

  return (
    <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
      <DialogContent sx={{ p: 1.5 }} onKeyDown={handleKeyDown}>
        <TextField
          autoFocus
          fullWidth
          size="small"
          placeholder="Buscar projeto, script, pipeline ou ferramenta (Enter para executar)..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelectedIndex(0);
          }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              )
            }
          }}
        />

        <List dense sx={{ maxHeight: 360, overflowY: 'auto', mt: 1 }}>
          {filteredItems.length === 0 ? (
            <Box sx={{ py: 3, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                Nenhum item encontrado para &ldquo;{query}&rdquo;.
              </Typography>
            </Box>
          ) : (
            filteredItems.map((item, idx) => (
              <ListItemButton
                key={item.id}
                selected={idx === selectedIndex}
                onClick={() => void executeItem(item)}
                sx={{ borderRadius: 1.5, mb: 0.25 }}
              >
                <ListItemIcon sx={{ minWidth: 32 }}>{renderIcon(item.kind)}</ListItemIcon>
                <ListItemText
                  primary={
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="body2" fontWeight={600} noWrap sx={{ flex: 1 }}>
                        {item.title}
                      </Typography>
                      <Chip
                        size="small"
                        label={item.badge}
                        variant="outlined"
                        sx={{ height: 18, fontSize: '0.66rem', fontFamily: NEXUS_FONTS.mono }}
                      />
                    </Box>
                  }
                  secondary={
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      noWrap
                      display="block"
                      sx={{ fontFamily: NEXUS_FONTS.mono, fontSize: '0.7rem' }}
                    >
                      {item.subtitle}
                    </Typography>
                  }
                />
              </ListItemButton>
            ))
          )}
        </List>
      </DialogContent>
    </Dialog>
  );
}
