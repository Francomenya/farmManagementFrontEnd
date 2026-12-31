import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Grid, MenuItem, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import AddIcon from '@mui/icons-material/Add';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ErrorState, KpiCard, PageHeader } from '../../components/common';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import FormDialog from '../../components/FormDialog';
import { Field } from '../../components/fields';
import CycleFormDialog from './CycleFormDialog';
import RecordsPanel from '../production/RecordsPanel';
import { cyclesApi } from '../../api/production';
import { useAuth } from '../../auth/AuthContext';
import { useNotify } from '../../notify/NotifyContext';
import { applyServerErrors, normalizeError } from '../../api/errors';
import { stageLogSchema, observationSchema, OBS_TYPES, SEVERITIES } from '../../utils/schemas3';
import { toPayload } from '../../utils/payload';
import { fmtAcres, fmtDate, fmtKg, fmtMoney, fmtNumber, humanize, todayNairobi } from '../../utils/format';

export const NEXT = { PLANNED: ['ACTIVE', 'CANCELLED'], ACTIVE: ['HARVESTING', 'COMPLETED', 'CANCELLED'], HARVESTING: ['ACTIVE', 'COMPLETED', 'CANCELLED'], COMPLETED: [], CANCELLED: [] };
const VERB = { ACTIVE: 'Mark active', HARVESTING: 'Start harvesting', COMPLETED: 'Complete cycle', CANCELLED: 'Cancel cycle' };

