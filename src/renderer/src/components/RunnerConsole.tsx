import ClearAllIcon from '@mui/icons-material/ClearAll';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import HeightIcon from '@mui/icons-material/Height';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import ReplayIcon from '@mui/icons-material/Replay';
import SearchIcon from '@mui/icons-material/Search';
import StopIcon from '@mui/icons-material/Stop';
import TerminalIcon from '@mui/icons-material/Terminal';
import {
  alpha,
  Box,
  Button,
  Chip,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
  useTheme
} from '@mui/material';
import { useEffect, useMemo, useRef, useState } from 'react';
import { NEXUS_DESIGN_TOKENS, NEXUS_FONTS } from '../../../shared/designSystem';
import type { RunLogEvent } from '../../../shared/types';
import { useNexusStore } from '../store/useNexusStore';

const HEIGHT_PRESETS = [220, 360, 520] as const;

export function RunnerConsole() {
  const theme = useTheme();
  const tokens = NEXUS_DESIGN_TOKENS[theme.palette.mode === 'dark' ? 'dark' : 'light'];

  const activeRun = useNexusStore((s) => s.activeRun);
  const activeStepStatuses = useNexusStore((s) => s.activeStepStatuses);
  const logs = useNexusStore((s) => s.logs);
  const consoleExpanded = useNexusStore((s) => s.consoleExpanded);
  const lastRunAction = useNexusStore((s) => s.lastRunAction);
  const setConsoleExpanded = useNexusStore((s) => s.setConsoleExpanded);
  const cancelActiveRun = useNexusStore((s) => s.cancelActiveRun);
  const restartLastRun = useNexusStore((s) => s.restartLastRun);
  const clearLogs = useNexusStore((s) => s.clearLogs);

  const [streamFilter, setStreamFilter] = useState<'all' | RunLogEvent['stream']>('all');
  const [logSearch, setLogSearch] = useState('');
  const [showTimestamps, setShowTimestamps] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const [heightIndex, setHeightIndex] = useState(0);

  const logEndRef = useRef<HTMLDivElement | null>(null);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return logs.filter((entry) => {
      if (streamFilter !== 'all' && entry.stream !== streamFilter) return false;
      if (q && !entry.chunk.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [logs, logSearch, streamFilter]);

  useEffect(() => {
    if (consoleExpanded && autoScroll) {
      logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [filteredLogs, consoleExpanded, autoScroll]);

  const isRunning = activeRun?.status === 'running';
  const consoleHeight = HEIGHT_PRESETS[heightIndex];

  const handleCopy = async (): Promise<void> => {
    const text = filteredLogs.map((l) => l.chunk).join('');
    await navigator.clipboard.writeText(text);
  };

  return (
    <Paper
      square
      elevation={0}
      sx={{
        borderTop: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        display: 'flex',
        flexDirection: 'column'
      }}
    >
      <Box
        sx={{
          px: 2,
          py: 0.75,
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          cursor: 'pointer',
          '&:hover': { bgcolor: alpha(tokens.elevatedBg, 0.45) }
        }}
        onClick={() => setConsoleExpanded(!consoleExpanded)}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box
            sx={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              bgcolor: isRunning
                ? tokens.primary
                : activeRun?.status === 'success'
                  ? tokens.success
                  : activeRun?.status === 'failed'
                    ? tokens.error
                    : tokens.textSecondary
            }}
          />
          <TerminalIcon fontSize="small" color={isRunning ? 'primary' : 'action'} />
          <Typography variant="subtitle2" fontWeight={700}>
            Console de Execução
          </Typography>
        </Box>

        {activeRun && (
          <Chip
            size="small"
            color={
              activeRun.status === 'running'
                ? 'primary'
                : activeRun.status === 'success'
                  ? 'success'
                  : activeRun.status === 'cancelled'
                    ? 'warning'
                    : 'error'
            }
            label={`${activeRun.title} — ${activeRun.status}`}
            sx={{ fontFamily: NEXUS_FONTS.mono, fontSize: '0.7rem' }}
          />
        )}

        {logs.length > 0 && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontFamily: NEXUS_FONTS.mono }}
          >
            {filteredLogs.length}/{logs.length} evento(s)
          </Typography>
        )}

        <Box sx={{ flexGrow: 1 }} />

        {lastRunAction && (
          <Tooltip title="Reiniciar última execução">
            <Button
              size="small"
              color="primary"
              variant="outlined"
              startIcon={<ReplayIcon />}
              onClick={(e) => {
                e.stopPropagation();
                void restartLastRun();
              }}
            >
              Reiniciar
            </Button>
          </Tooltip>
        )}

        {isRunning && (
          <Button
            size="small"
            color="error"
            variant="contained"
            startIcon={<StopIcon />}
            onClick={(e) => {
              e.stopPropagation();
              void cancelActiveRun();
            }}
          >
            Cancelar
          </Button>
        )}

        <Tooltip title="Copiar logs visíveis">
          <span>
            <IconButton
              size="small"
              disabled={filteredLogs.length === 0}
              onClick={(e) => {
                e.stopPropagation();
                void handleCopy();
              }}
            >
              <ContentCopyIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>

        <Tooltip title="Limpar logs">
          <span>
            <IconButton
              size="small"
              disabled={logs.length === 0}
              onClick={(e) => {
                e.stopPropagation();
                clearLogs();
              }}
            >
              <ClearAllIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>

        <IconButton size="small">
          {consoleExpanded ? <KeyboardArrowDownIcon /> : <KeyboardArrowUpIcon />}
        </IconButton>
      </Box>

      {consoleExpanded && (
        <Box sx={{ px: 2, pb: 1.5 }}>
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
            sx={{ mb: 1 }}
          >
            {(['all', 'stdout', 'stderr', 'system'] as const).map((streamKey) => (
              <Chip
                key={streamKey}
                size="small"
                clickable
                label={streamKey === 'all' ? 'Todos' : streamKey}
                color={streamFilter === streamKey ? 'primary' : 'default'}
                variant={streamFilter === streamKey ? 'filled' : 'outlined'}
                onClick={() => setStreamFilter(streamKey)}
                sx={{ height: 22, fontSize: '0.68rem', fontFamily: NEXUS_FONTS.mono }}
              />
            ))}

            <TextField
              size="small"
              placeholder="Buscar nos logs..."
              value={logSearch}
              onChange={(e) => setLogSearch(e.target.value)}
              sx={{ width: 200 }}
              slotProps={{
                input: {
                  sx: { height: 26, fontSize: '0.74rem' },
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon sx={{ fontSize: 14 }} />
                    </InputAdornment>
                  )
                }
              }}
            />

            <Chip
              size="small"
              clickable
              label="Timestamps"
              color={showTimestamps ? 'secondary' : 'default'}
              variant={showTimestamps ? 'filled' : 'outlined'}
              onClick={() => setShowTimestamps((v) => !v)}
              sx={{ height: 22, fontSize: '0.68rem' }}
            />

            <Chip
              size="small"
              clickable
              label={autoScroll ? 'Auto-scroll: ON' : 'Auto-scroll: OFF'}
              color={autoScroll ? 'success' : 'default'}
              variant={autoScroll ? 'filled' : 'outlined'}
              onClick={() => setAutoScroll((v) => !v)}
              sx={{ height: 22, fontSize: '0.68rem' }}
            />

            <Tooltip title={`Alternar altura (${consoleHeight}px)`}>
              <Chip
                size="small"
                clickable
                icon={<HeightIcon sx={{ fontSize: 14 }} />}
                label={`${consoleHeight}px`}
                variant="outlined"
                onClick={() => setHeightIndex((prev) => (prev + 1) % HEIGHT_PRESETS.length)}
                sx={{ height: 22, fontSize: '0.68rem', fontFamily: NEXUS_FONTS.mono }}
              />
            </Tooltip>
          </Stack>

          {activeStepStatuses.length > 0 && (
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
              {activeStepStatuses.map((step) => (
                <Chip
                  key={step.stepIndex}
                  size="small"
                  label={`${step.stepIndex + 1}. ${step.stepName}: ${step.status}`}
                  color={
                    step.status === 'success'
                      ? 'success'
                      : step.status === 'failed'
                        ? 'error'
                        : step.status === 'running'
                          ? 'primary'
                          : 'default'
                  }
                  variant={step.status === 'running' ? 'filled' : 'outlined'}
                  sx={{ fontFamily: NEXUS_FONTS.mono, fontSize: '0.7rem' }}
                />
              ))}
            </Stack>
          )}

          <Box
            sx={{
              height: consoleHeight,
              overflowY: 'auto',
              p: 1.5,
              borderRadius: 2,
              bgcolor: tokens.terminalBg,
              border: `1px solid ${tokens.borderSubtle}`,
              color: '#E2E8F0',
              fontFamily: NEXUS_FONTS.mono,
              fontSize: '0.76rem',
              lineHeight: 1.5,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word'
            }}
          >
            {filteredLogs.length === 0 ? (
              <Typography variant="caption" sx={{ color: '#94A3B8', fontFamily: NEXUS_FONTS.mono }}>
                {logs.length === 0
                  ? 'Aguardando execução de scripts ou pipelines...'
                  : 'Nenhum log corresponde ao filtro atual.'}
              </Typography>
            ) : (
              filteredLogs.map((entry, idx) => (
                <Box
                  component="span"
                  key={idx}
                  sx={{
                    color:
                      entry.stream === 'stderr'
                        ? '#FCA5A5'
                        : entry.stream === 'system'
                          ? '#7DD3FC'
                          : '#E2E8F0'
                  }}
                >
                  {showTimestamps
                    ? `[${new Date(entry.timestamp).toLocaleTimeString('pt-BR')}] ${entry.chunk}`
                    : entry.chunk}
                </Box>
              ))
            )}
            <div ref={logEndRef} />
          </Box>
        </Box>
      )}
    </Paper>
  );
}
