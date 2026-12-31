import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, Stack, TextField, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { ConfirmDialog, ErrorState, PageHeader } from '../../components/common';
import DataTable from '../../components/DataTable';
import TaskFormDialog from './TaskFormDialog';
import { tasksApi } from '../../api/health';
import { useAuth } from '../../auth/AuthContext';
import { useFarm } from '../../farm/FarmContext';
import { useNotify } from '../../notify/NotifyContext';
import { useListParams } from '../../hooks/useListParams';
import { fmtDate, humanize } from '../../utils/format';

const PRI = { LOW: 'default', MEDIUM: 'info', HIGH: 'warning', URGENT: 'error' };
const ST = { PENDING: 'default', IN_PROGRESS: 'info', COMPLETED: 'success', CANCELLED: 'default' };

function CompleteDialog({ task, onClose, onDone, busy }) {
  const [notes, setNotes] = useState('');
  return (
    <Dialog open={!!task} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Complete task</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ mb: 2 }}>{task?.title}</Typography>
        <TextField label="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} multiline minRows={2} fullWidth autoFocus />
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Cancel</Button><Button variant="contained" disabled={busy} onClick={() => { onDone(notes.trim()); setNotes(''); }}>Mark complete</Button></DialogActions>
    </Dialog>
  );
}

