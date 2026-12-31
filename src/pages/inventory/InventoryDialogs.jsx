import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Dialog, DialogActions, DialogContent, DialogTitle, Button, Grid, MenuItem, Typography } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import FormDialog from '../../components/FormDialog';
import { Field } from '../../components/fields';
import DataTable from '../../components/DataTable';
import { ErrorState } from '../../components/common';
import { itemSchema, supplierSchema, txSchema } from '../../utils/schemas4';
import { UNITS } from '../../utils/schemas3';
import { toPayload } from '../../utils/payload';
import { cyclesApi } from '../../api/production';
import { inventoryApi } from '../../api/stock';
import { applyServerErrors, normalizeError } from '../../api/errors';
import { useNotify } from '../../notify/NotifyContext';
import { useAuth } from '../../auth/AuthContext';
import { useFarm } from '../../farm/FarmContext';
import { fmtDate, fmtMoney, fmtNumber, humanize, todayNairobi } from '../../utils/format';

const refresh = (qc) => ['inventory', 'dashboard', 'production'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
const UnitOpts = () => UNITS.map(([c, n]) => <MenuItem key={c} value={c}>{n}</MenuItem>);

function useFormSubmit(fields, setError) {
  const [error, setErr] = useState('');
  const run = async (fn) => {
    setErr('');
    try { await fn(); return true; } catch (e) {
      const err = normalizeError(e);
      const left = applyServerErrors(setError, err, fields);
      setErr(left.join(' ') || (err.errors.length ? '' : err.message));
      return false;
    }
  };
  return [error, setErr, run];
}

export function ItemFormDialog({ open, item, defaultFarmId, onClose }) {
  const edit = !!item;
  const qc = useQueryClient();
  const notify = useNotify();
  const { farms } = useFarm();
  const blank = { farm_id: '', category_id: '', item_name: '', brand_name: '', product_description: '', unit_of_measure: 'KG', reorder_level: '', storage_location: '', expiry_date: '', opening_quantity: '', opening_unit_cost: '', status: 'ACTIVE' };
  const { control, handleSubmit, reset, setError, formState: { isSubmitting } } = useForm({ resolver: zodResolver(itemSchema), defaultValues: blank });
  const [error, setErr, run] = useFormSubmit(Object.keys(blank), setError);
  const cats = useQuery({ queryKey: ['inventory', 'categories'], queryFn: () => inventoryApi.categories().then((r) => r.data), enabled: open, staleTime: 3600000 });
  useEffect(() => {
    if (!open) return;
    setErr('');
    reset(edit ? Object.fromEntries(Object.keys(blank).map((k) => [k, item[k] == null ? blank[k] : String(item[k]).slice(0, k === 'expiry_date' ? 10 : 9999)]))
      : { ...blank, farm_id: defaultFarmId || (farms.length === 1 ? farms[0].farm_id : '') });
  }, [open, item]); // eslint-disable-line
  const submit = (v) => run(async () => {
    const { farm_id, opening_quantity, opening_unit_cost, ...rest } = v;
    const body = toPayload(edit ? rest : v, ['category_id', 'reorder_level', 'opening_quantity', 'opening_unit_cost']);
    edit ? await inventoryApi.updateItem(item.item_id, body) : await inventoryApi.createItem(body);
    refresh(qc); notify.success(edit ? 'Item updated.' : 'Item added.'); onClose();
  });
  return (
    <FormDialog open={open} title={edit ? 'Edit item' : 'Add inventory item'} onClose={onClose} onSubmit={handleSubmit(submit)} submitting={isSubmitting} error={error} maxWidth="md">
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6}><Field control={control} name="farm_id" label="Farm" select disabled={edit} options={farms.map((f) => ({ value: f.farm_id, label: f.farm_name }))} /></Grid>
        <Grid item xs={12} sm={6}><Field control={control} name="category_id" label="Category" select options={(cats.data || []).map((c) => ({ value: String(c.category_id), label: c.category_name }))} /></Grid>
        <Grid item xs={12} sm={6}><Field control={control} name="item_name" label="Item name" autoFocus /></Grid>
        <Grid item xs={12} sm={6}><Field control={control} name="brand_name" label="Brand" /></Grid>
        <Grid item xs={6} sm={3}><Field control={control} name="unit_of_measure" label="Unit" select>{UnitOpts()}</Field></Grid>
        <Grid item xs={6} sm={3}><Field control={control} name="reorder_level" label="Reorder level" inputProps={{ inputMode: 'decimal' }} helperText="Low-stock alert at or below" /></Grid>
        <Grid item xs={6} sm={3}><Field control={control} name="expiry_date" label="Expiry date" type="date" /></Grid>
        <Grid item xs={6} sm={3}><Field control={control} name="storage_location" label="Store" /></Grid>
        {!edit && <>
          <Grid item xs={6}><Field control={control} name="opening_quantity" label="Opening quantity" inputProps={{ inputMode: 'decimal' }} helperText="Stock already on hand" /></Grid>
          <Grid item xs={6}><Field control={control} name="opening_unit_cost" label="Cost per unit (KES)" inputProps={{ inputMode: 'decimal' }} /></Grid>
        </>}
        <Grid item xs={12} sm={8}><Field control={control} name="product_description" label="Description" /></Grid>
        {edit && <Grid item xs={12} sm={4}><Field control={control} name="status" label="Status" select options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }]} /></Grid>}
      </Grid>
    </FormDialog>
  );
}

