import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Autocomplete, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Stack, TextField, Tooltip } from '@mui/material';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import PersonRemoveIcon from '@mui/icons-material/PersonRemove';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import { ConfirmDialog, ErrorState } from '../../components/common';
import { farmsApi } from '../../api/farms';
import { usersApi } from '../../api/users';
import { useAuth } from '../../auth/AuthContext';
import { useNotify } from '../../notify/NotifyContext';
import { fmtDateTime, humanize } from '../../utils/format';

function AssignDialog({ open, farmId, assignedIds, onClose }) {
  const qc = useQueryClient();
  const notify = useNotify();
  const [user, setUser] = useState(null);
  const users = useQuery({ queryKey: ['users', 'assignable'], queryFn: () => usersApi.list({ per_page: 100, status: 'ACTIVE', sort_by: 'full_name' }).then((r) => r.data), enabled: open });
  const assign = useMutation({
    mutationFn: () => farmsApi.assign(farmId, user.user_id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['farm-team', farmId] }); qc.invalidateQueries({ queryKey: ['farms'] }); notify.success(`${user.full_name} added to the farm.`); setUser(null); onClose(); },
    onError: (e) => notify.error(e.message),
  });
  const options = (users.data || []).filter((u) => !assignedIds.includes(u.user_id));
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Add team member</DialogTitle>
      <DialogContent>
        <Autocomplete sx={{ mt: 1 }} options={options} value={user} onChange={(_, v) => setUser(v)} loading={users.isLoading}
          getOptionLabel={(u) => `${u.full_name} (${humanize(u.role)})`} isOptionEqualToValue={(a, b) => a.user_id === b.user_id}
          noOptionsText="No other active users. Create one on the Users page."
          renderInput={(p) => <TextField {...p} label="User" />} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!user || assign.isPending} onClick={() => assign.mutate()}>Add</Button>
      </DialogActions>
    </Dialog>
  );
}

export default function TeamPanel({ farmId }) {
  const { can } = useAuth();
  const notify = useNotify();
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(null);
  const q = useQuery({ queryKey: ['farm-team', farmId], queryFn: () => farmsApi.team(farmId, { status: 'ACTIVE' }).then((r) => r.data), enabled: can('users.view') });
  const revoke = useMutation({
    mutationFn: (uid) => farmsApi.revoke(farmId, uid),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['farm-team', farmId] }); notify.success('Team member removed.'); setRemoving(null); },
    onError: (e) => { notify.error(e.message); setRemoving(null); },
  });
  const manage = can('farms.assign_users');
  const rows = q.data || [];
  const columns = [
    { key: 'full_name', label: 'Name', render: (r) => <strong>{r.full_name}</strong> },
    { key: 'username', label: 'Username' },
    { key: 'role', label: 'Role', render: (r) => humanize(r.role) },
    { key: 'account_status', label: 'Account', render: (r) => <StatusChip value={r.account_status} /> },
    { key: 'assigned_at', label: 'Added', render: (r) => fmtDateTime(r.assigned_at) },
    ...(manage ? [{ key: 'actions', label: '', align: 'right', render: (r) => (
      <Tooltip title="Remove from farm"><IconButton size="small" aria-label={`Remove ${r.full_name}`} onClick={() => setRemoving(r)}><PersonRemoveIcon fontSize="small" /></IconButton></Tooltip>) }] : []),
  ];
  if (!can('users.view')) return <ErrorState error={{ message: 'Only the farm owner can see the team.' }} />;
  return (
    <>
      {manage && <Stack direction="row" justifyContent="flex-end" sx={{ mb: 2 }}><Button variant="contained" startIcon={<PersonAddIcon />} onClick={() => setAdding(true)}>Add member</Button></Stack>}
      {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
      <DataTable columns={columns} rows={rows} loading={q.isLoading} rowKey="user_id" emptyTitle="No team members assigned yet" />
      <AssignDialog open={adding} farmId={farmId} assignedIds={rows.map((r) => r.user_id)} onClose={() => setAdding(false)} />
      <ConfirmDialog open={!!removing} danger title="Remove from farm?" confirmLabel="Remove" busy={revoke.isPending}
        message={`${removing?.full_name} will lose access to this farm immediately. Their past records are kept.`}
        onCancel={() => setRemoving(null)} onConfirm={() => revoke.mutate(removing.user_id)} />
    </>
  );
}
