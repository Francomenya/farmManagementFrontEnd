import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Card, CardContent, Chip, Grid, MenuItem, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { ErrorState, KpiCard, PageHeader } from '../../components/common';
import DataTable from '../../components/DataTable';
import { BarsCard, PieCard } from './charts';
import { dashboardApi } from '../../api/dashboard';
import { useAuth } from '../../auth/AuthContext';
import { useFarm } from '../../farm/FarmContext';
import { PERIODS, usePeriod } from '../../hooks/usePeriod';
import { fmtKg, fmtMoney, fmtMoneyCompact, fmtMonth, fmtNumber, fmtPercent, humanize } from '../../utils/format';

const useDash = (name, fn, params, enabled = true) => useQuery({ queryKey: ['dashboard', name, params], queryFn: () => fn(params).then((r) => r.data), enabled, placeholderData: (p) => p });
const monthly = (rows, keys = []) => (rows || []).map((r) => ({ ...r, label: fmtMonth(r.month) }));
const Err = ({ q }) => (q.isError ? <ErrorState error={q.error} onRetry={q.refetch} /> : null);

function ProductionTab({ params }) {
  const q = useDash('production', dashboardApi.production, params);
  const d = q.data;
  const a = d?.activities;
  return (
    <Grid container spacing={2}>
      <Grid item xs={12}><Err q={q} /></Grid>
      <Grid item xs={6} md={3}><KpiCard label="Activities" loading={q.isLoading} value={fmtNumber(a?.total)} hint="In this period" /></Grid>
      <Grid item xs={6} md={3}><KpiCard label="Approved" loading={q.isLoading} value={fmtNumber(a?.completed)} /></Grid>
      <Grid item xs={6} md={3}><KpiCard label="Awaiting approval" loading={q.isLoading} value={fmtNumber(a?.awaiting_approval)} hint={`${fmtNumber(a?.pending)} pending in all`} /></Grid>
      <Grid item xs={6} md={3}><KpiCard label="Rejected" loading={q.isLoading} value={fmtNumber(a?.rejected)} /></Grid>
      <Grid item xs={12} md={7}><BarsCard title="Activities by month" loading={q.isLoading} data={monthly(d?.activities_monthly)} x="label" stacked
        series={[{ key: 'approved', name: 'Approved' }, { key: 'pending', name: 'Pending' }, { key: 'rejected', name: 'Rejected' }]} /></Grid>
      <Grid item xs={12} md={5}><PieCard title="Crops growing, by growth stage" loading={q.isLoading} data={d?.growth_stage_distribution} /></Grid>
      <Grid item xs={12} md={6}><BarsCard title="Activities by type" loading={q.isLoading} data={d?.activities_by_type} layout="vertical" series={[{ key: 'value', name: 'Records' }]} /></Grid>
      <Grid item xs={12} md={6}><BarsCard title="Yield per acre" subtitle="kg per acre, by cycle" loading={q.isLoading} layout="vertical" data={(d?.yield_per_acre || []).map((r) => ({ ...r, name: `${r.crop_name} · ${r.block_name}` }))} series={[{ key: 'yield_kg_per_acre', name: 'kg/acre' }]} format={(v) => `${fmtNumber(v, 0)} kg/acre`} /></Grid>
      <Grid item xs={12}><Card><CardContent>
        <Typography variant="subtitle1" fontWeight={600} gutterBottom>Actual against expected yield</Typography>
        <DataTable rowKey="cycle_id" rows={d?.actual_vs_expected_yield} loading={q.isLoading} emptyTitle="No cycles with an expected yield in kg" columns={[
          { key: 'crop_name', label: 'Crop', render: (r) => <strong>{r.crop_name}</strong> }, { key: 'cycle_name', label: 'Cycle' }, { key: 'cycle_status', label: 'Status', render: (r) => humanize(r.cycle_status) },
          { key: 'expected_kg', label: 'Expected', align: 'right', render: (r) => fmtKg(r.expected_kg) }, { key: 'actual_yield_kg', label: 'Actual so far', align: 'right', render: (r) => fmtKg(r.actual_yield_kg) },
          { key: 'actual_vs_expected_pct', label: 'Of expected', align: 'right', render: (r) => <Chip size="small" color={Number(r.actual_vs_expected_pct) >= 100 ? 'success' : 'default'} variant="outlined" label={fmtPercent(r.actual_vs_expected_pct, 0)} /> }]} />
      </CardContent></Card></Grid>
    </Grid>
  );
}