export function SupplierFormDialog({ open, supplier, onClose }) {
  const edit = !!supplier;
  const qc = useQueryClient();
  const notify = useNotify();
  const { farms } = useFarm();
  const blank = { farm_id: '', supplier_name: '', contact_person: '', phone_number: '', email: '', physical_address: '' };
  const { control, handleSubmit, reset, setError, formState: { isSubmitting } } = useForm({ resolver: zodResolver(supplierSchema), defaultValues: blank });
  const [error, setErr, run] = useFormSubmit(Object.keys(blank), setError);
  useEffect(() => {
    if (!open) return;
    setErr('');
    reset(edit ? Object.fromEntries(Object.keys(blank).map((k) => [k, supplier[k] ?? ''])) : { ...blank, farm_id: farms.length === 1 ? farms[0].farm_id : '' });
  }, [open, supplier]); // eslint-disable-line
  const submit = (v) => run(async () => {
    const { farm_id, ...rest } = v;
    const body = toPayload(edit ? rest : v);
    edit ? await inventoryApi.updateSupplier(supplier.supplier_id, body) : await inventoryApi.createSupplier(body);
    qc.invalidateQueries({ queryKey: ['inventory'] }); notify.success(edit ? 'Supplier updated.' : 'Supplier added.'); onClose();
  });
  return (
    <FormDialog open={open} title={edit ? 'Edit supplier' : 'Add supplier'} onClose={onClose} onSubmit={handleSubmit(submit)} submitting={isSubmitting} error={error}>
      <Grid container spacing={2}>
        <Grid item xs={12}><Field control={control} name="farm_id" label="Farm" select disabled={edit} options={farms.map((f) => ({ value: f.farm_id, label: f.farm_name }))} /></Grid>
        <Grid item xs={12} sm={7}><Field control={control} name="supplier_name" label="Supplier" autoFocus /></Grid>
        <Grid item xs={12} sm={5}><Field control={control} name="contact_person" label="Contact person" /></Grid>
        <Grid item xs={6}><Field control={control} name="phone_number" label="Phone" /></Grid>
        <Grid item xs={6}><Field control={control} name="email" label="Email" type="email" /></Grid>
        <Grid item xs={12}><Field control={control} name="physical_address" label="Address" /></Grid>
      </Grid>
    </FormDialog>
  );
}

const TYPE_LABEL = { STOCK_IN: 'Stock received', STOCK_OUT: 'Issue stock', RETURN: 'Return to store', ADJUSTMENT: 'Stock adjustment', STOCK_TRANSFER: 'Transfer to another farm' };
const TYPE_PERM = { STOCK_IN: 'inventory.stock_in', STOCK_OUT: 'inventory.issue', RETURN: 'inventory.issue', STOCK_TRANSFER: 'inventory.issue', ADJUSTMENT: 'inventory.adjust' };
export const allowedTypes = (can) => Object.keys(TYPE_PERM).filter((t) => can(TYPE_PERM[t]));

