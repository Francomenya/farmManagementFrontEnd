import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Card, CardContent, Chip, Grid, MenuItem, Stack, TextField, Typography } from '@mui/material';
import AgricultureIcon from '@mui/icons-material/Agriculture';
import LandscapeIcon from '@mui/icons-material/Landscape';
import AutorenewIcon from '@mui/icons-material/Autorenew';
import GrassIcon from '@mui/icons-material/Grass';
import ScaleIcon from '@mui/icons-material/Scale';
import PaymentsIcon from '@mui/icons-material/Payments';
import InventoryIcon from '@mui/icons-material/Inventory2';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Link as RouterLink } from 'react-router-dom';
import { ChartCard, ErrorState, KpiCard, PageHeader } from '../components/common';
import { useAuth } from '../auth/AuthContext';
import { useFarm } from '../farm/FarmContext';
import { dashboardApi } from '../api/dashboard';
import { PERIODS, usePeriod } from '../hooks/usePeriod';
import { CHART_COLORS } from '../theme';
import { fmtAcres, fmtKg, fmtMoney, fmtMoneyCompact, fmtMonth, fmtNumber, fmtDate } from '../utils/format';

const ATTENTION = [
  { key: 'production_records_awaiting_approval', label: 'Records awaiting approval', to: '/production-records' },
  { key: 'low_stock_items', label: 'Low-stock items', to: '/inventory' },
  { key: 'expiring_items_30_days', label: 'Items expiring in 30 days', to: '/inventory' },
  { key: 'overdue_tasks', label: 'Overdue tasks', to: '/tasks' },
  { key: 'active_weather_alerts', label: 'Active weather alerts', to: '/weather' },
  { key: 'confirmed_pest_disease_last_30_days', label: 'Confirmed pest/disease (30 days)', to: '/crop-health' },
];

