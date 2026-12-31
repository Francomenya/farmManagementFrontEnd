import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartCard } from '../../components/common';
import { CHART_COLORS } from '../../theme';

const num = (v) => (v == null || v === '' ? 0 : Number(v));
export const toNum = (rows, keys) => (rows || []).map((r) => ({ ...r, ...Object.fromEntries(keys.map((k) => [k, num(r[k])])) }));

// series: [{ key, name }]; stacked bars share one stack.
export function BarsCard({ title, subtitle, data, x = 'name', series, format = (v) => v, stacked, layout, height, loading }) {
  const rows = toNum(data, series.map((s) => s.key));
  const horizontal = layout === 'vertical';
  return (
    <ChartCard title={title} subtitle={subtitle} loading={loading} empty={!rows.length} height={height}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout={layout} margin={{ left: horizontal ? 24 : 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={horizontal} horizontal={!horizontal} />
          {horizontal ? <><XAxis type="number" fontSize={12} /><YAxis type="category" dataKey={x} fontSize={12} width={110} /></> : <><XAxis dataKey={x} fontSize={12} /><YAxis fontSize={12} /></>}
          <Tooltip formatter={(v) => format(v)} />
          {series.length > 1 && <Legend />}
          {series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.name} stackId={stacked ? 's' : undefined} fill={CHART_COLORS[i % CHART_COLORS.length]} radius={stacked ? 0 : [3, 3, 0, 0]} />)}
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function PieCard({ title, subtitle, data, nameKey = 'name', valueKey = 'value', format = (v) => v, loading, donut = true }) {
  const rows = toNum((data || []).filter((r) => num(r[valueKey]) > 0), [valueKey]);
  return (
    <ChartCard title={title} subtitle={subtitle} loading={loading} empty={!rows.length}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={rows} dataKey={valueKey} nameKey={nameKey} innerRadius={donut ? 45 : 0} outerRadius={85}>{rows.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}</Pie>
          <Tooltip formatter={(v) => format(v)} /><Legend />
        </PieChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
