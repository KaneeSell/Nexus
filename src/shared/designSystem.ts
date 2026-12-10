export type NexusThemeMode = 'dark' | 'light';

export interface NexusPaletteTokens {
  mode: NexusThemeMode;
  canvasBg: string;
  surfaceBg: string;
  elevatedBg: string;
  glassBg: string;
  terminalBg: string;
  borderSubtle: string;
  borderStrong: string;
  primary: string;
  primaryHover: string;
  secondary: string;
  success: string;
  warning: string;
  error: string;
  textPrimary: string;
  textSecondary: string;
  heroGlow: string;
  gridLine: string;
}

export const NEXUS_FONTS = {
  display: '"Space Grotesk", "Inter", "Segoe UI", system-ui, sans-serif',
  sans: '"Inter", "Segoe UI", system-ui, -apple-system, sans-serif',
  mono: '"JetBrains Mono", "Cascadia Code", Consolas, "Courier New", monospace'
} as const;

export const NEXUS_DESIGN_TOKENS: Record<NexusThemeMode, NexusPaletteTokens> = {
  dark: {
    mode: 'dark',
    canvasBg: '#070A10',
    surfaceBg: '#0D131F',
    elevatedBg: '#131B2E',
    glassBg: 'rgba(13, 19, 31, 0.84)',
    terminalBg: '#06090F',
    borderSubtle: 'rgba(148, 163, 184, 0.14)',
    borderStrong: 'rgba(99, 102, 241, 0.38)',
    primary: '#6366F1',
    primaryHover: '#818CF8',
    secondary: '#38BDF8',
    success: '#10B981',
    warning: '#F59E0B',
    error: '#F43F5E',
    textPrimary: '#F1F5F9',
    textSecondary: '#94A3B8',
    heroGlow:
      'radial-gradient(ellipse 80% 60% at 15% -10%, rgba(99, 102, 241, 0.22), transparent 60%), radial-gradient(ellipse 60% 50% at 90% 0%, rgba(56, 189, 248, 0.14), transparent 55%)',
    gridLine: 'rgba(148, 163, 184, 0.05)'
  },
  light: {
    mode: 'light',
    canvasBg: '#F4F7FB',
    surfaceBg: '#FFFFFF',
    elevatedBg: '#EEF2F8',
    glassBg: 'rgba(255, 255, 255, 0.88)',
    terminalBg: '#0B101B',
    borderSubtle: 'rgba(15, 23, 42, 0.1)',
    borderStrong: 'rgba(79, 70, 229, 0.35)',
    primary: '#4F46E5',
    primaryHover: '#4338CA',
    secondary: '#0284C7',
    success: '#059669',
    warning: '#D97706',
    error: '#E11D48',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    heroGlow:
      'radial-gradient(ellipse 80% 60% at 15% -10%, rgba(79, 70, 229, 0.12), transparent 60%), radial-gradient(ellipse 60% 50% at 90% 0%, rgba(2, 132, 199, 0.10), transparent 55%)',
    gridLine: 'rgba(15, 23, 42, 0.045)'
  }
};

export interface StitchCriterionScores {
  developerErgonomics: number; // 25%
  cockpitDensity: number; // 25%
  monospaceContrast: number; // 20%
  themeDuality: number; // 15%
  brandCraft: number; // 15%
}

export interface StitchModelCandidate {
  id: 'obsidian-command-deck' | 'swiss-editorial-monolith' | 'aurora-glass-studio';
  name: string;
  screenPath: string;
  summary: string;
  scores: StitchCriterionScores;
  strengths: string[];
  tradeoffs: string[];
}

