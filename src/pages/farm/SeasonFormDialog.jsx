import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Grid } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import FormDialog from '../../components/FormDialog';
import { Field } from '../../components/fields';
import { seasonSchema } from '../../utils/schemas2';
import { seasonsApi } from '../../api/farms';
import { applyServerErrors, normalizeError } from '../../api/errors';
import { useNotify } from '../../notify/NotifyContext';
import { useFarm } from '../../farm/FarmContext';
import { humanize } from '../../utils/format';

export const SEASON_TYPES = ['LONG_RAINS', 'SHORT_RAINS', 'DRY_SEASON', 'IRRIGATED', 'OTHER'];
const blank = { farm_id: '', season_name: '', season_type: 'OTHER', start_date: '', end_date: '' };

export default function SeasonFormDialog({ open, season, defaultFarmId, onClose }) {
  const edit = !!season;
  const qc = useQueryClient();
  const notify = useNotify();
  const { farms } = useFarm();
  const [error, setError_] = useState('');
  const { control, handleSubmit, reset, setError, formState: { isSubmitting } } = useForm({ resolver: zodResolver(seasonSchema), defaultValues: blank });
  useEffect(() => {
    if (!open) return;
    setError_('');
    reset(edit ? { farm_id: season.farm_id, season_name: season.season_name, season_type: season.season_type || 'OTHER', start_date: String(season.start_date).slice(0, 10), end_date: String(season.end_date).slice(0, 10) }
      : { ...blank, farm_id: defaultFarmId || (farms.length === 1 ? farms[0].farm_id : '') });
  }, [open, season, edit, defaultFarmId, farms, reset]);

  const submit = async (v) => {
    setError_('');
    const { farm_id, ...rest } = v;
    try {
      edit ? await seasonsApi.update(season.season_id, rest) : await seasonsApi.create(v);
      qc.invalidateQueries({ queryKey: ['seasons'] });
      notify.success(edit ? 'Season updated.' : 'Season created.');
      onClose();
    } catch (e) {
      const err = normalizeError(e);
      const left = applyServerErrors(setError, err, Object.keys(blank));
      setError_(left.join(' ') || (err.errors.length ? '' : err.message));
    }
  };

  return (
    <FormDialog open={open} title={edit ? 'Edit season' : 'New season'} onClose={onClose} onSubmit={handleSubmit(submit)} submitting={isSubmitting} error={error}>
      <Grid container spacing={2}>
        <Grid item xs={12}><Field control={control} name="farm_id" label="Farm" select disabled={edit} options={farms.map((f) => ({ value: f.farm_id, label: f.farm_name }))} /></Grid>
        <Grid item xs={12} sm={7}><Field control={control} name="season_name" label="Season name" placeholder="Long Rains 2027" /></Grid>
        <Grid item xs={12} sm={5}><Field control={control} name="season_type" label="Type" select options={SEASON_TYPES.map((t) => ({ value: t, label: humanize(t) }))} /></Grid>
        <Grid item xs={6}><Field control={control} name="start_date" label="Starts" type="date" /></Grid>
        <Grid item xs={6}><Field control={control} name="end_date" label="Ends" type="date" /></Grid>
      </Grid>
    </FormDialog>
  );
}
