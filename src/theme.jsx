import { createContext, useContext, useMemo, useState, useEffect, useCallback } from 'react';
import { ThemeProvider, createTheme, CssBaseline } from '@mui/material';

export const GREENS = { 50: '#E8F5E9', 100: '#C8E6C9', 200: '#A5D6A7', 300: '#81C784', 400: '#66BB6A', 500: '#4CAF50', 600: '#43A047', 700: '#388E3C', 800: '#2E7D32', 900: '#1B5E20' };
export const CHART_COLORS = ['#2E7D32', '#F9A825', '#00897B', '#8D6E63', '#5C6BC0', '#E64A19', '#7CB342', '#0288D1', '#AB47BC', '#78909C'];

export function buildTheme(mode = 'light') {
  const dark = mode === 'dark';
  return createTheme({
    palette: {
      mode,
      primary: { main: dark ? '#66BB6A' : '#2E7D32', dark: '#1B5E20', light: '#81C784', contrastText: dark ? '#0E1712' : '#fff' },
      secondary: { main: '#F9A825' },
      success: { main: '#43A047' },
      background: dark ? { default: '#0E1712', paper: '#16231B' } : { default: '#F3F8F3', paper: '#FFFFFF' },
    },
    shape: { borderRadius: 12 },
    typography: {
      fontFamily: '"Inter","Roboto","Helvetica","Arial",sans-serif',
      h4: { fontWeight: 700 }, h5: { fontWeight: 700 }, h6: { fontWeight: 600 },
      button: { textTransform: 'none', fontWeight: 600 },
    },
    components: {
      MuiAppBar: {
        styleOverrides: {
          root: { backgroundImage: dark ? 'linear-gradient(90deg,#1B5E20,#2E7D32)' : 'linear-gradient(90deg,#1B5E20,#43A047)', color: '#fff' },
        },
      },
      MuiCard: { styleOverrides: { root: { boxShadow: '0 1px 3px rgba(27,94,32,.12)', border: `1px solid ${dark ? '#24362b' : '#E1EDE1'}` } } },
      MuiButton: { defaultProps: { disableElevation: true } },
      MuiTextField: { defaultProps: { size: 'small' } },
    },
  });
}

const ModeCtx = createContext({ mode: 'light', toggle: () => {} });
export const useColorMode = () => useContext(ModeCtx);

const MODE_KEY = 'fms.mode';
function initialMode() {
  try {
    const s = localStorage.getItem(MODE_KEY);
    if (s === 'light' || s === 'dark') return s;
  } catch { /* ignore */ }
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function AppThemeProvider({ children }) {
  const [mode, setMode] = useState(initialMode);
  useEffect(() => { try { localStorage.setItem(MODE_KEY, mode); } catch { /* ignore */ } }, [mode]);
  const toggle = useCallback(() => setMode((m) => (m === 'dark' ? 'light' : 'dark')), []);
  const theme = useMemo(() => buildTheme(mode), [mode]);
  const value = useMemo(() => ({ mode, toggle }), [mode, toggle]);
  return (
    <ModeCtx.Provider value={value}>
      <ThemeProvider theme={theme}><CssBaseline />{children}</ThemeProvider>
    </ModeCtx.Provider>
  );
}
