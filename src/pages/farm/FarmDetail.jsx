import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, CardContent, Grid, Tab, Tabs, Typography } from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import { ErrorState, KpiCard, PageHeader } from '../../components/common';
import StatusChip from '../../components/StatusChip';
import FarmFormDialog from './FarmFormDialog';
import BlocksPanel from './BlocksPanel';
import SeasonsPanel from './SeasonsPanel';
import TeamPanel from './TeamPanel';
import { farmsApi } from '../../api/farms';
import { useAuth } from '../../auth/AuthContext';
import { fmtAcres, fmtNumber, humanize } from '../../utils/format';

const Detail = ({ label, value }) => (
  <Grid item xs={6} md={3}><Typography variant="caption" color="text.secondary">{label}</Typography><Typography variant="body2">{value || '—'}</Typography></Grid>
);

export default function FarmDetail() {
  const { id } = useParams();
  const { can } = useAuth();
  const [tab, setTab] = useState('blocks');
  const [editing, setEditing] = useState(false);
  const q = useQuery({ queryKey: ['farms', 'detail', id], queryFn: () => farmsApi.get(id).then((r) => r.data) });
  const f = q.data;
  const s = f?.summary || {};

  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} />;
  return (
    <>
      <PageHeader title={f?.farm_name || 'Farm'} crumbs={[{ label: 'Farms', to: '/farms' }, { label: f?.farm_name || '…' }]}
        subtitle={f ? `${f.farm_code} · your role: ${humanize(f.my_role)}` : undefined}
        actions={can('farms.update') && f && <Button variant="outlined" startIcon={<EditIcon />} onClick={() => setEditing(true)}>Edit farm</Button>} />
      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid item xs={6} md={3}><KpiCard label="Total acreage" loading={q.isLoading} value={fmtAcres(f?.total_acreage)} hint={`${fmtAcres(s.blocks_acreage)} in blocks`} /></Grid>
        <Grid item xs={6} md={3}><KpiCard label="Blocks" loading={q.isLoading} value={fmtNumber(s.blocks_count)} /></Grid>
        <Grid item xs={6} md={3}><KpiCard label="Active cycles" loading={q.isLoading} value={fmtNumber(s.active_cycles)} /></Grid>
        <Grid item xs={6} md={3}><KpiCard label="Team members" loading={q.isLoading} value={fmtNumber(s.users_count)} /></Grid>
      </Grid>
      {f && (
        <Card sx={{ mb: 2 }}><CardContent>
          <Grid container spacing={2}>
            <Detail label="County" value={f.county} /><Detail label="Sub-county" value={f.sub_county} /><Detail label="Ward" value={f.ward} />
            <Grid item xs={6} md={3}><Typography variant="caption" color="text.secondary">Status</Typography><div><StatusChip value={f.status} /></div></Grid>
            <Detail label="Location" value={f.physical_location} />
            <Detail label="GPS" value={f.latitude != null ? `${f.latitude}, ${f.longitude}` : null} />
            <Detail label="Altitude" value={f.altitude_m != null ? `${f.altitude_m} m` : null} />
            <Detail label="Currency / timezone" value={`${f.currency || 'KES'} · ${f.timezone || 'Africa/Nairobi'}`} />
            {f.description && <Grid item xs={12}><Typography variant="body2" color="text.secondary">{f.description}</Typography></Grid>}
          </Grid>
        </CardContent></Card>
      )}
      <Card><CardContent>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
          <Tab value="blocks" label="Blocks" /><Tab value="seasons" label="Seasons" />{can('users.view') && <Tab value="team" label="Team" />}
        </Tabs>
        {tab === 'blocks' && <BlocksPanel farmId={id} />}
        {tab === 'seasons' && <SeasonsPanel farmId={id} />}
        {tab === 'team' && <TeamPanel farmId={id} />}
      </CardContent></Card>
      <FarmFormDialog open={editing} farm={f} onClose={() => setEditing(false)} />
    </>
  );
}
