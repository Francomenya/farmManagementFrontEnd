import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, CardContent, Grid, Stack, Typography } from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import AddIcon from '@mui/icons-material/Add';
import { ErrorState, PageHeader } from '../../components/common';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import { CropFormDialog, StageDialog, VarietyDialog } from './CropDialogs';
import { cropsApi } from '../../api/production';
import { useAuth } from '../../auth/AuthContext';
import { humanize } from '../../utils/format';

export default function CropDetail() {
  const { id } = useParams();
  const { can } = useAuth();
  const [dlg, setDlg] = useState(null); // 'edit' | 'variety' | 'stage'
  const q = useQuery({ queryKey: ['crops', 'detail', id], queryFn: () => cropsApi.get(id).then((r) => r.data) });
  const c = q.data;
  const manage = can('crops.manage');
  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} />;
  const stages = c?.growth_stages || [];
  return (
    <>
      <PageHeader title={c?.crop_name || 'Crop'} crumbs={[{ label: 'Crops', to: '/crops' }, { label: c?.crop_name || '…' }]}
        subtitle={c ? `${c.scientific_name || ''} ${c.crop_category ? '· ' + humanize(c.crop_category) : ''}`.trim() : undefined}
        actions={manage && c && <Button variant="outlined" startIcon={<EditIcon />} onClick={() => setDlg('edit')}>Edit</Button>} />
      {c?.description && <Card sx={{ mb: 2 }}><CardContent><Typography variant="body2">{c.description}</Typography></CardContent></Card>}
      <Grid container spacing={2}>
        <Grid item xs={12} md={5}>
          <Card><CardContent>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
              <Typography variant="subtitle1" fontWeight={600}>Varieties</Typography>
              {manage && <Button size="small" startIcon={<AddIcon />} onClick={() => setDlg('variety')}>Add</Button>}
            </Stack>
            <DataTable rowKey="variety_id" rows={c?.varieties} loading={q.isLoading} emptyTitle="No varieties recorded" columns={[
              { key: 'variety_name', label: 'Variety' },
              { key: 'maturity_period_days', label: 'Days to maturity', align: 'right' },
              { key: 'status', label: 'Status', render: (r) => <StatusChip value={r.status} /> }]} />
          </CardContent></Card>
        </Grid>
        <Grid item xs={12} md={7}>
          <Card><CardContent>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
              <Typography variant="subtitle1" fontWeight={600}>Growth stages</Typography>
              {manage && <Button size="small" startIcon={<AddIcon />} onClick={() => setDlg('stage')}>Add</Button>}
            </Stack>
            <DataTable rowKey="stage_id" rows={stages} loading={q.isLoading} emptyTitle="No growth stages defined" columns={[
              { key: 'stage_order', label: '#', align: 'right' }, { key: 'stage_name', label: 'Stage' },
              { key: 'days', label: 'Typical days after planting', render: (r) => (r.minimum_days != null ? `${r.minimum_days} – ${r.maximum_days ?? '?'}` : '—') }]} />
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>Typical day ranges are guidance and are configurable. Check them against your local extension advice.</Typography>
          </CardContent></Card>
        </Grid>
      </Grid>
      <CropFormDialog open={dlg === 'edit'} crop={c} onClose={() => setDlg(null)} />
      <VarietyDialog open={dlg === 'variety'} cropId={id} onClose={() => setDlg(null)} />
      <StageDialog open={dlg === 'stage'} cropId={id} nextOrder={stages.length ? Math.max(...stages.map((s) => s.stage_order)) + 1 : 1} onClose={() => setDlg(null)} />
    </>
  );
}