function HarvestTab({ params }) {
  const q = useDash('harvest', dashboardApi.harvest, params);
  const d = q.data;
  const s = d?.sales;
  const trend = monthly(d?.harvest_trend_monthly);
  return (
    <Grid container spacing={2}>
      <Grid item xs={12}><Err q={q} /></Grid>
      <Grid item xs={6} md={3}><KpiCard label="Harvested" loading={q.isLoading} value={fmtKg(d?.totals?.total_harvested_kg)} /></Grid>
      <Grid item xs={6} md={3}><KpiCard label="Harvest sessions" loading={q.isLoading} value={fmtNumber(d?.totals?.harvest_sessions)} /></Grid>
      {s && <>
        <Grid item xs={6} md={3}><KpiCard label="Sales revenue" loading={q.isLoading} value={fmtMoneyCompact(s.revenue)} hint={`Avg ${fmtMoney(s.average_price_per_kg)} per kg`} /></Grid>
        <Grid item xs={6} md={3}><KpiCard label="Still owed" loading={q.isLoading} value={fmtMoneyCompact(s.outstanding)} hint={`Sell-through ${fmtPercent(s.sell_through_of_period_harvests_pct, 0)}`} /></Grid></>}
      <Grid item xs={12} md={8}><BarsCard title="Harvest by month" subtitle="kg, by crop" loading={q.isLoading} data={trend} x="label" stacked series={(d?.trend_crops || []).map((c) => ({ key: c, name: c }))} format={(v) => fmtKg(v)} /></Grid>
      <Grid item xs={12} md={4}><PieCard title="Quality grades" subtitle="kg" loading={q.isLoading} data={d?.quality_grades_kg} format={(v) => fmtKg(v)} /></Grid>
      <Grid item xs={12} md={6}><BarsCard title="Harvest by crop" subtitle="kg" loading={q.isLoading} layout="vertical" data={d?.harvest_by_crop_kg} series={[{ key: 'value', name: 'kg' }]} format={(v) => fmtKg(v)} /></Grid>
      {s && <>
        <Grid item xs={12} md={6}><BarsCard title="Sales by month" subtitle="KES" data={monthly(s.revenue_monthly)} x="label" series={[{ key: 'revenue', name: 'Billed' }, { key: 'received', name: 'Received' }]} format={(v) => fmtMoney(v)} /></Grid>
        <Grid item xs={12} md={6}><BarsCard title="Revenue by crop" subtitle="KES" layout="vertical" data={s.revenue_by_crop} series={[{ key: 'value', name: 'Revenue' }]} format={(v) => fmtMoney(v)} /></Grid>
        <Grid item xs={12} md={6}><BarsCard title="Top customers" subtitle="KES" layout="vertical" data={s.top_customers} series={[{ key: 'value', name: 'Bought' }]} format={(v) => fmtMoney(v)} /></Grid></>}
    </Grid>
  );
}

