import { Button, Stack, Typography } from '@mui/material';
import LockIcon from '@mui/icons-material/Lock';
import { Link } from 'react-router-dom';

export default function Forbidden() {
  return (
    <Stack alignItems="center" spacing={1} sx={{ py: 10 }}>
      <LockIcon color="disabled" sx={{ fontSize: 56 }} />
      <Typography variant="h5" component="h1">Access denied</Typography>
      <Typography color="text.secondary">Your role does not have access to this page.</Typography>
      <Button component={Link} to="/" variant="contained" sx={{ mt: 2 }}>Back to dashboard</Button>
    </Stack>
  );
}
