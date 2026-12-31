import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Button, Card, CardContent, MenuItem, Stack, TextField } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { ErrorState, PageHeader } from '../../components/common';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import { CropFormDialog } from './CropDialogs';
import { cropsApi } from '../../api/production';
import { useAuth } from '../../auth/AuthContext';
import { useListParams } from '../../hooks/useListParams';
import { CATEGORIES } from '../../utils/schemas3';
import { humanize } from '../../utils/format';

export default function Crops() {
  const { can } = useAuth();
  const nav = useNavigate();
  const lp = useListParams({ sortBy: 'crop_name', perPage: 50 });
  const [adding, setAdding] = useState(false);
  const q = useQuery({ queryKey: ['crops', 'list', lp.params], queryFn: () => cropsApi.list(lp.params), placeholderData: (p) => p });
  const columns = [
    { key: 'crop_name', label: 'Crop', sortable: true, render: (r) => <strong>{r.crop_name}</strong> },
    { key: 'scientific_name', label: 'Scientific name', render: (r) => <em>{r.scientific_name || '—'}</em> },
    { key: 'crop_category', label: 'Category', sortable: true, render: (r) => humanize(r.crop_category) },
    { key: 'varieties_count', label: 'Varieties', align: 'right' },
    { key: 'stages_count', label: 'Growth stages', align: 'right' },
    { key: 'status', label: 'Status', render: (r) => <StatusChip value={r.status} /> },
  ];
  return (
    <>
      <PageHeader title="Crops" subtitle="Crop catalogue with varieties and growth stages"
        actions={can('crops.manage') && <Button variant="contained" startIcon={<AddIcon />} onClick={() => setAdding(true)}>Add crop</Button>} />
      <Card><CardContent>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }}>
          <TextField label="Search crops" value={lp.input} onChange={(e) => lp.setInput(e.target.value)} sx={{ minWidth: 240 }} />
          <TextField select label="Category" value={lp.filters.category || ''} onChange={(e) => lp.setFilter('category', e.target.value)} sx={{ minWidth: 170 }}>
            <MenuItem value="">All</MenuItem>{CATEGORIES.map((c) => <MenuItem key={c} value={c}>{humanize(c)}</MenuItem>)}
          </TextField>
        </Stack>
        {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
        <DataTable columns={columns} rows={q.data?.data} loading={q.isLoading} meta={q.data?.meta} rowKey="crop_id" page={lp.page} perPage={lp.perPage} onPage={lp.setPage} onPerPage={lp.setPerPage}
          sortBy={lp.sortBy} sortDir={lp.sortDir} onSort={lp.setSort} onRowClick={(r) => nav(`/crops/${r.crop_id}`)} emptyTitle="No crops found" />
      </CardContent></Card>
      <CropFormDialog open={adding} onClose={() => setAdding(false)} />
    </>
  );
}