function PerformanceTab({ params }) {
  const q = useDash('crop-performance', dashboardApi.cropPerformance, params);
  const d = q.data;
  return (
    <Grid container spacing={2}>
      <Grid item xs={12}><Err q={q} /></Grid>
      <Grid item xs={12} md={6}><BarsCard title="Average yield by crop" subtitle="kg per acre" loading={q.isLoading} layout="vertical" data={(d?.by_crop || []).map((r) => ({ ...r, name: r.crop_name }))} series={[{ key: 'avg_yield_kg_per_acre', name: 'kg/acre' }]} format={(v) => `${fmtNumber(v, 0)} kg/acre`} /></Grid>
      <Grid item xs={12} md={6}><BarsCard title="Yield by block" subtitle="kg per acre" loading={q.isLoading} layout="vertical" data={(d?.block_comparison || []).map((r) => ({ ...r, name: `${r.crop_name} · ${r.block_name}` }))} series={[{ key: 'avg_yield_kg_per_acre', name: 'kg/acre' }]} format={(v) => `${fmtNumber(v, 0)} kg/acre`} /></Grid>
      <Grid item xs={12}><Card><CardContent>
        <Typography variant="subtitle1" fontWeight={600}>Cycle by cycle</Typography>
        <Typography variant="caption" color="text.secondary">Change is compared with the previous cycle of the same crop on the same block.</Typography>
        <DataTable rowKey="cycle_id" rows={d?.cycles} loading={q.isLoading} emptyTitle="No cycles in this period" columns={[
          { key: 'crop_name', label: 'Crop', render: (r) => <strong>{r.crop_name}</strong> }, { key: 'block_name', label: 'Block' }, { key: 'planted_area', label: 'Acres', align: 'right', render: (r) => fmtNumber(r.planted_area, 2) },
          { key: 'actual_yield_kg', label: 'Harvested', align: 'right', render: (r) => fmtKg(r.actual_yield_kg) }, { key: 'yield_kg_per_acre', label: 'kg / acre', align: 'right', render: (r) => fmtNumber(r.yield_kg_per_acre, 0) },
          { key: 'actual_vs_expected_pct', label: 'vs expected', align: 'right', render: (r) => (r.actual_vs_expected_pct == null ? '—' : fmtPercent(r.actual_vs_expected_pct, 0)) },
          { key: 'change_vs_previous_cycle_pct', label: 'vs previous', align: 'right', render: (r) => (r.change_vs_previous_cycle_pct == null ? '—' : <Chip size="small" variant="outlined" color={Number(r.change_vs_previous_cycle_pct) >= 0 ? 'success' : 'warning'} label={`${Number(r.change_vs_previous_cycle_pct) >= 0 ? '+' : ''}${fmtNumber(r.change_vs_previous_cycle_pct, 1)}%`} />) },
          ...(d?.cycles?.some((c) => 'gross_profit' in c) ? [{ key: 'gross_profit', label: 'Gross profit', align: 'right', render: (r) => fmtMoney(r.gross_profit) }, { key: 'cost_per_kg', label: 'Cost / kg', align: 'right', render: (r) => fmtMoney(r.cost_per_kg) }] : [])]} />
      </CardContent></Card></Grid>
    </Grid>
  );
}

function InventoryTab({ params }) {
  const q = useDash('inventory', dashboardApi.inventory, params);
  const d = q.data;
  const t = d?.totals;
  return (
    <Grid container spacing={2}>
      <Grid item xs={12}><Err q={q} /></Grid>
      <Grid item xs={6} md={3}><KpiCard label="Stock value" loading={q.isLoading} value={fmtMoneyCompact(t?.inventory_value)} hint={`${fmtNumber(t?.total_items)} items`} /></Grid>
      <Grid item xs={6} md={3}><KpiCard label="Low stock" loading={q.isLoading} value={fmtNumber(t?.low_stock_items)} hint={`${fmtNumber(t?.out_of_stock_items)} out of stock`} /></Grid>
      <Grid item xs={6} md={3}><KpiCard label="Expiring soon" loading={q.isLoading} value={fmtNumber(t?.expiring_items)} hint={`Within ${t?.expiry_alert_days ?? '—'} days`} /></Grid>
      <Grid item xs={12} md={7}><BarsCard title="Bought and used, by month" subtitle="KES" loading={q.isLoading} data={monthly(d?.consumption_trend_monthly)} x="label" series={[{ key: 'purchases_value', name: 'Stock bought' }, { key: 'consumption_value', name: 'Stock used' }]} format={(v) => fmtMoney(v)} /></Grid>
      <Grid item xs={12} md={5}><PieCard title="Stock value by category" loading={q.isLoading} data={d?.inventory_value_by_category} format={(v) => fmtMoney(v)} /></Grid>
      <Grid item xs={12} md={6}><BarsCard title="Most used items" subtitle="KES, in this period" loading={q.isLoading} layout="vertical" data={d?.top_consumed_items} series={[{ key: 'value', name: 'Value used' }]} format={(v) => fmtMoney(v)} /></Grid>
      <Grid item xs={12} md={6}><PieCard title="Use by category" subtitle="KES" loading={q.isLoading} data={d?.consumption_value_by_category} format={(v) => fmtMoney(v)} /></Grid>
    </Grid>
  );
}

