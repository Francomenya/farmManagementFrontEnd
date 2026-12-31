import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Box, CircularProgress } from '@mui/material';
import { useAuth } from './AuthContext';
import Forbidden from '../pages/Forbidden';

export function FullScreenLoader() {
  return (
    <Box role="status" aria-label="Loading" sx={{ height: '100vh', display: 'grid', placeItems: 'center' }}>
      <CircularProgress color="primary" />
    </Box>
  );
}

export function RequireAuth() {
  const { status, profile } = useAuth();
  const loc = useLocation();
  if (status === 'loading') return <FullScreenLoader />;
  if (status !== 'authenticated') return <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />;
  if (profile?.must_change_password && loc.pathname !== '/change-password') return <Navigate to="/change-password" replace />;
  return <Outlet />;
}

export function PublicOnly() {
  const { status, profile } = useAuth();
  if (status === 'loading') return <FullScreenLoader />;
  if (status === 'authenticated') return <Navigate to={profile?.must_change_password ? '/change-password' : '/'} replace />;
  return <Outlet />;
}

export function RequirePermission({ permission, any, children }) {
  const { can, canAny } = useAuth();
  const ok = any ? canAny(any) : can(permission);
  return ok ? children : <Forbidden />;
}
