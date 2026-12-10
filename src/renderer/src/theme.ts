import { alpha, createTheme, type PaletteMode } from '@mui/material/styles';
import { NEXUS_DESIGN_TOKENS, NEXUS_FONTS } from '../../shared/designSystem';

export function createNexusTheme(mode: PaletteMode) {
  const isDark = mode === 'dark';
  const tokens = NEXUS_DESIGN_TOKENS[isDark ? 'dark' : 'light'];

  return createTheme({
    palette: {
      mode,
      primary: {
        main: tokens.primary,
        light: tokens.primaryHover
      },
      secondary: {
        main: tokens.secondary
      },
      success: {
        main: tokens.success
      },
      error: {
        main: tokens.error
      },
      warning: {
        main: tokens.warning
      },
      divider: tokens.borderSubtle,
      background: {
        default: tokens.canvasBg,
        paper: tokens.surfaceBg
      },
      text: {
        primary: tokens.textPrimary,
        secondary: tokens.textSecondary
      }
    },
    shape: {
      borderRadius: 10
    },
    typography: {
      fontFamily: NEXUS_FONTS.sans,
      h3: {
        fontFamily: NEXUS_FONTS.display,
        fontWeight: 700,
        letterSpacing: '-0.025em'
      },
      h4: {
        fontFamily: NEXUS_FONTS.display,
        fontWeight: 700,
        letterSpacing: '-0.02em'
      },
      h5: {
        fontFamily: NEXUS_FONTS.display,
        fontWeight: 700,
        letterSpacing: '-0.015em'
      },
      h6: {
        fontFamily: NEXUS_FONTS.display,
        fontWeight: 600,
        letterSpacing: '-0.01em'
      },
      subtitle1: {
        fontFamily: NEXUS_FONTS.display,
        fontWeight: 600
      },
      subtitle2: {
        fontWeight: 600
      },
      overline: {
        fontFamily: NEXUS_FONTS.mono,
        fontWeight: 600,
        letterSpacing: '0.08em'
      }
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            backgroundColor: tokens.canvasBg,
            color: tokens.textPrimary,
            scrollbarColor: `${alpha(tokens.textSecondary, 0.3)} transparent`
          }
        }
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            borderColor: tokens.borderSubtle
          }
        }
      },
      MuiCard: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            backgroundColor: tokens.surfaceBg,
            borderColor: tokens.borderSubtle,
            transition: 'border-color 150ms ease, transform 150ms ease, box-shadow 150ms ease'
          }
        }
      },
      MuiButton: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            fontWeight: 600,
            borderRadius: 8
          },
          containedPrimary: {
            boxShadow: `0 0 0 1px ${alpha(tokens.primary, 0.4)}, 0 6px 18px ${alpha(tokens.primary, isDark ? 0.28 : 0.2)}`,
            '&:hover': {
              boxShadow: `0 0 0 1px ${alpha(tokens.primaryHover, 0.55)}, 0 8px 22px ${alpha(tokens.primary, isDark ? 0.36 : 0.28)}`
            }
          },
          outlined: {
            borderColor: tokens.borderSubtle,
            '&:hover': {
              borderColor: tokens.borderStrong,
              backgroundColor: alpha(tokens.primary, 0.06)
            }
          }
        }
      },
      MuiChip: {
        styleOverrides: {
          root: {
            fontWeight: 600,
            borderRadius: 6
          }
        }
      },
      MuiTab: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            fontWeight: 600,
            minHeight: 40,
            borderRadius: 8
          }
        }
      },
      MuiTabs: {
        styleOverrides: {
          indicator: {
            height: 2.5,
            borderRadius: 2
          }
        }
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 8,
            backgroundColor: isDark ? alpha(tokens.elevatedBg, 0.65) : tokens.canvasBg,
            '& .MuiOutlinedInput-notchedOutline': {
              borderColor: tokens.borderSubtle
            },
            '&:hover .MuiOutlinedInput-notchedOutline': {
              borderColor: alpha(tokens.textSecondary, 0.38)
            },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
              borderColor: tokens.primary
            }
          }
        }
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            backgroundColor: tokens.surfaceBg,
            border: `1px solid ${tokens.borderSubtle}`,
            borderRadius: 14,
            boxShadow: isDark
              ? '0 24px 64px rgba(0, 0, 0, 0.65)'
              : '0 24px 64px rgba(15, 23, 42, 0.16)'
          }
        }
      },
      MuiMenu: {
        styleOverrides: {
          paper: {
            backgroundColor: tokens.elevatedBg,
            border: `1px solid ${tokens.borderSubtle}`,
            borderRadius: 10
          }
        }
      },
      MuiTableHead: {
        styleOverrides: {
          root: {
            backgroundColor: isDark ? alpha(tokens.elevatedBg, 0.8) : tokens.elevatedBg
          }
        }
      },
      MuiTableCell: {
        styleOverrides: {
          root: {
            borderBottomColor: tokens.borderSubtle
          }
        }
      },
      MuiAccordion: {
        styleOverrides: {
          root: {
            backgroundColor: tokens.surfaceBg,
            borderColor: tokens.borderSubtle,
            borderRadius: '10px !important',
            '&:before': {
              display: 'none'
            }
          }
        }
      }
    }
  });
}
