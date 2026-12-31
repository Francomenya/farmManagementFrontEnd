import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Autocomplete, Grid, TextField } from '@mui/material';
import { Controller } from 'react-hook-form';
import { useQueryClient } from '@tanstack/react-query';
import FormDialog from '../../components/FormDialog';
import { Field } from '../../components/fields';
import { userCreateSchema, userEditSchema } from '../../utils/schemas2';
import { toPayload } from '../../utils/payload';
import { usersApi } from '../../api/users';
import { applyServerErrors, normalizeError } from '../../api/errors';
import { useNotify } from '../../notify/NotifyContext';
import { useFarm } from '../../farm/FarmContext';

const blank = { full_name: '', username: '', email: '', phone_number: '', role: 'AGRONOMIST', farm_ids: [], temporary_password: '' };

export default function UserFormDialog({ open, user, onClose, onCreated }) {
  const edit = !!user;
  const qc = useQueryClient();
  const notify = useNotify();
  const { farms } = useFarm();
  const [error, setError_] = useState('');
  const { control, handleSubmit, reset, setError, formState: { isSubmitting } } = useForm({ resolver: zodResolver(edit ? userEditSchema : userCreateSchema), defaultValues: blank });
  useEffect(() => {
    if (!open) return;
    setError_('');
    reset(edit ? { full_name: user.full_name, email: user.email, phone_number: user.phone_number || '' } : { ...blank, farm_ids: farms.length === 1 ? [farms[0].farm_id] : [] });
  }, [open, user, edit, farms, reset]);

  const submit = async (v) => {
    setError_('');
    try {
      if (edit) {
        await usersApi.update(user.user_id, toPayload(v));
        notify.success('User updated.');
      } else {
        const { data } = await usersApi.create(toPayload(v));
        notify.success('User created.');
        onCreated?.(data);
      }
      qc.invalidateQueries({ queryKey: ['users'] }); qc.invalidateQueries({ queryKey: ['farm-team'] });
      onClose();
    } catch (e) {
      const err = normalizeError(e);
      const left = applyServerErrors(setError, err, Object.keys(blank));
      setError_(left.join(' ') || (err.errors.length ? '' : err.message));
    }
  };

  return (
    <FormDialog open={open} title={edit ? 'Edit user' : 'New user'} onClose={onClose} onSubmit={handleSubmit(submit)} submitting={isSubmitting} error={error} submitLabel={edit ? 'Save' : 'Create user'}>
      <Grid container spacing={2}>
        <Grid item xs={12}><Field control={control} name="full_name" label="Full name" autoFocus /></Grid>
        {!edit && <Grid item xs={12} sm={6}><Field control={control} name="username" label="Username" autoComplete="off" /></Grid>}
        <Grid item xs={12} sm={edit ? 12 : 6}><Field control={control} name="email" label="Email" type="email" /></Grid>
        <Grid item xs={12} sm={6}><Field control={control} name="phone_number" label="Phone number" placeholder="+2547…" /></Grid>
        {!edit && (
          <>
            <Grid item xs={12} sm={6}><Field control={control} name="role" label="Role" select options={[{ value: 'ADMIN', label: 'Admin' }, { value: 'AGRONOMIST', label: 'Agronomist' }]} /></Grid>
            <Grid item xs={12}>
              <Controller name="farm_ids" control={control} render={({ field }) => (
                <Autocomplete multiple options={farms} value={farms.filter((f) => field.value.includes(f.farm_id))}
                  getOptionLabel={(f) => f.farm_name} isOptionEqualToValue={(a, b) => a.farm_id === b.farm_id}
                  onChange={(_, v) => field.onChange(v.map((f) => f.farm_id))}
                  renderInput={(p) => <TextField {...p} label="Assign to farms" helperText="Can be changed later from the farm's Team tab" />} />
              )} />
            </Grid>
            <Grid item xs={12}><Field control={control} name="temporary_password" label="Temporary password (optional)" type="password" autoComplete="new-password"
              helperText="Leave blank to generate one. The user must change it at first sign-in." /></Grid>
          </>
        )}
      </Grid>
    </FormDialog>
  );
}
