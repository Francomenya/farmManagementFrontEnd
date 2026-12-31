import { Button, Stack, Typography } from '@mui/material';
import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <Stack alignItems="center" spacing={1} sx={{ py: 10 }}>
      <Typography variant="h2" color="primary">404</Typography>
      <Typography variant="h6" component="h1">Page not found</Typography>
      <Button component={Link} to="/" variant="contained" sx={{ mt: 2 }}>Go to dashboard</Button>
    </Stack>
  );
}