function StatusDialog({ cycle, target, onClose }) {
  const qc = useQueryClient();
  const notify = useNotify();
  const [reason, setReason] = useState('');
  const [endDate, setEndDate] = useState('');
  const [error, setError] = useState('');
  const m = useMutation({
    mutationFn: () => cyclesApi.setStatus(cycle.cycle_id, { status: target, ...(reason.trim() ? { reason: reason.trim() } : {}), ...(target === 'COMPLETED' && endDate ? { actual_harvest_end_date: endDate } : {}) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['cycles'] }); qc.invalidateQueries({ queryKey: ['blocks'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); notify.success(`Cycle is now ${humanize(target).toLowerCase()}.`); onClose(); },
    onError: (e) => setError(e.message),
  });
  return (
    <Dialog open={!!target} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{VERB[target]}?</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          {target === 'COMPLETED' && <>
            <Typography variant="body2">All submitted production records must be reviewed first. Completed cycles are locked.</Typography>
            <TextField type="date" label="Harvest ended (optional)" InputLabelProps={{ shrink: true }} value={endDate} onChange={(e) => setEndDate(e.target.value)} inputProps={{ max: todayNairobi() }} />
          </>}
          {target === 'CANCELLED' && <TextField label="Reason (required)" value={reason} onChange={(e) => setReason(e.target.value)} multiline minRows={2} inputProps={{ maxLength: 255 }} />}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Back</Button>
        <Button variant="contained" color={target === 'CANCELLED' ? 'error' : 'primary'} disabled={m.isPending || (target === 'CANCELLED' && reason.trim().length < 3)} onClick={() => m.mutate()}>{VERB[target]}</Button>
      </DialogActions>
    </Dialog>
  );
}

function StagesTab({ cycle }) {
  const { can } = useAuth();
  const qc = useQueryClient();
  const notify = useNotify();
  const [open, setOpen] = useState(false);
  const [error, setError_] = useState('');
  const q = useQuery({ queryKey: ['cycles', 'stages', cycle.cycle_id], queryFn: () => cyclesApi.stages(cycle.cycle_id).then((r) => r.data) });
  const logs = useQuery({ queryKey: ['cycles', 'stage-logs', cycle.cycle_id], queryFn: () => cyclesApi.stageLogs(cycle.cycle_id, { per_page: 50 }).then((r) => r.data) });
  const { control, handleSubmit, reset, setError, formState: { isSubmitting } } = useForm({ resolver: zodResolver(stageLogSchema), defaultValues: { stage_id: '', observation_date: todayNairobi(), observations: '' } });
  const canLog = can('stage_logs.create') && ['ACTIVE', 'HARVESTING'].includes(cycle.cycle_status);
  const submit = async (v) => {
    setError_('');
    try {
      await cyclesApi.addStageLog(cycle.cycle_id, toPayload(v, ['stage_id']));
      qc.invalidateQueries({ queryKey: ['cycles'] }); notify.success('Growth stage recorded.'); setOpen(false); reset({ stage_id: '', observation_date: todayNairobi(), observations: '' });
    } catch (e) { const err = normalizeError(e); const left = applyServerErrors(setError, err, ['stage_id', 'observation_date', 'observations']); setError_(left.join(' ') || (err.errors.length ? '' : err.message)); }
  };
  const stages = q.data?.stages || [];
  return (
    <>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="body2" color="text.secondary">Day {q.data?.days_since_planting ?? '—'} after planting. Stage ranges are typical guidance; what you observe in the field is what gets recorded.</Typography>
        {canLog && <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpen(true)}>Record stage</Button>}
      </Stack>
      {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
      <Stack spacing={1} sx={{ mb: 3 }}>
        {stages.map((s) => (
          <Stack key={s.stage_id} direction="row" spacing={1.5} alignItems="center" sx={{ p: 1, borderRadius: 2, bgcolor: s.is_current ? 'action.selected' : undefined }}>
            {s.logged ? <CheckCircleIcon color="primary" fontSize="small" /> : <RadioButtonUncheckedIcon color="disabled" fontSize="small" />}
            <Box sx={{ flex: 1 }}>
              <Typography variant="body2" fontWeight={s.is_current ? 700 : 400}>{s.stage_order}. {s.stage_name}</Typography>
              <Typography variant="caption" color="text.secondary">{s.minimum_days != null ? `typically day ${s.minimum_days}–${s.maximum_days ?? '?'}` : 'no typical range set'}{s.last_observed ? ` · last observed ${fmtDate(s.last_observed)}` : ''}</Typography>
            </Box>
            {s.expected_now && <Chip size="small" label="Expected now" color="info" variant="outlined" />}
            {s.is_current && <Chip size="small" label="Current" color="primary" />}
          </Stack>
        ))}
      </Stack>
      <Typography variant="subtitle2" gutterBottom>Observation log</Typography>
      <DataTable rowKey="log_id" rows={logs.data} loading={logs.isLoading} emptyTitle="No stages recorded yet" columns={[
        { key: 'observation_date', label: 'Date', render: (r) => fmtDate(r.observation_date) }, { key: 'stage_name', label: 'Stage' },
        { key: 'observations', label: 'Notes' }, { key: 'observed_by_name', label: 'By' }]} />
      <FormDialog open={open} title="Record growth stage" onClose={() => setOpen(false)} onSubmit={handleSubmit(submit)} submitting={isSubmitting} error={error}>
        <Field control={control} name="stage_id" label="Stage observed" select options={stages.map((s) => ({ value: String(s.stage_id), label: `${s.stage_order}. ${s.stage_name}` }))} />
        <Field control={control} name="observation_date" label="Date" type="date" inputProps={{ max: todayNairobi(), min: String(cycle.planting_date).slice(0, 10) }} />
        <Field control={control} name="observations" label="What you saw" multiline minRows={2} />
      </FormDialog>
    </>
  );
}

function ObservationsTab({ cycle }) {
  const { can } = useAuth();
  const qc = useQueryClient();
  const notify = useNotify();
  const [open, setOpen] = useState(false);
  const [error, setError_] = useState('');
  const q = useQuery({ queryKey: ['cycles', 'observations', cycle.cycle_id], queryFn: () => cyclesApi.observations(cycle.cycle_id).then((r) => r.data) });
  const blank = { observation_date: todayNairobi(), observation_type: 'GENERAL', severity: '', observation_description: '', recommendation: '' };
  const { control, handleSubmit, reset, setError, formState: { isSubmitting } } = useForm({ resolver: zodResolver(observationSchema), defaultValues: blank });
  const submit = async (v) => {
    setError_('');
    try { await cyclesApi.addObservation(cycle.cycle_id, toPayload(v)); qc.invalidateQueries({ queryKey: ['cycles', 'observations'] }); notify.success('Observation saved.'); setOpen(false); reset(blank); }
    catch (e) { const err = normalizeError(e); const left = applyServerErrors(setError, err, Object.keys(blank)); setError_(left.join(' ') || (err.errors.length ? '' : err.message)); }
  };
  const rows = Array.isArray(q.data) ? q.data : q.data?.items || [];
  return (
    <>
      {can('observations.create') && <Stack direction="row" justifyContent="flex-end" sx={{ mb: 2 }}><Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpen(true)}>Add observation</Button></Stack>}
      {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
      <DataTable rowKey="observation_id" rows={rows} loading={q.isLoading} emptyTitle="No field observations yet" columns={[
        { key: 'observation_date', label: 'Date', render: (r) => fmtDate(r.observation_date) }, { key: 'observation_type', label: 'Type', render: (r) => humanize(r.observation_type) },
        { key: 'severity', label: 'Severity', render: (r) => humanize(r.severity) }, { key: 'observation_description', label: 'Observation' }]} />
      <FormDialog open={open} title="Field observation" onClose={() => setOpen(false)} onSubmit={handleSubmit(submit)} submitting={isSubmitting} error={error}>
        <Grid container spacing={2}>
          <Grid item xs={6}><Field control={control} name="observation_date" label="Date" type="date" inputProps={{ max: todayNairobi() }} /></Grid>
          <Grid item xs={6}><Field control={control} name="observation_type" label="Type" select options={OBS_TYPES.map((t) => ({ value: t, label: humanize(t) }))} /></Grid>
          <Grid item xs={12}><Field control={control} name="severity" label="Severity" select><MenuItem value="">—</MenuItem>{SEVERITIES.map((s) => <MenuItem key={s} value={s}>{humanize(s)}</MenuItem>)}</Field></Grid>
          <Grid item xs={12}><Field control={control} name="observation_description" label="What you observed" multiline minRows={3} /></Grid>
          <Grid item xs={12}><Field control={control} name="recommendation" label="Recommendation (optional)" multiline minRows={2} /></Grid>
        </Grid>
      </FormDialog>
    </>
  );
}

export default function CycleDetail() {
  const { id } = useParams();
  const { can } = useAuth();
  const [tab, setTab] = useState('stages');
  const [editing, setEditing] = useState(false);
  const [target, setTarget] = useState(null);
  const q = useQuery({ queryKey: ['cycles', 'detail', id], queryFn: () => cyclesApi.get(id).then((r) => r.data) });
  const c = q.data;
  const s = c?.summary || {};
  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} />;
  const manage = can('cycles.update') && c && !['COMPLETED', 'CANCELLED'].includes(c.cycle_status);
  const recs = s.production_records_by_status || {};
  return (
    <>
      <PageHeader title={c?.cycle_name || 'Crop cycle'} crumbs={[{ label: 'Crop cycles', to: '/cycles' }, { label: c?.cycle_name || '…' }]}
        subtitle={c ? `${c.crop_name}${c.variety_name ? ` (${c.variety_name})` : ''} · ${c.block_name} · ${c.farm_name} · ${fmtAcres(c.planted_area)}` : undefined}
        actions={c && (
          <>
            <StatusChip value={c.cycle_status} />
            {manage && <Button variant="outlined" startIcon={<EditIcon />} onClick={() => setEditing(true)}>Edit</Button>}
            {manage && NEXT[c.cycle_status].map((n) => <Button key={n} variant={n === 'CANCELLED' ? 'text' : 'contained'} color={n === 'CANCELLED' ? 'error' : 'primary'} onClick={() => setTarget(n)}>{VERB[n]}</Button>)}
          </>)} />
      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid item xs={6} md={3}><KpiCard label="Days since planting" loading={q.isLoading} value={fmtNumber(s.days_since_planting)} hint={`Planted ${fmtDate(c?.planting_date)}`} /></Grid>
        <Grid item xs={6} md={3}><KpiCard label="Current stage" loading={q.isLoading} value={s.current_stage?.stage_name || '—'} hint={s.current_stage ? `Observed ${fmtDate(s.current_stage.observation_date)}` : 'None recorded yet'} /></Grid>
        <Grid item xs={6} md={3}><KpiCard label="Harvested" loading={q.isLoading} value={fmtKg(s.harvested_kg)} hint={`${fmtNumber(s.harvest_sessions)} sessions · expected ${s.expected_yield != null ? `${fmtNumber(s.expected_yield)} ${s.expected_yield_unit}` : '—'}`} /></Grid>
        <Grid item xs={6} md={3}><KpiCard label="Direct cost to date" loading={q.isLoading} value={fmtMoney(s.direct_cost_to_date)} hint="Approved records only" /></Grid>
      </Grid>
      {(recs.SUBMITTED > 0) && <Alert severity="warning" sx={{ mb: 2 }}>{recs.SUBMITTED} production record(s) awaiting approval.</Alert>}
      <Card><CardContent>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }} variant="scrollable">
          <Tab value="stages" label="Growth stages" /><Tab value="records" label="Production records" /><Tab value="obs" label="Observations" />
        </Tabs>
        {c && tab === 'stages' && <StagesTab cycle={c} />}
        {c && tab === 'records' && <RecordsPanel cycleId={id} canCreate={!['COMPLETED', 'CANCELLED'].includes(c.cycle_status)} />}
        {c && tab === 'obs' && <ObservationsTab cycle={c} />}
      </CardContent></Card>
      <CycleFormDialog open={editing} cycle={c} onClose={() => setEditing(false)} />
      <StatusDialog cycle={c} target={target} onClose={() => setTarget(null)} />
    </>
  );
}
