import { Alert, Box, Button, Card, CardContent, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Skeleton, Stack, Typography } from '@mui/material';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import InboxIcon from '@mui/icons-material/Inbox';
import { Breadcrumbs, Link as MuiLink } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

export function PageHeader({ title, subtitle, actions, crumbs }) {
  return (
    <Box sx={{ mb: 3 }}>
      {crumbs?.length > 0 && (
        <Breadcrumbs sx={{ mb: 0.5 }} aria-label="breadcrumb">
          {crumbs.map((c, i) => c.to
            ? <MuiLink key={i} component={RouterLink} to={c.to} underline="hover" color="inherit">{c.label}</MuiLink>
            : <Typography key={i} color="text.primary">{c.label}</Typography>)}
        </Breadcrumbs>
      )}
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={1}>
        <Box>
          <Typography variant="h5" component="h1">{title}</Typography>
          {subtitle && <Typography variant="body2" color="text.secondary">{subtitle}</Typography>}
        </Box>
        {actions && <Stack direction="row" spacing={1} className="no-print">{actions}</Stack>}
      </Stack>
    </Box>
  );
}

export function KpiCard({ label, value, hint, icon: Icon, color = 'primary.main', loading }) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" color="text.secondary">{label}</Typography>
            {loading ? <Skeleton width={90} height={40} /> : <Typography variant="h5" sx={{ mt: 0.5, wordBreak: 'break-word' }}>{value}</Typography>}
            {hint && !loading && <Typography variant="caption" color="text.secondary">{hint}</Typography>}
          </Box>
          {Icon && <Box sx={{ color, opacity: 0.85 }} aria-hidden><Icon /></Box>}
        </Stack>
      </CardContent>
    </Card>
  );
}

export function ChartCard({ title, subtitle, children, loading, empty, height = 280 }) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Typography variant="subtitle1" fontWeight={600}>{title}</Typography>
        {subtitle && <Typography variant="caption" color="text.secondary">{subtitle}</Typography>}
        <Box sx={{ mt: 1.5, height }}>
          {loading ? <Skeleton variant="rounded" height="100%" />
            : empty ? <EmptyState compact title="No data for this period" />
            : children}
        </Box>
      </CardContent>
    </Card>
  );
}

export function EmptyState({ title = 'Nothing here yet', message, action, compact }) {
  return (
    <Box sx={{ textAlign: 'center', py: compact ? 4 : 8, color: 'text.secondary', height: compact ? '100%' : undefined, display: 'grid', placeItems: 'center' }}>
      <Box>
        <InboxIcon sx={{ fontSize: compact ? 32 : 48, opacity: 0.5 }} />
        <Typography variant={compact ? 'body2' : 'subtitle1'}>{title}</Typography>
        {message && <Typography variant="body2">{message}</Typography>}
        {action}
      </Box>
    </Box>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <Alert severity="error" icon={<ErrorOutlineIcon />} sx={{ my: 2 }}
      action={onRetry && <Button color="inherit" size="small" onClick={onRetry}>Retry</Button>}>
      {error?.message || 'Something went wrong.'}
    </Alert>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', danger, onConfirm, onCancel, busy }) {
  return (
    <Dialog open={open} onClose={onCancel} maxWidth="xs" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent><DialogContentText>{message}</DialogContentText></DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button onClick={onConfirm} disabled={busy} variant="contained" color={danger ? 'error' : 'primary'}>{confirmLabel}</Button>
      </DialogActions>
    </Dialog>
  );
}
