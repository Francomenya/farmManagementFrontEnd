import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Card, CardActionArea, CardContent, Chip, CircularProgress, Grid, MenuItem, Stack, TextField, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import DownloadIcon from '@mui/icons-material/Download';
import { EmptyState, ErrorState, PageHeader } from '../../components/common';
import { reportsApi } from '../../api/dashboard';
import { downloadFile } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { useFarm } from '../../farm/FarmContext';
import { useNotify } from '../../notify/NotifyContext';
import { PERIODS, periodParams } from '../../hooks/usePeriod';
import { fmtDate, fmtMoney, fmtNumber, fmtPercent, fmtDateTime } from '../../utils/format';

const FORMATS = [{ key: 'pdf', label: 'PDF' }, { key: 'xlsx', label: 'Excel' }, { key: 'csv', label: 'CSV' }];
const EXTRA = {
  production: [{ key: 'status', label: 'Status', options: [['', 'Any'], ['DRAFT', 'Draft'], ['SUBMITTED', 'Submitted'], ['APPROVED', 'Approved'], ['REJECTED', 'Rejected']] }],
  inventory: [{ key: 'type', label: 'Show', options: [['', 'Stock on hand'], ['movements', 'Stock movements']] }],
  expenses: [{ key: 'type', label: 'Type', options: [['', 'All'], ['DIRECT', 'Direct (crop)'], ['OVERHEAD', 'Overhead']] }],
  profitability: [{ key: 'allocate_overheads', label: 'Overheads', options: [['', 'Shown separately'], ['true', 'Allocated to crops']] }],
};
const CELL = { money: (v) => fmtMoney(v), qty: (v) => fmtNumber(v, 3), int: (v) => fmtNumber(v, 0), pct: (v) => fmtPercent(v), date: (v) => fmtDate(v), bool: (v) => (v ? 'Yes' : 'No'), text: (v) => v };
const cell = (type, v) => (v == null || v === '' ? '—' : (CELL[type] || CELL.text)(v));
const right = (t) => ['money', 'qty', 'int', 'pct'].includes(t);

function Preview({ data }) {
  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h6">{data.title}</Typography>
        <Typography variant="caption" color="text.secondary">{(data.filters || []).map((f) => `${f.label}: ${f.value}`).join(' · ')} · Generated {fmtDateTime(data.generated_at)}</Typography>
      </Box>
      {(data.notes || []).map((n, i) => <Alert key={i} severity="info" icon={false}>{n}</Alert>)}
      {data.sections.map((s, si) => (
        <Box key={si}>
          {s.title && <Typography variant="subtitle1" fontWeight={600} gutterBottom>{s.title}</Typography>}
          <Box className="table-scroll" sx={{ overflowX: 'auto' }}>
            <table style={{ borderCollapse: 'collapse', width: '100%', fontSize: 13 }}>
              <thead><tr>{s.columns.map((c) => <th key={c.key} style={{ textAlign: right(c.type) ? 'right' : 'left', padding: '6px 8px', borderBottom: '2px solid rgba(128,128,128,.4)', whiteSpace: 'nowrap' }}>{c.label}</th>)}</tr></thead>
              <tbody>
                {s.rows.slice(0, 200).map((r, ri) => <tr key={ri}>{s.columns.map((c) => <td key={c.key} style={{ textAlign: right(c.type) ? 'right' : 'left', padding: '5px 8px', borderBottom: '1px solid rgba(128,128,128,.2)' }}>{cell(c.type, r[c.key])}</td>)}</tr>)}
                {s.totals && <tr>{s.columns.map((c, i) => <td key={c.key} style={{ textAlign: right(c.type) ? 'right' : 'left', padding: '6px 8px', fontWeight: 700 }}>{i === 0 && s.totals[c.key] == null ? 'Total' : cell(c.type, s.totals[c.key])}</td>)}</tr>}
              </tbody>
            </table>
          </Box>
          {s.rows.length > 200 && <Typography variant="caption" color="text.secondary">Showing the first 200 of {s.rows.length} rows. Download the file for all of them.</Typography>}
          {s.rows.length === 0 && <Typography variant="body2" color="text.secondary">No rows for these filters.</Typography>}
          {s.note && <Typography variant="caption" color="text.secondary" display="block">{s.note}</Typography>}
        </Box>))}
    </Stack>
  );
}

