import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import { AppThemeProvider } from './theme';
import { NotifyProvider } from './notify/NotifyContext';
import { AuthProvider } from './auth/AuthContext';
import { FarmProvider } from './farm/FarmContext';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30000,
      refetchOnWindowFocus: false,
      retry: (count, err) => !(err?.status >= 400 && err?.status < 500) && count < 2,
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <AppThemeProvider>
        <NotifyProvider>
          <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <AuthProvider>
              <FarmProvider>
                <App />
              </FarmProvider>
            </AuthProvider>
          </BrowserRouter>
        </NotifyProvider>
      </AppThemeProvider>
    </QueryClientProvider>
  </React.StrictMode>
);
