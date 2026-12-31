import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Snackbar, Alert } from '@mui/material';

const NotifyCtx = createContext(null);
const noop = () => {};
const FALLBACK = { success: noop, error: noop, info: noop, warning: noop };

export function NotifyProvider({ children }) {
  const [queue, setQueue] = useState([]);
  const [current, setCurrent] = useState(null);

  const push = useCallback((severity, message) => {
    setQueue((q) => [...q, { key: Date.now() + Math.random(), severity, message }]);
  }, []);
  // show next toast when idle
  if (!current && queue.length) {
    setCurrent(queue[0]);
    setQueue((q) => q.slice(1));
  }
  const api = useMemo(() => ({
    success: (m) => push('success', m), error: (m) => push('error', m),
    info: (m) => push('info', m), warning: (m) => push('warning', m),
  }), [push]);

  return (
    <NotifyCtx.Provider value={api}>
      {children}
      <Snackbar
        key={current?.key}
        open={!!current}
        autoHideDuration={current?.severity === 'error' ? 7000 : 4000}
        onClose={(_, r) => r !== 'clickaway' && setCurrent(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        {current ? <Alert severity={current.severity} variant="filled" onClose={() => setCurrent(null)}>{current.message}</Alert> : undefined}
      </Snackbar>
    </NotifyCtx.Provider>
  );
}
export const useNotify = () => useContext(NotifyCtx) || FALLBACK;
