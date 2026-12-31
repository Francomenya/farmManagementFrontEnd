import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { Alert, Button, Checkbox, FormControlLabel, IconButton, InputAdornment, Link, Stack, TextField } from '@mui/material';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import AuthCard from '../components/AuthCard';
import { useAuth } from '../auth/AuthContext';
import { loginSchema } from '../utils/schemas';
import { normalizeError } from '../api/errors';

const NOTICES = {
  session_expired: 'Your session has expired. Please sign in again.',
};

export default function Login() {
  const { login, notice, dismissNotice } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(loginSchema), defaultValues: { identifier: '', password: '', remember: false },
  });

  const onSubmit = async (v) => {
    setError(''); dismissNotice();
    try {
      const p = await login(v);
      nav(p.must_change_password ? '/change-password' : (loc.state?.from || '/'), { replace: true });
    } catch (e) {
      const err = normalizeError(e);
      setError(err.retryAfter ? `${err.message} Try again in ${err.retryAfter}s.` : err.message);
    }
  };

  return (
    <AuthCard title="Sign in" subtitle="Use the account your farm owner created for you.">
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Stack spacing={2}>
          {notice && NOTICES[notice] && <Alert severity="info">{NOTICES[notice]}</Alert>}
          {error && <Alert severity="error" role="alert">{error}</Alert>}
          <TextField label="Username or email" autoComplete="username" autoFocus fullWidth
            {...register('identifier')} error={!!errors.identifier} helperText={errors.identifier?.message} />
          <TextField label="Password" type={show ? 'text' : 'password'} autoComplete="current-password" fullWidth
            {...register('password')} error={!!errors.password} helperText={errors.password?.message}
            InputProps={{ endAdornment: (
              <InputAdornment position="end">
                <IconButton aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow((s) => !s)} edge="end">
                  {show ? <VisibilityOff /> : <Visibility />}
                </IconButton>
              </InputAdornment>) }} />
          <FormControlLabel control={<Checkbox {...register('remember')} />} label="Keep me signed in on this device" />
          <Button type="submit" variant="contained" size="large" disabled={isSubmitting}>{isSubmitting ? 'Signing in…' : 'Sign in'}</Button>
          <Link component={RouterLink} to="/forgot-password" align="center" variant="body2">Forgot your password?</Link>
        </Stack>
      </form>
    </AuthCard>
  );
}