export const STITCH_MODEL_CANDIDATES: readonly StitchModelCandidate[] = [
  {
    id: 'obsidian-command-deck',
    name: 'Model A: Obsidian Command Deck',
    screenPath: 'screens/model-a-obsidian-deck.html',
    summary:
      'Cockpit de missão em carbono profundo (#070A10) com bordas estruturais de 1px, tipografia Space Grotesk + JetBrains Mono, acento índigo (#6366F1) e telemetria ciano/esmeralda.',
    scores: {
      developerErgonomics: 9.8,
      cockpitDensity: 9.7,
      monospaceContrast: 9.9,
      themeDuality: 9.5,
      brandCraft: 9.6
    },
    strengths: [
      'Contraste ideal para sessões longas e leitura de logs em tempo real',
      'Hierarquia espacial clara entre TopBar, Sidebar, Cockpit e RunnerConsole',
      'Paridade natural entre Dark Obsidian e Light Editorial no MUI v7'
    ],
    tradeoffs: [
      'Exige disciplina nas bordas de 1px para não perder separação entre painéis'
    ]
  },
  {
    id: 'swiss-editorial-monolith',
    name: 'Model B: Swiss Editorial Monolith',
    screenPath: 'screens/model-b-swiss-monolith.html',
    summary:
      'Layout brutalista suíço de alto contraste em branco puro com linhas pretas de 2px, cantos 0px e acento laranja segurança (#EA580C).',
    scores: {
      developerErgonomics: 7.4,
      cockpitDensity: 8.6,
      monospaceContrast: 8.2,
      themeDuality: 7.0,
      brandCraft: 9.0
    },
    strengths: [
      'Excelente clareza tipográfica e densidade tabular',
      'Identidade editorial marcante'
    ],
    tradeoffs: [
      'Fadiga visual em modo claro contínuo durante execuções longas',
      'Cantos 0px e regras pesadas conflitam com o console escuro acoplado'
    ]
  },
  {
    id: 'aurora-glass-studio',
    name: 'Model C: Aurora Glass Studio',
    screenPath: 'screens/model-c-aurora-glass.html',
    summary:
      'Painel translúcido com gradientes vibrantes roxo-rosa-teal, cartões em pílula de 24px e barra lateral flutuante.',
    scores: {
      developerErgonomics: 7.6,
      cockpitDensity: 6.8,
      monospaceContrast: 7.1,
      themeDuality: 7.5,
      brandCraft: 8.4
    },
    strengths: [
      'Aparência moderna e convidativa para onboarding inicial'
    ],
    tradeoffs: [
      'Desperdício de área útil em janelas desktop 1024px–1360px por margens flutuantes',
      'Gradientes intensos reduzem legibilidade de logs e comandos monospace'
    ]
  }
];

export interface EvaluatedStitchCandidate extends StitchModelCandidate {
  weightedScore: number;
  approved: boolean;
}

export function computeStitchWeightedScore(scores: StitchCriterionScores): number {
  const raw =
    scores.developerErgonomics * 0.25 +
    scores.cockpitDensity * 0.25 +
    scores.monospaceContrast * 0.2 +
    scores.themeDuality * 0.15 +
    scores.brandCraft * 0.15;
  return Number(raw.toFixed(2));
}

export function evaluateStitchCandidates(): EvaluatedStitchCandidate[] {
  const scored = STITCH_MODEL_CANDIDATES.map((candidate) => ({
    ...candidate,
    weightedScore: computeStitchWeightedScore(candidate.scores),
    approved: false
  })).sort((a, b) => b.weightedScore - a.weightedScore);

  scored[0].approved = true;

  return scored;
}

export function getApprovedStitchModel(): EvaluatedStitchCandidate {
  const evaluated = evaluateStitchCandidates();
  return evaluated[0];
}

export interface PackageManagerVisualMeta {
  label: string;
  color: string;
  tint: string;
}

const PM_META_MAP: Record<string, PackageManagerVisualMeta> = {
  pnpm: { label: 'pnpm', color: '#F59E0B', tint: 'rgba(245, 158, 11, 0.14)' },
  npm: { label: 'npm', color: '#F43F5E', tint: 'rgba(244, 63, 94, 0.14)' },
  yarn: { label: 'yarn', color: '#38BDF8', tint: 'rgba(56, 189, 248, 0.14)' },
  bun: { label: 'bun', color: '#FBBF24', tint: 'rgba(251, 191, 36, 0.16)' }
};

export function getPackageManagerMeta(packageManager: string): PackageManagerVisualMeta {
  const key = packageManager.trim().toLowerCase();
  return (
    PM_META_MAP[key] ?? {
      label: packageManager || 'node',
      color: '#6366F1',
      tint: 'rgba(99, 102, 241, 0.14)'
    }
  );
}
