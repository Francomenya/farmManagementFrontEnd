import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, IconButton, Stack, Tooltip } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DataTable from '../../components/DataTable';
import { ErrorState } from '../../components/common';
import SeasonFormDialog from './SeasonFormDialog';
import { seasonsApi } from '../../api/farms';
import { useAuth } from '../../auth/AuthContext';
import { fmtDate, humanize, todayNairobi } from '../../utils/format';
import { Chip } from '@mui/material';

function Phase({ s }) {
  const t = todayNairobi();
  const start = String(s.start_date).slice(0, 10), end = String(s.end_date).slice(0, 10);
  if (t < start) return <Chip size="small" label="Upcoming" color="info" />;
  if (t > end) return <Chip size="small" label="Ended" variant="outlined" />;
  return <Chip size="small" label="In progress" color="success" />;
}

export default function SeasonsPanel({ farmId }) {
  const { can } = useAuth();
  const [form, setForm] = useState({ open: false, season: null });
  const q = useQuery({ queryKey: ['seasons', farmId || 'all'], queryFn: () => seasonsApi.list(farmId ? { farm_id: farmId } : {}).then((r) => r.data) });
  const manage = can('farms.update');
  const columns = [
    { key: 'season_name', label: 'Season', render: (r) => <strong>{r.season_name}</strong> },
    { key: 'season_type', label: 'Type', render: (r) => humanize(r.season_type) },
    { key: 'start_date', label: 'Starts', render: (r) => fmtDate(r.start_date) },
    { key: 'end_date', label: 'Ends', render: (r) => fmtDate(r.end_date) },
    { key: 'phase', label: 'Phase', render: (r) => <Phase s={r} /> },
    { key: 'cycles', label: 'Crop cycles', align: 'right' },
    ...(manage ? [{ key: 'actions', label: '', align: 'right', render: (r) => (
      <Stack direction="row" justifyContent="flex-end"><Tooltip title="Edit"><IconButton size="small" aria-label={`Edit ${r.season_name}`} onClick={() => setForm({ open: true, season: r })}><EditIcon fontSize="small" /></IconButton></Tooltip></Stack>) }] : []),
  ];
  return (
    <>
      {manage && <Stack direction="row" justifyContent="flex-end" sx={{ mb: 2 }}><Button variant="contained" startIcon={<AddIcon />} onClick={() => setForm({ open: true, season: null })}>New season</Button></Stack>}
      {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
      <DataTable columns={columns} rows={q.data} loading={q.isLoading} rowKey="season_id" emptyTitle="No seasons defined yet" />
      <SeasonFormDialog open={form.open} season={form.season} defaultFarmId={farmId} onClose={() => setForm({ open: false, season: null })} />
    </>
  );
}
