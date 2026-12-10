import CheckIcon from '@mui/icons-material/Check';
import ClearIcon from '@mui/icons-material/Clear';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import PlaylistAddIcon from '@mui/icons-material/PlaylistAdd';
import PlaylistPlayIcon from '@mui/icons-material/PlaylistPlay';
import SearchIcon from '@mui/icons-material/Search';
import TuneIcon from '@mui/icons-material/Tune';
import {
  Alert,
  alpha,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  useTheme
} from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { resolveExecutableStepCommand } from '../../../shared/commandArgs';
import { NEXUS_DESIGN_TOKENS, NEXUS_FONTS } from '../../../shared/designSystem';
import type { ProjectScript, ScannedProject } from '../../../shared/types';
import { useNexusStore } from '../store/useNexusStore';
import {
  classifyScriptCategory,
  filterScriptsByQueryAndCategory,
  sortProjectScripts,
  type ScriptCategory,
  type ScriptSortMode
} from '../utils/cockpitViewModel';

interface ScriptsTabProps {
  project: ScannedProject;
  onCreatePipelineFromScripts: (scripts: string[]) => void;
}

const CATEGORY_FILTERS: ReadonlyArray<{ id: ScriptCategory | 'all'; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'dev', label: 'Dev' },
  { id: 'build', label: 'Build' },
  { id: 'test', label: 'Test' },
  { id: 'lint', label: 'Lint' },
  { id: 'db', label: 'Database' },
  { id: 'release', label: 'Release' },
  { id: 'other', label: 'Outros' }
];

