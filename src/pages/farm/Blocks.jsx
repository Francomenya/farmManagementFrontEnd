import { Card, CardContent } from '@mui/material';
import { PageHeader } from '../../components/common';
import BlocksPanel from './BlocksPanel';
import { useFarm } from '../../farm/FarmContext';

export default function Blocks() {
  const { farmId, selectedFarm } = useFarm();
  return (
    <>
      <PageHeader title="Blocks" subtitle={selectedFarm ? selectedFarm.farm_name : 'All your farms'} />
      <Card><CardContent><BlocksPanel key={farmId} farmId={farmId || undefined} /></CardContent></Card>
    </>
  );
}
