import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Grid, MenuItem } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import FormDialog from '../../components/FormDialog';
import { Field } from '../../components/fields';
import { cropSchema, varietySchema, stageSchema, CATEGORIES, UNITS } from '../../utils/schemas3';
import { toPayload } from '../../utils/payload';
import { cropsApi } from '../../api/production';
import { applyServerErrors, normalizeError } from '../../api/errors';
import { useNotify } from '../../notify/NotifyContext';
import { humanize } from '../../utils/format';

function useSubmit({ onDone, setError, fields, success, run }) {
  const notify = useNotify();
  const [error, setErr] = useState('');
  const submit = async (v) => {
    setErr('');
    try { await run(v); notify.success(success); onDone(); }
    catch (e) {
      const err = normalizeError(e);
      const left = applyServerErrors(setError, err, fields);
      setErr(left.join(' ') || (err.errors.length ? '' : err.message));
    }
  };
  return [error, setErr, submit];
}

export function CropFormDialog({ open, crop, onClose }) {
  const edit = !!crop;
  const qc = useQueryClient();
  const blank = { crop_name: '', scientific_name: '', crop_category: '', default_yield_unit: 'KG', description: '', status: 'ACTIVE' };
  const { control, handleSubmit, reset, setError, formState: { isSubmitting } } = useForm({ resolver: zodResolver(cropSchema), defaultValues: blank });
  const [error, setErr, submit] = useSubmit({
    onDone: () => { qc.invalidateQueries({ queryKey: ['crops'] }); onClose(); }, setError, fields: Object.keys(blank), success: edit ? 'Crop updated.' : 'Crop added.',
    run: (v) => { const b = toPayload(v); return edit ? cropsApi.update(crop.crop_id, b) : cropsApi.create(b); },
  });
  useEffect(() => { if (open) { setErr(''); reset(edit ? Object.fromEntries(Object.keys(blank).map((k) => [k, crop[k] ?? blank[k]])) : blank); } }, [open, crop]); // eslint-disable-line
  return (
    <FormDialog open={open} title={edit ? 'Edit crop' : 'Add crop'} onClose={onClose} onSubmit={handleSubmit(submit)} submitting={isSubmitting} error={error}>
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6}><Field control={control} name="crop_name" label="Crop name" autoFocus /></Grid>
        <Grid item xs={12} sm={6}><Field control={control} name="scientific_name" label="Scientific name" /></Grid>
        <Grid item xs={12} sm={6}><Field control={control} name="crop_category" label="Category" select><MenuItem value="">—</MenuItem>{CATEGORIES.map((c) => <MenuItem key={c} value={c}>{humanize(c)}</MenuItem>)}</Field></Grid>
        <Grid item xs={6} sm={3}><Field control={control} name="default_yield_unit" label="Yield unit" select>{UNITS.map(([c, n]) => <MenuItem key={c} value={c}>{c}</MenuItem>)}</Field></Grid>
        <Grid item xs={6} sm={3}><Field control={control} name="status" label="Status" select options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }]} /></Grid>
        <Grid item xs={12}><Field control={control} name="description" label="Description" multiline minRows={2} /></Grid>
      </Grid>
    </FormDialog>
  );
}

export function VarietyDialog({ open, cropId, onClose }) {
  const qc = useQueryClient();
  const blank = { variety_name: '', maturity_period_days: '', description: '' };
  const { control, handleSubmit, reset, setError, formState: { isSubmitting } } = useForm({ resolver: zodResolver(varietySchema), defaultValues: blank });
  const [error, setErr, submit] = useSubmit({
    onDone: () => { qc.invalidateQueries({ queryKey: ['crops'] }); onClose(); }, setError, fields: Object.keys(blank), success: 'Variety added.',
    run: (v) => cropsApi.addVariety(cropId, toPayload(v, ['maturity_period_days'])),
  });
  useEffect(() => { if (open) { setErr(''); reset(blank); } }, [open]); // eslint-disable-line
  return (
    <FormDialog open={open} title="Add variety" onClose={onClose} onSubmit={handleSubmit(submit)} submitting={isSubmitting} error={error}>
      <Field control={control} name="variety_name" label="Variety name" autoFocus />
      <Field control={control} name="maturity_period_days" label="Days to maturity" inputProps={{ inputMode: 'numeric' }} />
      <Field control={control} name="description" label="Description" multiline minRows={2} />
    </FormDialog>
  );
}

export function StageDialog({ open, cropId, nextOrder = 1, onClose }) {
  const qc = useQueryClient();
  const blank = { stage_name: '', stage_order: String(nextOrder), minimum_days: '', maximum_days: '', description: '', key_agronomic_requirements: '' };
  const { control, handleSubmit, reset, setError, formState: { isSubmitting } } = useForm({ resolver: zodResolver(stageSchema), defaultValues: blank });
  const [error, setErr, submit] = useSubmit({
    onDone: () => { qc.invalidateQueries({ queryKey: ['crops'] }); onClose(); }, setError, fields: Object.keys(blank), success: 'Growth stage added.',
    run: (v) => cropsApi.addStage(cropId, toPayload(v, ['stage_order', 'minimum_days', 'maximum_days'])),
  });
  useEffect(() => { if (open) { setErr(''); reset({ ...blank, stage_order: String(nextOrder) }); } }, [open, nextOrder]); // eslint-disable-line
  return (
    <FormDialog open={open} title="Add growth stage" onClose={onClose} onSubmit={handleSubmit(submit)} submitting={isSubmitting} error={error}>
      <Grid container spacing={2}>
        <Grid item xs={8}><Field control={control} name="stage_name" label="Stage name" autoFocus /></Grid>
        <Grid item xs={4}><Field control={control} name="stage_order" label="Order" inputProps={{ inputMode: 'numeric' }} /></Grid>
        <Grid item xs={6}><Field control={control} name="minimum_days" label="Typical from day" inputProps={{ inputMode: 'numeric' }} /></Grid>
        <Grid item xs={6}><Field control={control} name="maximum_days" label="Typical to day" inputProps={{ inputMode: 'numeric' }} /></Grid>
        <Grid item xs={12}><Field control={control} name="description" label="Description" multiline minRows={2} /></Grid>
        <Grid item xs={12}><Field control={control} name="key_agronomic_requirements" label="Key agronomic requirements" multiline minRows={2} /></Grid>
      </Grid>
    </FormDialog>
  );
}
