import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, CardContent, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, ListItemText, Menu, MenuItem, Stack, TextField, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import { ConfirmDialog, ErrorState, PageHeader } from '../../components/common';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import UserFormDialog from './UserFormDialog';
import TempPasswordDialog from './TempPasswordDialog';
import { usersApi } from '../../api/users';
import { useAuth } from '../../auth/AuthContext';
import { useNotify } from '../../notify/NotifyContext';
import { useListParams } from '../../hooks/useListParams';
import { fmtDateTime, humanize } from '../../utils/format';

function UserDetail({ userId, onClose }) {
  const q = useQuery({ queryKey: ['users', 'detail', userId], queryFn: () => usersApi.get(userId).then((r) => r.data), enabled: !!userId });
  const u = q.data;
  return (
    <Dialog open={!!userId} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{u?.full_name || 'User'}</DialogTitle>
      <DialogContent dividers>
        {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
        {u && (
          <Stack spacing={1}>
            <Typography variant="body2">{u.email} · {u.phone_number || 'no phone'} · @{u.username}</Typography>
            <Typography variant="body2">{humanize(u.role)} · <StatusChip value={u.account_status} /></Typography>
            <Typography variant="body2" color="text.secondary">Last sign-in: {fmtDateTime(u.last_login)} · Created {fmtDateTime(u.created_at)}</Typography>
            <Typography variant="subtitle2" sx={{ pt: 1 }}>Farms</Typography>
            {(u.farms || []).length === 0 && <Typography variant="body2" color="text.secondary">Not assigned to any of your farms.</Typography>}
            {(u.farms || []).map((f) => <Typography key={f.farm_id} variant="body2">{f.farm_name} ({f.farm_code}) · <StatusChip value={f.status} /></Typography>)}
          </Stack>
        )}
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
    </Dialog>
  );
}

export default function Users() {
  const { can } = useAuth();
  const notify = useNotify();
  const qc = useQueryClient();
  const lp = useListParams({ sortBy: 'full_name' });
  const [form, setForm] = useState({ open: false, user: null });
  const [menu, setMenu] = useState({ anchor: null, user: null });
  const [confirm, setConfirm] = useState(null); // {type, user, value?}
  const [viewing, setViewing] = useState(null);
  const [temp, setTemp] = useState(null); // {name, password}
  const q = useQuery({ queryKey: ['users', 'list', lp.params], queryFn: () => usersApi.list(lp.params), placeholderData: (p) => p });

  const done = (msg) => { qc.invalidateQueries({ queryKey: ['users'] }); notify.success(msg); setConfirm(null); };
  const fail = (e) => { notify.error(e.message); setConfirm(null); };
  const status = useMutation({ mutationFn: ({ user, value }) => usersApi.setStatus(user.user_id, value), onSuccess: (_, v) => done(`${v.user.full_name} is now ${humanize(v.value).toLowerCase()}.`), onError: fail });
  const role = useMutation({ mutationFn: ({ user, value }) => usersApi.setRole(user.user_id, value), onSuccess: (_, v) => done(`${v.user.full_name} is now ${humanize(v.value)}.`), onError: fail });
  const reset = useMutation({
    mutationFn: ({ user }) => usersApi.resetPassword(user.user_id),
    onSuccess: ({ data }, v) => { done('Password reset.'); setTemp({ name: v.user.full_name, password: data.temporary_password }); }, onError: fail,
  });

  const open = (e, user) => { e.stopPropagation(); setMenu({ anchor: e.currentTarget, user }); };
  const closeMenu = () => setMenu({ anchor: null, user: null });
  const target = menu.user;

  const columns = [
    { key: 'full_name', label: 'Name', sortable: true, render: (r) => <strong>{r.full_name}</strong> },
    { key: 'username', label: 'Username', sortable: true },
    { key: 'email', label: 'Email' },
    { key: 'role', label: 'Role', render: (r) => humanize(r.role) },
    { key: 'farms_count', label: 'Farms', align: 'right' },
    { key: 'status', label: 'Status', sortable: true, render: (r) => <StatusChip value={r.account_status} /> },
    { key: 'last_login', label: 'Last sign-in', sortable: true, render: (r) => fmtDateTime(r.last_login) },
    { key: 'actions', label: '', align: 'right', render: (r) => <IconButton size="small" aria-label={`Actions for ${r.full_name}`} onClick={(e) => open(e, r)}><MoreVertIcon /></IconButton> },
  ];

  const busy = status.isPending || role.isPending || reset.isPending;
  const run = () => {
    if (!confirm) return;
    ({ status, role, reset }[confirm.type]).mutate({ user: confirm.user, value: confirm.value });
  };
  const text = confirm && {
    status: { title: `${humanize(confirm.value)} ${confirm.user.full_name}?`, message: confirm.value === 'ACTIVE' ? 'They will be able to sign in again.' : 'They will be signed out everywhere and cannot sign in until reactivated.', danger: confirm.value !== 'ACTIVE', label: humanize(confirm.value) },
    role: { title: 'Change role?', message: `${confirm.user.full_name} becomes ${humanize(confirm.value)} on all your farms. Their permissions change immediately.`, label: 'Change role' },
    reset: { title: 'Reset password?', message: `A new temporary password will be generated for ${confirm.user.full_name}. They are signed out everywhere and must change it at next sign-in.`, danger: true, label: 'Reset password' },
  }[confirm.type];

  return (
    <>
      <PageHeader title="Users" subtitle="Team members on your farms. Accounts are created by the owner; there is no public sign-up."
        actions={can('users.create') && <Button variant="contained" startIcon={<AddIcon />} onClick={() => setForm({ open: true, user: null })}>New user</Button>} />
      <Card><CardContent>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }}>
          <TextField label="Search users" value={lp.input} onChange={(e) => lp.setInput(e.target.value)} sx={{ minWidth: 240 }} />
          <TextField select label="Role" value={lp.filters.role || ''} onChange={(e) => lp.setFilter('role', e.target.value)} sx={{ minWidth: 150 }}>
            <MenuItem value="">All</MenuItem><MenuItem value="ADMIN">Admin</MenuItem><MenuItem value="AGRONOMIST">Agronomist</MenuItem>
          </TextField>
          <TextField select label="Status" value={lp.filters.status || ''} onChange={(e) => lp.setFilter('status', e.target.value)} sx={{ minWidth: 150 }}>
            <MenuItem value="">All</MenuItem><MenuItem value="ACTIVE">Active</MenuItem><MenuItem value="INACTIVE">Inactive</MenuItem><MenuItem value="SUSPENDED">Suspended</MenuItem>
          </TextField>
        </Stack>
        {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
        <DataTable columns={columns} rows={q.data?.data} loading={q.isLoading} meta={q.data?.meta} rowKey="user_id"
          page={lp.page} perPage={lp.perPage} onPage={lp.setPage} onPerPage={lp.setPerPage}
          sortBy={lp.sortBy} sortDir={lp.sortDir} onSort={lp.setSort} onRowClick={(r) => setViewing(r.user_id)} emptyTitle="No users yet" />
      </CardContent></Card>

      <Menu anchorEl={menu.anchor} open={!!menu.anchor} onClose={closeMenu}>
        {can('users.update') && <MenuItem onClick={() => { setForm({ open: true, user: target }); closeMenu(); }}>Edit details</MenuItem>}
        {can('users.assign_role') && target && <MenuItem onClick={() => { setConfirm({ type: 'role', user: target, value: target.role === 'ADMIN' ? 'AGRONOMIST' : 'ADMIN' }); closeMenu(); }}>
          <ListItemText primary={`Make ${target.role === 'ADMIN' ? 'Agronomist' : 'Admin'}`} /></MenuItem>}
        {can('users.change_status') && target && target.account_status !== 'ACTIVE' && <MenuItem onClick={() => { setConfirm({ type: 'status', user: target, value: 'ACTIVE' }); closeMenu(); }}>Activate</MenuItem>}
        {can('users.change_status') && target && target.account_status === 'ACTIVE' && <MenuItem onClick={() => { setConfirm({ type: 'status', user: target, value: 'SUSPENDED' }); closeMenu(); }}>Suspend</MenuItem>}
        {can('users.change_status') && target && target.account_status === 'ACTIVE' && <MenuItem onClick={() => { setConfirm({ type: 'status', user: target, value: 'INACTIVE' }); closeMenu(); }}>Deactivate</MenuItem>}
        {can('users.reset_password') && <MenuItem onClick={() => { setConfirm({ type: 'reset', user: target }); closeMenu(); }}>Reset password</MenuItem>}
      </Menu>
      <UserFormDialog open={form.open} user={form.user} onClose={() => setForm({ open: false, user: null })}
        onCreated={(u) => u.temporary_password && setTemp({ name: u.full_name, password: u.temporary_password })} />
      <UserDetail userId={viewing} onClose={() => setViewing(null)} />
      <ConfirmDialog open={!!confirm} title={text?.title} message={text?.message} danger={text?.danger} confirmLabel={text?.label} busy={busy} onCancel={() => setConfirm(null)} onConfirm={run} />
      <TempPasswordDialog open={!!temp} name={temp?.name} password={temp?.password} onClose={() => setTemp(null)} />
    </>
  );
}
