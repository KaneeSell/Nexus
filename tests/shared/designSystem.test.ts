import { describe, expect, it } from 'vitest';
import {
  computeStitchWeightedScore,
  evaluateStitchCandidates,
  getApprovedStitchModel,
  getPackageManagerMeta,
  NEXUS_DESIGN_TOKENS,
  NEXUS_FONTS,
  STITCH_MODEL_CANDIDATES
} from '../../src/shared/designSystem';

describe('designSystem', () => {
  it('exposes complete dark and light palette tokens and font stacks', () => {
    expect(NEXUS_DESIGN_TOKENS.dark.mode).toBe('dark');
    expect(NEXUS_DESIGN_TOKENS.dark.canvasBg).toBe('#070A10');
    expect(NEXUS_DESIGN_TOKENS.dark.terminalBg).toBe('#06090F');
    expect(NEXUS_DESIGN_TOKENS.light.mode).toBe('light');
    expect(NEXUS_DESIGN_TOKENS.light.canvasBg).toBe('#F4F7FB');
    expect(NEXUS_FONTS.display).toContain('Space Grotesk');
    expect(NEXUS_FONTS.sans).toContain('Inter');
    expect(NEXUS_FONTS.mono).toContain('JetBrains Mono');
  });

  it('computes weighted Stitch candidate scores and approves Obsidian Command Deck', () => {
    expect(STITCH_MODEL_CANDIDATES).toHaveLength(3);

    const score = computeStitchWeightedScore({
      developerErgonomics: 10,
      cockpitDensity: 10,
      monospaceContrast: 10,
      themeDuality: 10,
      brandCraft: 10
    });
    expect(score).toBe(10);

    const evaluated = evaluateStitchCandidates();
    expect(evaluated[0].id).toBe('obsidian-command-deck');
    expect(evaluated[0].approved).toBe(true);
    expect(evaluated[1].approved).toBe(false);
    expect(evaluated[2].approved).toBe(false);
    expect(evaluated[0].weightedScore).toBeGreaterThan(evaluated[1].weightedScore);

    const winner = getApprovedStitchModel();
    expect(winner.id).toBe('obsidian-command-deck');
    expect(winner.approved).toBe(true);
  });

  it('returns package manager visual metadata for known and fallback managers', () => {
    expect(getPackageManagerMeta('pnpm').label).toBe('pnpm');
    expect(getPackageManagerMeta('NPM').label).toBe('npm');
    expect(getPackageManagerMeta('yarn').label).toBe('yarn');
    expect(getPackageManagerMeta('bun').label).toBe('bun');

    const fallback = getPackageManagerMeta('cargo');
    expect(fallback.label).toBe('cargo');
    expect(fallback.color).toBe('#6366F1');

    const emptyFallback = getPackageManagerMeta('');
    expect(emptyFallback.label).toBe('node');
  });
});
