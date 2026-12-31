import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Grid, MenuItem } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import FormDialog from '../../components/FormDialog';
import { Field } from '../../components/fields';
import { harvestSchema, MASS_UNITS } from '../../utils/schemas4';
import { UNITS } from '../../utils/schemas3';
import { toPayload } from '../../utils/payload';
import { cyclesApi } from '../../api/production';
import { harvestApi } from '../../api/stock';
import { applyServerErrors, normalizeError } from '../../api/errors';
import { useNotify } from '../../notify/NotifyContext';
import { useFarm } from '../../farm/FarmContext';
import { todayNairobi } from '../../utils/format';

const NUM = ['quantity_harvested', 'quantity_kg', 'grade_a_quantity', 'grade_b_quantity', 'grade_c_quantity', 'rejected_quantity', 'harvesting_labour_cost'];
const blank = { cycle_id: '', harvest_date: '', quantity_harvested: '', unit: 'KG', quantity_kg: '', grade_a_quantity: '', grade_b_quantity: '', grade_c_quantity: '', rejected_quantity: '', harvesting_labour_cost: '', quality_notes: '', remarks: '' };

export default function HarvestFormDialog({ open, harvest, defaultCycleId, onClose }) {
  const edit = !!harvest;
  const qc = useQueryClient();
  const notify = useNotify();
  const { farmParams } = useFarm();
  const [error, setError_] = useState('');
  const { control, handleSubmit, reset, setError, formState: { isSubmitting } } = useForm({ resolver: zodResolver(harvestSchema), defaultValues: blank });
  const unit = useWatch({ control, name: 'unit' });
  const cycles = useQuery({ queryKey: ['cycles', 'harvestable', farmParams], enabled: open && !edit && !defaultCycleId,
    queryFn: async () => (await cyclesApi.list({ ...farmParams, per_page: 100, sort_by: 'planting_date', sort_dir: 'desc' })).data.filter((c) => ['ACTIVE', 'HARVESTING'].includes(c.cycle_status)) });

  useEffect(() => {
    if (!open) return;
    setError_('');
    reset(edit ? Object.fromEntries(Object.keys(blank).map((k) => [k, harvest[k] == null ? '' : String(harvest[k]).slice(0, k === 'harvest_date' ? 10 : 9999)]))
      : { ...blank, cycle_id: defaultCycleId || '', harvest_date: todayNairobi() });
  }, [open, harvest, edit, defaultCycleId, reset]);

  const submit = async (v) => {
    setError_('');
    const { cycle_id, ...rest } = v;
    const body = toPayload(edit ? rest : v, NUM);
    if (MASS_UNITS.includes(body.unit)) delete body.quantity_kg;
    try {
      edit ? await harvestApi.update(harvest.harvest_id, body) : await harvestApi.create(body);
      ['harvests', 'cycles', 'dashboard'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      notify.success(edit ? 'Harvest updated.' : 'Harvest recorded.');
      onClose();
    } catch (e) {
      const err = normalizeError(e);
      const left = applyServerErrors(setError, err, Object.keys(blank));
      setError_(left.join(' ') || (err.errors.length ? '' : err.message));
    }
  };

  return (
    <FormDialog open={open} title={edit ? 'Edit harvest' : 'Record harvest'} onClose={onClose} onSubmit={handleSubmit(submit)} submitting={isSubmitting} error={error} maxWidth="md">
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6}>
          {edit || defaultCycleId
            ? <Field control={control} name="cycle_id" label="Crop cycle" select disabled options={[{ value: harvest?.cycle_id || defaultCycleId, label: harvest?.cycle_name || 'This cycle' }]} />
            : <Field control={control} name="cycle_id" label="Crop cycle" select options={(cycles.data || []).map((c) => ({ value: c.cycle_id, label: `${c.crop_name} · ${c.block_name} (${c.cycle_name})` }))}
              helperText={cycles.data?.length === 0 ? 'No active cycles to harvest.' : undefined} />}
        </Grid>
        <Grid item xs={12} sm={6}><Field control={control} name="harvest_date" label="Harvest date" type="date" inputProps={{ max: todayNairobi() }} /></Grid>
        <Grid item xs={6} sm={4}><Field control={control} name="quantity_harvested" label="Quantity harvested" inputProps={{ inputMode: 'decimal' }} /></Grid>
        <Grid item xs={6} sm={4}><Field control={control} name="unit" label="Unit" select>{UNITS.slice(0, 12).map(([c, n]) => <MenuItem key={c} value={c}>{n}</MenuItem>)}</Field></Grid>
        {!MASS_UNITS.includes(unit) && <Grid item xs={12} sm={4}><Field control={control} name="quantity_kg" label="Total weight (kg)" inputProps={{ inputMode: 'decimal' }} helperText="Needed to work out yield per acre" /></Grid>}
        <Grid item xs={6} sm={3}><Field control={control} name="grade_a_quantity" label="Grade A" inputProps={{ inputMode: 'decimal' }} /></Grid>
        <Grid item xs={6} sm={3}><Field control={control} name="grade_b_quantity" label="Grade B" inputProps={{ inputMode: 'decimal' }} /></Grid>
        <Grid item xs={6} sm={3}><Field control={control} name="grade_c_quantity" label="Grade C" inputProps={{ inputMode: 'decimal' }} /></Grid>
        <Grid item xs={6} sm={3}><Field control={control} name="rejected_quantity" label="Rejected" inputProps={{ inputMode: 'decimal' }} helperText="Not saleable" /></Grid>
        <Grid item xs={12} sm={4}><Field control={control} name="harvesting_labour_cost" label="Harvesting labour cost (KES)" inputProps={{ inputMode: 'decimal' }} /></Grid>
        <Grid item xs={12} sm={8}><Field control={control} name="quality_notes" label="Quality notes" /></Grid>
        <Grid item xs={12}><Field control={control} name="remarks" label="Remarks" multiline minRows={2} /></Grid>
      </Grid>
    </FormDialog>
  );
}
