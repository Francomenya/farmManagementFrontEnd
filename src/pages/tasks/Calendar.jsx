import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Card, CardContent, Chip, Grid, IconButton, MenuItem, Stack, TextField, Tooltip, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import DeleteIcon from '@mui/icons-material/Delete';
import dayjs from 'dayjs';
import { Link as RouterLink } from 'react-router-dom';
import { ConfirmDialog, EmptyState, ErrorState, PageHeader } from '../../components/common';
import FormDialog from '../../components/FormDialog';
import { Field } from '../../components/fields';
import { calendarApi } from '../../api/health';
import { blocksApi } from '../../api/farms';
import { cyclesApi } from '../../api/production';
import { applyServerErrors, normalizeError } from '../../api/errors';
import { EVENT_TYPES, eventSchema } from '../../utils/schemas5';
import { toPayload } from '../../utils/payload';
import { useAuth } from '../../auth/AuthContext';
import { useFarm } from '../../farm/FarmContext';
import { useNotify } from '../../notify/NotifyContext';
import { fmtDate, humanize, todayNairobi } from '../../utils/format';

const TYPE_COLOR = { PLANTING: 'success', EXPECTED_HARVEST: 'warning', TASK: 'info', SPRAYING: 'error', FERTILIZER_APPLICATION: 'secondary', IRRIGATION: 'info', SCOUTING: 'default', WEEDING: 'default', PRUNING: 'default', OTHER: 'default' };

function EventFormDialog({ open, onClose }) {
  const qc = useQueryClient();
  const notify = useNotify();
  const { farms, farmId } = useFarm();
  const blank = { farm_id: '', event_type: 'SPRAYING', title: '', description: '', scheduled_date: '', block_id: '', cycle_id: '' };
  const { control, handleSubmit, reset, setError, watch, formState: { isSubmitting } } = useForm({ resolver: zodResolver(eventSchema), defaultValues: blank });
  const [error, setErr] = useState('');
  const farm_id = watch('farm_id');
  const blocks = useQuery({ queryKey: ['blocks', 'options', farm_id], queryFn: () => blocksApi.list({ farm_id, per_page: 100 }).then((r) => r.data), enabled: open && !!farm_id });
  const cycles = useQuery({ queryKey: ['cycles', 'for-event', farm_id], queryFn: () => cyclesApi.list({ farm_id, per_page: 100 }).then((r) => r.data), enabled: open && !!farm_id });
  useEffect(() => { if (open) { setErr(''); reset({ ...blank, scheduled_date: todayNairobi(), farm_id: farmId || (farms.length === 1 ? farms[0].farm_id : '') }); } }, [open]); // eslint-disable-line
  const submit = async (v) => {
    setErr('');
    try { await calendarApi.create(toPayload(v)); qc.invalidateQueries({ queryKey: ['calendar'] }); notify.success('Activity scheduled.'); onClose(); }
    catch (e) { const err = normalizeError(e); const left = applyServerErrors(setError, err, Object.keys(blank)); setErr(left.join(' ') || (err.errors.length ? '' : err.message)); }
  };
  return (
    <FormDialog open={open} title="Schedule an activity" onClose={onClose} onSubmit={handleSubmit(submit)} submitting={isSubmitting} error={error}>
      <Alert severity="info" icon={false}>Planting and expected-harvest dates appear automatically from your crop cycles, and tasks appear when assigned.</Alert>
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6}><Field control={control} name="farm_id" label="Farm" select options={farms.map((f) => ({ value: f.farm_id, label: f.farm_name }))} /></Grid>
        <Grid item xs={12} sm={6}><Field control={control} name="event_type" label="Activity" select options={EVENT_TYPES.map((t) => ({ value: t, label: humanize(t) }))} /></Grid>
        <Grid item xs={12}><Field control={control} name="title" label="Title" /></Grid>
        <Grid item xs={12} sm={6}><Field control={control} name="scheduled_date" label="Date" type="date" /></Grid>
        <Grid item xs={12} sm={6}><Field control={control} name="block_id" label="Block (optional)" select disabled={!farm_id}><MenuItem value="">—</MenuItem>{(blocks.data || []).map((b) => <MenuItem key={b.block_id} value={b.block_id}>{b.block_name}</MenuItem>)}</Field></Grid>
        <Grid item xs={12}><Field control={control} name="cycle_id" label="Crop cycle (optional)" select disabled={!farm_id}><MenuItem value="">—</MenuItem>{(cycles.data || []).map((c) => <MenuItem key={c.cycle_id} value={c.cycle_id}>{c.crop_name} · {c.block_name}</MenuItem>)}</Field></Grid>
        <Grid item xs={12}><Field control={control} name="description" label="Notes (optional)" multiline minRows={2} /></Grid>
      </Grid>
    </FormDialog>
  );
}

