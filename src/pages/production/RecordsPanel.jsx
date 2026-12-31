import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, Chip, MenuItem, Stack, TextField } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import { ErrorState } from '../../components/common';
import RecordFormDialog from './RecordFormDialog';
import RecordDetailDialog from './RecordDetailDialog';
import { productionApi } from '../../api/production';
import { useAuth } from '../../auth/AuthContext';
import { useFarm } from '../../farm/FarmContext';
import { useListParams } from '../../hooks/useListParams';
import { fmtDate, fmtMoney } from '../../utils/format';

const STATUSES = ['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED'];

// cycleId: restrict to one cycle. Approvers start on the "awaiting approval" inbox.
export default function RecordsPanel({ cycleId, canCreate = true }) {
  const { can } = useAuth();
  const { farmParams } = useFarm();
  const approver = can('production.approve');
  const lp = useListParams({ sortBy: 'activity_date', sortDir: 'desc' });
  const [status, setStatus] = useState(approver && !cycleId ? 'SUBMITTED' : '');
  const [adding, setAdding] = useState(false);
  const [viewing, setViewing] = useState(null);
  const params = { ...lp.params, ...(cycleId ? { cycle_id: cycleId } : farmParams), ...(status ? { status } : {}) };
  const q = useQuery({ queryKey: ['production', 'list', params], queryFn: () => productionApi.list(params), placeholderData: (p) => p });
  const summary = q.data?.meta?.summary;

  const columns = [
    { key: 'activity_date', label: 'Date', sortable: true, render: (r) => fmtDate(r.activity_date) },
    { key: 'activity_type', label: 'Activity', sortable: true, render: (r) => <strong>{r.activity_name}</strong> },
    ...(cycleId ? [] : [{ key: 'cycle_name', label: 'Cycle', render: (r) => `${r.crop_name} · ${r.block_name}` }]),
    { key: 'recorded_by_name', label: 'Recorded by' },
    { key: 'cost', label: 'Cost', align: 'right', render: (r) => fmtMoney((Number(r.activity_cost_total) || 0) + (Number(r.inputs_cost) || 0)) },
    { key: 'status', label: 'Status', sortable: true, render: (r) => <StatusChip value={r.approval_status} /> },
  ];
  return (
    <>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }} alignItems={{ sm: 'center' }}>
        <TextField label="Search" value={lp.input} onChange={(e) => lp.setInput(e.target.value)} sx={{ minWidth: 200 }} />
        <TextField select label="Status" value={status} onChange={(e) => { setStatus(e.target.value); lp.setPage(1); }} sx={{ minWidth: 160 }}>
          <MenuItem value="">All</MenuItem>{STATUSES.map((s) => <MenuItem key={s} value={s}>{s[0] + s.slice(1).toLowerCase()}</MenuItem>)}
        </TextField>
        {summary && <Chip color={summary.awaiting_approval ? 'warning' : 'default'} variant="outlined" label={`${summary.awaiting_approval} awaiting approval`} onClick={() => setStatus('SUBMITTED')} />}
        <span style={{ flex: 1 }} />
        {can('production.create') && canCreate && <Button variant="contained" startIcon={<AddIcon />} onClick={() => setAdding(true)}>New record</Button>}
      </Stack>
      {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
      <DataTable columns={columns} rows={q.data?.data} loading={q.isLoading} meta={q.data?.meta} rowKey="record_id" page={lp.page} perPage={lp.perPage} onPage={lp.setPage} onPerPage={lp.setPerPage}
        sortBy={lp.sortBy} sortDir={lp.sortDir} onSort={lp.setSort} onRowClick={(r) => setViewing(r.record_id)} emptyTitle={status === 'SUBMITTED' ? 'Nothing is waiting for approval' : 'No production records'} />
      <RecordFormDialog open={adding} defaultCycleId={cycleId} onClose={() => setAdding(false)} />
      <RecordDetailDialog recordId={viewing} onClose={() => setViewing(null)} />
    </>
  );
}
