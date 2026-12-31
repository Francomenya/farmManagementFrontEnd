import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Button, Card, CardContent, Chip, Grid, IconButton, MenuItem, Stack, Tab, Tabs, TextField, Tooltip } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import SwapVertIcon from '@mui/icons-material/SwapVert';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts';
import { ChartCard, ConfirmDialog, ErrorState, KpiCard, PageHeader } from '../../components/common';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import { ItemFormDialog, ItemHistoryDialog, MovementDialog, SupplierFormDialog, allowedTypes } from './InventoryDialogs';
import { inventoryApi } from '../../api/stock';
import { useAuth } from '../../auth/AuthContext';
import { useFarm } from '../../farm/FarmContext';
import { useNotify } from '../../notify/NotifyContext';
import { useListParams } from '../../hooks/useListParams';
import { CHART_COLORS } from '../../theme';
import { fmtDate, fmtMoney, fmtMoneyCompact, fmtNumber, humanize } from '../../utils/format';

function StockTab({ alert, setAlert }) {
  const { can } = useAuth();
  const { farmParams } = useFarm();
  const lp = useListParams({ sortBy: 'item_name' });
  const [cat, setCat] = useState('');
  const [itemForm, setItemForm] = useState({ open: false, item: null });
  const [move, setMove] = useState({ open: false, item: null, type: undefined });
  const [history, setHistory] = useState(null);
  const cats = useQuery({ queryKey: ['inventory', 'categories'], queryFn: () => inventoryApi.categories().then((r) => r.data), staleTime: 3600000 });
  const params = { ...lp.params, ...farmParams, category_id: cat || undefined, ...(alert === 'low' ? { low_stock: 'true' } : {}), ...(alert === 'expiring' ? { expiring_days: 30 } : {}) };
  const q = useQuery({ queryKey: ['inventory', 'items', params], queryFn: () => inventoryApi.items(params), placeholderData: (p) => p });
  const canMove = allowedTypes(can).length > 0;
  const columns = [
    { key: 'item_name', label: 'Item', sortable: true, render: (r) => <><strong>{r.item_name}</strong>{r.brand_name ? ` · ${r.brand_name}` : ''}</> },
    { key: 'category_name', label: 'Category', sortable: true },
    { key: 'current_quantity', label: 'On hand', sortable: true, align: 'right', render: (r) => <>{fmtNumber(r.current_quantity, 2)} {r.unit_of_measure} {r.is_low_stock && <Chip size="small" color="warning" label="Low" sx={{ ml: 0.5 }} />}</> },
    { key: 'reorder_level', label: 'Reorder at', align: 'right', render: (r) => fmtNumber(r.reorder_level, 2) },
    { key: 'average_unit_cost', label: 'Avg cost', align: 'right', render: (r) => fmtMoney(r.average_unit_cost) },
    { key: 'stock_value', label: 'Value', sortable: true, align: 'right', render: (r) => fmtMoney(r.stock_value) },
    { key: 'expiry_date', label: 'Expires', sortable: true, render: (r) => (r.expiry_date ? <>{fmtDate(r.expiry_date)}{r.days_to_expiry != null && r.days_to_expiry <= 30 && <Chip size="small" color={r.days_to_expiry < 0 ? 'error' : 'warning'} label={r.days_to_expiry < 0 ? 'Expired' : `${r.days_to_expiry}d`} sx={{ ml: 0.5 }} />}</> : '—') },
    { key: 'actions', label: '', align: 'right', render: (r) => (
      <Stack direction="row" justifyContent="flex-end" onClick={(e) => e.stopPropagation()}>
        {canMove && <Tooltip title="Record movement"><IconButton size="small" aria-label={`Record movement for ${r.item_name}`} onClick={() => setMove({ open: true, item: r })}><SwapVertIcon fontSize="small" /></IconButton></Tooltip>}
        {can('inventory.manage_items') && <Tooltip title="Edit"><IconButton size="small" aria-label={`Edit ${r.item_name}`} onClick={() => setItemForm({ open: true, item: r })}><EditIcon fontSize="small" /></IconButton></Tooltip>}
      </Stack>) },
  ];
  return (
    <>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }} alignItems={{ sm: 'center' }}>
        <TextField label="Search items" value={lp.input} onChange={(e) => lp.setInput(e.target.value)} sx={{ minWidth: 200 }} />
        <TextField select label="Category" value={cat} onChange={(e) => { setCat(e.target.value); lp.setPage(1); }} sx={{ minWidth: 180 }}>
          <MenuItem value="">All</MenuItem>{(cats.data || []).map((c) => <MenuItem key={c.category_id} value={c.category_id}>{c.category_name}</MenuItem>)}
        </TextField>
        {alert && <Chip color="warning" label={alert === 'low' ? 'Showing low stock' : 'Showing expiring within 30 days'} onDelete={() => setAlert('')} />}
        <span style={{ flex: 1 }} />
        {canMove && <Button variant="outlined" startIcon={<SwapVertIcon />} onClick={() => setMove({ open: true, item: null })}>Record movement</Button>}
        {can('inventory.manage_items') && <Button variant="contained" startIcon={<AddIcon />} onClick={() => setItemForm({ open: true, item: null })}>Add item</Button>}
      </Stack>
      {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
      <DataTable columns={columns} rows={q.data?.data} loading={q.isLoading} meta={q.data?.meta} rowKey="item_id" page={lp.page} perPage={lp.perPage} onPage={lp.setPage} onPerPage={lp.setPerPage}
        sortBy={lp.sortBy} sortDir={lp.sortDir} onSort={lp.setSort} onRowClick={(r) => setHistory(r.item_id)} emptyTitle="No inventory items" />
      <ItemFormDialog open={itemForm.open} item={itemForm.item} onClose={() => setItemForm({ open: false, item: null })} />
      <MovementDialog open={move.open} defaultItem={move.item} defaultType={move.type} onClose={() => setMove({ open: false, item: null })} />
      <ItemHistoryDialog itemId={history} onClose={() => setHistory(null)} />
    </>
  );
}

