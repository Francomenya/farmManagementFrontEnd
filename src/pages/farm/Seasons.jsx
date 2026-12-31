import { Card, CardContent } from '@mui/material';
import { PageHeader } from '../../components/common';
import SeasonsPanel from './SeasonsPanel';
import { useFarm } from '../../farm/FarmContext';

export default function Seasons() {
  const { farmId, selectedFarm } = useFarm();
  return (
    <>
      <PageHeader title="Seasons" subtitle={`${selectedFarm ? selectedFarm.farm_name : 'All your farms'} · used to tag crop cycles and filter reports`} />
      <Card><CardContent><SeasonsPanel key={farmId} farmId={farmId || undefined} /></CardContent></Card>
    </>
  );
}
