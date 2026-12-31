import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import UserAvatar from '../components/UserAvatar';
import { Alert, Box, Button, Card, CardContent, Chip, Grid, Stack, TextField, Typography } from '@mui/material';
import { PageHeader } from '../components/common';
import { useAuth } from '../auth/AuthContext';
import { authApi } from '../api/auth';
import { profileSchema } from '../utils/schemas';
import { applyServerErrors, normalizeError } from '../api/errors';
import { useNotify } from '../notify/NotifyContext';
import { fmtDateTime, humanize, initials } from '../utils/format';

export default function Profile() {
  const { profile, reloadProfile } = useAuth();
  const notify = useNotify();
  const fileRef = useRef(null);
  const [error, setErr] = useState('');
  const { register, handleSubmit, setError, formState: { errors, isSubmitting, isDirty } } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { full_name: profile?.full_name || '', email: profile?.email || '', phone_number: profile?.phone_number || '' },
  });

  const onSubmit = async (v) => {
    setErr('');
    try {
      await authApi.updateProfile({ full_name: v.full_name, email: v.email, ...(v.phone_number ? { phone_number: v.phone_number } : {}) });
      await reloadProfile();
      notify.success('Profile updated.');
    } catch (e) {
      const apiErr = normalizeError(e);
      const left = applyServerErrors(setError, apiErr, ['full_name', 'email', 'phone_number']);
      setErr(left.join(' ') || (apiErr.errors.length ? '' : apiErr.message));
    }
  };

  const onPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { notify.error('Choose a JPG, PNG or WebP image.'); return; }
    try { await authApi.uploadPhoto(file); await reloadProfile(); notify.success('Photo updated.'); }
    catch (err) { notify.error(normalizeError(err).message); }
  };

  return (
    <>
      <PageHeader title="My profile" crumbs={[{ label: 'Account' }, { label: 'Profile' }]} />
      <Grid container spacing={2}>
        <Grid item xs={12} md={4}>
          <Card><CardContent>
            <Stack alignItems="center" spacing={1}>
              <UserAvatar profile={profile} sx={{ width: 88, height: 88, fontSize: 32, bgcolor: 'primary.main' }} />
              <Typography variant="h6">{profile?.full_name}</Typography>
              <Chip label={humanize(profile?.role)} color="primary" size="small" />
              <Typography variant="caption" color="text.secondary">Last sign-in: {fmtDateTime(profile?.last_login)}</Typography>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={onPhoto} data-testid="photo-input" />
              <Button size="small" onClick={() => fileRef.current?.click()}>Upload photo</Button>
            </Stack>
          </CardContent></Card>
          <Card sx={{ mt: 2 }}><CardContent>
            <Typography variant="subtitle2" gutterBottom>Farms you can access</Typography>
            {(profile?.farms || []).length === 0 && <Typography variant="body2" color="text.secondary">No farms assigned yet.</Typography>}
            {(profile?.farms || []).map((f) => <Typography key={f.farm_id} variant="body2">{f.farm_name} <Typography component="span" variant="caption" color="text.secondary">({f.farm_code})</Typography></Typography>)}
          </CardContent></Card>
        </Grid>
        <Grid item xs={12} md={8}>
          <Card><CardContent>
            <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>Personal details</Typography>
            <form onSubmit={handleSubmit(onSubmit)} noValidate>
              <Stack spacing={2}>
                {error && <Alert severity="error">{error}</Alert>}
                <TextField label="Full name" {...register('full_name')} error={!!errors.full_name} helperText={errors.full_name?.message} />
                <TextField label="Email" type="email" {...register('email')} error={!!errors.email} helperText={errors.email?.message} />
                <TextField label="Phone number" placeholder="+2547…" {...register('phone_number')} error={!!errors.phone_number} helperText={errors.phone_number?.message} />
                <TextField label="Username" value={profile?.username || ''} disabled helperText="Usernames can only be changed by the farm owner." />
                <Box><Button type="submit" variant="contained" disabled={isSubmitting || !isDirty}>Save changes</Button></Box>
              </Stack>
            </form>
          </CardContent></Card>
        </Grid>
      </Grid>
    </>
  );
}
