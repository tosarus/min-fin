import { createTheme } from '@mui/material';
import { colors, fontFamily } from './theme';

/** Gives the parts that still use MUI the same colors and font. Goes away together with MUI. */
export const muiTheme = createTheme({
  palette: {
    primary: { main: colors.primary },
    success: { main: colors.income },
    error: { main: colors.spending },
    warning: { main: colors.warning },
    background: { default: colors.page, paper: colors.surface },
    text: { primary: colors.text, secondary: colors.textSecondary },
    divider: colors.border,
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily,
    h5: { fontSize: '1.375rem', fontWeight: 600 },
    h6: { fontSize: '1.0625rem', fontWeight: 600 },
    button: { fontWeight: 600, textTransform: 'none' },
  },
  components: {
    MuiToggleButton: { styleOverrides: { root: { textTransform: 'capitalize' } } },
    MuiTableCell: { styleOverrides: { root: { borderBottomColor: colors.border } } },
  },
});
