import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, Stack, TextField, Tooltip, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import { ConfirmDialog, ErrorState } from '../../components/common';
import BlockFormDialog, { IRRIGATION } from './BlockFormDialog';
import { blocksApi } from '../../api/farms';
import { useAuth } from '../../auth/AuthContext';
import { useNotify } from '../../notify/NotifyContext';
import { useListParams } from '../../hooks/useListParams';
import { fmtAcres, fmtDate, humanize } from '../../utils/format';

function BlockDetail({ blockId, onClose }) {
  const q = useQuery({ queryKey: ['blocks', 'detail', blockId], queryFn: () => blocksApi.get(blockId).then((r) => r.data), enabled: !!blockId });
  const b = q.data;
  return (
    <Dialog open={!!blockId} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>{b ? `${b.block_name}${b.block_code ? ` (${b.block_code})` : ''}` : 'Block'}</DialogTitle>
      <DialogContent dividers>
        {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
        {b && (
          <>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {fmtAcres(b.acreage)} · {b.soil_type || 'soil not recorded'} · {humanize(b.irrigation_type)} · <StatusChip value={b.status} />
            </Typography>
            <Typography variant="subtitle2" gutterBottom>Crop cycle history</Typography>
            <DataTable rowKey="cycle_id" rows={b.cycles} emptyTitle="No crop cycles on this block yet" columns={[
              { key: 'cycle_name', label: 'Cycle' }, { key: 'crop_name', label: 'Crop' },
              { key: 'planting_date', label: 'Planted', render: (r) => fmtDate(r.planting_date) },
              { key: 'expected_harvest_date', label: 'Expected harvest', render: (r) => fmtDate(r.expected_harvest_date) },
              { key: 'cycle_status', label: 'Status', render: (r) => <StatusChip value={r.cycle_status} /> },
            ]} />
          </>
        )}
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
    </Dialog>
  );
}

// Used on the Blocks page (all farms in scope) and inside a farm's detail page (farmId given).
export default function BlocksPanel({ farmId }) {
  const { can } = useAuth();
  const notify = useNotify();
  const qc = useQueryClient();
  const lp = useListParams({ sortBy: 'block_name' });
  const [form, setForm] = useState({ open: false, block: null });
  const [viewing, setViewing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const params = { ...lp.params, ...(farmId ? { farm_id: farmId } : {}) };
  const q = useQuery({ queryKey: ['blocks', 'list', params], queryFn: () => blocksApi.list(params), placeholderData: (p) => p });
  const del = useMutation({
    mutationFn: (id) => blocksApi.remove(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['blocks'] }); qc.invalidateQueries({ queryKey: ['farms'] }); notify.success('Block removed.'); setDeleting(null); },
    onError: (e) => { notify.error(e.message); setDeleting(null); },
  });
  const manage = can('blocks.manage');

  const columns = [
    { key: 'block_name', label: 'Block', sortable: true, render: (r) => <strong>{r.block_name}</strong> },
    { key: 'block_code', label: 'Code', sortable: true },
    ...(farmId ? [] : [{ key: 'farm_name', label: 'Farm', sortable: true }]),
    { key: 'acreage', label: 'Acreage', sortable: true, align: 'right', render: (r) => fmtAcres(r.acreage) },
    { key: 'irrigation_type', label: 'Irrigation', render: (r) => humanize(r.irrigation_type) },
    { key: 'current_crops', label: 'Growing now', render: (r) => r.current_crops || '—' },
    { key: 'status', label: 'Status', render: (r) => <StatusChip value={r.status} /> },
    ...(manage ? [{ key: 'actions', label: '', align: 'right', render: (r) => (
      <Stack direction="row" justifyContent="flex-end" onClick={(e) => e.stopPropagation()}>
        <Tooltip title="Edit"><IconButton size="small" aria-label={`Edit ${r.block_name}`} onClick={() => setForm({ open: true, block: r })}><EditIcon fontSize="small" /></IconButton></Tooltip>
        <Tooltip title="Remove"><IconButton size="small" aria-label={`Remove ${r.block_name}`} onClick={() => setDeleting(r)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
      </Stack>) }] : []),
  ];

  return (
    <>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }} alignItems={{ sm: 'center' }}>
        <TextField label="Search blocks" value={lp.input} onChange={(e) => lp.setInput(e.target.value)} sx={{ minWidth: 220 }} />
        <TextField select label="Status" value={lp.filters.status || ''} onChange={(e) => lp.setFilter('status', e.target.value)} sx={{ minWidth: 130 }}>
          <MenuItem value="">All</MenuItem><MenuItem value="ACTIVE">Active</MenuItem><MenuItem value="FALLOW">Fallow</MenuItem><MenuItem value="INACTIVE">Inactive</MenuItem>
        </TextField>
        <TextField select label="Irrigation" value={lp.filters.irrigation_type || ''} onChange={(e) => lp.setFilter('irrigation_type', e.target.value)} sx={{ minWidth: 150 }}>
          <MenuItem value="">All</MenuItem>{IRRIGATION.map((i) => <MenuItem key={i} value={i}>{humanize(i)}</MenuItem>)}
        </TextField>
        <span style={{ flex: 1 }} />
        {manage && <Button variant="contained" startIcon={<AddIcon />} onClick={() => setForm({ open: true, block: null })}>New block</Button>}
      </Stack>
      {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
      <DataTable columns={columns} rows={q.data?.data} loading={q.isLoading} meta={q.data?.meta} rowKey="block_id"
        page={lp.page} perPage={lp.perPage} onPage={lp.setPage} onPerPage={lp.setPerPage}
        sortBy={lp.sortBy} sortDir={lp.sortDir} onSort={lp.setSort} onRowClick={(r) => setViewing(r.block_id)} emptyTitle="No blocks yet" />
      <BlockFormDialog open={form.open} block={form.block} defaultFarmId={farmId} onClose={() => setForm({ open: false, block: null })} />
      <BlockDetail blockId={viewing} onClose={() => setViewing(null)} />
      <ConfirmDialog open={!!deleting} danger title="Remove block?" confirmLabel="Remove" busy={del.isPending}
        message={`"${deleting?.block_name}" will be hidden from lists. Its history is kept. Blocks with planned or active crop cycles cannot be removed.`}
        onCancel={() => setDeleting(null)} onConfirm={() => del.mutate(deleting.block_id)} />
    </>
  );
}
