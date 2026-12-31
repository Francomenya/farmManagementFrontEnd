import { Typography } from '@mui/material';
import { fmtMoney } from '../utils/format';
// Profit/loss coloured by sign.
export default function Money({ value, signed }) {
  const n = Number(value);
  const color = signed && !Number.isNaN(n) ? (n < 0 ? 'error.main' : 'success.main') : undefined;
  return <Typography component="span" variant="inherit" sx={{ color, whiteSpace: 'nowrap' }}>{fmtMoney(value)}</Typography>;
}