export function ScriptsTab({ project, onCreatePipelineFromScripts }: ScriptsTabProps) {
  const theme = useTheme();
  const tokens = NEXUS_DESIGN_TOKENS[theme.palette.mode === 'dark' ? 'dark' : 'light'];

  const [selectedOrder, setSelectedOrder] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<ScriptCategory | 'all'>('all');
  const [sortMode, setSortMode] = useState<ScriptSortMode>('default');
  const [copiedScript, setCopiedScript] = useState<string | null>(null);
  const [optionsScript, setOptionsScript] = useState<ProjectScript | null>(null);
  const [extraArgsInput, setExtraArgsInput] = useState('');
  const [envProfileInput, setEnvProfileInput] = useState('');

  const activeRun = useNexusStore((s) => s.activeRun);
  const lastExecutedAtByKey = useNexusStore((s) => s.lastExecutedAtByKey);
  const runSingleScript = useNexusStore((s) => s.runSingleScript);
  const runScriptsBatch = useNexusStore((s) => s.runScriptsBatch);

  useEffect(() => {
    setSelectedOrder([]);
    setSearchQuery('');
    setActiveCategory('all');
    setOptionsScript(null);
    setExtraArgsInput('');
    setEnvProfileInput('');
  }, [project.id]);

  const isRunning = activeRun?.status === 'running';

  const projectLastExecutedMap = useMemo(() => {
    const map: Record<string, number> = {};
    const prefix = `${project.id}:`;
    for (const [key, ts] of Object.entries(lastExecutedAtByKey)) {
      if (key.startsWith(prefix)) {
        map[key.slice(prefix.length)] = ts;
      }
    }
    return map;
  }, [lastExecutedAtByKey, project.id]);

  const filteredScripts = useMemo(() => {
    const filtered = filterScriptsByQueryAndCategory(project.scripts, searchQuery, activeCategory);
    return sortProjectScripts(filtered, sortMode, projectLastExecutedMap);
  }, [project.scripts, searchQuery, activeCategory, sortMode, projectLastExecutedMap]);

  const toggleScript = (name: string): void => {
    setSelectedOrder((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  const resolveScriptCommand = (script: ProjectScript, extraArgs?: string): string => {
    return resolveExecutableStepCommand({
      packageManager: project.packageManager,
      name: script.name,
      command: script.command,
      kind: script.kind,
      source: script.source,
      extraArgs
    }).shellCommand;
  };

  const handleCopyCommand = async (script: ProjectScript, extraArgs?: string): Promise<void> => {
    await navigator.clipboard.writeText(resolveScriptCommand(script, extraArgs));
    setCopiedScript(script.name);
    setTimeout(() => setCopiedScript((prev) => (prev === script.name ? null : prev)), 1600);
  };

  if (project.scripts.length === 0) {
    return (
      <Alert severity="info">
        Este projeto não possui scripts definidos no <code>package.json</code>. Você ainda pode
        criar pipelines na aba <strong>Pipelines</strong> usando comandos de terminal livres.
      </Alert>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {/* Filter & Category Toolbar */}
      <Paper
        variant="outlined"
        sx={{
          p: 1.5,
          borderRadius: 2.5,
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          alignItems: { xs: 'stretch', md: 'center' },
          justifyContent: 'space-between',
          gap: 1.5
        }}
      >
        <TextField
          size="small"
          placeholder="Filtrar scripts por nome ou comando..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          sx={{ minWidth: { xs: '100%', md: 280 } }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" color="action" />
                </InputAdornment>
              ),
              endAdornment: searchQuery ? (
                <InputAdornment position="end">
                  <IconButton size="small" onClick={() => setSearchQuery('')}>
                    <ClearIcon sx={{ fontSize: 15 }} />
                  </IconButton>
                </InputAdornment>
              ) : undefined
            }
          }}
        />

        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap alignItems="center">
          {CATEGORY_FILTERS.map((item) => {
            const selected = activeCategory === item.id;
            return (
              <Chip
                key={item.id}
                size="small"
                label={item.label}
                clickable
                onClick={() => setActiveCategory(item.id)}
                color={selected ? 'primary' : 'default'}
                variant={selected ? 'filled' : 'outlined'}
                sx={{ fontSize: '0.72rem' }}
              />
            );
          })}
          <Select
            size="small"
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as ScriptSortMode)}
            sx={{ ml: 0.5, fontSize: '0.75rem', height: 28 }}
          >
            <MenuItem value="default">Ordem: Padrão</MenuItem>
            <MenuItem value="name-asc">Ordem: A–Z</MenuItem>
            <MenuItem value="name-desc">Ordem: Z–A</MenuItem>
            <MenuItem value="recent">Ordem: Recentes</MenuItem>
          </Select>
        </Stack>
      </Paper>

      {/* Batch Sequence Composer Bar */}
      <Paper
        variant="outlined"
        sx={{
          p: 1.5,
          borderRadius: 2.5,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1.5,
          bgcolor:
            selectedOrder.length > 0 ? alpha(tokens.primary, 0.08) : alpha(tokens.elevatedBg, 0.45),
          borderColor: selectedOrder.length > 0 ? tokens.borderStrong : tokens.borderSubtle
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Typography variant="body2" fontWeight={600}>
            {selectedOrder.length === 0
              ? 'Selecione scripts na ordem desejada para executar em lote ou criar um pipeline:'
              : `Sequência (${selectedOrder.length}):`}
          </Typography>
          {selectedOrder.map((name, idx) => (
            <Chip
              key={name}
              size="small"
              color="primary"
              variant="outlined"
              label={`${String(idx + 1).padStart(2, '0')}. ${name}`}
              onDelete={() => toggleScript(name)}
              sx={{ fontFamily: NEXUS_FONTS.mono, fontSize: '0.72rem' }}
            />
          ))}
        </Box>

        <Stack direction="row" spacing={1}>
          {selectedOrder.length > 0 && (
            <Button size="small" color="inherit" onClick={() => setSelectedOrder([])}>
              Limpar seleção
            </Button>
          )}
          <Button
            size="small"
            variant="outlined"
            startIcon={<PlaylistAddIcon />}
            disabled={selectedOrder.length === 0}
            onClick={() => onCreatePipelineFromScripts(selectedOrder)}
          >
            Salvar como Pipeline
          </Button>
          <Button
            size="small"
            variant="contained"
            startIcon={<PlaylistPlayIcon />}
            disabled={selectedOrder.length === 0 || isRunning}
            onClick={() => void runScriptsBatch(project, selectedOrder)}
          >
            Executar Selecionados
          </Button>
        </Stack>
      </Paper>

      {/* Scripts Table */}
      <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2.5 }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox" />
              <TableCell sx={{ fontWeight: 700, width: 240 }}>Script</TableCell>
              <TableCell sx={{ fontWeight: 700, width: 110 }}>Tipo</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Comando / Origem</TableCell>
              <TableCell align="right" sx={{ fontWeight: 700, width: 190 }}>
                Ação
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredScripts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} align="center" sx={{ py: 3 }}>
                  <Typography variant="body2" color="text.secondary">
                    Nenhum script corresponde ao filtro atual.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              filteredScripts.map((script) => {
                const orderIndex = selectedOrder.indexOf(script.name);
                const checked = orderIndex !== -1;
                const catMeta = classifyScriptCategory(script.name, script.command);
                const isCopied = copiedScript === script.name;

                return (
                  <TableRow key={script.name} hover selected={checked}>
                    <TableCell padding="checkbox">
                      <Checkbox
                        size="small"
                        checked={checked}
                        onChange={() => toggleScript(script.name)}
                      />
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {checked && (
                          <Chip
                            size="small"
                            color="primary"
                            label={orderIndex + 1}
                            sx={{
                              height: 20,
                              minWidth: 24,
                              fontSize: '0.7rem',
                              fontFamily: NEXUS_FONTS.mono
                            }}
                          />
                        )}
                        <Typography
                          variant="body2"
                          fontWeight={600}
                          sx={{ fontFamily: NEXUS_FONTS.mono, fontSize: '0.82rem' }}
                        >
                          {script.name}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={catMeta.label}
                        color={catMeta.color}
                        variant="outlined"
                        sx={{ height: 20, fontSize: '0.68rem' }}
                      />
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                        <Tooltip title={script.command}>
                          <Typography
                            variant="body2"
                            color="text.secondary"
                            sx={{
                              fontFamily: NEXUS_FONTS.mono,
                              fontSize: '0.78rem',
                              maxWidth: 420,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {script.command}
                          </Typography>
                        </Tooltip>
                        {script.source && script.source !== 'package.json' && (
                          <Chip
                            size="small"
                            label={script.source}
                            variant="outlined"
                            sx={{ height: 18, fontSize: '0.66rem', fontFamily: NEXUS_FONTS.mono }}
                          />
                        )}
                      </Box>
                      {script.description && (
                        <Typography variant="caption" color="text.secondary" display="block">
                          {script.description}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end" alignItems="center">
                        <Tooltip title={isCopied ? 'Comando completo copiado!' : 'Copiar comando'}>
                          <IconButton
                            size="small"
                            onClick={() => void handleCopyCommand(script)}
                          >
                            {isCopied ? (
                              <CheckIcon sx={{ fontSize: 15 }} color="success" />
                            ) : (
                              <ContentCopyIcon sx={{ fontSize: 15 }} />
                            )}
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Rodar com argumentos / perfil .env">
                          <span>
                            <IconButton
                              size="small"
                              disabled={isRunning}
                              onClick={() => {
                                setOptionsScript(script);
                                setExtraArgsInput('');
                                setEnvProfileInput('');
                              }}
                            >
                              <TuneIcon sx={{ fontSize: 16 }} />
                            </IconButton>
                          </span>
                        </Tooltip>
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<PlayArrowIcon />}
                          disabled={isRunning}
                          onClick={() => void runSingleScript(project, script.name)}
                        >
                          Rodar
                        </Button>
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Dialog: Rodar com Opções (Argumentos + .env) */}
      <Dialog
        open={Boolean(optionsScript)}
        onClose={() => setOptionsScript(null)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          Rodar <code>{optionsScript?.name}</code> com opções
        </DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '12px !important' }}>
          <TextField
            size="small"
            fullWidth
            label="Argumentos / flags extras"
            placeholder="Ex.: --watch --reporter=verbose"
            value={extraArgsInput}
            onChange={(e) => setExtraArgsInput(e.target.value)}
            autoFocus
          />
          <TextField
            size="small"
            fullWidth
            label="Perfil .env (opcional)"
            placeholder="Ex.: staging, production, local"
            value={envProfileInput}
            onChange={(e) => setEnvProfileInput(e.target.value)}
          />
          {optionsScript && (
            <Paper
              variant="outlined"
              sx={{
                p: 1.25,
                bgcolor: tokens.terminalBg,
                color: '#E2E8F0',
                fontFamily: NEXUS_FONTS.mono,
                fontSize: '0.76rem',
                wordBreak: 'break-all'
              }}
            >
              $ {resolveScriptCommand(optionsScript, extraArgsInput)}
            </Paper>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOptionsScript(null)}>Cancelar</Button>
          {optionsScript && (
            <Button
              variant="outlined"
              startIcon={<ContentCopyIcon />}
              onClick={() => void handleCopyCommand(optionsScript, extraArgsInput)}
            >
              Copiar comando
            </Button>
          )}
          <Button
            variant="contained"
            startIcon={<PlayArrowIcon />}
            disabled={!optionsScript || isRunning}
            onClick={() => {
              if (!optionsScript) return;
              const targetScript = optionsScript;
              const args = extraArgsInput.trim() || null;
              const env = envProfileInput.trim() || null;
              setOptionsScript(null);
              void runSingleScript(project, targetScript.name, {
                extraArgs: args,
                envProfile: env
              });
            }}
          >
            Executar agora
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
