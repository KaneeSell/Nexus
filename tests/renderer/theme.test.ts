import { describe, expect, it } from 'vitest';
import { NEXUS_DESIGN_TOKENS, NEXUS_FONTS } from '../../src/shared/designSystem';
import { createNexusTheme } from '../../src/renderer/src/theme';

describe('createNexusTheme', () => {
  it('builds dark Obsidian Command Deck theme with Stitch tokens and overrides', () => {
    const theme = createNexusTheme('dark');

    expect(theme.palette.mode).toBe('dark');
    expect(theme.palette.primary.main).toBe(NEXUS_DESIGN_TOKENS.dark.primary);
    expect(theme.palette.secondary.main).toBe(NEXUS_DESIGN_TOKENS.dark.secondary);
    expect(theme.palette.background.default).toBe(NEXUS_DESIGN_TOKENS.dark.canvasBg);
    expect(theme.palette.background.paper).toBe(NEXUS_DESIGN_TOKENS.dark.surfaceBg);
    expect(theme.shape.borderRadius).toBe(10);
    expect(theme.typography.fontFamily).toBe(NEXUS_FONTS.sans);
    expect(theme.typography.h4.fontFamily).toBe(NEXUS_FONTS.display);
    expect(theme.components?.MuiButton?.styleOverrides?.containedPrimary).toBeDefined();
    expect(theme.components?.MuiDialog?.styleOverrides?.paper).toBeDefined();
  });

  it('builds light Crisp Daylight Editorial theme with Stitch tokens', () => {
    const theme = createNexusTheme('light');

    expect(theme.palette.mode).toBe('light');
    expect(theme.palette.primary.main).toBe(NEXUS_DESIGN_TOKENS.light.primary);
    expect(theme.palette.background.default).toBe(NEXUS_DESIGN_TOKENS.light.canvasBg);
    expect(theme.palette.background.paper).toBe(NEXUS_DESIGN_TOKENS.light.surfaceBg);
    expect(theme.palette.text.primary).toBe(NEXUS_DESIGN_TOKENS.light.textPrimary);
  });
});
