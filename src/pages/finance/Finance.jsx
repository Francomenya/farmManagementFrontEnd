import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Card, CardContent, Chip, Grid, MenuItem, TextField, Typography } from '@mui/material';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartCard, ErrorState, KpiCard, PageHeader } from '../../components/common';
import DataTable from '../../components/DataTable';
import Money from '../../components/Money';
import { financeApi } from '../../api/stock';
import { useFarm } from '../../farm/FarmContext';
import { PERIODS, usePeriod } from '../../hooks/usePeriod';
import { CHART_COLORS } from '../../theme';
import { fmtDate, fmtMoney, fmtMoneyCompact, fmtMonth, fmtNumber, fmtPercent, humanize } from '../../utils/format';

export default function Finance() {
  const { farmParams, selectedFarm } = useFarm();
  const { preset, setPreset, params: period } = usePeriod();
  const [allocate, setAllocate] = useState(false);
  const params = { ...farmParams, ...period };
  const sum = useQuery({ queryKey: ['finance', 'summary', params, allocate], queryFn: () => financeApi.summary({ ...params, ...(allocate ? { allocate_overheads: 'true' } : {}) }).then((r) => r.data) });
  const prof = useQuery({ queryKey: ['finance', 'profitability', params], queryFn: () => financeApi.cropProfitability(params).then((r) => r.data) });
  const s = sum.data;
  const monthly = (s?.monthly || []).map((m) => ({ ...m, label: fmtMonth(m.month) }));
  const costs = (s?.direct_costs?.by_category || []).filter((c) => Number(c.amount ?? c.value) > 0).map((c) => ({ name: c.category_name || c.name || c.category_code, value: Number(c.amount ?? c.value) }));
  const rev = (s?.revenue?.by_source || []).map((r) => ({ name: humanize(r.source), value: Number(r.amount) }));
  const m = s?.metrics || {};
  const per = sum.data?.period;
  return (
    <>
      <PageHeader title="Finance" subtitle={`${selectedFarm ? selectedFarm.farm_name : 'All your farms'} · KES`}
        actions={<TextField select label="Period" value={preset} onChange={(e) => setPreset(e.target.value)} sx={{ minWidth: 210 }}>{PERIODS.map((p) => <MenuItem key={p.value} value={p.value}>{p.label}</MenuItem>)}</TextField>} />
      {per?.date_from && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>{fmtDate(per.date_from)} – {fmtDate(per.date_to)}{per.financial_year ? ` (${per.financial_year})` : ''}</Typography>}
      {sum.isError && <ErrorState error={sum.error} onRetry={sum.refetch} />}
      <Grid container spacing={2}>
        <Grid item xs={6} md={2.4}><KpiCard label="Revenue" loading={sum.isLoading} value={fmtMoneyCompact(s?.revenue?.total)} hint={`Owed to you ${fmtMoneyCompact(s?.revenue?.receivables_outstanding)}`} /></Grid>
        <Grid item xs={6} md={2.4}><KpiCard label="Production costs" loading={sum.isLoading} value={fmtMoneyCompact(s?.direct_costs?.total)} hint="Direct crop costs" /></Grid>
        <Grid item xs={6} md={2.4}><KpiCard label="Gross profit" loading={sum.isLoading} value={<Money value={s?.gross_profit} signed />} hint={`Margin ${fmtPercent(s?.gross_margin_pct)}`} /></Grid>
        <Grid item xs={6} md={2.4}><KpiCard label="Overheads" loading={sum.isLoading} value={fmtMoneyCompact(s?.overheads?.total)} hint="General farm costs" /></Grid>
        <Grid item xs={12} md={2.4}><KpiCard label="Net profit" loading={sum.isLoading} value={<Money value={s?.net_profit} signed />} hint={`Margin ${fmtPercent(s?.net_margin_pct)}`} /></Grid>
        <Grid item xs={12}><Alert severity="info" icon={false} sx={{ '& .MuiAlert-message': { width: '100%' } }}>
          <strong>Gross profit</strong> = revenue − production costs. <strong>Net profit</strong> = gross profit − overheads. Inventory is costed when it is used on a crop (not when bought), so nothing is counted twice.
          {s?.overheads?.note && <> {s.overheads.note}</>}
          <TextField select size="small" label="Overheads" value={allocate ? 'yes' : 'no'} onChange={(e) => setAllocate(e.target.value === 'yes')} sx={{ ml: 2, minWidth: 190 }}>
            <MenuItem value="no">Not allocated to crops</MenuItem><MenuItem value="yes">Allocate to filtered crops</MenuItem></TextField>
        </Alert></Grid>

        <Grid item xs={12} md={8}><ChartCard title="Revenue, costs and profit by month" subtitle="KES" loading={sum.isLoading} empty={!monthly.length}>
          <ResponsiveContainer width="100%" height="100%"><BarChart data={monthly}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="label" fontSize={12} /><YAxis fontSize={12} tickFormatter={(v) => fmtMoneyCompact(v).replace('KES ', '')} />
            <Tooltip formatter={(v) => fmtMoney(v)} /><Legend />
            <Bar dataKey="revenue" name="Revenue" fill={CHART_COLORS[0]} radius={[3, 3, 0, 0]} /><Bar dataKey="direct_costs" name="Production costs" fill={CHART_COLORS[1]} radius={[3, 3, 0, 0]} />
            <Bar dataKey="net_profit" name="Net profit" fill={CHART_COLORS[2]} radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></ChartCard></Grid>
        <Grid item xs={12} md={4}><ChartCard title="Revenue by source" loading={sum.isLoading} empty={!rev.length}>
          <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={rev} dataKey="value" nameKey="name" innerRadius={45} outerRadius={85}>{rev.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}</Pie><Tooltip formatter={(v) => fmtMoney(v)} /><Legend /></PieChart></ResponsiveContainer></ChartCard></Grid>
        <Grid item xs={12} md={5}><ChartCard title="Production cost breakdown" loading={sum.isLoading} empty={!costs.length}>
          <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={costs} dataKey="value" nameKey="name" outerRadius={85}>{costs.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}</Pie><Tooltip formatter={(v) => fmtMoney(v)} /><Legend /></PieChart></ResponsiveContainer></ChartCard></Grid>
        <Grid item xs={12} md={7}><Card sx={{ height: '100%' }}><CardContent>
          <Typography variant="subtitle1" fontWeight={600} gutterBottom>Unit economics</Typography>
          <Grid container spacing={2}>
            {[['Cost per acre', fmtMoney(m.cost_per_acre)], ['Revenue per acre', fmtMoney(m.revenue_per_acre)], ['Cost per kg', fmtMoney(m.cost_per_kg)], ['Revenue per kg', fmtMoney(m.revenue_per_kg)], ['Area in scope', `${fmtNumber(m.planted_area_acres, 2)} ac`], ['Harvested', `${fmtNumber(m.harvest_kg, 1)} kg`]].map(([l, v]) => (
              <Grid item xs={6} md={4} key={l}><Typography variant="caption" color="text.secondary">{l}</Typography><Typography variant="h6">{sum.isLoading ? '…' : v}</Typography></Grid>))}
          </Grid>
          {m.basis && <Typography variant="caption" color="text.secondary">Based on {m.basis}.</Typography>}
        </CardContent></Card></Grid>

        <Grid item xs={12}><Card><CardContent>
          <Typography variant="subtitle1" fontWeight={600}>Profitability by crop</Typography>
          <Typography variant="caption" color="text.secondary">Cycles planted in the period. Gross profit only; overheads are period costs.</Typography>
          {prof.isError && <ErrorState error={prof.error} onRetry={prof.refetch} />}
          <DataTable rowKey="crop_id" rows={prof.data?.by_crop} loading={prof.isLoading} emptyTitle="No cycles planted in this period" columns={[
            { key: 'crop_name', label: 'Crop', render: (r) => <strong>{r.crop_name}</strong> }, { key: 'cycles', label: 'Cycles', align: 'right' },
            { key: 'planted_area', label: 'Acres', align: 'right', render: (r) => fmtNumber(r.planted_area, 2) },
            { key: 'yield_kg_per_acre', label: 'Yield kg/ac', align: 'right', render: (r) => fmtNumber(r.yield_kg_per_acre, 0) },
            { key: 'yield_vs_expected_pct', label: 'vs expected', align: 'right', render: (r) => (r.yield_vs_expected_pct == null ? '—' : <Chip size="small" label={fmtPercent(r.yield_vs_expected_pct, 0)} color={Number(r.yield_vs_expected_pct) >= 100 ? 'success' : 'warning'} />) },
            { key: 'total_cost', label: 'Cost', align: 'right', render: (r) => fmtMoney(r.total_cost) }, { key: 'total_revenue', label: 'Revenue', align: 'right', render: (r) => fmtMoney(r.total_revenue) },
            { key: 'gross_profit', label: 'Gross profit', align: 'right', render: (r) => <Money value={r.gross_profit} signed /> }, { key: 'gross_margin_pct', label: 'Margin', align: 'right', render: (r) => fmtPercent(r.gross_margin_pct) },
            { key: 'cost_per_kg', label: 'Cost/kg', align: 'right', render: (r) => fmtMoney(r.cost_per_kg) }]} />
        </CardContent></Card></Grid>
      </Grid>
    </>
  );
}
