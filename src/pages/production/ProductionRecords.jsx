import { Card, CardContent } from '@mui/material';
import { PageHeader } from '../../components/common';
import RecordsPanel from './RecordsPanel';
import { useAuth } from '../../auth/AuthContext';
import { useFarm } from '../../farm/FarmContext';

export default function ProductionRecords() {
  const { can } = useAuth();
  const { farmId, selectedFarm } = useFarm();
  return (
    <>
      <PageHeader title="Production records"
        subtitle={`${selectedFarm ? selectedFarm.farm_name : 'All your farms'} · ${can('production.approve') ? 'review and approve what agronomists submit' : 'field activities: draft, submit, approved by an admin'}`} />
      <Card><CardContent><RecordsPanel key={farmId} /></CardContent></Card>
    </>
  );
}
