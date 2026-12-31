import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Button, Link, Stack, TextField } from '@mui/material';
import AuthCard from '../components/AuthCard';
import { authApi } from '../api/auth';
import { resetSchema } from '../utils/schemas';
import { applyServerErrors, normalizeError } from '../api/errors';
import { useNotify } from '../notify/NotifyContext';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const nav = useNavigate();
  const notify = useNotify();
  const [error, setErr] = useState('');
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(resetSchema), defaultValues: { new_password: '', confirm: '' } });

  if (!token) {
    return (
      <AuthCard title="Reset link problem">
        <Stack spacing={2}>
          <Alert severity="warning">This reset link is missing its token. Request a new one.</Alert>
          <Link component={RouterLink} to="/forgot-password" align="center">Request a new link</Link>
        </Stack>
      </AuthCard>
    );
  }
  const onSubmit = async ({ new_password }) => {
    setErr('');
    try {
      await authApi.resetPassword(token, new_password);
      notify.success('Password updated. Please sign in.');
      nav('/login', { replace: true });
    } catch (e) {
      const apiErr = normalizeError(e);
      const left = applyServerErrors(setError, apiErr, ['new_password']);
      setErr(left.join(' ') || apiErr.message);
    }
  };
  return (
    <AuthCard title="Choose a new password" subtitle="At least 8 characters with upper-case, lower-case and a digit.">
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField label="New password" type="password" autoComplete="new-password" fullWidth {...register('new_password')} error={!!errors.new_password} helperText={errors.new_password?.message} />
          <TextField label="Confirm password" type="password" autoComplete="new-password" fullWidth {...register('confirm')} error={!!errors.confirm} helperText={errors.confirm?.message} />
          <Button type="submit" variant="contained" disabled={isSubmitting}>Update password</Button>
        </Stack>
      </form>
    </AuthCard>
  );
}