export function MovementDialog({ open, defaultItem, defaultType, onClose }) {
  const qc = useQueryClient();
  const notify = useNotify();
  const { can } = useAuth();
  const { farms, farmParams } = useFarm();
  const types = allowedTypes(can);
  const blank = { transaction_type: 'STOCK_IN', item_id: '', quantity: '', transaction_date: '', unit_cost: '', supplier_id: '', reference_number: '', expiry_date: '', cycle_id: '', direction: '', reason: '', destination_farm_id: '', linked_transaction_id: '', remarks: '' };
  const { control, handleSubmit, reset, setError, formState: { isSubmitting } } = useForm({ resolver: zodResolver(txSchema), defaultValues: blank });
  const [error, setErr, run] = useFormSubmit(Object.keys(blank), setError);
  const type = useWatch({ control, name: 'transaction_type' });
  const item_id = useWatch({ control, name: 'item_id' });
  const items = useQuery({ queryKey: ['inventory', 'items', 'options', farmParams], queryFn: () => inventoryApi.items({ ...farmParams, per_page: 100, status: 'ACTIVE', sort_by: 'item_name' }).then((r) => r.data), enabled: open });
  const item = (items.data || []).find((i) => i.item_id === item_id) || (defaultItem?.item_id === item_id ? defaultItem : null);
  const suppliers = useQuery({ queryKey: ['inventory', 'suppliers', 'options', item?.farm_id], queryFn: () => inventoryApi.suppliers({ farm_id: item.farm_id, per_page: 100, status: 'ACTIVE' }).then((r) => r.data), enabled: open && type === 'STOCK_IN' && !!item });
  const cycles = useQuery({ queryKey: ['cycles', 'for-issue', item?.farm_id], queryFn: async () => (await cyclesApi.list({ farm_id: item.farm_id, per_page: 100 })).data.filter((c) => ['PLANNED', 'ACTIVE', 'HARVESTING'].includes(c.cycle_status)), enabled: open && type === 'STOCK_OUT' && !!item });
  const issues = useQuery({ queryKey: ['inventory', 'issues', item_id], queryFn: () => inventoryApi.transactions({ item_id, type: 'STOCK_OUT', per_page: 50 }).then((r) => r.data), enabled: open && type === 'RETURN' && !!item_id });

  useEffect(() => { if (open) { setErr(''); reset({ ...blank, transaction_type: defaultType || types[0] || 'STOCK_IN', item_id: defaultItem?.item_id || '', transaction_date: todayNairobi() }); } }, [open, defaultItem, defaultType]); // eslint-disable-line

  const submit = (v) => run(async () => {
    const body = toPayload(v, ['quantity', 'unit_cost']);
    body.farm_id = item.farm_id;
    for (const k of Object.keys(body)) if (body[k] === null) delete body[k];
    await inventoryApi.record(body);
    refresh(qc); notify.success(`${TYPE_LABEL[v.transaction_type]} recorded.`); onClose();
  });
  const otherFarms = farms.filter((f) => f.farm_id !== item?.farm_id);
  return (
    <FormDialog open={open} title="Record stock movement" onClose={onClose} onSubmit={handleSubmit(submit)} submitting={isSubmitting} error={error} submitLabel="Record" maxWidth="md">
      <Grid container spacing={2}>
        <Grid item xs={12} sm={5}><Field control={control} name="transaction_type" label="Movement" select options={types.map((t) => ({ value: t, label: TYPE_LABEL[t] }))} /></Grid>
        <Grid item xs={12} sm={7}><Field control={control} name="item_id" label="Item" select options={(items.data || []).map((i) => ({ value: i.item_id, label: `${i.item_name} (${fmtNumber(i.current_quantity, 2)} ${i.unit_of_measure})` }))} /></Grid>
        <Grid item xs={6} sm={4}><Field control={control} name="quantity" label={`Quantity${item ? ` (${item.unit_of_measure})` : ''}`} inputProps={{ inputMode: 'decimal' }} /></Grid>
        <Grid item xs={6} sm={4}><Field control={control} name="transaction_date" label="Date" type="date" inputProps={{ max: todayNairobi() }} /></Grid>
        {type === 'STOCK_IN' && <>
          <Grid item xs={6} sm={4}><Field control={control} name="unit_cost" label="Cost per unit (KES)" inputProps={{ inputMode: 'decimal' }} /></Grid>
          <Grid item xs={6} sm={4}><Field control={control} name="supplier_id" label="Supplier" select disabled={!item}><MenuItem value="">—</MenuItem>{(suppliers.data || []).map((s) => <MenuItem key={s.supplier_id} value={s.supplier_id}>{s.supplier_name}</MenuItem>)}</Field></Grid>
          <Grid item xs={6} sm={4}><Field control={control} name="reference_number" label="Invoice / reference" /></Grid>
          <Grid item xs={6} sm={4}><Field control={control} name="expiry_date" label="Expiry date" type="date" /></Grid>
        </>}
        {type === 'STOCK_OUT' && <>
          <Grid item xs={12} sm={6}><Field control={control} name="cycle_id" label="Used on cycle (optional)" select disabled={!item}><MenuItem value="">General use</MenuItem>{(cycles.data || []).map((c) => <MenuItem key={c.cycle_id} value={c.cycle_id}>{c.crop_name} · {c.block_name}</MenuItem>)}</Field></Grid>
          <Grid item xs={12}><Alert severity="info">Issued stock is costed at the item's average cost. Stock cannot go below zero.</Alert></Grid>
        </>}
        {type === 'RETURN' && <Grid item xs={12} sm={8}><Field control={control} name="linked_transaction_id" label="Issue being returned" select disabled={!item_id}
          options={(issues.data || []).map((t) => ({ value: t.transaction_id, label: `${fmtDate(t.transaction_date)} · ${fmtNumber(t.quantity, 3)} ${t.unit} issued` }))} helperText="Returned at the original cost" /></Grid>}
        {type === 'ADJUSTMENT' && <>
          <Grid item xs={6} sm={4}><Field control={control} name="direction" label="Direction" select options={[{ value: 'INCREASE', label: 'Increase stock' }, { value: 'DECREASE', label: 'Decrease stock' }]} /></Grid>
          <Grid item xs={12} sm={8}><Field control={control} name="reason" label="Reason (audited)" placeholder="e.g. stock-take difference" /></Grid>
        </>}
        {type === 'STOCK_TRANSFER' && <Grid item xs={12} sm={6}><Field control={control} name="destination_farm_id" label="Destination farm" select disabled={!item} options={otherFarms.map((f) => ({ value: f.farm_id, label: f.farm_name }))}
          helperText={otherFarms.length === 0 ? 'You need a second farm to transfer stock.' : undefined} /></Grid>}
        <Grid item xs={12}><Field control={control} name="remarks" label={type === 'STOCK_OUT' ? 'Purpose (required)' : 'Remarks'} multiline minRows={2} /></Grid>
      </Grid>
    </FormDialog>
  );
}

