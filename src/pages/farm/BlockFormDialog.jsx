import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Grid, MenuItem } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import FormDialog from '../../components/FormDialog';
import { Field } from '../../components/fields';
import { blockSchema } from '../../utils/schemas2';
import { toPayload } from '../../utils/payload';
import { blocksApi } from '../../api/farms';
import { applyServerErrors, normalizeError } from '../../api/errors';
import { useNotify } from '../../notify/NotifyContext';
import { useFarm } from '../../farm/FarmContext';
import { humanize } from '../../utils/format';

export const IRRIGATION = ['RAIN_FED', 'DRIP', 'SPRINKLER', 'FURROW', 'FLOOD', 'OTHER'];
const FIELDS = ['farm_id', 'block_name', 'block_code', 'acreage', 'soil_type', 'irrigation_type', 'description', 'status'];
const blank = { farm_id: '', block_name: '', block_code: '', acreage: '', soil_type: '', irrigation_type: '', description: '', status: 'ACTIVE' };

export default function BlockFormDialog({ open, block, defaultFarmId, onClose }) {
  const edit = !!block;
  const qc = useQueryClient();
  const notify = useNotify();
  const { farms } = useFarm();
  const [error, setError_] = useState('');
  const { control, handleSubmit, reset, setError, formState: { isSubmitting } } = useForm({ resolver: zodResolver(blockSchema), defaultValues: blank });
  useEffect(() => {
    if (!open) return;
    setError_('');
    reset(edit ? Object.fromEntries(FIELDS.map((k) => [k, block[k] == null ? blank[k] : String(block[k])]))
      : { ...blank, farm_id: defaultFarmId || (farms.length === 1 ? farms[0].farm_id : '') });
  }, [open, block, edit, defaultFarmId, farms, reset]);

  const submit = async (v) => {
    setError_('');
    const { farm_id, ...rest } = v;
    const body = toPayload(edit ? rest : v, ['acreage']);
    try {
      edit ? await blocksApi.update(block.block_id, body) : await blocksApi.create(body);
      qc.invalidateQueries({ queryKey: ['blocks'] }); qc.invalidateQueries({ queryKey: ['farms'] });
      notify.success(edit ? 'Block updated.' : 'Block created.');
      onClose();
    } catch (e) {
      const err = normalizeError(e);
      const left = applyServerErrors(setError, err, FIELDS);
      setError_(left.join(' ') || (err.errors.length ? '' : err.message));
    }
  };

  return (
    <FormDialog open={open} title={edit ? 'Edit block' : 'New block'} onClose={onClose} onSubmit={handleSubmit(submit)} submitting={isSubmitting} error={error}>
      <Grid container spacing={2}>
        <Grid item xs={12}>
          <Field control={control} name="farm_id" label="Farm" select disabled={edit}
            options={farms.map((f) => ({ value: f.farm_id, label: f.farm_name }))} />
        </Grid>
        <Grid item xs={8}><Field control={control} name="block_name" label="Block name" /></Grid>
        <Grid item xs={4}><Field control={control} name="block_code" label="Code" /></Grid>
        <Grid item xs={6}><Field control={control} name="acreage" label="Acreage" inputProps={{ inputMode: 'decimal' }} /></Grid>
        <Grid item xs={6}><Field control={control} name="soil_type" label="Soil type" /></Grid>
        <Grid item xs={6}>
          <Field control={control} name="irrigation_type" label="Irrigation" select>
            <MenuItem value="">—</MenuItem>
            {IRRIGATION.map((i) => <MenuItem key={i} value={i}>{humanize(i)}</MenuItem>)}
          </Field>
        </Grid>
        <Grid item xs={6}>
          <Field control={control} name="status" label="Status" select options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'FALLOW', label: 'Fallow' }, { value: 'INACTIVE', label: 'Inactive' }]} />
        </Grid>
        <Grid item xs={12}><Field control={control} name="description" label="Notes" multiline minRows={2} /></Grid>
      </Grid>
    </FormDialog>
  );
}
