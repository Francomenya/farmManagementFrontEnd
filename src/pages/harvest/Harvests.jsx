import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, CardContent, Chip, Stack, TextField } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { ErrorState, PageHeader } from '../../components/common';
import DataTable from '../../components/DataTable';
import HarvestFormDialog from './HarvestFormDialog';
import HarvestDetailDialog from './HarvestDetailDialog';
import { harvestApi } from '../../api/stock';
import { useAuth } from '../../auth/AuthContext';
import { useFarm } from '../../farm/FarmContext';
import { useListParams } from '../../hooks/useListParams';
import { fmtDate, fmtKg, fmtNumber } from '../../utils/format';

export default function Harvests() {
  const { can } = useAuth();
  const { farmParams, farmId, selectedFarm } = useFarm();
  const lp = useListParams({ sortBy: 'harvest_date', sortDir: 'desc' });
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [adding, setAdding] = useState(false);
  const [viewing, setViewing] = useState(null);
  const params = { ...lp.params, ...farmParams, date_from: from || undefined, date_to: to || undefined };
  const q = useQuery({ queryKey: ['harvests', 'list', params], queryFn: () => harvestApi.list(params), placeholderData: (p) => p });
  const sum = q.data?.meta?.summary;
  const showSales = can('sales.view');

  const columns = [
    { key: 'harvest_date', label: 'Date', sortable: true, render: (r) => fmtDate(r.harvest_date) },
    { key: 'crop_name', label: 'Crop', sortable: true, render: (r) => <strong>{r.crop_name}</strong> },
    { key: 'block_name', label: 'Block' },
    { key: 'quantity_harvested', label: 'Harvested', align: 'right', render: (r) => `${fmtNumber(r.quantity_harvested, 2)} ${r.unit}` },
    { key: 'quantity_kg', label: 'Weight', sortable: true, align: 'right', render: (r) => fmtKg(r.quantity_kg) },
    { key: 'saleable_quantity', label: 'Saleable', align: 'right', render: (r) => fmtNumber(r.saleable_quantity, 2) },
    ...(showSales ? [{ key: 'quantity_available', label: 'Unsold', align: 'right', render: (r) => fmtNumber(r.quantity_available, 2) }] : []),
    { key: 'recorded_by_name', label: 'Recorded by' },
  ];
  return (
    <>
      <PageHeader title="Harvests & sales" subtitle={selectedFarm ? selectedFarm.farm_name : 'All your farms'}
        actions={can('harvest.create') && <Button variant="contained" startIcon={<AddIcon />} onClick={() => setAdding(true)}>Record harvest</Button>} />
      <Card><CardContent>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }} alignItems={{ sm: 'center' }}>
          <TextField label="From" type="date" InputLabelProps={{ shrink: true }} value={from} onChange={(e) => { setFrom(e.target.value); lp.setPage(1); }} />
          <TextField label="To" type="date" InputLabelProps={{ shrink: true }} value={to} onChange={(e) => { setTo(e.target.value); lp.setPage(1); }} />
          {sum && <Chip variant="outlined" label={`${fmtNumber(sum.sessions)} sessions · ${fmtKg(sum.total_kg)}`} />}
        </Stack>
        {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
        <DataTable columns={columns} rows={q.data?.data} loading={q.isLoading} meta={q.data?.meta} rowKey="harvest_id" page={lp.page} perPage={lp.perPage} onPage={lp.setPage} onPerPage={lp.setPerPage}
          sortBy={lp.sortBy} sortDir={lp.sortDir} onSort={lp.setSort} onRowClick={(r) => setViewing(r.harvest_id)} emptyTitle="No harvests recorded" />
      </CardContent></Card>
      <HarvestFormDialog open={adding} onClose={() => setAdding(false)} key={farmId} />
      <HarvestDetailDialog harvestId={viewing} onClose={() => setViewing(null)} />
    </>
  );
}
