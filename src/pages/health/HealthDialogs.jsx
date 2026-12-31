import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Grid, MenuItem, Stack, Switch, Typography } from '@mui/material';
import FormDialog from '../../components/FormDialog';
import { Field } from '../../components/fields';
import { cyclesApi } from '../../api/production';
import { healthApi } from '../../api/health';
import { applyServerErrors, normalizeError } from '../../api/errors';
import { FINDING_TYPES, SEVERITIES, TREATMENT_TYPES, scoutSchema, treatmentSchema } from '../../utils/schemas5';
import { toPayload } from '../../utils/payload';
import { useFarm } from '../../farm/FarmContext';
import { useNotify } from '../../notify/NotifyContext';
import { fmtDate, humanize, todayNairobi } from '../../utils/format';

const invalidate = (qc) => ['scouting', 'treatments', 'dashboard', 'notifications'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));

function useWorkingCycles(open, farmParams) {
  return useQuery({
    queryKey: ['cycles', 'working', farmParams], enabled: open,
    queryFn: async () => (await cyclesApi.list({ ...farmParams, per_page: 100 })).data.filter((c) => ['ACTIVE', 'HARVESTING'].includes(c.cycle_status)),
  });
}
const cycleLabel = (c) => `${c.crop_name} · ${c.block_name}${c.cycle_name ? ` (${c.cycle_name})` : ''}`;

