import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { AppThemeProvider } from '../theme';
import { NotifyProvider } from '../notify/NotifyContext';
import { AuthProvider, useAuth } from '../auth/AuthContext';
import { FarmProvider } from '../farm/FarmContext';

// Mirrors RequireAuth: nothing renders until the session is resolved.
function Gate({ children }) { const { status } = useAuth(); return status === 'loading' ? null : children; }

export const ok = (data, extra = {}) => ({ success: true, message: 'ok', data, ...extra });
export const PROFILE = {
  user_id: 'u1', full_name: 'Wanjiru Kamau', username: 'wanjiru', email: 'w@example.com', role: 'OWNER',
  must_change_password: false, permissions: ['dashboard.view', 'notifications.view', 'farms.view', 'harvest.view', 'finance.view_summary'],
  farms: [{ farm_id: 'f1', farm_name: 'Naivasha Farm', farm_code: 'NVS' }],
};

export function renderApp(ui, { route = '/', withAuth = true } = {}) {
  try { localStorage.setItem('fms.farm', 'f1'); } catch { /* ignore */ }
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const inner = withAuth ? <AuthProvider><FarmProvider><Gate>{ui}</Gate></FarmProvider></AuthProvider> : ui;
  return render(
    <QueryClientProvider client={qc}>
      <AppThemeProvider><NotifyProvider><MemoryRouter initialEntries={[route]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>{inner}</MemoryRouter></NotifyProvider></AppThemeProvider>
    </QueryClientProvider>
  );
}
