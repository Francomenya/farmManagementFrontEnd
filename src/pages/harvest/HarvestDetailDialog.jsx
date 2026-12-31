import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Grid, LinearProgress, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { ConfirmDialog, ErrorState } from '../../components/common';
import DataTable from '../../components/DataTable';
import StatusChip from '../../components/StatusChip';
import FormDialog from '../../components/FormDialog';
import { Field } from '../../components/fields';
import HarvestFormDialog from './HarvestFormDialog';
import { harvestApi } from '../../api/stock';
import { useAuth } from '../../auth/AuthContext';
import { useNotify } from '../../notify/NotifyContext';
import { applyServerErrors, normalizeError } from '../../api/errors';
import { saleSchema, PAY_METHODS } from '../../utils/schemas4';
import { toPayload } from '../../utils/payload';
import { fmtDate, fmtMoney, fmtNumber, humanize, todayNairobi } from '../../utils/format';

const Cell = ({ label, children, xs = 6, md = 3 }) => (<Grid item xs={xs} md={md}><Typography variant="caption" color="text.secondary">{label}</Typography><Typography variant="body2" component="div">{children ?? '—'}</Typography></Grid>);

function SaleForm({ open, harvest, onClose }) {
  const qc = useQueryClient();
  const notify = useNotify();
  const [error, setError_] = useState('');
  const blank = { customer_name: '', customer_phone: '', quantity_sold: '', selling_price_per_unit: '', sale_date: todayNairobi(), payment_method: '', amount_received: '' };
  const { control, handleSubmit, reset, setError, formState: { isSubmitting } } = useForm({ resolver: zodResolver(saleSchema), defaultValues: blank });
  const submit = async (v) => {
    setError_('');
    try {
      await harvestApi.addSale(harvest.harvest_id, toPayload(v, ['quantity_sold', 'selling_price_per_unit', 'amount_received']));
      ['harvests', 'dashboard', 'finance'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      notify.success('Sale recorded.'); reset(blank); onClose();
    } catch (e) { const err = normalizeError(e); const left = applyServerErrors(setError, err, Object.keys(blank)); setError_(left.join(' ') || (err.errors.length ? '' : err.message)); }
  };
  return (
    <FormDialog open={open} title="Record sale" onClose={onClose} onSubmit={handleSubmit(submit)} submitting={isSubmitting} error={error}>
      <Alert severity="info">{fmtNumber(harvest?.quantity_available, 3)} {harvest?.unit} still available to sell. Rejected produce is not saleable.</Alert>
      <Grid container spacing={2}>
        <Grid item xs={12} sm={7}><Field control={control} name="customer_name" label="Customer" autoFocus /></Grid>
        <Grid item xs={12} sm={5}><Field control={control} name="customer_phone" label="Phone (optional)" /></Grid>
        <Grid item xs={6}><Field control={control} name="quantity_sold" label={`Quantity (${harvest?.unit || ''})`} inputProps={{ inputMode: 'decimal' }} /></Grid>
        <Grid item xs={6}><Field control={control} name="selling_price_per_unit" label="Price per unit (KES)" inputProps={{ inputMode: 'decimal' }} /></Grid>
        <Grid item xs={6}><Field control={control} name="sale_date" label="Sale date" type="date" inputProps={{ max: todayNairobi() }} /></Grid>
        <Grid item xs={6}><Field control={control} name="payment_method" label="Payment method" select><MenuItem value="">—</MenuItem>{PAY_METHODS.map((m) => <MenuItem key={m} value={m}>{humanize(m)}</MenuItem>)}</Field></Grid>
        <Grid item xs={12}><Field control={control} name="amount_received" label="Amount received so far (KES)" inputProps={{ inputMode: 'decimal' }} helperText="Leave blank if unpaid. Status is worked out for you." /></Grid>
      </Grid>
    </FormDialog>
  );
}

function PaymentDialog({ sale, harvestId, onClose }) {
  const qc = useQueryClient();
  const notify = useNotify();
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const m = useMutation({
    mutationFn: () => harvestApi.payment(harvestId, sale.sale_id, { amount_received: Number(amount) }),
    onSuccess: () => { ['harvests', 'dashboard', 'finance'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); notify.success('Payment recorded.'); setAmount(''); onClose(); },
    onError: (e) => setError(e.message),
  });
  const bad = amount === '' || Number.isNaN(Number(amount)) || Number(amount) < 0 || Number(amount) > Number(sale?.total_amount);
  return (
    <Dialog open={!!sale} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Record payment</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <Typography variant="body2">{sale?.customer_name}: total {fmtMoney(sale?.total_amount)}, received {fmtMoney(sale?.amount_received)}.</Typography>
          <TextField label="Total received to date (KES)" value={amount} onChange={(e) => setAmount(e.target.value)} inputProps={{ inputMode: 'decimal' }}
            error={amount !== '' && bad} helperText="Enter the cumulative amount, not just today's payment." autoFocus />
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Cancel</Button><Button variant="contained" disabled={bad || m.isPending} onClick={() => m.mutate()}>Save</Button></DialogActions>
    </Dialog>
  );
}

export default function HarvestDetailDialog({ harvestId, onClose }) {
  const { can } = useAuth();
  const notify = useNotify();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [selling, setSelling] = useState(false);
  const [paying, setPaying] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const q = useQuery({ queryKey: ['harvests', 'detail', harvestId], queryFn: () => harvestApi.get(harvestId).then((r) => r.data), enabled: !!harvestId });
  const h = q.data;
  const showSales = can('sales.view');
  const sales = useQuery({ queryKey: ['harvests', 'sales', harvestId], queryFn: () => harvestApi.sales(harvestId), enabled: !!harvestId && showSales, retry: false });
  const refresh = () => ['harvests', 'dashboard', 'finance', 'cycles'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  const cancel = useMutation({ mutationFn: (s) => harvestApi.cancelSale(harvestId, s.sale_id), onSuccess: () => { refresh(); notify.success('Sale cancelled. The quantity is available again.'); setCancelling(null); }, onError: (e) => { notify.error(e.message); setCancelling(null); } });
  const del = useMutation({ mutationFn: () => harvestApi.remove(harvestId), onSuccess: () => { refresh(); notify.success('Harvest deleted.'); setDeleting(false); onClose(); }, onError: (e) => { notify.error(e.message); setDeleting(false); } });

  const t = sales.data?.meta?.totals;
  const pct = h && Number(h.saleable_quantity) > 0 ? Math.min(100, (Number(h.quantity_sold || 0) / Number(h.saleable_quantity)) * 100) : 0;
  return (
    <>
      <Dialog open={!!harvestId && !editing} onClose={onClose} fullWidth maxWidth="md">
        <DialogTitle>{h ? `${h.crop_name} harvest · ${fmtDate(h.harvest_date)}` : 'Harvest'}</DialogTitle>
        <DialogContent dividers>
          {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
          {h && (
            <Stack spacing={2}>
              <Grid container spacing={2}>
                <Cell label="Cycle">{h.cycle_name}</Cell><Cell label="Block">{h.block_name}</Cell>
                <Cell label="Harvested">{fmtNumber(h.quantity_harvested, 3)} {h.unit}</Cell><Cell label="Weight">{fmtNumber(h.quantity_kg, 1)} kg</Cell>
                <Cell label="Grade A">{fmtNumber(h.grade_a_quantity, 3)}</Cell><Cell label="Grade B">{fmtNumber(h.grade_b_quantity, 3)}</Cell>
                <Cell label="Grade C">{fmtNumber(h.grade_c_quantity, 3)}</Cell><Cell label="Rejected">{fmtNumber(h.rejected_quantity, 3)}</Cell>
                <Cell label="Saleable">{fmtNumber(h.saleable_quantity, 3)} {h.unit}</Cell><Cell label="Harvest labour">{fmtMoney(h.harvesting_labour_cost)}</Cell>
                <Cell label="Recorded by">{h.recorded_by_name}</Cell>
              </Grid>
              {h.quality_notes && <Typography variant="body2">Quality: {h.quality_notes}</Typography>}
              {h.remarks && <Typography variant="body2" color="text.secondary">{h.remarks}</Typography>}
              {showSales && (
                <>
                  <Divider />
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography variant="subtitle1" fontWeight={600}>Sales</Typography>
                    {can('sales.create') && <Button variant="contained" disabled={Number(h.quantity_available) <= 0} onClick={() => setSelling(true)}>Record sale</Button>}
                  </Stack>
                  <div>
                    <LinearProgress variant="determinate" value={pct} aria-label="Share sold" />
                    <Typography variant="caption" color="text.secondary">{fmtNumber(h.quantity_sold, 3)} of {fmtNumber(h.saleable_quantity, 3)} {h.unit} sold · {fmtNumber(h.quantity_available, 3)} available</Typography>
                  </div>
                  {sales.isError && <ErrorState error={sales.error} onRetry={sales.refetch} />}
                  <DataTable rowKey="sale_id" rows={sales.data?.data} loading={sales.isLoading} emptyTitle="No sales yet" columns={[
                    { key: 'sale_date', label: 'Date', render: (r) => fmtDate(r.sale_date) }, { key: 'customer_name', label: 'Customer' },
                    { key: 'quantity_sold', label: 'Quantity', align: 'right', render: (r) => fmtNumber(r.quantity_sold, 3) },
                    { key: 'total_amount', label: 'Total', align: 'right', render: (r) => fmtMoney(r.total_amount) },
                    { key: 'amount_outstanding', label: 'Outstanding', align: 'right', render: (r) => fmtMoney(r.amount_outstanding) },
                    { key: 'payment_status', label: 'Payment', render: (r) => (r.cancelled_at ? <StatusChip value="CANCELLED" /> : <StatusChip value={r.payment_status === 'PAID' ? 'APPROVED' : r.payment_status === 'PARTIAL' ? 'SUBMITTED' : 'DRAFT'} />) },
                    { key: 'actions', label: '', align: 'right', render: (r) => !r.cancelled_at && can('sales.create') && (
                      <Stack direction="row" justifyContent="flex-end">
                        {r.payment_status !== 'PAID' && <Button size="small" onClick={() => setPaying(r)}>Payment</Button>}
                        <Button size="small" color="error" onClick={() => setCancelling(r)}>Cancel</Button>
                      </Stack>) }]} />
                  {t && <Typography variant="body2" align="right">Revenue {fmtMoney(t.revenue)} · received {fmtMoney(t.received)} · <strong>outstanding {fmtMoney(t.outstanding)}</strong></Typography>}
                </>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          {h && can('harvest.update') && <Button color="error" onClick={() => setDeleting(true)}>Delete</Button>}
          <span style={{ flex: 1 }} />
          {h && can('harvest.update') && <Button onClick={() => setEditing(true)}>Edit</Button>}
          <Button onClick={onClose}>Close</Button>
        </DialogActions>
      </Dialog>
      <HarvestFormDialog open={editing} harvest={h} onClose={() => setEditing(false)} />
      <SaleForm open={selling} harvest={h} onClose={() => setSelling(false)} />
      <PaymentDialog sale={paying} harvestId={harvestId} onClose={() => setPaying(null)} />
      <ConfirmDialog open={!!cancelling} danger title="Cancel this sale?" confirmLabel="Cancel sale" busy={cancel.isPending}
        message="The quantity becomes available again and its revenue entry is removed. The history is kept." onCancel={() => setCancelling(null)} onConfirm={() => cancel.mutate(cancelling)} />
      <ConfirmDialog open={deleting} danger title="Delete this harvest?" confirmLabel="Delete" busy={del.isPending}
        message="Harvests that have active sales cannot be deleted; cancel the sales first." onCancel={() => setDeleting(false)} onConfirm={() => del.mutate()} />
    </>
  );
}