export default function Calendar() {
  const { can } = useAuth();
  const { farmParams, farmId } = useFarm();
  const qc = useQueryClient();
  const notify = useNotify();
  const [month, setMonth] = useState(() => dayjs(todayNairobi()).startOf('month'));
  const [type, setType] = useState('');
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(null);
  const manage = can('calendar.manage');
  const params = { ...farmParams, date_from: month.format('YYYY-MM-DD'), date_to: month.endOf('month').format('YYYY-MM-DD'), per_page: 100, type: type || undefined, sort_by: 'scheduled_date', sort_dir: 'asc' };
  const q = useQuery({ queryKey: ['calendar', params], queryFn: () => calendarApi.list(params), placeholderData: (p) => p });
  const late = useQuery({ queryKey: ['calendar', 'overdue', farmParams], queryFn: () => calendarApi.overdue({ ...farmParams, per_page: 50 }) });
  const refresh = () => qc.invalidateQueries({ queryKey: ['calendar'] });
  const set = useMutation({ mutationFn: ({ e, status }) => calendarApi.status(e.event_id, { status }), onSuccess: (_, v) => { refresh(); notify.success(`Marked ${humanize(v.status).toLowerCase()}.`); }, onError: (e) => notify.error(e.message) });
  const del = useMutation({ mutationFn: (e) => calendarApi.remove(e.event_id), onSuccess: () => { refresh(); notify.success('Activity removed.'); setRemoving(null); }, onError: (e) => { notify.error(e.message); setRemoving(null); } });
  const groups = useMemo(() => {
    const m = new Map();
    (q.data?.data || []).forEach((e) => { const k = String(e.scheduled_date).slice(0, 10); m.set(k, [...(m.get(k) || []), e]); });
    return [...m.entries()];
  }, [q.data]);
  const today = todayNairobi();
  const overdue = late.data?.data || [];

  const Row = ({ e }) => {
    const sched = e.status === 'SCHEDULED';
    const manual = !e.auto_generated && !e.task_id;
    return (
      <Stack direction="row" alignItems="center" spacing={1} sx={{ py: 0.75 }} flexWrap="wrap" useFlexGap>
        <Chip size="small" color={TYPE_COLOR[e.event_type] || 'default'} variant={TYPE_COLOR[e.event_type] === 'default' ? 'outlined' : 'filled'} label={humanize(e.event_type)} />
        <Box sx={{ flex: 1, minWidth: 180 }}>
          <Typography variant="body2" sx={{ textDecoration: e.status === 'COMPLETED' || e.status === 'CANCELLED' ? 'line-through' : 'none' }}>{e.title}</Typography>
          <Typography variant="caption" color="text.secondary">{[e.farm_name, e.block_name, e.cycle_name].filter(Boolean).join(' · ')}{!sched && ` · ${humanize(e.status)}`}</Typography>
        </Box>
        {e.overdue && <Chip size="small" color="error" label="Overdue" />}
        {e.task_id && <Button size="small" component={RouterLink} to="/tasks">Open in Tasks</Button>}
        {manage && sched && !e.task_id && <>
          <Button size="small" onClick={() => set.mutate({ e, status: 'COMPLETED' })} disabled={set.isPending}>Done</Button>
          <Button size="small" color="inherit" onClick={() => set.mutate({ e, status: 'SKIPPED' })} disabled={set.isPending}>Skip</Button></>}
        {manage && manual && <Tooltip title="Delete"><IconButton size="small" aria-label={`Delete activity ${e.title}`} onClick={() => setRemoving(e)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>}
      </Stack>
    );
  };

  return (
    <>
      <PageHeader title="Calendar" subtitle="Planned farm activities, tasks, planting and expected harvests" actions={manage && <Button variant="contained" startIcon={<AddIcon />} onClick={() => setAdding(true)}>Schedule activity</Button>} />
      {overdue.length > 0 && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          <strong>{overdue.length} overdue {overdue.length === 1 ? 'activity' : 'activities'}.</strong>
          {overdue.slice(0, 4).map((e) => <Box key={e.event_id}><Row e={e} /></Box>)}
          {overdue.length > 4 && <Typography variant="caption">and {overdue.length - 4} more</Typography>}
        </Alert>
      )}
      <Card><CardContent>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} sx={{ mb: 2 }}>
          <Stack direction="row" alignItems="center">
            <IconButton aria-label="Previous month" onClick={() => setMonth((m) => m.subtract(1, 'month'))}><ChevronLeftIcon /></IconButton>
            <Typography variant="h6" sx={{ minWidth: 150, textAlign: 'center' }}>{month.format('MMMM YYYY')}</Typography>
            <IconButton aria-label="Next month" onClick={() => setMonth((m) => m.add(1, 'month'))}><ChevronRightIcon /></IconButton>
            <Button size="small" onClick={() => setMonth(dayjs(todayNairobi()).startOf('month'))}>Today</Button>
          </Stack>
          <TextField select label="Activity" value={type} onChange={(e) => setType(e.target.value)} sx={{ minWidth: 200 }}>
            <MenuItem value="">All activities</MenuItem>{[...EVENT_TYPES, 'PLANTING', 'EXPECTED_HARVEST', 'TASK'].map((t) => <MenuItem key={t} value={t}>{humanize(t)}</MenuItem>)}</TextField>
        </Stack>
        {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
        {!q.isLoading && !q.isError && groups.length === 0 && <EmptyState compact title="Nothing scheduled this month" message={manage ? 'Use Schedule activity to plan spraying, fertiliser, irrigation or scouting.' : undefined} />}
        {q.data?.meta?.total > 100 && <Alert severity="info" sx={{ mb: 1 }}>Showing the first 100 of {q.data.meta.total} activities. Filter by activity type to narrow the list.</Alert>}
        <Stack divider={<Box sx={{ borderTop: 1, borderColor: 'divider' }} />}>
          {groups.map(([d, list]) => (
            <Box key={d} sx={{ py: 1 }}>
              <Typography variant="subtitle2" color={d === today ? 'primary' : 'text.primary'}>{fmtDate(d)}{d === today ? ' · Today' : ''}</Typography>
              {list.map((e) => <Row key={e.event_id} e={e} />)}
            </Box>))}
        </Stack>
      </CardContent></Card>
      <EventFormDialog open={adding} onClose={() => setAdding(false)} key={farmId} />
      <ConfirmDialog open={!!removing} danger title="Remove activity?" confirmLabel="Remove" busy={del.isPending} message={`"${removing?.title}" will be removed from the calendar.`} onCancel={() => setRemoving(null)} onConfirm={() => del.mutate(removing)} />
    </>
  );
}