export default function Tasks() {
  const { can, user } = useAuth();
  const { farmParams, farmId } = useFarm();
  const qc = useQueryClient();
  const notify = useNotify();
  const manager = can('tasks.manage');
  const doer = manager || can('tasks.update_own');
  const lp = useListParams({ sortBy: 'due_date', sortDir: 'asc' });
  const [status, setStatus] = useState('OPEN');
  const [overdue, setOverdue] = useState(false);
  const [form, setForm] = useState({ open: false, task: null });
  const [completing, setCompleting] = useState(null);
  const [removing, setRemoving] = useState(null);
  const open = status === 'OPEN';
  const params = { ...lp.params, ...farmParams, status: open || status === 'ALL' ? undefined : status, overdue: overdue ? 'true' : undefined };
  // "To do" means pending + in progress, which the API cannot express in one call, so both are fetched and merged (open lists are short).
  const q = useQuery({ queryKey: ['tasks', params, status], queryFn: async () => {
    if (!open) return tasksApi.list(params);
    const base = { ...params, page: 1, per_page: 100, sort_by: 'due_date', sort_dir: 'asc' };
    const [a, b] = await Promise.all([tasksApi.list({ ...base, status: 'PENDING' }), tasksApi.list({ ...base, status: 'IN_PROGRESS' })]);
    return { data: [...a.data, ...b.data].sort((x, y) => String(x.due_date).localeCompare(String(y.due_date))), meta: undefined };
  }, placeholderData: (p) => p });
  const refresh = () => ['tasks', 'calendar', 'dashboard', 'notifications'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  const move = useMutation({ mutationFn: ({ t, status: s, notes }) => tasksApi.status(t.task_id, { status: s, ...(notes ? { completion_notes: notes } : {}) }),
    onSuccess: (_, v) => { refresh(); notify.success(v.status === 'COMPLETED' ? 'Task completed. Well done.' : `Task marked ${humanize(v.status).toLowerCase()}.`); setCompleting(null); }, onError: (e) => notify.error(e.message) });
  const del = useMutation({ mutationFn: (t) => tasksApi.remove(t.task_id), onSuccess: () => { refresh(); notify.success('Task deleted.'); setRemoving(null); }, onError: (e) => { notify.error(e.message); setRemoving(null); } });
  const act = (label, t, s, color) => <Button size="small" color={color} disabled={move.isPending} onClick={() => move.mutate({ t, status: s })}>{label}</Button>;

  return (
    <>
      <PageHeader title="Tasks" subtitle={manager ? 'Tasks across your farms' : 'Tasks assigned to you'} actions={manager && <Button variant="contained" startIcon={<AddIcon />} onClick={() => setForm({ open: true, task: null })}>Assign task</Button>} />
      <Card><CardContent>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }} alignItems={{ sm: 'center' }}>
          <TextField label="Search" value={lp.input} onChange={(e) => lp.setInput(e.target.value)} />
          <TextField select label="Show" value={status} onChange={(e) => { setStatus(e.target.value); lp.setPage(1); }} sx={{ minWidth: 160 }}>
            <MenuItem value="OPEN">To do</MenuItem><MenuItem value="COMPLETED">Completed</MenuItem><MenuItem value="CANCELLED">Cancelled</MenuItem><MenuItem value="ALL">All</MenuItem></TextField>
          <Chip clickable label="Overdue only" color={overdue ? 'error' : 'default'} variant={overdue ? 'filled' : 'outlined'} onClick={() => { setOverdue((o) => !o); lp.setPage(1); }} />
        </Stack>
        {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
        <DataTable rowKey="task_id" rows={q.data?.data} loading={q.isLoading} meta={q.data?.meta} page={lp.page} perPage={lp.perPage} onPage={lp.setPage} onPerPage={lp.setPerPage}
          sortBy={lp.sortBy} sortDir={lp.sortDir} onSort={lp.setSort} emptyTitle="No tasks here" columns={[
            { key: 'title', label: 'Task', render: (t) => (<div><strong>{t.title}</strong>{(t.cycle_name || t.block_name) && <Typography variant="caption" color="text.secondary" display="block">{[t.block_name, t.cycle_name].filter(Boolean).join(' · ')}</Typography>}</div>) },
            { key: 'assigned_to_name', label: 'Assigned to' },
            { key: 'due_date', label: 'Due', sortable: true, render: (t) => (<span>{fmtDate(t.due_date)} {t.overdue && <Chip size="small" color="error" label="Overdue" sx={{ ml: 0.5 }} />}</span>) },
            { key: 'priority', label: 'Priority', sortable: true, render: (t) => <Chip size="small" color={PRI[t.priority]} variant={t.priority === 'LOW' ? 'outlined' : 'filled'} label={humanize(t.priority)} /> },
            { key: 'status', label: 'Status', sortable: true, render: (t) => <Chip size="small" color={ST[t.status]} variant={ST[t.status] === 'default' ? 'outlined' : 'filled'} label={humanize(t.status)} /> },
            { key: 'a', label: '', align: 'right', render: (t) => {
              const mine = t.assigned_to === user?.user_id;
              const isOpen = ['PENDING', 'IN_PROGRESS'].includes(t.status);
              return (
                <Stack direction="row" justifyContent="flex-end" flexWrap="wrap">
                  {doer && (mine || manager) && t.status === 'PENDING' && act('Start', t, 'IN_PROGRESS')}
                  {doer && (mine || manager) && isOpen && <Button size="small" variant="outlined" onClick={() => setCompleting(t)}>Complete</Button>}
                  {manager && isOpen && act('Cancel', t, 'CANCELLED', 'inherit')}
                  {manager && !isOpen && act('Re-open', t, 'PENDING')}
                  {manager && isOpen && <IconButton size="small" aria-label={`Edit task ${t.title}`} onClick={() => setForm({ open: true, task: t })}><EditIcon fontSize="small" /></IconButton>}
                  {manager && <IconButton size="small" aria-label={`Delete task ${t.title}`} onClick={() => setRemoving(t)}><DeleteIcon fontSize="small" /></IconButton>}
                </Stack>);
            } }]} />
      </CardContent></Card>
      <TaskFormDialog open={form.open} task={form.task} onClose={() => setForm({ open: false, task: null })} key={farmId} />
      <CompleteDialog task={completing} busy={move.isPending} onClose={() => setCompleting(null)} onDone={(notes) => move.mutate({ t: completing, status: 'COMPLETED', notes })} />
      <ConfirmDialog open={!!removing} danger title="Delete task?" confirmLabel="Delete" busy={del.isPending} message={`"${removing?.title}" will be removed from the list and the calendar.`} onCancel={() => setRemoving(null)} onConfirm={() => del.mutate(removing)} />
    </>
  );
}