export function ScoutFormDialog({ open, onClose, cycleId }) {
  const qc = useQueryClient();
  const notify = useNotify();
  const { farmParams } = useFarm();
  const blank = { cycle_id: '', scouting_date: '', finding_type: 'PEST', pest_id: '', disease_id: '', finding_status: 'SUSPECTED', severity: '', affected_plants: '', total_plants_inspected: '', affected_area: '', symptoms_observed: '', recommended_action: '' };
  const { control, handleSubmit, reset, setError, formState: { isSubmitting } } = useForm({ resolver: zodResolver(scoutSchema), defaultValues: blank });
  const [error, setErr] = useState('');
  const type = useWatch({ control, name: 'finding_type' });
  const cycles = useWorkingCycles(open, farmParams);
  const pests = useQuery({ queryKey: ['pests', 'options'], queryFn: () => healthApi.pests({ per_page: 100, sort_by: 'name' }).then((r) => r.data), enabled: open, staleTime: 600000 });
  const diseases = useQuery({ queryKey: ['diseases', 'options'], queryFn: () => healthApi.diseases({ per_page: 100, sort_by: 'name' }).then((r) => r.data), enabled: open, staleTime: 600000 });
  useEffect(() => { if (open) { setErr(''); reset({ ...blank, scouting_date: todayNairobi(), cycle_id: cycleId || '' }); } }, [open]); // eslint-disable-line
  const clean = type === 'NONE_OBSERVED';
  const submit = async (v) => {
    setErr('');
    const body = toPayload(v, ['pest_id', 'disease_id', 'affected_plants', 'total_plants_inspected', 'affected_area']);
    if (clean) { delete body.severity; delete body.pest_id; delete body.disease_id; delete body.finding_status; }
    if (type !== 'PEST') delete body.pest_id;
    if (type !== 'DISEASE') delete body.disease_id;
    try {
      const r = await healthApi.createScouting(body);
      invalidate(qc); notify.success('Scouting recorded.');
      (r.data?.warnings || []).forEach((w) => notify.warning ? notify.warning(w) : notify.success(w));
      onClose();
    } catch (e) { const err = normalizeError(e); const left = applyServerErrors(setError, err, Object.keys(blank)); setErr(left.join(' ') || (err.errors.length ? '' : err.message)); }
  };
  return (
    <FormDialog open={open} title="Record scouting" onClose={onClose} onSubmit={handleSubmit(submit)} submitting={isSubmitting} error={error} maxWidth="md">
      <Alert severity="info" icon={false}>Record what you actually saw in the field. New findings start as <strong>suspected</strong> until an agronomist confirms them.</Alert>
      <Grid container spacing={2}>
        <Grid item xs={12} sm={8}><Field control={control} name="cycle_id" label="Crop cycle" select>{(cycles.data || []).map((c) => <MenuItem key={c.cycle_id} value={c.cycle_id}>{cycleLabel(c)}</MenuItem>)}</Field></Grid>
        <Grid item xs={12} sm={4}><Field control={control} name="scouting_date" label="Date scouted" type="date" inputProps={{ max: todayNairobi() }} /></Grid>
        <Grid item xs={12} sm={6}><Field control={control} name="finding_type" label="What did you find?" select options={FINDING_TYPES.map((t) => ({ value: t, label: t === 'NONE_OBSERVED' ? 'Nothing found (clean round)' : humanize(t) }))} /></Grid>
        {type === 'PEST' && <Grid item xs={12} sm={6}><Field control={control} name="pest_id" label="Pest" select>{(pests.data || []).map((p) => <MenuItem key={p.id} value={String(p.id)}>{p.name}</MenuItem>)}</Field></Grid>}
        {type === 'DISEASE' && <Grid item xs={12} sm={6}><Field control={control} name="disease_id" label="Disease" select>{(diseases.data || []).map((p) => <MenuItem key={p.id} value={String(p.id)}>{p.name}</MenuItem>)}</Field></Grid>}
        {!clean && (
          <>
            <Grid item xs={12} sm={6}><Field control={control} name="severity" label="Severity" select>{SEVERITIES.map((s) => <MenuItem key={s} value={s}>{humanize(s)}</MenuItem>)}</Field></Grid>
            <Grid item xs={6} sm={4}><Field control={control} name="affected_plants" label="Plants affected" inputProps={{ inputMode: 'numeric' }} /></Grid>
            <Grid item xs={6} sm={4}><Field control={control} name="total_plants_inspected" label="Plants inspected" inputProps={{ inputMode: 'numeric' }} /></Grid>
            <Grid item xs={12} sm={4}><Field control={control} name="affected_area" label="Area affected (acres)" inputProps={{ inputMode: 'decimal' }} /></Grid>
            <Grid item xs={12}><Field control={control} name="symptoms_observed" label="Symptoms seen" multiline minRows={2} /></Grid>
            <Grid item xs={12}><Field control={control} name="recommended_action" label="Recommended action" multiline minRows={2} /></Grid>
            <Grid item xs={12}><Field control={control} name="finding_status" label="Status" select helperText="Choose confirmed only if you have positively identified it."
              options={[{ value: 'SUSPECTED', label: 'Suspected' }, { value: 'CONFIRMED', label: 'Confirmed' }]} /></Grid>
          </>
        )}
      </Grid>
    </FormDialog>
  );
}