function HealthTab({ params }) {
  const q = useDash('crop-health', dashboardApi.cropHealth, params);
  const d = q.data;
  const s = d?.scouting;
  const tr = d?.treatments;
  return (
    <Grid container spacing={2}>
      <Grid item xs={12}><Err q={q} /></Grid>
      <Grid item xs={6} md={3}><KpiCard label="Scouting rounds" loading={q.isLoading} value={fmtNumber(s?.records)} hint={`${fmtNumber(s?.clean_rounds)} clean`} /></Grid>
      <Grid item xs={6} md={3}><KpiCard label="Confirmed findings" loading={q.isLoading} value={fmtNumber(s?.confirmed)} hint={`${fmtNumber(s?.suspected)} still suspected`} /></Grid>
      <Grid item xs={6} md={3}><KpiCard label="Treatments" loading={q.isLoading} value={fmtNumber(tr?.total)} hint={`${fmtNumber(tr?.chemical)} chemical`} /></Grid>
      <Grid item xs={6} md={3}><KpiCard label="Pre-harvest interval running" loading={q.isLoading} value={fmtNumber(tr?.pre_harvest_intervals_running)} hint={tr?.label_not_followed ? `${tr.label_not_followed} label not followed` : 'All labels followed'} /></Grid>
      <Grid item xs={12} md={7}><BarsCard title="Scouting and findings by month" loading={q.isLoading} data={monthly(d?.scouting_activity_monthly)} x="label" series={[{ key: 'scouting_rounds', name: 'Rounds' }, { key: 'findings', name: 'Findings' }]} /></Grid>
      <Grid item xs={12} md={5}><PieCard title="Severity of findings" loading={q.isLoading} data={(d?.severity_distribution || []).map((r) => ({ ...r, name: humanize(r.name) }))} /></Grid>
      <Grid item xs={12} md={6}><BarsCard title="Most reported pests" loading={q.isLoading} layout="vertical" data={d?.pest_incidences} series={[{ key: 'records', name: 'Reports' }, { key: 'confirmed', name: 'Confirmed' }]} /></Grid>
      <Grid item xs={12} md={6}><BarsCard title="Most reported diseases" loading={q.isLoading} layout="vertical" data={d?.disease_incidences} series={[{ key: 'records', name: 'Reports' }, { key: 'confirmed', name: 'Confirmed' }]} /></Grid>
      <Grid item xs={12}><Card><CardContent>
        <Typography variant="subtitle1" fontWeight={600} gutterBottom>Crops most affected</Typography>
        <DataTable rowKey="name" rows={d?.most_affected_crops} loading={q.isLoading} emptyTitle="No findings in this period" columns={[
          { key: 'name', label: 'Crop', render: (r) => <strong>{r.name}</strong> }, { key: 'findings', label: 'Findings', align: 'right' }, { key: 'confirmed', label: 'Confirmed', align: 'right' },
          { key: 'high_severity', label: 'High / severe', align: 'right' }, { key: 'avg_incidence_pct', label: 'Avg plants affected', align: 'right', render: (r) => (r.avg_incidence_pct == null ? '—' : fmtPercent(r.avg_incidence_pct)) }]} />
      </CardContent></Card></Grid>
    </Grid>
  );
}

export default function Analytics() {
  const { can } = useAuth();
  const { farmParams, selectedFarm } = useFarm();
  const { preset, setPreset, params: period } = usePeriod();
  const tabs = [can('production.view') && ['production', 'Production', ProductionTab], can('harvest.view') && ['harvest', 'Harvest & sales', HarvestTab],
    can('production.view') && ['performance', 'Crop performance', PerformanceTab], can('inventory.view') && ['inventory', 'Inventory', InventoryTab],
    can('scouting.view') && ['health', 'Crop health', HealthTab]].filter(Boolean);
  const [tab, setTab] = useState(tabs[0]?.[0]);
  const params = { ...farmParams, ...period };
  const Active = (tabs.find((t) => t[0] === tab) || tabs[0])?.[2];
  return (
    <>
      <PageHeader title="Analytics" subtitle={selectedFarm ? selectedFarm.farm_name : 'All your farms'}
        actions={<TextField select label="Period" value={preset} onChange={(e) => setPreset(e.target.value)} sx={{ minWidth: 210 }}>{PERIODS.map((p) => <MenuItem key={p.value} value={p.value}>{p.label}</MenuItem>)}</TextField>} />
      {tabs.length === 0 ? <Alert severity="info">Your role has no analytics sections. Money figures are on the Finance page.</Alert> : (
        <>
          <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 2 }}>{tabs.map(([v, l]) => <Tab key={v} value={v} label={l} />)}</Tabs>
          <Stack><Active key={`${tab}-${selectedFarm?.farm_id || 'all'}`} params={params} /></Stack>
        </>
      )}
    </>
  );
}
