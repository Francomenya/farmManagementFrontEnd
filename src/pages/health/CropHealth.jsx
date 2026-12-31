import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { ErrorState, PageHeader } from '../../components/common';
import DataTable from '../../components/DataTable';
import { ScoutFormDialog, ScoutingDetailDialog, TreatmentFormDialog } from './HealthDialogs';
import { healthApi } from '../../api/health';
import { useAuth } from '../../auth/AuthContext';
import { useFarm } from '../../farm/FarmContext';
import { useNotify } from '../../notify/NotifyContext';
import { useListParams } from '../../hooks/useListParams';
import { FINDING_TYPES } from '../../utils/schemas5';
import { fmtDate, humanize } from '../../utils/format';

const SEV_COLOR = { LOW: 'default', MODERATE: 'warning', HIGH: 'error', SEVERE: 'error' };
const STATUS_COLOR = { CONFIRMED: 'error', SUSPECTED: 'warning', RULED_OUT: 'default', NONE_OBSERVED: 'success' };

function ScoutingTab() {
  const { can } = useAuth();
  const { farmParams } = useFarm();
  const qc = useQueryClient();
  const notify = useNotify();
  const lp = useListParams({ sortBy: 'scouting_date', sortDir: 'desc' });
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [adding, setAdding] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [treating, setTreating] = useState(null);
  const params = { ...lp.params, ...farmParams, q: undefined, status: status || undefined, finding_type: type || undefined };
  const q = useQuery({ queryKey: ['scouting', params], queryFn: () => healthApi.scouting(params), placeholderData: (p) => p });
  const set = useMutation({
    mutationFn: ({ id, finding_status }) => healthApi.updateScouting(id, { finding_status }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ['scouting'] }); notify.success('Scouting record updated.'); setViewing(r.data); },
    onError: (e) => notify.error(e.message),
  });
  return (
    <>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }}>
        <TextField select label="Status" value={status} onChange={(e) => { setStatus(e.target.value); lp.setPage(1); }} sx={{ minWidth: 160 }}>
          <MenuItem value="">All</MenuItem>{['SUSPECTED', 'CONFIRMED', 'RULED_OUT', 'NONE_OBSERVED'].map((s) => <MenuItem key={s} value={s}>{humanize(s)}</MenuItem>)}</TextField>
        <TextField select label="Finding" value={type} onChange={(e) => { setType(e.target.value); lp.setPage(1); }} sx={{ minWidth: 190 }}>
          <MenuItem value="">All</MenuItem>{FINDING_TYPES.map((s) => <MenuItem key={s} value={s}>{humanize(s)}</MenuItem>)}</TextField>
        <span style={{ flex: 1 }} />
        {can('scouting.create') && <Button variant="contained" startIcon={<AddIcon />} onClick={() => setAdding(true)}>Record scouting</Button>}
      </Stack>
      {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
      <DataTable rowKey="scouting_id" rows={q.data?.data} loading={q.isLoading} meta={q.data?.meta} page={lp.page} perPage={lp.perPage} onPage={lp.setPage} onPerPage={lp.setPerPage}
        sortBy={lp.sortBy} sortDir={lp.sortDir} onSort={lp.setSort} onRowClick={setViewing} emptyTitle="No scouting recorded" columns={[
          { key: 'scouting_date', label: 'Date', sortable: true, render: (r) => fmtDate(r.scouting_date) },
          { key: 'crop_name', label: 'Crop', render: (r) => `${r.crop_name} · ${r.block_name}` },
          { key: 'finding', label: 'Finding', render: (r) => r.pest_name || r.disease_name || (r.finding_type === 'NONE_OBSERVED' ? 'Nothing found' : humanize(r.finding_type)) },
          { key: 'severity', label: 'Severity', sortable: true, render: (r) => (r.severity && r.severity !== 'NONE' ? <Chip size="small" color={SEV_COLOR[r.severity]} variant={r.severity === 'LOW' ? 'outlined' : 'filled'} label={humanize(r.severity)} /> : '—') },
          { key: 'incidence_percentage', label: 'Incidence', align: 'right', render: (r) => (r.incidence_percentage != null ? `${Number(r.incidence_percentage).toFixed(1)}%` : '—') },
          { key: 'finding_status', label: 'Status', render: (r) => <Chip size="small" variant="outlined" color={STATUS_COLOR[r.finding_status]} label={humanize(r.finding_status)} /> },
          { key: 'scouted_by_name', label: 'By' }]} />
      <ScoutFormDialog open={adding} onClose={() => setAdding(false)} />
      <ScoutingDetailDialog record={viewing} onClose={() => setViewing(null)} canUpdate={can('scouting.update')} busy={set.isPending}
        onSetStatus={(s) => set.mutate({ id: viewing.scouting_id, finding_status: s })} canTreat={can('treatments.create')} onTreat={(r) => { setViewing(null); setTreating(r); }} />
      <TreatmentFormDialog open={!!treating} scouting={treating} onClose={() => setTreating(null)} />
    </>
  );
}

