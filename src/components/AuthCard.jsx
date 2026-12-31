import { Box, Card, CardContent, Stack, Typography } from '@mui/material';
import SpaIcon from '@mui/icons-material/Spa';
import { APP_NAME } from '../config';

export default function AuthCard({ title, subtitle, children }) {
  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2, background: (t) => t.palette.mode === 'dark' ? 'linear-gradient(160deg,#0E1712,#16301f)' : 'linear-gradient(160deg,#E8F5E9,#C8E6C9)' }}>
      <Card sx={{ width: '100%', maxWidth: 420 }}>
        <CardContent sx={{ p: 4 }}>
          <Stack alignItems="center" spacing={1} sx={{ mb: 3 }}>
            <SpaIcon color="primary" sx={{ fontSize: 40 }} />
            <Typography variant="overline" color="text.secondary">{APP_NAME}</Typography>
            <Typography variant="h5" component="h1">{title}</Typography>
            {subtitle && <Typography variant="body2" color="text.secondary" align="center">{subtitle}</Typography>}
          </Stack>
          {children}
        </CardContent>
      </Card>
    </Box>
  );
}