export function AttentionPanel({ data }) {
  if (!data) return null;
  const items = ATTENTION.filter((a) => data[a.key] !== undefined);
  if (!items.length) return null;
  const total = items.reduce((s, a) => s + (Number(data[a.key]) || 0), 0);
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Typography variant="subtitle1" fontWeight={600}>Needs attention</Typography>
        {total === 0 && <Alert severity="success" sx={{ mt: 1 }}>Nothing needs your attention right now.</Alert>}
        <Stack spacing={1} sx={{ mt: 1.5 }}>
          {items.map((a) => {
            const n = Number(data[a.key]) || 0;
            return (
              <Stack key={a.key} direction="row" justifyContent="space-between" alignItems="center" component={RouterLink} to={a.to}
                sx={{ textDecoration: 'none', color: 'inherit', py: 0.5, '&:hover': { color: 'primary.main' } }}>
                <Typography variant="body2">{a.label}</Typography>
                <Chip size="small" label={n} color={n > 0 ? 'warning' : 'default'} />
              </Stack>
            );
          })}
        </Stack>
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const { can, profile } = useAuth();
  const { farmParams, selectedFarm } = useFarm();
  const { preset, setPreset, params: period } = usePeriod();
  const params = { ...farmParams, ...period };

  const overview = useQuery({ queryKey: ['dashboard', 'overview', params], queryFn: () => dashboardApi.overview(params).then((r) => r.data) });
  const harvest = useQuery({ queryKey: ['dashboard', 'harvest', params], queryFn: () => dashboardApi.harvest(params).then((r) => r.data), enabled: can('harvest.view'), retry: false });
  const financial = useQuery({ queryKey: ['dashboard', 'financial', params], queryFn: () => dashboardApi.financial(params).then((r) => r.data), enabled: can('finance.view_summary'), retry: false });

  const o = overview.data;
  const prod = o?.production || {};
  const farms = o?.farms || {};
  const fin = o?.financial;
  const omitted = o?.sections_omitted_for_your_role || [];

  const trend = (harvest.data?.harvest_trend_monthly || []).map((r) => ({ ...r, label: fmtMonth(r.month) }));
  const grades = (harvest.data?.quality_grades_kg || []).filter((g) => Number(g.value) > 0);
  const costs = (financial.data?.cost_breakdown_by_category || []).filter((c) => Number(c.value) > 0);
  const periodInfo = o?.period;

  return (
    <>
      <PageHeader
        title={`Hello, ${profile?.full_name?.split(' ')[0] || 'there'}`}
        subtitle={selectedFarm ? selectedFarm.farm_name : 'All your farms'}
        actions={
          <TextField select label="Period" value={preset} onChange={(e) => setPreset(e.target.value)} sx={{ minWidth: 210 }}>
            {PERIODS.map((p) => <MenuItem key={p.value} value={p.value}>{p.label}</MenuItem>)}
          </TextField>
        } />
      {periodInfo?.date_from && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
          Showing {fmtDate(periodInfo.date_from)} – {fmtDate(periodInfo.date_to)}{periodInfo.financial_year ? ` (${periodInfo.financial_year})` : ''}
        </Typography>
      )}
      {overview.isError && <ErrorState error={overview.error} onRetry={overview.refetch} />}

      <Grid container spacing={2}>
        <Grid item xs={6} md={3}><KpiCard label="Active farms" icon={AgricultureIcon} loading={overview.isLoading} value={fmtNumber(farms.active_farms)} hint={`${fmtAcres(farms.total_farm_acreage)} total`} /></Grid>
        <Grid item xs={6} md={3}><KpiCard label="Acreage in production" icon={LandscapeIcon} loading={overview.isLoading} value={fmtAcres(prod.acreage_under_production)} /></Grid>
        <Grid item xs={6} md={3}><KpiCard label="Active crop cycles" icon={AutorenewIcon} loading={overview.isLoading} value={fmtNumber(prod.active_cycles)} hint={prod.crop_names?.length ? prod.crop_names.join(', ') : `${fmtNumber(prod.crops_cultivated)} crops`} /></Grid>
        <Grid item xs={6} md={3}><KpiCard label="Harvested in period" icon={ScaleIcon} loading={overview.isLoading} value={fmtKg(prod.harvest_kg_in_period)} hint={`${fmtNumber(prod.harvest_sessions_in_period)} sessions`} /></Grid>

        {fin && (
          <>
            <Grid item xs={6} md={3}><KpiCard label="Revenue" icon={PaymentsIcon} value={fmtMoneyCompact(fin.revenue)} hint={fmtMoney(fin.revenue)} /></Grid>
            <Grid item xs={6} md={3}><KpiCard label="Direct costs" icon={PaymentsIcon} value={fmtMoneyCompact(fin.direct_costs)} hint={`Overheads ${fmtMoneyCompact(fin.overheads)}`} /></Grid>
            <Grid item xs={6} md={3}><KpiCard label="Gross profit" icon={GrassIcon} color={Number(fin.gross_profit) < 0 ? 'error.main' : 'primary.main'} value={fmtMoneyCompact(fin.gross_profit)} /></Grid>
            <Grid item xs={6} md={3}><KpiCard label="Net profit" icon={GrassIcon} color={Number(fin.net_profit) < 0 ? 'error.main' : 'primary.main'} value={fmtMoneyCompact(fin.net_profit)} /></Grid>
          </>
        )}
        {o?.inventory && <Grid item xs={6} md={3}><KpiCard label="Stock value" icon={InventoryIcon} value={fmtMoneyCompact(o.inventory.stock_value)} /></Grid>}

        <Grid item xs={12} md={4}><AttentionPanel data={o?.attention} /></Grid>
        {can('harvest.view') && !harvest.isError && (
          <Grid item xs={12} md={8}>
            <ChartCard title="Harvest trend" subtitle="Kilograms per month" loading={harvest.isLoading} empty={!trend.length}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trend}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" fontSize={12} />
                  <YAxis fontSize={12} tickFormatter={(v) => fmtNumber(v)} />
                  <Tooltip formatter={(v) => fmtKg(v)} />
                  <Bar dataKey="total_kg" name="Harvested" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </Grid>
        )}
        {can('harvest.view') && !harvest.isError && (
          <Grid item xs={12} md={6}>
            <ChartCard title="Quality grades" subtitle="Share of harvested kilograms" loading={harvest.isLoading} empty={!grades.length}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={grades} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>
                    {grades.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v) => fmtKg(v)} /><Legend />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>
          </Grid>
        )}
        {can('finance.view_summary') && !financial.isError && (
          <Grid item xs={12} md={6}>
            <ChartCard title="Direct cost breakdown" subtitle="By category (KES)" loading={financial.isLoading} empty={!costs.length}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={costs} dataKey="value" nameKey="name" outerRadius={90}>
                    {costs.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v) => fmtMoney(v)} /><Legend />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>
          </Grid>
        )}
      </Grid>
      {omitted.length > 0 && (
        <Box sx={{ mt: 3 }}><Typography variant="caption" color="text.secondary">Hidden for your role: {omitted.join(', ')}.</Typography></Box>
      )}
    </>
  );
}