export function TreatmentFormDialog({ open, onClose, scouting }) {
  const qc = useQueryClient();
  const notify = useNotify();
  const { farmParams } = useFarm();
  const blank = { cycle_id: '', scouting_id: '', treatment_date: '', treatment_type: 'CHEMICAL', product_id: '', product_name: '', active_ingredient: '', dosage: '', application_unit: '', water_volume: '', water_volume_unit: 'L',
    target_pest_or_disease: '', pre_harvest_interval_days: '', label_followed: true, ppe_used: '', remarks: '' };
  const { control, handleSubmit, reset, setError, setValue, formState: { isSubmitting } } = useForm({ resolver: zodResolver(treatmentSchema), defaultValues: blank });
  const [error, setErr] = useState('');
  const type = useWatch({ control, name: 'treatment_type' });
  const product_id = useWatch({ control, name: 'product_id' });
  const label_followed = useWatch({ control, name: 'label_followed' });
  const cycles = useWorkingCycles(open, farmParams);
  const products = useQuery({ queryKey: ['products', 'options'], queryFn: () => healthApi.products({ per_page: 100 }).then((r) => r.data), enabled: open });
  const product = (products.data || []).find((p) => String(p.product_id) === String(product_id));
  useEffect(() => {
    if (open) { setErr(''); reset({ ...blank, treatment_date: todayNairobi(), cycle_id: scouting?.cycle_id || '', scouting_id: scouting?.scouting_id || '', target_pest_or_disease: scouting?.pest_name || scouting?.disease_name || '' }); }
  }, [open, scouting]); // eslint-disable-line
  const chemical = type === 'CHEMICAL';
  const submit = async (v) => {
    setErr('');
    const body = toPayload(v, ['product_id', 'dosage', 'water_volume', 'pre_harvest_interval_days']);
    if (!chemical) ['product_id', 'dosage', 'application_unit', 'water_volume', 'water_volume_unit', 'pre_harvest_interval_days', 'active_ingredient', 'product_name'].forEach((k) => delete body[k]);
    try {
      const r = await healthApi.createTreatment(body);
      invalidate(qc); notify.success('Treatment recorded.');
      (r.data?.warnings || []).forEach((w) => (notify.warning ? notify.warning(w) : notify.success(w)));
      onClose();
    } catch (e) { const err = normalizeError(e); const left = applyServerErrors(setError, err, Object.keys(blank)); setErr(left.join(' ') || (err.errors.length ? '' : err.message)); }
  };
  return (
    <FormDialog open={open} title="Record treatment" onClose={onClose} onSubmit={handleSubmit(submit)} submitting={isSubmitting} error={error} maxWidth="md">
      <Alert severity="warning" icon={false}>Record what was <strong>actually applied</strong>. Use only products registered by PCPB for the crop and follow the label for dose, protective gear, re-entry and pre-harvest interval. This is a record, not a prescription.</Alert>
      <Grid container spacing={2}>
        <Grid item xs={12} sm={8}><Field control={control} name="cycle_id" label="Crop cycle" select disabled={!!scouting}>{(cycles.data || []).map((c) => <MenuItem key={c.cycle_id} value={c.cycle_id}>{cycleLabel(c)}</MenuItem>)}</Field></Grid>
        <Grid item xs={12} sm={4}><Field control={control} name="treatment_date" label="Date applied" type="date" inputProps={{ max: todayNairobi() }} /></Grid>
        <Grid item xs={12} sm={6}><Field control={control} name="treatment_type" label="Treatment type" select options={TREATMENT_TYPES.map((t) => ({ value: t, label: humanize(t) }))} /></Grid>
        <Grid item xs={12} sm={6}><Field control={control} name="target_pest_or_disease" label="Target (pest or disease)" /></Grid>
        {chemical && (
          <>
            <Grid item xs={12}><Field control={control} name="product_id" label="Product from register" select helperText="Choosing a registered product fills in the ingredient and pre-harvest interval from its verified label.">
              <MenuItem value="">Not in the register (enter below)</MenuItem>
              {(products.data || []).map((p) => <MenuItem key={p.product_id} value={String(p.product_id)}>{p.product_name} · {p.active_ingredient}</MenuItem>)}</Field></Grid>
            {product && <Grid item xs={12}><Alert severity={product.label_verified ? 'success' : 'warning'} icon={false}>
              {product.pre_harvest_interval_days != null && <>Pre-harvest interval {product.pre_harvest_interval_days} day(s). </>}
              {product.re_entry_interval_hours != null && <>Re-entry {product.re_entry_interval_hours} h. </>}
              {product.label_verified ? 'Label values verified.' : 'Label values not yet verified: check the product label.'}</Alert></Grid>}
            {!product && (
              <>
                <Grid item xs={12} sm={6}><Field control={control} name="product_name" label="Product name" /></Grid>
                <Grid item xs={12} sm={6}><Field control={control} name="active_ingredient" label="Active ingredient" /></Grid>
                <Grid item xs={12} sm={4}><Field control={control} name="pre_harvest_interval_days" label="Pre-harvest interval (days)" inputProps={{ inputMode: 'numeric' }} helperText="From the label" /></Grid>
              </>
            )}
            <Grid item xs={6} sm={4}><Field control={control} name="dosage" label="Dosage (as on label)" inputProps={{ inputMode: 'decimal' }} /></Grid>
            <Grid item xs={6} sm={4}><Field control={control} name="application_unit" label="Dosage unit" placeholder="ml per 20 L" /></Grid>
            <Grid item xs={6} sm={4}><Field control={control} name="water_volume" label="Water volume" inputProps={{ inputMode: 'decimal' }} /></Grid>
            <Grid item xs={12} sm={6}><Field control={control} name="ppe_used" label="Protective gear used" /></Grid>
            <Grid item xs={12} sm={6}>
              <FormControlLabel control={<Switch checked={!!label_followed} onChange={(e) => setValue('label_followed', e.target.checked)} />} label="Label instructions followed" />
            </Grid>
          </>
        )}
        <Grid item xs={12}><Field control={control} name="remarks" label={chemical && !label_followed ? 'Why was the label not followed? (required)' : 'Remarks'} multiline minRows={2} /></Grid>
      </Grid>
    </FormDialog>
  );
}

