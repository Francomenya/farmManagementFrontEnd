import { Chip } from '@mui/material';
import { humanize } from '../utils/format';

const COLORS = {
  ACTIVE: 'success', PLANNED: 'info', HARVESTING: 'warning', COMPLETED: 'default', FALLOW: 'warning',
  INACTIVE: 'default', ARCHIVED: 'default', SUSPENDED: 'error', REVOKED: 'default', CANCELLED: 'default',
  DRAFT: 'default', SUBMITTED: 'warning', APPROVED: 'success', REJECTED: 'error',
};
export default function StatusChip({ value }) {
  if (!value) return '—';
  const c = COLORS[value];
  return <Chip size="small" label={humanize(value)} color={c || 'default'} variant={!c || c === 'default' ? 'outlined' : 'filled'} />;
}