function MovementsTab() {
  const { farmParams } = useFarm();
  const lp = useListParams({ sortBy: 'transaction_date', sortDir: 'desc' });
  const [type, setType] = useState('');
  const params = { ...lp.params, ...farmParams, type: type || undefined };
  const q = useQuery({ queryKey: ['inventory', 'tx', params], queryFn: () => inventoryApi.transactions(params), placeholderData: (p) => p });
  return (
    <>
      <Stack direction="row" spacing={2} sx={{ mb: 2 }}>
        <TextField label="Reference" value={lp.input} onChange={(e) => lp.setInput(e.target.value)} />
        <TextField select label="Type" value={type} onChange={(e) => { setType(e.target.value); lp.setPage(1); }} sx={{ minWidth: 170 }}>
          <MenuItem value="">All</MenuItem>{['STOCK_IN', 'STOCK_OUT', 'RETURN', 'ADJUSTMENT', 'STOCK_TRANSFER'].map((t) => <MenuItem key={t} value={t}>{humanize(t)}</MenuItem>)}
        </TextField>
      </Stack>
      {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
      <DataTable rowKey="transaction_id" columns={[
        { key: 'transaction_date', label: 'Date', sortable: true, render: (r) => fmtDate(r.transaction_date) }, { key: 'item_name', label: 'Item' },
        { key: 'transaction_type', label: 'Type', sortable: true, render: (r) => humanize(r.transaction_type) },
        { key: 'quantity_delta', label: 'Change', align: 'right', render: (r) => <span style={{ color: Number(r.quantity_delta) < 0 ? '#c62828' : '#2e7d32' }}>{Number(r.quantity_delta) > 0 ? '+' : ''}{fmtNumber(r.quantity_delta, 3)} {r.unit}</span> },
        { key: 'total_cost', label: 'Cost', align: 'right', render: (r) => fmtMoney(r.total_cost) }, { key: 'supplier_name', label: 'Supplier' }, { key: 'recorded_by_name', label: 'By' },
        { key: 'note', label: 'Note', render: (r) => r.adjustment_reason || r.remarks || r.reference_number || '—' }]}
        rows={q.data?.data} loading={q.isLoading} meta={q.data?.meta} page={lp.page} perPage={lp.perPage} onPage={lp.setPage} onPerPage={lp.setPerPage} sortBy={lp.sortBy} sortDir={lp.sortDir} onSort={lp.setSort} emptyTitle="No movements" />
    </>
  );
}

function SuppliersTab() {
  const { can } = useAuth();
  const { farmParams } = useFarm();
  const notify = useNotify();
  const qc = useQueryClient();
  const lp = useListParams({ sortBy: 'supplier_name' });
  const [form, setForm] = useState({ open: false, supplier: null });
  const [removing, setRemoving] = useState(null);
  const params = { ...lp.params, ...farmParams };
  const q = useQuery({ queryKey: ['inventory', 'suppliers', params], queryFn: () => inventoryApi.suppliers(params), placeholderData: (p) => p });
  const del = useMutation({ mutationFn: (s) => inventoryApi.removeSupplier(s.supplier_id), onSuccess: () => { qc.invalidateQueries({ queryKey: ['inventory'] }); notify.success('Supplier removed.'); setRemoving(null); }, onError: (e) => { notify.error(e.message); setRemoving(null); } });
  const manage = can('suppliers.manage');
  return (
    <>
      <Stack direction="row" spacing={2} sx={{ mb: 2 }}>
        <TextField label="Search suppliers" value={lp.input} onChange={(e) => lp.setInput(e.target.value)} />
        <span style={{ flex: 1 }} />
        {manage && <Button variant="contained" startIcon={<AddIcon />} onClick={() => setForm({ open: true, supplier: null })}>Add supplier</Button>}
      </Stack>
      {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
      <DataTable rowKey="supplier_id" rows={q.data?.data} loading={q.isLoading} meta={q.data?.meta} page={lp.page} perPage={lp.perPage} onPage={lp.setPage} onPerPage={lp.setPerPage} emptyTitle="No suppliers yet" columns={[
        { key: 'supplier_name', label: 'Supplier', render: (r) => <strong>{r.supplier_name}</strong> }, { key: 'contact_person', label: 'Contact' }, { key: 'phone_number', label: 'Phone' }, { key: 'email', label: 'Email' },
        { key: 'status', label: 'Status', render: (r) => <StatusChip value={r.status} /> },
        ...(manage ? [{ key: 'a', label: '', align: 'right', render: (r) => (<Stack direction="row" justifyContent="flex-end">
          <IconButton size="small" aria-label={`Edit ${r.supplier_name}`} onClick={() => setForm({ open: true, supplier: r })}><EditIcon fontSize="small" /></IconButton>
          <IconButton size="small" aria-label={`Remove ${r.supplier_name}`} onClick={() => setRemoving(r)}><DeleteIcon fontSize="small" /></IconButton></Stack>) }] : [])]} />
      <SupplierFormDialog open={form.open} supplier={form.supplier} onClose={() => setForm({ open: false, supplier: null })} />
      <ConfirmDialog open={!!removing} danger title="Remove supplier?" confirmLabel="Remove" busy={del.isPending} message={`${removing?.supplier_name} will be hidden from lists. Past purchases keep their record.`} onCancel={() => setRemoving(null)} onConfirm={() => del.mutate(removing)} />
    </>
  );
}

export default function Inventory() {
  const { farmParams, farmId, selectedFarm } = useFarm();
  const [tab, setTab] = useState('stock');
  const [alert, setAlert] = useState('');
  const sum = useQuery({ queryKey: ['inventory', 'summary', farmParams], queryFn: () => inventoryApi.summary(farmParams).then((r) => r.data) });
  const s = sum.data;
  const goAlert = (a) => { setTab('stock'); setAlert(a); };
  return (
    <>
      <PageHeader title="Inventory" subtitle={selectedFarm ? selectedFarm.farm_name : 'All your farms'} />
      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid item xs={6} md={3}><KpiCard label="Active items" loading={sum.isLoading} value={fmtNumber(s?.total_items)} hint={`${fmtNumber(s?.out_of_stock_items)} out of stock`} /></Grid>
        <Grid item xs={6} md={3}><KpiCard label="Stock value" loading={sum.isLoading} value={fmtMoneyCompact(s?.total_value)} hint={fmtMoney(s?.total_value)} /></Grid>
        <Grid item xs={6} md={3}><Box onClick={() => goAlert('low')} sx={{ cursor: 'pointer', height: '100%' }}><KpiCard label="Low stock" loading={sum.isLoading} value={fmtNumber(s?.low_stock_items)} color="warning.main" hint="Click to filter" /></Box></Grid>
        <Grid item xs={6} md={3}><Box onClick={() => goAlert('expiring')} sx={{ cursor: 'pointer', height: '100%' }}><KpiCard label={`Expiring in ${s?.expiry_alert_days ?? 30} days`} loading={sum.isLoading} value={fmtNumber(s?.expiring_items)} color="warning.main" hint="Click to filter" /></Box></Grid>
        {(s?.by_category || []).length > 0 && (
          <Grid item xs={12}><ChartCard title="Stock value by category" subtitle="KES" height={220}>
            <ResponsiveContainer width="100%" height="100%"><BarChart data={s.by_category}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="category_name" fontSize={12} /><YAxis fontSize={12} tickFormatter={(v) => fmtNumber(v)} />
              <RTooltip formatter={(v) => fmtMoney(v)} /><Bar dataKey="stock_value" name="Value" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></ChartCard></Grid>)}
      </Grid>
      <Card><CardContent>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}><Tab value="stock" label="Stock" /><Tab value="moves" label="Movements" /><Tab value="suppliers" label="Suppliers" /></Tabs>
        {tab === 'stock' && <StockTab key={farmId} alert={alert} setAlert={setAlert} />}
        {tab === 'moves' && <MovementsTab key={farmId} />}
        {tab === 'suppliers' && <SuppliersTab key={farmId} />}
      </CardContent></Card>
    </>
  );
}
