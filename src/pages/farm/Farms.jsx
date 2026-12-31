import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Button, Card, CardContent, MenuItem, Stack, TextField } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { PageHeader, ErrorState } from '../../components/common';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import FarmFormDialog from './FarmFormDialog';
import { farmsApi } from '../../api/farms';
import { useAuth } from '../../auth/AuthContext';
import { useListParams } from '../../hooks/useListParams';
import { fmtAcres, fmtNumber, humanize } from '../../utils/format';

export default function Farms() {
  const { can } = useAuth();
  const nav = useNavigate();
  const lp = useListParams({ sortBy: 'farm_name' });
  const [creating, setCreating] = useState(false);
  const q = useQuery({ queryKey: ['farms', 'list', lp.params], queryFn: () => farmsApi.list(lp.params), placeholderData: (p) => p });

  const columns = [
    { key: 'farm_name', label: 'Farm', sortable: true, render: (r) => <strong>{r.farm_name}</strong> },
    { key: 'farm_code', label: 'Code' },
    { key: 'county', label: 'County', sortable: true },
    { key: 'total_acreage', label: 'Acreage', sortable: true, align: 'right', render: (r) => fmtAcres(r.total_acreage) },
    { key: 'blocks_count', label: 'Blocks', align: 'right', render: (r) => fmtNumber(r.blocks_count) },
    { key: 'active_cycles', label: 'Active cycles', align: 'right', render: (r) => fmtNumber(r.active_cycles) },
    { key: 'my_role', label: 'Your role', render: (r) => humanize(r.my_role) },
    { key: 'status', label: 'Status', render: (r) => <StatusChip value={r.status} /> },
  ];

  return (
    <>
      <PageHeader title="Farms" subtitle="Farms you own or are assigned to"
        actions={can('farms.create') && <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreating(true)}>New farm</Button>} />
      <Card><CardContent>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }}>
          <TextField label="Search farms" value={lp.input} onChange={(e) => lp.setInput(e.target.value)} sx={{ minWidth: 240 }} />
          <TextField select label="Status" value={lp.filters.status || ''} onChange={(e) => lp.setFilter('status', e.target.value)} sx={{ minWidth: 150 }}>
            <MenuItem value="">All</MenuItem><MenuItem value="ACTIVE">Active</MenuItem><MenuItem value="INACTIVE">Inactive</MenuItem><MenuItem value="ARCHIVED">Archived</MenuItem>
          </TextField>
        </Stack>
        {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
        <DataTable columns={columns} rows={q.data?.data} loading={q.isLoading} meta={q.data?.meta} rowKey="farm_id"
          page={lp.page} perPage={lp.perPage} onPage={lp.setPage} onPerPage={lp.setPerPage}
          sortBy={lp.sortBy} sortDir={lp.sortDir} onSort={lp.setSort} onRowClick={(r) => nav(`/farms/${r.farm_id}`)} emptyTitle="No farms yet" />
      </CardContent></Card>
      <FarmFormDialog open={creating} onClose={() => setCreating(false)} onSaved={(f) => f?.farm_id && nav(`/farms/${f.farm_id}`)} />
    </>
  );
}
