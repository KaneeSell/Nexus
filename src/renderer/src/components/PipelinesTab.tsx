import AddIcon from '@mui/icons-material/Add';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import DownloadIcon from '@mui/icons-material/Download';
import EditIcon from '@mui/icons-material/Edit';
import FolderOpenIcon from '@mui/icons-material/FolderOpen';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import TerminalIcon from '@mui/icons-material/Terminal';
import {
  Alert,
  alpha,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  IconButton,
  Stack,
  Typography,
  useTheme
} from '@mui/material';
import { useState } from 'react';
import { NEXUS_DESIGN_TOKENS, NEXUS_FONTS } from '../../../shared/designSystem';
import type { ExportPipelineResult, PipelineDTO } from '../../../shared/types';
import { useNexusStore } from '../store/useNexusStore';
import { ExportPipelineDialog } from './ExportPipelineDialog';

interface PipelinesTabProps {
  projectId: string;
  onCreateNew: () => void;
  onEdit: (pipeline: PipelineDTO) => void;
}

function errorLabel(action: string): string {
  switch (action) {
    case 'continue':
      return 'Se erro: continuar';
    case 'run_command':
      return 'Se erro: fallback';
    default:
      return 'Se erro: parar';
  }
}

export function PipelinesTab({ projectId, onCreateNew, onEdit }: PipelinesTabProps) {
  const theme = useTheme();
  const tokens = NEXUS_DESIGN_TOKENS[theme.palette.mode === 'dark' ? 'dark' : 'light'];

  const pipelines = useNexusStore((s) => s.pipelines);
  const activeRun = useNexusStore((s) => s.activeRun);
  const runPipeline = useNexusStore((s) => s.runPipeline);
  const deletePipeline = useNexusStore((s) => s.deletePipeline);

  const [exportTarget, setExportTarget] = useState<PipelineDTO | null>(null);
  const [exportFeedback, setExportFeedback] = useState<{
    severity: 'success' | 'error';
    message: string;
    filePath?: string;
  } | null>(null);

  const isRunning = activeRun?.status === 'running';

  const handleExported = (result: ExportPipelineResult, pipelineName: string): void => {
    if (!result.canceled && result.filePath) {
      setExportFeedback({
        severity: 'success',
        message: `Pipeline "${pipelineName}" exportado para ${result.filePath}`,
        filePath: result.filePath
      });
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="subtitle1" fontWeight={700}>
            Pipelines configurados ({pipelines.length})
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Fluxos ordenados com política de falha, fallback e exportação para .bat/.ps1/.sh
          </Typography>
        </Box>
        <Button size="small" variant="contained" startIcon={<AddIcon />} onClick={onCreateNew}>
          Novo Pipeline
        </Button>
      </Box>

      {exportFeedback && (
        <Alert
          severity={exportFeedback.severity}
          onClose={() => setExportFeedback(null)}
          action={
            exportFeedback.filePath ? (
              <Button
                size="small"
                color="inherit"
                startIcon={<FolderOpenIcon fontSize="small" />}
                onClick={() => {
                  const dir = exportFeedback.filePath!.replace(/[\\/][^\\/]+$/, '');
                  void window.nexus.openInExplorer(dir);
                }}
              >
                Abrir pasta
              </Button>
            ) : undefined
          }
        >
          {exportFeedback.message}
        </Alert>
      )}

      {pipelines.length === 0 ? (
        <Alert severity="info">
          Nenhum pipeline criado ainda para este projeto. Crie um conjunto de comandos (ex:{' '}
          <strong>CI/CD</strong>) clicando em <strong>Novo Pipeline</strong> ou selecionando
          scripts na aba anterior.
        </Alert>
      ) : (
        <Stack spacing={1.75}>
          {pipelines.map((pipeline) => {
            const enabledCount = pipeline.steps.filter((s) => s.enabled).length;
            return (
              <Card
                key={pipeline.id}
                variant="outlined"
                sx={{
                  borderRadius: 2.5,
                  '&:hover': { borderColor: tokens.borderStrong }
                }}
              >
                <CardContent sx={{ pb: 1.5 }}>
                  <Box
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 1.5,
                      mb: 1.5
                    }}
                  >
                    <Box>
                      <Typography variant="subtitle1" fontWeight={700}>
                        {pipeline.name}
                      </Typography>
                      {pipeline.description && (
                        <Typography variant="body2" color="text.secondary">
                          {pipeline.description}
                        </Typography>
                      )}
                    </Box>
                    <Chip
                      size="small"
                      label={`${enabledCount} etapa(s) ativa(s)`}
                      variant="outlined"
                      sx={{ fontFamily: NEXUS_FONTS.mono, fontSize: '0.7rem' }}
                    />
                  </Box>

                  {/* Visual Step Chain */}
                  <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                    {pipeline.steps.map((step, index) => (
                      <Box
                        key={step.id}
                        sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}
                      >
                        <Box
                          sx={{
                            px: 1.1,
                            py: 0.5,
                            borderRadius: 1.5,
                            border: `1px solid ${
                              step.enabled ? tokens.borderSubtle : alpha(tokens.warning, 0.4)
                            }`,
                            bgcolor: step.enabled
                              ? alpha(tokens.elevatedBg, 0.72)
                              : alpha(tokens.warning, 0.08),
                            opacity: step.enabled ? 1 : 0.65,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 0.75
                          }}
                        >
                          <Typography
                            variant="caption"
                            sx={{
                              fontFamily: NEXUS_FONTS.mono,
                              fontWeight: 700,
                              color: tokens.primary
                            }}
                          >
                            {String(index + 1).padStart(2, '0')}
                          </Typography>
                          <TerminalIcon sx={{ fontSize: 13, color: 'text.secondary' }} />
                          <Typography variant="caption" fontWeight={600}>
                            {step.name}
                          </Typography>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ fontFamily: NEXUS_FONTS.mono, fontSize: '0.66rem' }}
                          >
                            · {errorLabel(step.onErrorAction)}
                          </Typography>
                        </Box>
                        {index < pipeline.steps.length - 1 && (
                          <ArrowForwardIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                        )}
                      </Box>
                    ))}
                  </Stack>
                </CardContent>

                <CardActions
                  sx={{
                    px: 2,
                    py: 1.25,
                    justifyContent: 'space-between',
                    borderTop: `1px solid ${tokens.borderSubtle}`,
                    bgcolor: alpha(tokens.elevatedBg, 0.35)
                  }}
                >
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    <Button
                      size="small"
                      variant="contained"
                      startIcon={<PlayArrowIcon />}
                      disabled={isRunning}
                      onClick={() => void runPipeline(pipeline.id)}
                    >
                      Executar
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<EditIcon />}
                      onClick={() => onEdit(pipeline)}
                    >
                      Editar / Reordenar
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<DownloadIcon />}
                      disabled={enabledCount === 0}
                      onClick={() => setExportTarget(pipeline)}
                    >
                      Exportar...
                    </Button>
                  </Stack>

                  <IconButton
                    size="small"
                    color="error"
                    title="Excluir pipeline"
                    onClick={() => void deletePipeline(pipeline.id, projectId)}
                  >
                    <DeleteOutlineIcon fontSize="small" />
                  </IconButton>
                </CardActions>
              </Card>
            );
          })}
        </Stack>
      )}

      <ExportPipelineDialog
        open={Boolean(exportTarget)}
        pipeline={exportTarget}
        onClose={() => setExportTarget(null)}
        onExported={handleExported}
      />
    </Box>
  );
}
