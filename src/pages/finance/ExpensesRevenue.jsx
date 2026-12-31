import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button, Card, CardContent, Chip, Grid, IconButton, MenuItem, Stack, Tab, Tabs, TextField } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ConfirmDialog, ErrorState, PageHeader } from '../../components/common';
import DataTable from '../../components/DataTable';
import FormDialog from '../../components/FormDialog';
import StatusChip from '../../components/StatusChip';
import { Field } from '../../components/fields';
import { financeApi } from '../../api/stock';
import { blocksApi } from '../../api/farms';
import { cyclesApi } from '../../api/production';
import { applyServerErrors, normalizeError } from '../../api/errors';
import { expenseSchema, revenueSchema, PAY_METHODS, REVENUE_SOURCES } from '../../utils/schemas4';
import { toPayload } from '../../utils/payload';
import { useAuth } from '../../auth/AuthContext';
import { useFarm } from '../../farm/FarmContext';
import { useNotify } from '../../notify/NotifyContext';
import { useListParams } from '../../hooks/useListParams';
import { fmtDate, fmtMoney, humanize, todayNairobi } from '../../utils/format';

const refresh = (qc) => ['finance', 'dashboard', 'expenses', 'revenue'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));

export function ExpenseFormDialog({ open, expense, onClose }) {
  const edit = !!expense;
  const qc = useQueryClient();
  const notify = useNotify();
  const { farms, farmId } = useFarm();
  const blank = { farm_id: '', category_id: '', expense_description: '', amount: '', payment_date: '', payment_method: '', reference_number: '', cycle_id: '', block_id: '' };
  const { control, handleSubmit, reset, setError, formState: { isSubmitting } } = useForm({ resolver: zodResolver(expenseSchema), defaultValues: blank });
  const [error, setErr] = useState('');
  const farm_id = useWatch({ control, name: 'farm_id' });
  const category_id = useWatch({ control, name: 'category_id' });
  const cycle_id = useWatch({ control, name: 'cycle_id' });
  const cats = useQuery({ queryKey: ['finance', 'categories'], queryFn: () => financeApi.expenseCategories().then((r) => r.data), enabled: open, staleTime: 3600000 });
  const cycles = useQuery({ queryKey: ['cycles', 'for-expense', farm_id], queryFn: async () => (await cyclesApi.list({ farm_id, per_page: 100 })).data.filter((c) => c.cycle_status !== 'CANCELLED'), enabled: open && !!farm_id });
  const blocks = useQuery({ queryKey: ['blocks', 'options', farm_id], queryFn: () => blocksApi.list({ farm_id, per_page: 100 }).then((r) => r.data), enabled: open && !!farm_id });
  const cat = (cats.data || []).find((c) => String(c.category_id) === String(category_id));

  useEffect(() => {
    if (!open) return;
    setErr('');
    reset(edit ? { ...blank, ...Object.fromEntries(Object.keys(blank).map((k) => [k, expense[k] == null ? '' : String(expense[k]).slice(0, k === 'payment_date' ? 10 : 9999)])) }
      : { ...blank, payment_date: todayNairobi(), farm_id: farmId || (farms.length === 1 ? farms[0].farm_id : '') });
  }, [open, expense]); // eslint-disable-line

  const blocked = cat?.is_inventory_backed ? 'Purchases in this category are recorded as stock received in Inventory. The cost is counted when the stock is used, so recording it here would count it twice.'
    : cat?.is_activity_backed && cycle_id ? 'Crop labour, equipment and similar costs belong on the production or harvest record. Remove the cycle to record it as a farm overhead.' : '';
  const submit = async (v) => {
    setErr('');
    const { farm_id: f, ...rest } = v;
    const body = toPayload(edit ? rest : v, ['category_id', 'amount'], edit ? ['cycle_id', 'block_id'] : []);
    try {
      edit ? await financeApi.updateExpense(expense.expense_id, body) : await financeApi.createExpense(body);
      refresh(qc); notify.success(edit ? 'Expense updated.' : 'Expense recorded.'); onClose();
    } catch (e) { const err = normalizeError(e); const left = applyServerErrors(setError, err, Object.keys(blank)); setErr(left.join(' ') || (err.errors.length ? '' : err.message)); }
  };
  return (
    <FormDialog open={open} title={edit ? 'Edit expense' : 'Record expense'} onClose={onClose} onSubmit={handleSubmit(submit)} submitting={isSubmitting || !!blocked} error={error} maxWidth="md">
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6}><Field control={control} name="farm_id" label="Farm" select disabled={edit} options={farms.map((f) => ({ value: f.farm_id, label: f.farm_name }))} /></Grid>
        <Grid item xs={12} sm={6}><Field control={control} name="category_id" label="Category" select options={(cats.data || []).map((c) => ({ value: String(c.category_id), label: c.category_name }))} /></Grid>
        {blocked && <Grid item xs={12}><Alert severity="warning">{blocked}</Alert></Grid>}
        <Grid item xs={12}><Field control={control} name="expense_description" label="Description" /></Grid>
        <Grid item xs={6} sm={4}><Field control={control} name="amount" label="Amount (KES)" inputProps={{ inputMode: 'decimal' }} /></Grid>
        <Grid item xs={6} sm={4}><Field control={control} name="payment_date" label="Date paid" type="date" inputProps={{ max: todayNairobi() }} /></Grid>
        <Grid item xs={6} sm={4}><Field control={control} name="payment_method" label="Method" select><MenuItem value="">—</MenuItem>{PAY_METHODS.map((m) => <MenuItem key={m} value={m}>{humanize(m)}</MenuItem>)}</Field></Grid>
        <Grid item xs={12} sm={4}><Field control={control} name="reference_number" label="Receipt / reference" /></Grid>
        <Grid item xs={12} sm={4}><Field control={control} name="cycle_id" label="Charge to crop cycle" select disabled={!farm_id} helperText="Blank = farm overhead (counted against net profit)"><MenuItem value="">None (overhead)</MenuItem>{(cycles.data || []).map((c) => <MenuItem key={c.cycle_id} value={c.cycle_id}>{c.crop_name} · {c.block_name}</MenuItem>)}</Field></Grid>
        <Grid item xs={12} sm={4}><Field control={control} name="block_id" label="Block (optional)" select disabled={!farm_id}><MenuItem value="">—</MenuItem>{(blocks.data || []).map((b) => <MenuItem key={b.block_id} value={b.block_id}>{b.block_name}</MenuItem>)}</Field></Grid>
      </Grid>
    </FormDialog>
  );
}