function Runner({ report, onBack }) {
  const { can } = useAuth();
  const { farmParams, selectedFarm } = useFarm();
  const notify = useNotify();
  const [preset, setPreset] = useState('fy');
  const [extra, setExtra] = useState({});
  const [busy, setBusy] = useState('');
  const params = { ...farmParams, ...periodParams(preset), ...Object.fromEntries(Object.entries(extra).filter(([, v]) => v)) };
  const preview = useMutation({ mutationFn: () => reportsApi.run(report.name, params).then((r) => r.data) });
  const download = async (fmt) => {
    setBusy(fmt);
    try { const name = await downloadFile(`/reports/${report.name}`, { ...params, format: fmt }, `${report.name}.${fmt}`); notify.success(`Downloaded ${name}`); }
    catch (e) { notify.error(e.message); } finally { setBusy(''); }
  };
  return (
    <>
      <Button startIcon={<ArrowBackIcon />} onClick={onBack} sx={{ mb: 1 }}>All reports</Button>
      <PageHeader title={report.title} subtitle={`${selectedFarm?.farm_name || 'All your farms'} · ${report.description}`} />
      <Card sx={{ mb: 2 }}><CardContent>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }} flexWrap="wrap" useFlexGap>
          <TextField select label="Period" value={preset} onChange={(e) => setPreset(e.target.value)} sx={{ minWidth: 210 }}>{PERIODS.map((p) => <MenuItem key={p.value} value={p.value}>{p.label}</MenuItem>)}</TextField>
          {(EXTRA[report.name] || []).filter((f) => report.filters.includes(f.key)).map((f) => (
            <TextField key={f.key} select label={f.label} value={extra[f.key] || ''} onChange={(e) => setExtra((x) => ({ ...x, [f.key]: e.target.value }))} sx={{ minWidth: 180 }}>{f.options.map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}</TextField>))}
          <span style={{ flex: 1 }} />
          <Button variant="outlined" onClick={() => preview.mutate()} disabled={preview.isPending}>{preview.isPending ? 'Preparing…' : 'Preview'}</Button>
          {can('reports.export') && FORMATS.map((f) => (
            <Button key={f.key} variant="contained" startIcon={busy === f.key ? <CircularProgress size={16} color="inherit" /> : <DownloadIcon />} disabled={!!busy} onClick={() => download(f.key)}>{f.label}</Button>))}
        </Stack>
        {!can('reports.export') && <Typography variant="caption" color="text.secondary">Your role can preview this report but not download files.</Typography>}
      </CardContent></Card>
      {preview.isError && <ErrorState error={preview.error} onRetry={() => preview.mutate()} />}
      {preview.data && <Card><CardContent><Preview data={preview.data} /></CardContent></Card>}
      {!preview.data && !preview.isPending && !preview.isError && <EmptyState compact title="Choose a period, then preview or download" message="Every download is recorded in the audit log." />}
    </>
  );
}

export default function Reports() {
  const q = useQuery({ queryKey: ['reports', 'catalogue'], queryFn: () => reportsApi.catalogue().then((r) => r.data) });
  const [sel, setSel] = useState(null);
  const { farmId } = useFarm();
  if (sel) return <Runner key={`${sel.name}-${farmId}`} report={sel} onBack={() => setSel(null)} />;
  return (
    <>
      <PageHeader title="Reports" subtitle="Preview on screen, or download as PDF, Excel or CSV" />
      {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
      {q.data?.length === 0 && <EmptyState title="No reports available" message="Your role cannot run reports on any farm." />}
      <Grid container spacing={2}>
        {(q.data || []).map((r) => (
          <Grid item xs={12} sm={6} md={4} key={r.name}>
            <Card sx={{ height: '100%' }}><CardActionArea sx={{ height: '100%' }} onClick={() => setSel(r)}><CardContent>
              <Typography variant="subtitle1" fontWeight={600}>{r.title}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{r.description}</Typography>
              <Stack direction="row" spacing={0.5}>{r.formats.filter((f) => f !== 'json').map((f) => <Chip key={f} size="small" variant="outlined" label={f.toUpperCase()} />)}</Stack>
            </CardContent></CardActionArea></Card>
          </Grid>))}
      </Grid>
    </>
  );
}