export function ItemHistoryDialog({ itemId, onClose }) {
  const q = useQuery({ queryKey: ['inventory', 'history', itemId], queryFn: () => inventoryApi.history(itemId, { per_page: 100 }), enabled: !!itemId });
  const it = q.data?.meta?.item;
  return (
    <Dialog open={!!itemId} onClose={onClose} fullWidth maxWidth="lg">
      <DialogTitle>{it ? `${it.item_name} · ledger` : 'Ledger'}</DialogTitle>
      <DialogContent dividers>
        {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
        {it && <Typography variant="body2" sx={{ mb: 2 }}>On hand: <strong>{fmtNumber(it.current_quantity, 3)} {it.unit_of_measure}</strong> · average cost {fmtMoney(it.average_unit_cost)} · value {fmtMoney(it.stock_value)}</Typography>}
        <DataTable rowKey="transaction_id" rows={q.data?.data} loading={q.isLoading} emptyTitle="No movements yet" columns={[
          { key: 'transaction_date', label: 'Date', render: (r) => fmtDate(r.transaction_date) },
          { key: 'transaction_type', label: 'Type', render: (r) => humanize(r.transaction_type) },
          { key: 'quantity_delta', label: 'Change', align: 'right', render: (r) => <span style={{ color: Number(r.quantity_delta) < 0 ? '#c62828' : '#2e7d32' }}>{Number(r.quantity_delta) > 0 ? '+' : ''}{fmtNumber(r.quantity_delta, 3)}</span> },
          { key: 'balance_after', label: 'Balance', align: 'right', render: (r) => fmtNumber(r.balance_after, 3) },
          { key: 'unit_cost', label: 'Unit cost', align: 'right', render: (r) => fmtMoney(r.unit_cost) },
          { key: 'supplier_name', label: 'Supplier' }, { key: 'recorded_by_name', label: 'By' },
          { key: 'note', label: 'Note', render: (r) => r.adjustment_reason || r.remarks || r.reference_number || '—' }]} />
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
    </Dialog>
  );
}
