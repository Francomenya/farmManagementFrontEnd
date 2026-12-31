import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Grid, Stack, TextField, Typography } from '@mui/material';
import { ErrorState, ConfirmDialog } from '../../components/common';
import StatusChip from '../../components/StatusChip';
import DataTable from '../../components/DataTable';
import RecordFormDialog from './RecordFormDialog';
import { productionApi } from '../../api/production';
import { useAuth } from '../../auth/AuthContext';
import { useNotify } from '../../notify/NotifyContext';
import { fmtDate, fmtDateTime, fmtMoney, fmtNumber } from '../../utils/format';

const Row = ({ label, children }) => (<Grid item xs={6} md={3}><Typography variant="caption" color="text.secondary">{label}</Typography><Typography variant="body2" component="div">{children ?? '—'}</Typography></Grid>);

export default function RecordDetailDialog({ recordId, onClose }) {
  const { can, profile } = useAuth();
  const notify = useNotify();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(null); // 'delete' | 'approve' | 'reject'
  const [text, setText] = useState('');
  const q = useQuery({ queryKey: ['production', 'detail', recordId], queryFn: () => productionApi.get(recordId).then((r) => r.data), enabled: !!recordId });
  const r = q.data;
  const done = (msg) => { qc.invalidateQueries({ queryKey: ['production'] }); qc.invalidateQueries({ queryKey: ['cycles'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); qc.invalidateQueries({ queryKey: ['inventory'] }); notify.success(msg); setConfirm(null); setText(''); };
  const fail = (e) => { notify.error(e.message); setConfirm(null); };
  const submit = useMutation({ mutationFn: () => productionApi.submit(recordId), onSuccess: () => done('Submitted for approval.'), onError: fail });
  const approve = useMutation({ mutationFn: () => productionApi.approve(recordId, text.trim()), onSuccess: () => done('Record approved.'), onError: fail });
  const reject = useMutation({ mutationFn: () => productionApi.reject(recordId, text.trim()), onSuccess: () => done('Record rejected.'), onError: fail });
  const remove = useMutation({ mutationFn: () => productionApi.remove(recordId), onSuccess: () => { done('Record deleted.'); onClose(); }, onError: fail });

  const mine = r && r.recorded_by === profile?.user_id;
  const st = r?.approval_status;
  const canEdit = r && ((can('production.edit_any') && st !== 'APPROVED') || (can('production.edit_any') && st === 'APPROVED') || (mine && can('production.edit_own') && ['DRAFT', 'REJECTED'].includes(st)));
  const canSubmit = r && ['DRAFT', 'REJECTED'].includes(st) && (mine || can('production.edit_any'));
  const canReview = r && st === 'SUBMITTED' && can('production.approve') && !mine;
  const canDelete = r && (can('production.delete') || (mine && can('production.edit_own') && ['DRAFT', 'REJECTED'].includes(st)));
  const busy = approve.isPending || reject.isPending || remove.isPending;

  return (
    <>
      <Dialog open={!!recordId && !editing} onClose={onClose} fullWidth maxWidth="md">
        <DialogTitle>{r ? `${r.activity_name} · ${fmtDate(r.activity_date)}` : 'Production record'}</DialogTitle>
        <DialogContent dividers>
          {q.isError && <ErrorState error={q.error} onRetry={q.refetch} />}
          {r && (
            <Stack spacing={2}>
              {st === 'REJECTED' && <Alert severity="error">Rejected{r.review_comment ? `: ${r.review_comment}` : ''}. Edit and resubmit.</Alert>}
              {st === 'APPROVED' && <Alert severity="success">Approved{r.reviewed_at ? ` on ${fmtDateTime(r.reviewed_at)}` : ''}. Costs are counted in the cycle and stock was issued.</Alert>}
              {st === 'SUBMITTED' && <Alert severity="warning">Awaiting approval. Costs and stock are not counted until approved.</Alert>}
              <Grid container spacing={2}>
                <Row label="Status"><StatusChip value={st} /></Row>
                <Row label="Cycle">{r.cycle_name}</Row>
                <Row label="Crop / block">{r.crop_name} · {r.block_name}</Row>
                <Row label="Recorded by">{r.recorded_by_name}</Row>
                <Row label="Labour">{r.labour_used != null ? `${fmtNumber(r.labour_used, 1)} person-days` : null}</Row>
                <Row label="Labour cost">{fmtMoney(r.labour_cost)}</Row>
                <Row label="Equipment cost">{fmtMoney(r.equipment_cost)}</Row>
                <Row label="Other cost">{fmtMoney(r.other_cost)}</Row>
              </Grid>
              {r.activity_description && <Typography variant="body2">{r.activity_description}</Typography>}
              {r.remarks && <Typography variant="body2" color="text.secondary">Remarks: {r.remarks}</Typography>}
              <Divider />
              <Typography variant="subtitle2">Inputs used</Typography>
              <DataTable rowKey="id" rows={r.inputs} emptyTitle="No inputs recorded" columns={[
                { key: 'item_name', label: 'Item', render: (i) => `${i.item_name}${i.brand_name ? ` (${i.brand_name})` : ''}` },
                { key: 'quantity_used', label: 'Quantity', align: 'right', render: (i) => `${fmtNumber(i.quantity_used, 3)} ${i.unit}` },
                { key: 'unit_cost', label: 'Unit cost', align: 'right', render: (i) => (i.unit_cost != null ? fmtMoney(i.unit_cost) : 'On approval') },
                { key: 'total_cost', label: 'Total', align: 'right', render: (i) => (i.total_cost != null ? fmtMoney(i.total_cost) : '—') }]} />
              <Typography variant="body2" align="right"><strong>Total cost: {fmtMoney(r.total_cost)}</strong>{!r.costs_counted && <Typography component="span" variant="caption" color="text.secondary"> (not counted until approved)</Typography>}</Typography>
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ flexWrap: 'wrap' }}>
          {canDelete && <Button color="error" onClick={() => setConfirm('delete')}>Delete</Button>}
          <span style={{ flex: 1 }} />
          {canEdit && <Button onClick={() => setEditing(true)}>Edit</Button>}
          {canSubmit && <Button variant="outlined" disabled={submit.isPending} onClick={() => submit.mutate()}>Submit for approval</Button>}
          {canReview && <Button color="error" onClick={() => setConfirm('reject')}>Reject</Button>}
          {canReview && <Button variant="contained" onClick={() => setConfirm('approve')}>Approve</Button>}
          <Button onClick={onClose}>Close</Button>
        </DialogActions>
      </Dialog>

      <RecordFormDialog open={editing} record={r} onClose={() => setEditing(false)} />

      <ConfirmDialog open={confirm === 'delete'} danger title="Delete this record?" confirmLabel="Delete" busy={busy}
        message={st === 'APPROVED' ? 'Its inputs will be returned to stock automatically and its costs removed from the cycle.' : 'The record will be removed from lists. Its history is kept.'}
        onCancel={() => setConfirm(null)} onConfirm={() => remove.mutate()} />
      <Dialog open={confirm === 'approve' || confirm === 'reject'} onClose={() => setConfirm(null)} fullWidth maxWidth="xs">
        <DialogTitle>{confirm === 'approve' ? 'Approve record' : 'Reject record'}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2 }}>{confirm === 'approve' ? 'Approving issues the listed inputs from stock at their average cost and counts the costs in the cycle. If any item lacks stock, nothing changes.' : 'The author is notified and can edit and resubmit.'}</Typography>
          <TextField fullWidth label={confirm === 'approve' ? 'Comment (optional)' : 'Reason (required)'} value={text} onChange={(e) => setText(e.target.value)} multiline minRows={2} inputProps={{ maxLength: 500 }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(null)}>Cancel</Button>
          <Button variant="contained" color={confirm === 'reject' ? 'error' : 'primary'} disabled={busy || (confirm === 'reject' && text.trim().length < 3)}
            onClick={() => (confirm === 'approve' ? approve : reject).mutate()}>{confirm === 'approve' ? 'Approve' : 'Reject'}</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
