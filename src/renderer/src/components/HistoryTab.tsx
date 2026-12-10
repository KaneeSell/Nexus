import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Chip,
  Stack,
  Typography,
  useTheme
} from '@mui/material';
import { NEXUS_DESIGN_TOKENS, NEXUS_FONTS } from '../../../shared/designSystem';
import { useNexusStore } from '../store/useNexusStore';
import { formatRunDuration } from '../utils/cockpitViewModel';

function statusColor(status: string): 'success' | 'error' | 'warning' | 'primary' {
  switch (status) {
    case 'success':
      return 'success';
    case 'failed':
      return 'error';
    case 'cancelled':
      return 'warning';
    default:
      return 'primary';
  }
}

export function HistoryTab() {
  const theme = useTheme();
  const tokens = NEXUS_DESIGN_TOKENS[theme.palette.mode === 'dark' ? 'dark' : 'light'];
  const runHistory = useNexusStore((s) => s.runHistory);

  if (runHistory.length === 0) {
    return (
      <Alert severity="info">
        Nenhuma execução registrada no banco ainda para este projeto.
      </Alert>
    );
  }

  return (
    <Stack spacing={1.25}>
      {runHistory.map((run) => {
        const badgeColor = statusColor(run.status);
        const accentColor =
          badgeColor === 'success'
            ? tokens.success
            : badgeColor === 'error'
              ? tokens.error
              : badgeColor === 'warning'
                ? tokens.warning
                : tokens.primary;

        return (
          <Accordion
            key={run.id}
            variant="outlined"
            disableGutters
            sx={{
              overflow: 'hidden',
              borderLeft: `4px solid ${accentColor}`
            }}
          >
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  width: '100%',
                  pr: 1,
                  gap: 1.5
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                  <Chip
                    size="small"
                    color={badgeColor}
                    label={run.status}
                    sx={{ fontFamily: NEXUS_FONTS.mono, fontSize: '0.7rem' }}
                  />
                  <Typography variant="body2" fontWeight={600}>
                    {run.title}
                  </Typography>
                </Box>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontFamily: NEXUS_FONTS.mono }}
                >
                  {new Date(run.startedAt).toLocaleString('pt-BR')} ·{' '}
                  {formatRunDuration(run.startedAt, run.finishedAt)}
                </Typography>
              </Box>
            </AccordionSummary>
            <AccordionDetails sx={{ pt: 0 }}>
              <Box
                component="pre"
                sx={{
                  m: 0,
                  p: 1.5,
                  borderRadius: 1.5,
                  bgcolor: tokens.terminalBg,
                  color: '#E2E8F0',
                  border: `1px solid ${tokens.borderSubtle}`,
                  fontFamily: NEXUS_FONTS.mono,
                  fontSize: '0.75rem',
                  maxHeight: 280,
                  overflow: 'auto',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word'
                }}
              >
                {run.logs || '(Sem logs gravados)'}
              </Box>
            </AccordionDetails>
          </Accordion>
        );
      })}
    </Stack>
  );
}
