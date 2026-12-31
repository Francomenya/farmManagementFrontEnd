import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Grid, MenuItem } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import FormDialog from '../../components/FormDialog';
import { Field } from '../../components/fields';
import { cycleSchema, UNITS } from '../../utils/schemas3';
import { toPayload } from '../../utils/payload';
import { cropsApi, cyclesApi } from '../../api/production';
import { blocksApi, seasonsApi } from '../../api/farms';
import { applyServerErrors, normalizeError } from '../../api/errors';
import { useNotify } from '../../notify/NotifyContext';
import { useFarm } from '../../farm/FarmContext';
import { todayNairobi } from '../../utils/format';

const blank = { farm_id: '', block_id: '', crop_id: '', variety_id: '', season_id: '', cycle_name: '', planting_date: '', expected_harvest_date: '', planted_area: '',
  seed_quantity: '', seed_unit: '', expected_yield: '', expected_yield_unit: 'KG', cycle_status: 'ACTIVE', notes: '' };
const NUM = ['crop_id', 'variety_id', 'planted_area', 'seed_quantity', 'expected_yield'];
const UnitOptions = () => UNITS.map(([c, n]) => <MenuItem key={c} value={c}>{n}</MenuItem>);

export default function CycleFormDialog({ open, cycle, onClose }) {
  const edit = !!cycle;
  const qc = useQueryClient();
  const notify = useNotify();
  const { farms, farmId } = useFarm();
  const [error, setError_] = useState('');
  const { control, handleSubmit, reset, setError, setValue, formState: { isSubmitting } } = useForm({ resolver: zodResolver(cycleSchema), defaultValues: blank });
  const farm_id = useWatch({ control, name: 'farm_id' });
  const crop_id = useWatch({ control, name: 'crop_id' });
  const planted = useWatch({ control, name: 'planting_date' });

  useEffect(() => {
    if (!open) return;
    setError_('');
    if (edit) reset(Object.fromEntries(Object.keys(blank).map((k) => [k, cycle[k] == null ? blank[k] : String(cycle[k]).slice(0, k.endsWith('_date') ? 10 : 999)])));
    else reset({ ...blank, planting_date: todayNairobi(), farm_id: farmId || (farms.length === 1 ? farms[0].farm_id : '') });
  }, [open, cycle, edit, farmId, farms, reset]);

  const blocks = useQuery({ queryKey: ['blocks', 'options', farm_id], queryFn: () => blocksApi.list({ farm_id, per_page: 100, status: 'ACTIVE', sort_by: 'block_name' }).then((r) => r.data), enabled: open && !!farm_id });
  const seasons = useQuery({ queryKey: ['seasons', farm_id], queryFn: () => seasonsApi.list({ farm_id }).then((r) => r.data), enabled: open && !!farm_id });
  const crops = useQuery({ queryKey: ['crops', 'options'], queryFn: () => cropsApi.list({ per_page: 100, status: 'ACTIVE', sort_by: 'crop_name' }).then((r) => r.data), enabled: open });
  const varieties = useQuery({ queryKey: ['crops', 'varieties', crop_id], queryFn: () => cropsApi.varieties(crop_id).then((r) => r.data), enabled: open && !!crop_id });

  const submit = async (v) => {
    setError_('');
    const { farm_id: f, block_id, crop_id: c, ...rest } = v;
    const body = toPayload(edit ? rest : v, NUM);
    try {
      edit ? await cyclesApi.update(cycle.cycle_id, body) : await cyclesApi.create(body);
      qc.invalidateQueries({ queryKey: ['cycles'] }); qc.invalidateQueries({ queryKey: ['blocks'] }); qc.invalidateQueries({ queryKey: ['farms'] });
      notify.success(edit ? 'Cycle updated.' : 'Crop cycle created.');
      onClose();
    } catch (e) {
      const err = normalizeError(e);
      const left = applyServerErrors(setError, err, Object.keys(blank));
      setError_(left.join(' ') || (err.errors.length ? '' : err.message));
    }
  };

  return (
    <FormDialog open={open} title={edit ? 'Edit crop cycle' : 'New crop cycle'} onClose={onClose} onSubmit={handleSubmit(submit)} submitting={isSubmitting} error={error} maxWidth="md">
      <Grid container spacing={2}>
        <Grid item xs={12} sm={4}>
          <Field control={control} name="farm_id" label="Farm" select disabled={edit} onChange={(e) => { setValue('farm_id', e.target.value); setValue('block_id', ''); setValue('season_id', ''); }}
            options={farms.map((f) => ({ value: f.farm_id, label: f.farm_name }))} />
        </Grid>
        <Grid item xs={12} sm={4}>
          <Field control={control} name="block_id" label="Block" select disabled={edit || !farm_id} helperText={farm_id && blocks.data?.length === 0 ? 'No active blocks on this farm' : undefined}
            options={(blocks.data || []).map((b) => ({ value: b.block_id, label: `${b.block_name} (${b.acreage} ac)` }))} />
        </Grid>
        <Grid item xs={12} sm={4}>
          <Field control={control} name="season_id" label="Season (optional)" select disabled={!farm_id}><MenuItem value="">—</MenuItem>
            {(seasons.data || []).map((s) => <MenuItem key={s.season_id} value={s.season_id}>{s.season_name}</MenuItem>)}</Field>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Field control={control} name="crop_id" label="Crop" select disabled={edit} onChange={(e) => { setValue('crop_id', e.target.value); setValue('variety_id', ''); }}
            options={(crops.data || []).map((c) => ({ value: String(c.crop_id), label: c.crop_name }))} />
        </Grid>
        <Grid item xs={12} sm={4}>
          <Field control={control} name="variety_id" label="Variety (optional)" select disabled={!crop_id}><MenuItem value="">—</MenuItem>
            {(varieties.data || []).map((v) => <MenuItem key={v.variety_id} value={String(v.variety_id)}>{v.variety_name}</MenuItem>)}</Field>
        </Grid>
        <Grid item xs={12} sm={4}><Field control={control} name="cycle_name" label="Cycle name" helperText="Generated if blank" /></Grid>
        <Grid item xs={6} sm={4}><Field control={control} name="planting_date" label="Planting date" type="date" /></Grid>
        <Grid item xs={6} sm={4}><Field control={control} name="expected_harvest_date" label="Expected harvest" type="date" inputProps={{ min: planted || undefined }} /></Grid>
        <Grid item xs={12} sm={4}><Field control={control} name="planted_area" label="Planted area (acres)" inputProps={{ inputMode: 'decimal' }} /></Grid>
        <Grid item xs={6} sm={3}><Field control={control} name="seed_quantity" label="Seed quantity" inputProps={{ inputMode: 'decimal' }} /></Grid>
        <Grid item xs={6} sm={3}><Field control={control} name="seed_unit" label="Seed unit" select><MenuItem value="">—</MenuItem>{UnitOptions()}</Field></Grid>
        <Grid item xs={6} sm={3}><Field control={control} name="expected_yield" label="Expected yield" inputProps={{ inputMode: 'decimal' }} /></Grid>
        <Grid item xs={6} sm={3}><Field control={control} name="expected_yield_unit" label="Yield unit" select>{UnitOptions()}</Field></Grid>
        {!edit && <Grid item xs={12} sm={4}><Field control={control} name="cycle_status" label="Start as" select options={[{ value: 'ACTIVE', label: 'Active (already planted)' }, { value: 'PLANNED', label: 'Planned' }]} /></Grid>}
        <Grid item xs={12} sm={edit ? 12 : 8}><Field control={control} name="notes" label="Notes" multiline minRows={2} /></Grid>
      </Grid>
    </FormDialog>
  );
}