function TreatmentsTab() {
  const { can } = useAuth();
  const { farmParams } = useFarm();
  const lp = useListParams({ sortBy: 'treatment_date', sortDir: 'desc' });
  const [running, setRunning] = useState(false);
  const [adding, setAdding] = useState(false);
  const params = { ...lp.params, ...farmParams, q: undefined, interval_running: running ? 'true' : undefined };
  const q = useQuery({ queryKey: ['treatments', params], queryFn: () => healthApi.treatments(params), placeholderData: (p) => p });
  return (
    <>
      <Stack direction="row" spacing={2} sx={{ mb: 2 }} alignItems="center">
        <Chip clickable color={running ? 'warning' : 'default'} variant={running ? 'filled' : 'outlined'} label="Pre-harvest interval still running" onClick={() => { setRunning((r) => !r); lp.setPage(1); }} />
        <span style={{ flex: 1 }} />
        {can('treatments.create') && <Button variant="contained" startIcon={<AddIcon />} onClick={() => setAdding(true)}>Record treatment</Button>}
      </Stack>
      {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
      <DataTable rowKey="treatment_id" rows={q.data?.data} loading={q.isLoading} meta={q.data?.meta} page={lp.page} perPage={lp.perPage} onPage={lp.setPage} onPerPage={lp.setPerPage}
        sortBy={lp.sortBy} sortDir={lp.sortDir} onSort={lp.setSort} emptyTitle="No treatments recorded" columns={[
          { key: 'treatment_date', label: 'Date', sortable: true, render: (r) => fmtDate(r.treatment_date) }, { key: 'crop_name', label: 'Crop' },
          { key: 'treatment_type', label: 'Type', render: (r) => humanize(r.treatment_type) },
          { key: 'product_name', label: 'Product', render: (r) => (r.product_name ? `${r.product_name}${r.dosage ? ` · ${Number(r.dosage)} ${r.application_unit || ''}` : ''}` : '—') },
          { key: 'target_pest_or_disease', label: 'Target' },
          { key: 'harvest_safe_from', label: 'Safe to harvest', render: (r) => (r.harvest_safe_from ? (r.interval_running ? <Chip size="small" color="warning" label={`From ${fmtDate(r.harvest_safe_from)}`} /> : fmtDate(r.harvest_safe_from)) : '—') },
          { key: 'label_followed', label: 'Label', render: (r) => (r.label_followed ? 'Followed' : <Chip size="small" color="error" variant="outlined" label="Not followed" />) },
          { key: 'applied_by_name', label: 'By' }]} />
      <TreatmentFormDialog open={adding} onClose={() => setAdding(false)} />
    </>
  );
}

function ProductsTab() {
  const lp = useListParams({ sortBy: 'product_name' });
  const q = useQuery({ queryKey: ['products', lp.params], queryFn: () => healthApi.products(lp.params), placeholderData: (p) => p });
  return (
    <>
      <Alert severity="info" sx={{ mb: 2 }}>{q.data?.meta?.safety_note || 'Only PCPB-registered products may be used. Follow the product label.'} The register is maintained by the farm owner and starts empty.</Alert>
      <TextField label="Search products" value={lp.input} onChange={(e) => lp.setInput(e.target.value)} sx={{ mb: 2, minWidth: 260 }} />
      {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
      <DataTable rowKey="product_id" rows={q.data?.data} loading={q.isLoading} meta={q.data?.meta} page={lp.page} perPage={lp.perPage} onPage={lp.setPage} onPerPage={lp.setPerPage}
        sortBy={lp.sortBy} sortDir={lp.sortDir} onSort={lp.setSort} emptyTitle="No products registered yet" columns={[
          { key: 'product_name', label: 'Product', sortable: true }, { key: 'active_ingredient', label: 'Active ingredient' }, { key: 'product_type', label: 'Type', render: (r) => humanize(r.product_type) },
          { key: 'pcpb_registration_no', label: 'PCPB no.' }, { key: 'pre_harvest_interval_days', label: 'PHI (days)', align: 'right' }, { key: 're_entry_interval_hours', label: 'Re-entry (h)', align: 'right' },
          { key: 'label_verified', label: 'Label', render: (r) => (r.label_verified ? <Chip size="small" color="success" label="Verified" /> : <Chip size="small" variant="outlined" color="warning" label="Unverified" />) }]} />
    </>
  );
}

function KbDialog({ kind, id, onClose }) {
  const q = useQuery({ queryKey: ['kb', kind, id], queryFn: () => (kind === 'pest' ? healthApi.pest(id) : healthApi.disease(id)).then((r) => r.data), enabled: !!id });
  const k = q.data;
  const Sec = ({ l, v }) => (v ? <div><Typography variant="subtitle2">{l}</Typography><Typography variant="body2" sx={{ whiteSpace: 'pre-line' }}>{v}</Typography></div> : null);
  return (
    <Dialog open={!!id} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{k ? (k.pest_name || k.disease_name) : 'Loading…'}</DialogTitle>
      <DialogContent dividers>
        {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
        {k && <Stack spacing={2}>
          {!k.verified && <Alert severity="warning">This entry has not been reviewed by an agronomist. Treat it as a starting point and confirm with an agronomist or extension officer.</Alert>}
          <Sec l="About" v={k.description} /><Sec l="Symptoms" v={k.symptoms} /><Sec l="Conditions that favour it" v={k.favourable_conditions} />
          <Sec l="Prevention" v={k.prevention_methods} /><Sec l="Control" v={k.control_methods} />
          <Typography variant="caption" color="text.secondary">Chemical control must follow the registered product label.</Typography>
        </Stack>}
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
    </Dialog>
  );
}

function LibraryTab() {
  const [kind, setKind] = useState('pest');
  const [open, setOpen] = useState(null);
  const lp = useListParams({ sortBy: 'name' });
  const q = useQuery({ queryKey: ['kb-list', kind, lp.params], queryFn: () => (kind === 'pest' ? healthApi.pests(lp.params) : healthApi.diseases(lp.params)), placeholderData: (p) => p });
  return (
    <>
      <Stack direction="row" spacing={2} sx={{ mb: 2 }}>
        <TextField select label="Show" value={kind} onChange={(e) => { setKind(e.target.value); lp.setPage(1); }} sx={{ minWidth: 150 }}><MenuItem value="pest">Pests</MenuItem><MenuItem value="disease">Diseases</MenuItem></TextField>
        <TextField label="Search" value={lp.input} onChange={(e) => lp.setInput(e.target.value)} />
      </Stack>
      {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
      <DataTable rowKey="id" rows={q.data?.data} loading={q.isLoading} meta={q.data?.meta} page={lp.page} perPage={lp.perPage} onPage={lp.setPage} onPerPage={lp.setPerPage}
        sortBy={lp.sortBy} sortDir={lp.sortDir} onSort={lp.setSort} onRowClick={(r) => setOpen(r.id)} emptyTitle="Nothing in the library" columns={[
          { key: 'name', label: 'Name', sortable: true, render: (r) => <strong>{r.name}</strong> }, { key: 'type', label: 'Type', render: (r) => humanize(r.type) }, { key: 'crops', label: 'Affects crops' },
          { key: 'verified', label: 'Reviewed', render: (r) => (r.verified ? <Chip size="small" color="success" label="Reviewed" /> : <Chip size="small" variant="outlined" color="warning" label="Not reviewed" />) }]} />
      <KbDialog kind={kind} id={open} onClose={() => setOpen(null)} />
    </>
  );
}

export default function CropHealth() {
  const { can } = useAuth();
  const { farmId } = useFarm();
  const tabs = [can('scouting.view') && ['scouting', 'Scouting'], can('treatments.view') && ['treatments', 'Treatments'], ['products', 'Product register'], ['library', 'Pest & disease library']].filter(Boolean);
  const [tab, setTab] = useState(tabs[0][0]);
  return (
    <>
      <PageHeader title="Crop health" subtitle="Scouting, treatments and the pest and disease library" />
      <Card><CardContent>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 2 }}>{tabs.map(([v, l]) => <Tab key={v} value={v} label={l} />)}</Tabs>
        {tab === 'scouting' && <ScoutingTab key={farmId} />}
        {tab === 'treatments' && <TreatmentsTab key={farmId} />}
        {tab === 'products' && <ProductsTab />}
        {tab === 'library' && <LibraryTab />}
      </CardContent></Card>
    </>
  );
}
