import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Button, Card, Chip, List, ListItemButton, ListItemText, Pagination, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import CircleIcon from '@mui/icons-material/Circle';
import { PageHeader, EmptyState, ErrorState } from '../components/common';
import { notificationsApi } from '../api/notifications';
import { fmtDateTime, humanize } from '../utils/format';
import { useNotify } from '../notify/NotifyContext';

const PRIORITY_COLOR = { URGENT: 'error', HIGH: 'warning', NORMAL: 'default', LOW: 'default' };

export default function Notifications() {
  const qc = useQueryClient();
  const notify = useNotify();
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const params = { page, per_page: 20, ...(filter === 'unread' ? { is_read: 'false' } : {}) };
  const q = useQuery({ queryKey: ['notifications', 'list', params], queryFn: () => notificationsApi.list(params), placeholderData: (p) => p });
  const refresh = () => qc.invalidateQueries({ queryKey: ['notifications'] });
  const mark = useMutation({ mutationFn: notificationsApi.markRead, onSuccess: refresh, onError: (e) => notify.error(e.message) });
  const markAll = useMutation({ mutationFn: notificationsApi.markAllRead, onSuccess: () => { refresh(); notify.success('All notifications marked as read.'); }, onError: (e) => notify.error(e.message) });

  const rows = q.data?.data || [];
  const totalPages = q.data?.meta?.total_pages || 1;

  return (
    <>
      <PageHeader title="Notifications" subtitle={q.data?.meta?.unread != null ? `${q.data.meta.unread} unread` : undefined}
        actions={<Button variant="outlined" onClick={() => markAll.mutate()} disabled={markAll.isPending}>Mark all as read</Button>} />
      <ToggleButtonGroup exclusive size="small" value={filter} onChange={(_, v) => { if (v) { setFilter(v); setPage(1); } }} sx={{ mb: 2 }}>
        <ToggleButton value="all">All</ToggleButton>
        <ToggleButton value="unread">Unread</ToggleButton>
      </ToggleButtonGroup>
      {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
      <Card>
        {!q.isLoading && !q.isError && rows.length === 0 && <EmptyState title="You are all caught up" message="New alerts will appear here." />}
        <List disablePadding>
          {rows.map((n) => (
            <ListItemButton key={n.notification_id} divider onClick={() => !n.is_read && mark.mutate(n.notification_id)} sx={{ alignItems: 'flex-start', bgcolor: n.is_read ? undefined : 'action.hover' }}>
              <Box sx={{ pt: 1, pr: 1.5, visibility: n.is_read ? 'hidden' : 'visible' }} aria-label={n.is_read ? undefined : 'Unread'}><CircleIcon color="primary" sx={{ fontSize: 10 }} /></Box>
              <ListItemText
                primary={<Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap"><Typography fontWeight={n.is_read ? 400 : 700}>{n.title}</Typography>
                  {n.priority && n.priority !== 'NORMAL' && <Chip size="small" label={humanize(n.priority)} color={PRIORITY_COLOR[n.priority] || 'default'} />}</Stack>}
                secondary={<><Typography component="span" variant="body2" display="block">{n.message}</Typography>
                  <Typography component="span" variant="caption" color="text.secondary">{humanize(n.notification_type)} · {fmtDateTime(n.created_at)}</Typography></>} />
            </ListItemButton>
          ))}
        </List>
      </Card>
      {totalPages > 1 && <Stack alignItems="center" sx={{ mt: 2 }}><Pagination count={totalPages} page={page} onChange={(_, p) => setPage(p)} color="primary" /></Stack>}
    </>
  );
}