function RevenueFormDialog({ open, onClose }) {
  const qc = useQueryClient();
  const notify = useNotify();
  const { farms, farmId } = useFarm();
  const blank = { farm_id: '', revenue_source: 'BYPRODUCT_SALE', description: '', total_amount: '', transaction_date: '', payment_status: 'PAID', cycle_id: '' };
  const { control, handleSubmit, reset, setError, formState: { isSubmitting } } = useForm({ resolver: zodResolver(revenueSchema), defaultValues: blank });
  const [error, setErr] = useState('');
  const farm_id = useWatch({ control, name: 'farm_id' });
  const cycles = useQuery({ queryKey: ['cycles', 'for-revenue', farm_id], queryFn: () => cyclesApi.list({ farm_id, per_page: 100 }).then((r) => r.data), enabled: open && !!farm_id });
  useEffect(() => { if (open) { setErr(''); reset({ ...blank, transaction_date: todayNairobi(), farm_id: farmId || (farms.length === 1 ? farms[0].farm_id : '') }); } }, [open]); // eslint-disable-line
  const submit = async (v) => {
    setErr('');
    try { await financeApi.createRevenue(toPayload(v, ['total_amount'])); refresh(qc); notify.success('Revenue recorded.'); onClose(); }
    catch (e) { const err = normalizeError(e); const left = applyServerErrors(setError, err, Object.keys(blank)); setErr(left.join(' ') || (err.errors.length ? '' : err.message)); }
  };
  return (
    <FormDialog open={open} title="Record other income" onClose={onClose} onSubmit={handleSubmit(submit)} submitting={isSubmitting} error={err}>
      <Alert severity="info">Crop sales are recorded on the harvest, under Harvests &amp; sales. Use this for by-products, services and grants.</Alert>
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6}><Field control={control} name="farm_id" label="Farm" select options={farms.map((f) => ({ value: f.farm_id, label: f.farm_name }))} /></Grid>
        <Grid item xs={12} sm={6}><Field control={control} name="revenue_source" label="Source" select options={REVENUE_SOURCES.map((s) => ({ value: s, label: humanize(s) }))} /></Grid>
        <Grid item xs={12}><Field control={control} name="description" label="Description" /></Grid>
        <Grid item xs={6} sm={4}><Field control={control} name="total_amount" label="Amount (KES)" inputProps={{ inputMode: 'decimal' }} /></Grid>
        <Grid item xs={6} sm={4}><Field control={control} name="transaction_date" label="Date" type="date" inputProps={{ max: todayNairobi() }} /></Grid>
        <Grid item xs={12} sm={4}><Field control={control} name="payment_status" label="Payment" select options={[{ value: 'PAID', label: 'Paid' }, { value: 'PARTIAL', label: 'Partly paid' }, { value: 'PENDING', label: 'Pending' }]} /></Grid>
        <Grid item xs={12}><Field control={control} name="cycle_id" label="Related crop cycle (optional)" select disabled={!farm_id}><MenuItem value="">—</MenuItem>{(cycles.data || []).map((c) => <MenuItem key={c.cycle_id} value={c.cycle_id}>{c.crop_name} · {c.block_name}</MenuItem>)}</Field></Grid>
      </Grid>
    </FormDialog>
  );
}

