import { useEffect, useState } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Box, Button, Grid, IconButton, MenuItem, Stack, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import FormDialog from '../../components/FormDialog';
import { Field } from '../../components/fields';
import { recordSchema } from '../../utils/schemas3';
import { toPayload } from '../../utils/payload';
import { cyclesApi, inventoryLookupApi, productionApi } from '../../api/production';
import { applyServerErrors, normalizeError } from '../../api/errors';
import { useNotify } from '../../notify/NotifyContext';
import { useAuth } from '../../auth/AuthContext';
import { useFarm } from '../../farm/FarmContext';
import { fmtNumber, todayNairobi } from '../../utils/format';

const COSTS = ['labour_used', 'labour_cost', 'equipment_cost', 'other_cost'];
const blank = { cycle_id: '', activity_type: '', activity_date: '', activity_description: '', labour_used: '', labour_cost: '', equipment_cost: '', other_cost: '', remarks: '', inputs: [] };

// record: existing record detail (edit) | defaultCycleId: when opened from a cycle page
export default function RecordFormDialog({ open, record, defaultCycleId, onClose }) {
  const edit = !!record;
  const qc = useQueryClient();
  const notify = useNotify();
  const { can } = useAuth();
  const { farmParams } = useFarm();
  const [error, setError_] = useState('');
  const { control, handleSubmit, reset, setError, formState: { isSubmitting } } = useForm({ resolver: zodResolver(recordSchema), defaultValues: blank });
  const { fields, append, remove } = useFieldArray({ control, name: 'inputs' });
  const cycle_id = useWatch({ control, name: 'cycle_id' });
  const showInputs = can('inventory.view') || can('production.create');

  const types = useQuery({ queryKey: ['activity-types'], queryFn: () => productionApi.activityTypes().then((r) => r.data), enabled: open, staleTime: 3600000 });
  const cycles = useQuery({ queryKey: ['cycles', 'open', farmParams], enabled: open && !edit && !defaultCycleId,
    queryFn: async () => { const r = await cyclesApi.list({ ...farmParams, per_page: 100, sort_by: 'planting_date', sort_dir: 'desc' }); return r.data.filter((c) => ['PLANNED', 'ACTIVE', 'HARVESTING'].includes(c.cycle_status)); } });
  const cycleInfo = useQuery({ queryKey: ['cycles', 'detail', cycle_id], queryFn: () => cyclesApi.get(cycle_id).then((r) => r.data), enabled: open && !!cycle_id });
  const farmOfCycle = cycleInfo.data?.farm_id;
  const items = useQuery({ queryKey: ['inventory', 'options', farmOfCycle], queryFn: () => inventoryLookupApi.items({ farm_id: farmOfCycle, per_page: 100 }).then((r) => r.data),
    enabled: open && showInputs && !!farmOfCycle, retry: false });

  useEffect(() => {
    if (!open) return;
    setError_('');
    reset(edit ? { ...blank, ...Object.fromEntries(Object.keys(blank).filter((k) => k !== 'inputs').map((k) => [k, record[k] == null ? '' : String(record[k]).slice(0, k === 'activity_date' ? 10 : 9999)])),
      inputs: (record.inputs || []).map((i) => ({ inventory_item_id: i.inventory_item_id, quantity_used: String(i.quantity_used) })) }
      : { ...blank, cycle_id: defaultCycleId || '', activity_date: todayNairobi() });
  }, [open, record, edit, defaultCycleId, reset]);

  const submitWith = (submitMode) => handleSubmit(async (v) => {
    setError_('');
    const { cycle_id: cid, inputs, ...rest } = v;
    const body = toPayload(rest, COSTS);
    // editing an approved record: inputs are locked server-side, so do not send them
    const lockInputs = edit && record.approval_status === 'APPROVED';
    if (!lockInputs && showInputs) body.inputs = inputs.map((i) => ({ inventory_item_id: i.inventory_item_id, quantity_used: Number(i.quantity_used) }));
    try {
      let id = record?.record_id;
      if (edit) await productionApi.update(id, body);
      else { const r = await productionApi.create({ cycle_id: cid, ...body, ...(submitMode === 'submit' ? { submit: true } : {}) }); id = r.data?.record_id; }
      if (edit && submitMode === 'submit' && ['DRAFT', 'REJECTED'].includes(record.approval_status)) await productionApi.submit(id);
      qc.invalidateQueries({ queryKey: ['production'] }); qc.invalidateQueries({ queryKey: ['cycles'] }); qc.invalidateQueries({ queryKey: ['dashboard'] });
      notify.success(submitMode === 'submit' ? 'Record submitted for approval.' : edit ? 'Record updated.' : 'Draft saved.');
      onClose();
    } catch (e) {
      const err = normalizeError(e);
      const left = applyServerErrors(setError, err, Object.keys(blank).filter((k) => k !== 'inputs'));
      setError_(left.join(' ') || (err.errors.length ? '' : err.message));
    }
  });

  const status = record?.approval_status;
  const canSubmit = !edit || ['DRAFT', 'REJECTED'].includes(status);
  const lock = edit && status === 'APPROVED';
  return (
    <FormDialog open={open} title={edit ? 'Edit production record' : 'New production record'} onClose={onClose} onSubmit={submitWith(canSubmit ? 'draft' : 'save')} submitting={isSubmitting} error={error}
      submitLabel={canSubmit ? 'Save draft' : 'Save changes'} maxWidth="md">
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6}>
          {defaultCycleId || edit
            ? <Field control={control} name="cycle_id" label="Crop cycle" select disabled options={[{ value: cycle_id || '', label: cycleInfo.data?.cycle_name || record?.cycle_name || '…' }]} />
            : <Field control={control} name="cycle_id" label="Crop cycle" select options={(cycles.data || []).map((c) => ({ value: c.cycle_id, label: `${c.cycle_name} · ${c.block_name}` }))} helperText={cycles.data?.length === 0 ? 'No open cycles. Create one first.' : undefined} />}
        </Grid>
        <Grid item xs={12} sm={4}>
          <Field control={control} name="activity_type" label="Activity" select disabled={edit && !record.activity_type}>
            {(types.data || []).map((t) => <MenuItem key={t.activity_code} value={t.activity_code}>{t.activity_name}</MenuItem>)}
          </Field>
        </Grid>
        <Grid item xs={12} sm={2}><Field control={control} name="activity_date" label="Date" type="date" inputProps={{ max: todayNairobi() }} /></Grid>
        <Grid item xs={12}><Field control={control} name="activity_description" label="What was done" multiline minRows={2} /></Grid>
        <Grid item xs={6} sm={3}><Field control={control} name="labour_used" label="Labour (person-days)" inputProps={{ inputMode: 'decimal' }} /></Grid>
        <Grid item xs={6} sm={3}><Field control={control} name="labour_cost" label="Labour cost (KES)" inputProps={{ inputMode: 'decimal' }} /></Grid>
        <Grid item xs={6} sm={3}><Field control={control} name="equipment_cost" label="Equipment cost (KES)" inputProps={{ inputMode: 'decimal' }} /></Grid>
        <Grid item xs={6} sm={3}><Field control={control} name="other_cost" label="Other cost (KES)" inputProps={{ inputMode: 'decimal' }} /></Grid>

        <Grid item xs={12}>
          <Typography variant="subtitle2">Inputs used</Typography>
          {!showInputs && <Alert severity="info" sx={{ mt: 1 }}>Inputs (fertiliser, chemicals) are added by an admin when the record is reviewed. Describe what you used in the notes above.</Alert>}
          {showInputs && lock && <Alert severity="info" sx={{ mt: 1 }}>Stock for this record has already been issued, so its inputs are locked.</Alert>}
          {showInputs && !lock && (
            <>
              <Typography variant="caption" color="text.secondary">Stock is only deducted when the record is approved.</Typography>
              {items.isError && <Alert severity="warning" sx={{ my: 1 }}>Could not load inventory items.</Alert>}
              {fields.map((f, i) => (
                <Stack key={f.id} direction="row" spacing={1} sx={{ mt: 1 }} alignItems="flex-start">
                  <Box sx={{ flex: 2 }}>
                    <Field control={control} name={`inputs.${i}.inventory_item_id`} label="Item" select>
                      {(items.data || []).map((it) => <MenuItem key={it.item_id} value={it.item_id}>{it.item_name} ({fmtNumber(it.current_quantity, 2)} {it.unit_of_measure} in stock)</MenuItem>)}
                    </Field>
                  </Box>
                  <Box sx={{ flex: 1 }}><Field control={control} name={`inputs.${i}.quantity_used`} label="Quantity" inputProps={{ inputMode: 'decimal' }} /></Box>
                  <IconButton aria-label="Remove input" onClick={() => remove(i)}><DeleteIcon /></IconButton>
                </Stack>
              ))}
              <Button size="small" startIcon={<AddIcon />} sx={{ mt: 1 }} disabled={!farmOfCycle} onClick={() => append({ inventory_item_id: '', quantity_used: '' })}>Add input</Button>
            </>
          )}
        </Grid>
        <Grid item xs={12}><Field control={control} name="remarks" label="Remarks" multiline minRows={2} /></Grid>
        {canSubmit && (
          <Grid item xs={12}>
            <Button variant="outlined" disabled={isSubmitting} onClick={submitWith('submit')}>Save and submit for approval</Button>
          </Grid>
        )}
      </Grid>
    </FormDialog>
  );
}
