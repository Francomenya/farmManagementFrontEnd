import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Button, Card, CardContent, MenuItem, Stack, TextField } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { ErrorState, PageHeader } from '../../components/common';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import CycleFormDialog from './CycleFormDialog';
import { cropsApi, cyclesApi } from '../../api/production';
import { useAuth } from '../../auth/AuthContext';
import { useFarm } from '../../farm/FarmContext';
import { useListParams } from '../../hooks/useListParams';
import { fmtAcres, fmtDate, fmtKg } from '../../utils/format';

const STATUSES = ['PLANNED', 'ACTIVE', 'HARVESTING', 'COMPLETED', 'CANCELLED'];

export default function Cycles() {
  const { can } = useAuth();
  const { farmParams, farmId } = useFarm();
  const nav = useNavigate();
  const lp = useListParams({ sortBy: 'planting_date', sortDir: 'desc' });
  const [adding, setAdding] = useState(false);
  const params = { ...lp.params, ...farmParams };
  const q = useQuery({ queryKey: ['cycles', 'list', params], queryFn: () => cyclesApi.list(params), placeholderData: (p) => p });
  const crops = useQuery({ queryKey: ['crops', 'options'], queryFn: () => cropsApi.list({ per_page: 100, status: 'ACTIVE', sort_by: 'crop_name' }).then((r) => r.data) });

  const columns = [
    { key: 'cycle_name', label: 'Cycle', render: (r) => <strong>{r.cycle_name}</strong> },
    { key: 'crop_name', label: 'Crop', sortable: true },
    { key: 'block_name', label: 'Block', sortable: true, render: (r) => (farmId ? r.block_name : `${r.block_name} · ${r.farm_name}`) },
    { key: 'planting_date', label: 'Planted', sortable: true, render: (r) => fmtDate(r.planting_date) },
    { key: 'expected_harvest_date', label: 'Expected harvest', sortable: true, render: (r) => fmtDate(r.expected_harvest_date) },
    { key: 'planted_area', label: 'Area', align: 'right', render: (r) => fmtAcres(r.planted_area) },
    { key: 'current_stage', label: 'Stage', render: (r) => r.current_stage || '—' },
    { key: 'harvested_kg', label: 'Harvested', align: 'right', render: (r) => fmtKg(r.harvested_kg) },
    { key: 'status', label: 'Status', sortable: true, render: (r) => <StatusChip value={r.cycle_status} /> },
  ];
  return (
    <>
      <PageHeader title="Crop cycles" subtitle="One crop on one block for one season"
        actions={can('cycles.create') && <Button variant="contained" startIcon={<AddIcon />} onClick={() => setAdding(true)}>New cycle</Button>} />
      <Card><CardContent>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }}>
          <TextField label="Search cycles" value={lp.input} onChange={(e) => lp.setInput(e.target.value)} sx={{ minWidth: 220 }} />
          <TextField select label="Status" value={lp.filters.status || ''} onChange={(e) => lp.setFilter('status', e.target.value)} sx={{ minWidth: 150 }}>
            <MenuItem value="">All</MenuItem>{STATUSES.map((s) => <MenuItem key={s} value={s}>{s[0] + s.slice(1).toLowerCase()}</MenuItem>)}
          </TextField>
          <TextField select label="Crop" value={lp.filters.crop_id || ''} onChange={(e) => lp.setFilter('crop_id', e.target.value)} sx={{ minWidth: 150 }}>
            <MenuItem value="">All</MenuItem>{(crops.data || []).map((c) => <MenuItem key={c.crop_id} value={c.crop_id}>{c.crop_name}</MenuItem>)}
          </TextField>
        </Stack>
        {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
        <DataTable columns={columns} rows={q.data?.data} loading={q.isLoading} meta={q.data?.meta} rowKey="cycle_id" page={lp.page} perPage={lp.perPage} onPage={lp.setPage} onPerPage={lp.setPerPage}
          sortBy={lp.sortBy} sortDir={lp.sortDir} onSort={lp.setSort} onRowClick={(r) => nav(`/cycles/${r.cycle_id}`)} emptyTitle="No crop cycles yet" />
      </CardContent></Card>
      <CycleFormDialog open={adding} onClose={() => setAdding(false)} />
    </>
  );
}