function ExpensesTab() {
  const { can } = useAuth();
  const { farmParams } = useFarm();
  const notify = useNotify();
  const qc = useQueryClient();
  const lp = useListParams({ sortBy: 'payment_date', sortDir: 'desc' });
  const [type, setType] = useState('');
  const [form, setForm] = useState({ open: false, expense: null });
  const [removing, setRemoving] = useState(null);
  const params = { ...lp.params, ...farmParams, type: type || undefined };
  const q = useQuery({ queryKey: ['expenses', params], queryFn: () => financeApi.expenses(params), placeholderData: (p) => p });
  const del = useMutation({ mutationFn: (e) => financeApi.removeExpense(e.expense_id), onSuccess: () => { refresh(qc); notify.success('Expense deleted.'); setRemoving(null); }, onError: (e) => { notify.error(e.message); setRemoving(null); } });
  const manage = can('expenses.update');
  const sum = q.data?.meta?.summary;
  return (
    <>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }} alignItems={{ sm: 'center' }}>
        <TextField label="Search" value={lp.input} onChange={(e) => lp.setInput(e.target.value)} />
        <TextField select label="Type" value={type} onChange={(e) => { setType(e.target.value); lp.setPage(1); }} sx={{ minWidth: 150 }}>
          <MenuItem value="">All</MenuItem><MenuItem value="DIRECT">Direct (crop)</MenuItem><MenuItem value="OVERHEAD">Overhead</MenuItem></TextField>
        {sum && <Chip variant="outlined" label={`Total ${fmtMoney(sum.total)} · direct ${fmtMoney(sum.direct)} · overhead ${fmtMoney(sum.overhead)}`} />}
        <span style={{ flex: 1 }} />
        {can('expenses.create') && <Button variant="contained" startIcon={<AddIcon />} onClick={() => setForm({ open: true, expense: null })}>Record expense</Button>}
      </Stack>
      {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
      <DataTable rowKey="expense_id" rows={q.data?.data} loading={q.isLoading} meta={q.data?.meta} page={lp.page} perPage={lp.perPage} onPage={lp.setPage} onPerPage={lp.setPerPage} sortBy={lp.sortBy} sortDir={lp.sortDir} onSort={lp.setSort} emptyTitle="No expenses recorded" columns={[
        { key: 'payment_date', label: 'Date', sortable: true, render: (r) => fmtDate(r.payment_date) }, { key: 'category_name', label: 'Category', sortable: true },
        { key: 'expense_description', label: 'Description' },
        { key: 'expense_type', label: 'Charged to', render: (r) => (r.expense_type === 'DIRECT' ? <Chip size="small" label={r.cycle_name || 'Crop'} /> : <Chip size="small" variant="outlined" label="Overhead" />) },
        { key: 'amount', label: 'Amount', sortable: true, align: 'right', render: (r) => fmtMoney(r.amount) }, { key: 'recorded_by_name', label: 'By' },
        ...(manage ? [{ key: 'a', label: '', align: 'right', render: (r) => (<Stack direction="row" justifyContent="flex-end">
          <IconButton size="small" aria-label={`Edit expense ${r.expense_description}`} onClick={() => setForm({ open: true, expense: r })}><EditIcon fontSize="small" /></IconButton>
          <IconButton size="small" aria-label={`Delete expense ${r.expense_description}`} onClick={() => setRemoving(r)}><DeleteIcon fontSize="small" /></IconButton></Stack>) }] : [])]} />
      <ExpenseFormDialog open={form.open} expense={form.expense} onClose={() => setForm({ open: false, expense: null })} />
      <ConfirmDialog open={!!removing} danger title="Delete expense?" confirmLabel="Delete" busy={del.isPending} message="It is removed from totals but kept in the audit trail." onCancel={() => setRemoving(null)} onConfirm={() => del.mutate(removing)} />
    </>
  );
}

