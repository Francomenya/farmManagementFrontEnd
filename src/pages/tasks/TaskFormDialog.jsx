import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Grid, MenuItem } from '@mui/material';
import FormDialog from '../../components/FormDialog';
import { Field } from '../../components/fields';
import { farmsApi, blocksApi } from '../../api/farms';
import { cyclesApi } from '../../api/production';
import { tasksApi } from '../../api/health';
import { applyServerErrors, normalizeError } from '../../api/errors';
import { PRIORITIES, taskSchema } from '../../utils/schemas5';
import { toPayload } from '../../utils/payload';
import { useFarm } from '../../farm/FarmContext';
import { useNotify } from '../../notify/NotifyContext';
import { humanize, todayNairobi } from '../../utils/format';

export default function TaskFormDialog({ open, task, onClose }) {
  const edit = !!task;
  const qc = useQueryClient();
  const notify = useNotify();
  const { farms, farmId } = useFarm();
  const blank = { farm_id: '', title: '', description: '', assigned_to: '', block_id: '', cycle_id: '', due_date: '', priority: 'MEDIUM' };
  const { control, handleSubmit, reset, setError, formState: { isSubmitting } } = useForm({ resolver: zodResolver(taskSchema), defaultValues: blank });
  const [error, setErr] = useState('');
  const farm_id = useWatch({ control, name: 'farm_id' });
  const team = useQuery({ queryKey: ['farm-team', farm_id, 'assignees'], queryFn: () => farmsApi.team(farm_id, { per_page: 100 }).then((r) => r.data), enabled: open && !!farm_id });
  const blocks = useQuery({ queryKey: ['blocks', 'options', farm_id], queryFn: () => blocksApi.list({ farm_id, per_page: 100 }).then((r) => r.data), enabled: open && !!farm_id });
  const cycles = useQuery({ queryKey: ['cycles', 'for-task', farm_id], queryFn: async () => (await cyclesApi.list({ farm_id, per_page: 100 })).data.filter((c) => ['PLANNED', 'ACTIVE', 'HARVESTING'].includes(c.cycle_status)), enabled: open && !!farm_id });
  useEffect(() => {
    if (!open) return;
    setErr('');
    reset(edit ? Object.fromEntries(Object.keys(blank).map((k) => [k, task[k] == null ? blank[k] : String(task[k]).slice(0, k === 'due_date' ? 10 : 9999)]))
      : { ...blank, due_date: todayNairobi(), farm_id: farmId || (farms.length === 1 ? farms[0].farm_id : '') });
  }, [open, task]); // eslint-disable-line
  const submit = async (v) => {
    setErr('');
    const { farm_id: f, ...rest } = v;
    try {
      edit ? await tasksApi.update(task.task_id, toPayload(rest, [], ['block_id', 'cycle_id', 'description'])) : await tasksApi.create(toPayload(v));
      ['tasks', 'calendar', 'notifications'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      notify.success(edit ? 'Task updated.' : 'Task assigned. They have been notified.'); onClose();
    } catch (e) { const err = normalizeError(e); const left = applyServerErrors(setError, err, Object.keys(blank)); setErr(left.join(' ') || (err.errors.length ? '' : err.message)); }
  };
  return (
    <FormDialog open={open} title={edit ? 'Edit task' : 'Assign a task'} onClose={onClose} onSubmit={handleSubmit(submit)} submitting={isSubmitting} error={error} maxWidth="md">
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6}><Field control={control} name="farm_id" label="Farm" select disabled={edit} options={farms.map((f) => ({ value: f.farm_id, label: f.farm_name }))} /></Grid>
        <Grid item xs={12} sm={6}><Field control={control} name="assigned_to" label="Assign to" select disabled={!farm_id}>{(team.data || []).map((u) => <MenuItem key={u.user_id} value={u.user_id}>{u.full_name}{u.role ? ` (${humanize(u.role)})` : ''}</MenuItem>)}</Field></Grid>
        <Grid item xs={12}><Field control={control} name="title" label="What needs doing?" autoFocus /></Grid>
        <Grid item xs={12}><Field control={control} name="description" label="Details (optional)" multiline minRows={2} /></Grid>
        <Grid item xs={6} sm={4}><Field control={control} name="due_date" label="Due date" type="date" inputProps={{ min: edit ? undefined : todayNairobi() }} /></Grid>
        <Grid item xs={6} sm={4}><Field control={control} name="priority" label="Priority" select options={PRIORITIES.map((p) => ({ value: p, label: humanize(p) }))} /></Grid>
        <Grid item xs={12} sm={4}><Field control={control} name="block_id" label="Block (optional)" select disabled={!farm_id}><MenuItem value="">—</MenuItem>{(blocks.data || []).map((b) => <MenuItem key={b.block_id} value={b.block_id}>{b.block_name}</MenuItem>)}</Field></Grid>
        <Grid item xs={12}><Field control={control} name="cycle_id" label="Crop cycle (optional)" select disabled={!farm_id}><MenuItem value="">—</MenuItem>{(cycles.data || []).map((c) => <MenuItem key={c.cycle_id} value={c.cycle_id}>{c.crop_name} · {c.block_name}</MenuItem>)}</Field></Grid>
      </Grid>
    </FormDialog>
  );
}