export function ScoutingDetailDialog({ record, onClose, canUpdate, onSetStatus, onTreat, canTreat, busy }) {
  if (!record) return null;
  const r = record;
  const Row = ({ l, v }) => (v == null || v === '' ? null : <Grid item xs={6} md={4}><Typography variant="caption" color="text.secondary">{l}</Typography><Typography variant="body2">{v}</Typography></Grid>);
  const open = r.finding_status === 'SUSPECTED';
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{r.pest_name || r.disease_name || humanize(r.finding_type)} · {fmtDate(r.scouting_date)}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Chip size="small" label={humanize(r.finding_status)} color={r.finding_status === 'CONFIRMED' ? 'error' : r.finding_status === 'SUSPECTED' ? 'warning' : 'default'} />
            {r.severity && r.severity !== 'NONE' && <Chip size="small" variant="outlined" label={`${humanize(r.severity)} severity`} />}
          </Stack>
          <Grid container spacing={2}>
            <Row l="Crop" v={r.crop_name} /><Row l="Block" v={r.block_name} /><Row l="Growth stage" v={r.stage_name} />
            <Row l="Plants affected" v={r.affected_plants != null ? `${r.affected_plants} of ${r.total_plants_inspected ?? '?'}` : null} />
            <Row l="Incidence" v={r.incidence_percentage != null ? `${Number(r.incidence_percentage).toFixed(1)}%` : null} /><Row l="Area affected" v={r.affected_area != null ? `${r.affected_area} acres` : null} />
            <Row l="Scouted by" v={r.scouted_by_name} /><Row l="Confirmed by" v={r.confirmed_by_name} />
          </Grid>
          {r.symptoms_observed && <div><Typography variant="caption" color="text.secondary">Symptoms</Typography><Typography variant="body2">{r.symptoms_observed}</Typography></div>}
          {r.recommended_action && <div><Typography variant="caption" color="text.secondary">Recommended action</Typography><Typography variant="body2">{r.recommended_action}</Typography></div>}
        </Stack>
      </DialogContent>
      <DialogActions>
        {canUpdate && open && <><Button disabled={busy} onClick={() => onSetStatus('RULED_OUT')}>Rule out</Button><Button disabled={busy} variant="outlined" onClick={() => onSetStatus('CONFIRMED')}>Confirm</Button></>}
        {canTreat && r.finding_type !== 'NONE_OBSERVED' && <Button variant="contained" onClick={() => onTreat(r)}>Record treatment</Button>}
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
