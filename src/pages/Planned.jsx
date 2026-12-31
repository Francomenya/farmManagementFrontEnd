import { Card, CardContent, Chip, Typography } from '@mui/material';
import { PageHeader } from '../components/common';

const LABEL = { F2: 'Batch F2', F3: 'Batch F3', F4: 'Batch F4', F5: 'Batch F5', F6: 'Batch F6' };

export default function Planned({ item }) {
  return (
    <>
      <PageHeader title={item.label} />
      <Card><CardContent sx={{ textAlign: 'center', py: 8 }}>
        <item.icon color="primary" sx={{ fontSize: 56 }} />
        <Typography variant="h6" sx={{ mt: 1 }}>Coming in {LABEL[item.batch] || item.batch}</Typography>
        <Typography color="text.secondary" sx={{ mb: 2 }}>{item.blurb}</Typography>
        <Chip label="The backend endpoints for this screen are already available" size="small" color="primary" variant="outlined" />
      </CardContent></Card>
    </>
  );
}
