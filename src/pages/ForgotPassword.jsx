import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Button, Link, Stack, TextField } from '@mui/material';
import AuthCard from '../components/AuthCard';
import { authApi } from '../api/auth';
import { forgotSchema } from '../utils/schemas';
import { normalizeError } from '../api/errors';

export default function ForgotPassword() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(forgotSchema), defaultValues: { email: '' } });
  const onSubmit = async ({ email }) => {
    setError('');
    try { await authApi.forgotPassword(email); setSent(true); } catch (e) { setError(normalizeError(e).message); }
  };
  return (
    <AuthCard title="Reset your password" subtitle="Enter your account email and we will send reset instructions if the account exists.">
      {sent ? (
        <Stack spacing={2}>
          <Alert severity="success">If that email belongs to an account, reset instructions have been sent.</Alert>
          <Link component={RouterLink} to="/login" align="center">Back to sign in</Link>
        </Stack>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Stack spacing={2}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField label="Email" type="email" autoComplete="email" fullWidth autoFocus {...register('email')} error={!!errors.email} helperText={errors.email?.message} />
            <Button type="submit" variant="contained" disabled={isSubmitting}>Send reset link</Button>
            <Link component={RouterLink} to="/login" align="center" variant="body2">Back to sign in</Link>
          </Stack>
        </form>
      )}
    </AuthCard>
  );
}
