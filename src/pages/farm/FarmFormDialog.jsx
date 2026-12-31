import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Grid, MenuItem } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import FormDialog from '../../components/FormDialog';
import { Field } from '../../components/fields';
import { farmSchema } from '../../utils/schemas2';
import { COUNTIES } from '../../utils/counties';
import { toPayload } from '../../utils/payload';
import { farmsApi } from '../../api/farms';
import { applyServerErrors, normalizeError } from '../../api/errors';
import { useNotify } from '../../notify/NotifyContext';
import { useAuth } from '../../auth/AuthContext';

const FIELDS = ['farm_name', 'farm_code', 'county', 'sub_county', 'ward', 'physical_location', 'latitude', 'longitude', 'total_acreage', 'description', 'status'];
const blank = { farm_name: '', farm_code: '', county: '', sub_county: '', ward: '', physical_location: '', latitude: '', longitude: '', total_acreage: '', description: '', status: 'ACTIVE' };
const fromFarm = (f) => Object.fromEntries(FIELDS.map((k) => [k, f?.[k] == null ? blank[k] : String(f[k])]));

export default function FarmFormDialog({ open, farm, onClose, onSaved }) {
  const edit = !!farm;
  const qc = useQueryClient();
  const notify = useNotify();
  const { reloadProfile } = useAuth();
  const [error, setError_] = useState('');
  const { control, handleSubmit, reset, setError, formState: { isSubmitting } } = useForm({ resolver: zodResolver(farmSchema), defaultValues: blank });
  useEffect(() => { if (open) { reset(edit ? fromFarm(farm) : blank); setError_(''); } }, [open, farm, edit, reset]);

  const submit = async (v) => {
    setError_('');
    const body = toPayload(v, ['latitude', 'longitude', 'total_acreage']);
    try {
      const { data } = edit ? await farmsApi.update(farm.farm_id, body) : await farmsApi.create(body);
      qc.invalidateQueries({ queryKey: ['farms'] });
      await reloadProfile(); // the farm selector comes from the profile
      notify.success(edit ? 'Farm updated.' : 'Farm created.');
      onSaved?.(data);
      onClose();
    } catch (e) {
      const err = normalizeError(e);
      const left = applyServerErrors(setError, err, FIELDS);
      setError_(left.join(' ') || (err.errors.length ? '' : err.message));
    }
  };

  return (
    <FormDialog open={open} title={edit ? 'Edit farm' : 'New farm'} onClose={onClose} onSubmit={handleSubmit(submit)} submitting={isSubmitting} error={error} maxWidth="md">
      <Grid container spacing={2}>
        <Grid item xs={12} sm={8}><Field control={control} name="farm_name" label="Farm name" autoFocus /></Grid>
        <Grid item xs={12} sm={4}><Field control={control} name="farm_code" label="Farm code" helperText="Optional; generated if blank" /></Grid>
        <Grid item xs={12} sm={4}>
          <Field control={control} name="county" label="County" select>
            <MenuItem value="">—</MenuItem>
            {COUNTIES.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
          </Field>
        </Grid>
        <Grid item xs={6} sm={4}><Field control={control} name="sub_county" label="Sub-county" /></Grid>
        <Grid item xs={6} sm={4}><Field control={control} name="ward" label="Ward" /></Grid>
        <Grid item xs={12}><Field control={control} name="physical_location" label="Physical location" /></Grid>
        <Grid item xs={4}><Field control={control} name="latitude" label="Latitude" inputProps={{ inputMode: 'decimal' }} helperText="Used for weather" /></Grid>
        <Grid item xs={4}><Field control={control} name="longitude" label="Longitude" inputProps={{ inputMode: 'decimal' }} /></Grid>
        <Grid item xs={4}><Field control={control} name="total_acreage" label="Total acreage" inputProps={{ inputMode: 'decimal' }} /></Grid>
        <Grid item xs={12}><Field control={control} name="description" label="Description" multiline minRows={2} /></Grid>
        {edit && (
          <Grid item xs={12} sm={4}>
            <Field control={control} name="status" label="Status" select options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }, { value: 'ARCHIVED', label: 'Archived' }]} />
          </Grid>
        )}
      </Grid>
    </FormDialog>
  );
}