function RevenueTab() {
  const { can } = useAuth();
  const { farmParams } = useFarm();
  const lp = useListParams({ sortBy: 'transaction_date', sortDir: 'desc' });
  const [adding, setAdding] = useState(false);
  const params = { ...lp.params, ...farmParams };
  const q = useQuery({ queryKey: ['revenue', params], queryFn: () => financeApi.revenue(params), placeholderData: (p) => p });
  const total = q.data?.meta?.summary?.total;
  return (
    <>
      <Stack direction="row" spacing={2} sx={{ mb: 2 }} alignItems="center">
        {total != null && <Chip variant="outlined" label={`Total revenue ${fmtMoney(total)}`} />}
        <span style={{ flex: 1 }} />
        {can('revenue.create') && <Button variant="contained" startIcon={<AddIcon />} onClick={() => setAdding(true)}>Record other income</Button>}
      </Stack>
      {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
      <DataTable rowKey="revenue_id" rows={q.data?.data} loading={q.isLoading} meta={q.data?.meta} page={lp.page} perPage={lp.perPage} onPage={lp.setPage} onPerPage={lp.setPerPage} sortBy={lp.sortBy} sortDir={lp.sortDir} onSort={lp.setSort} emptyTitle="No revenue recorded" columns={[
        { key: 'transaction_date', label: 'Date', sortable: true, render: (r) => fmtDate(r.transaction_date) },
        { key: 'revenue_source', label: 'Source', render: (r) => (r.revenue_source === 'CROP_SALE' ? <Chip size="small" color="primary" label="Crop sale" /> : humanize(r.revenue_source)) },
        { key: 'description', label: 'Description', render: (r) => r.description || r.cycle_name || '—' },
        { key: 'total_amount', label: 'Amount', sortable: true, align: 'right', render: (r) => fmtMoney(r.total_amount) },
        { key: 'payment_status', label: 'Payment', render: (r) => <StatusChip value={r.payment_status === 'PAID' ? 'APPROVED' : r.payment_status === 'PARTIAL' ? 'SUBMITTED' : 'DRAFT'} /> }]} />
      <RevenueFormDialog open={adding} onClose={() => setAdding(false)} />
    </>
  );
}

export default function ExpensesRevenue() {
  const { can } = useAuth();
  const { farmId, selectedFarm } = useFarm();
  const [tab, setTab] = useState('expenses');
  return (
    <>
      <PageHeader title="Expenses & revenue" subtitle={selectedFarm ? selectedFarm.farm_name : 'All your farms'} />
      <Card><CardContent>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
          <Tab value="expenses" label="Expenses" />{can('revenue.view') && <Tab value="revenue" label="Revenue" />}
        </Tabs>
        {tab === 'expenses' && <ExpensesTab key={farmId} />}
        {tab === 'revenue' && <RevenueTab key={farmId} />}
      </CardContent></Card>
    </>
  );
}
