import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Card, CardContent, Stack, TextField } from '@mui/material';
import { PageHeader } from '../components/common';
import { useAuth } from '../auth/AuthContext';
import { authApi } from '../api/auth';
import { changePasswordSchema } from '../utils/schemas';
import { applyServerErrors, normalizeError } from '../api/errors';
import { useNotify } from '../notify/NotifyContext';

export default function ChangePassword() {
  const { profile, adoptTokens, reloadProfile } = useAuth();
  const nav = useNavigate();
  const notify = useNotify();
  const [error, setErr] = useState('');
  const forced = !!profile?.must_change_password;
  const { register, handleSubmit, setError, reset, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(changePasswordSchema), defaultValues: { current_password: '', new_password: '', confirm: '' },
  });

  const onSubmit = async (v) => {
    setErr('');
    try {
      const { data } = await authApi.changePassword(v.current_password, v.new_password);
      if (data?.access_token) adoptTokens(data); // every old session is revoked; keep this one alive
      await reloadProfile();
      reset();
      notify.success('Password changed.');
      nav('/', { replace: true });
    } catch (e) {
      const apiErr = normalizeError(e);
      const left = applyServerErrors(setError, apiErr, ['current_password', 'new_password']);
      setErr(left.join(' ') || (apiErr.errors.length ? '' : apiErr.message));
    }
  };

  return (
    <Box sx={{ maxWidth: 520 }}>
      <PageHeader title="Change password" crumbs={[{ label: 'Account' }, { label: 'Change password' }]} />
      {forced && <Alert severity="warning" sx={{ mb: 2 }}>You must set a new password before you can continue.</Alert>}
      <Card><CardContent>
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Stack spacing={2}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField label="Current password" type="password" autoComplete="current-password" {...register('current_password')} error={!!errors.current_password} helperText={errors.current_password?.message} />
            <TextField label="New password" type="password" autoComplete="new-password" {...register('new_password')} error={!!errors.new_password} helperText={errors.new_password?.message || 'At least 8 characters with upper-case, lower-case and a digit.'} />
            <TextField label="Confirm new password" type="password" autoComplete="new-password" {...register('confirm')} error={!!errors.confirm} helperText={errors.confirm?.message} />
            <Button type="submit" variant="contained" disabled={isSubmitting}>Change password</Button>
          </Stack>
        </form>
      </CardContent></Card>
    </Box>
  );
}
