import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, AlertTitle, Button, Card, CardContent, Chip, Grid, Stack, Typography } from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartCard, EmptyState, ErrorState, KpiCard, PageHeader } from '../../components/common';
import { weatherApi } from '../../api/health';
import { useAuth } from '../../auth/AuthContext';
import { useFarm } from '../../farm/FarmContext';
import { useNotify } from '../../notify/NotifyContext';
import { CHART_COLORS } from '../../theme';
import { fmtDate, fmtDateTime, fmtNumber, humanize } from '../../utils/format';

const SEV = { CRITICAL: 'error', HIGH: 'error', MEDIUM: 'warning', LOW: 'info', INFO: 'info' };
const dayName = (d) => new Date(`${String(d).slice(0, 10)}T12:00:00`).toLocaleDateString('en-KE', { weekday: 'short', day: 'numeric' });

export default function Weather() {
  const { can } = useAuth();
  const { farmId, selectedFarm } = useFarm();
  const qc = useQueryClient();
  const notify = useNotify();
  const [days] = useState(7);
  const cur = useQuery({ queryKey: ['weather', 'current', farmId], queryFn: () => weatherApi.current(farmId).then((r) => r.data), enabled: !!farmId, retry: false });
  const fc = useQuery({ queryKey: ['weather', 'forecast', farmId, days], queryFn: () => weatherApi.forecast(farmId, days).then((r) => r.data), enabled: !!farmId, retry: false });
  const alerts = useQuery({ queryKey: ['weather', 'alerts', farmId], queryFn: () => weatherApi.alerts(farmId, { per_page: 20 }).then((r) => r.data), enabled: !!farmId });
  const hist = useQuery({ queryKey: ['weather', 'history', farmId], queryFn: () => weatherApi.history(farmId, { per_page: 1 }).then((r) => r.meta?.summary), enabled: !!farmId });
  const refresh = useMutation({
    mutationFn: () => weatherApi.refresh(farmId),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ['weather'] }); notify.success(`Weather updated${r.data?.alerts_created ? `, ${r.data.alerts_created} new alert(s)` : ''}.`); },
    onError: (e) => notify.error(e.message),
  });
  const canRefresh = can('weather.refresh');
  const none = cur.isError && cur.error?.status === 503;
  const c = cur.data;
  const rows = (fc.data?.days || []).map((d) => ({ ...d, label: dayName(d.forecast_date), rain: Number(d.expected_rainfall) || 0 }));
  const cache = c?.cache || fc.data?.cache;

  if (!farmId) return (<><PageHeader title="Weather" /><EmptyState title="Choose a farm" message="Weather is shown for one farm's location. Pick a farm from the selector at the top." /></>);

  return (
    <>
      <PageHeader title="Weather" subtitle={`${selectedFarm?.farm_name || ''}${c?.location?.location_name ? ` · ${c.location.location_name}` : ''}`}
        actions={canRefresh && <Button variant="outlined" startIcon={<RefreshIcon />} disabled={refresh.isPending} onClick={() => refresh.mutate()}>{refresh.isPending ? 'Refreshing…' : 'Refresh now'}</Button>} />
      {cache?.stale && <Alert severity="warning" sx={{ mb: 2 }}>The weather service could not be reached. Showing the last saved data from {fmtDateTime(cache.fetched_at)}.</Alert>}
      {none && (
        <EmptyState title="No weather data yet" message={canRefresh ? 'Fetch the first reading for this farm\'s location.' : 'Ask an agronomist to fetch the first reading.'}
          action={canRefresh && <Button variant="contained" onClick={() => refresh.mutate()} disabled={refresh.isPending}>Fetch weather</Button>} />
      )}
      {cur.isError && !none && <ErrorState error={cur.error} onRetry={cur.refetch} />}

      {!none && (
        <Grid container spacing={2}>
          <Grid item xs={6} md={3}><KpiCard label="Temperature" loading={cur.isLoading} value={c ? `${fmtNumber(c.temperature, 1)} °C` : '—'} hint={c ? `Observed ${fmtDateTime(c.observed_at)}` : ''} /></Grid>
          <Grid item xs={6} md={3}><KpiCard label="Rain today" loading={cur.isLoading} value={c ? `${fmtNumber(c.rainfall, 1)} mm` : '—'} hint={c?.today_forecast ? `Chance ${fmtNumber(c.today_forecast.rainfall_probability, 0)}%` : ''} /></Grid>
          <Grid item xs={6} md={3}><KpiCard label="Humidity" loading={cur.isLoading} value={c ? `${fmtNumber(c.humidity, 0)}%` : '—'} /></Grid>
          <Grid item xs={6} md={3}><KpiCard label="Wind" loading={cur.isLoading} value={c ? `${fmtNumber(c.wind_speed, 0)} km/h` : '—'} hint={c?.wind_direction != null ? `${fmtNumber(c.wind_direction, 0)}°` : ''} /></Grid>

          {(alerts.data || []).length > 0 && (
            <Grid item xs={12}><Stack spacing={1}>
              {alerts.data.map((a) => (
                <Alert key={a.alert_id} severity={SEV[a.severity] || 'info'}>
                  <AlertTitle>{a.alert_title} <Chip size="small" sx={{ ml: 1 }} variant="outlined" label={a.basis === 'FORECAST' ? 'Based on forecast' : 'Based on observation'} /></AlertTitle>
                  {a.alert_description}
                  <Typography variant="caption" display="block" color="text.secondary">{humanize(a.alert_type)} · from {fmtDate(a.start_datetime)}{a.end_datetime ? ` to ${fmtDate(a.end_datetime)}` : ''}</Typography>
                </Alert>))}
            </Stack></Grid>
          )}

          <Grid item xs={12} md={7}><ChartCard title="Expected rain, next 7 days" subtitle="mm" loading={fc.isLoading} empty={!rows.length}>
            <ResponsiveContainer width="100%" height="100%"><BarChart data={rows}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="label" fontSize={12} /><YAxis fontSize={12} />
              <Tooltip formatter={(v) => `${v} mm`} /><Bar dataKey="rain" name="Expected rain (mm)" fill={CHART_COLORS[7]} radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></ChartCard></Grid>
          <Grid item xs={12} md={5}><Card sx={{ height: '100%' }}><CardContent>
            <Typography variant="subtitle1" fontWeight={600} gutterBottom>Last 30 days (observed)</Typography>
            {hist.data ? (
              <Grid container spacing={2}>
                {[['Rain', `${fmtNumber(hist.data.rainfall_total_mm, 1)} mm`], ['Rainy days', fmtNumber(hist.data.rainy_days)], ['Avg high', `${fmtNumber(hist.data.avg_max_temperature, 1)} °C`], ['Avg low', `${fmtNumber(hist.data.avg_min_temperature, 1)} °C`],
                  ['Hottest', `${fmtNumber(hist.data.hottest_day_c, 1)} °C`], ['Coldest night', `${fmtNumber(hist.data.coldest_night_c, 1)} °C`]].map(([l, v]) => (
                  <Grid item xs={6} key={l}><Typography variant="caption" color="text.secondary">{l}</Typography><Typography variant="h6">{v}</Typography></Grid>))}
              </Grid>
            ) : <Typography variant="body2" color="text.secondary">{hist.isLoading ? 'Loading…' : 'No stored history yet.'}</Typography>}
          </CardContent></Card></Grid>

          <Grid item xs={12}><Grid container spacing={1.5}>
            {rows.map((d) => (
              <Grid item xs={6} sm={4} md={12 / 7 > 1.7 ? 1.7 : 12 / 7} key={d.forecast_date} sx={{ flexGrow: 1 }}>
                <Card variant="outlined"><CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                  <Typography variant="subtitle2">{dayName(d.forecast_date)}</Typography>
                  <Typography variant="body2">{fmtNumber(d.temperature_min, 0)}° / {fmtNumber(d.temperature_max, 0)}°C</Typography>
                  <Typography variant="caption" color="text.secondary" display="block">Rain {fmtNumber(d.rainfall_probability, 0)}% · {fmtNumber(d.expected_rainfall, 1)} mm</Typography>
                  <Typography variant="caption" color="text.secondary">{d.weather_description}</Typography>
                </CardContent></Card>
              </Grid>))}
          </Grid></Grid>
        </Grid>
      )}
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>
        Observations and forecasts come from the Open-Meteo service for the farm's GPS point{cache?.fetched_at ? `, last fetched ${fmtDateTime(cache.fetched_at)}` : ''}. Alerts are rule-based guidance, not warnings from the Kenya Met Department.
      </Typography>
    </>
  );
}
