import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../auth/AuthContext';

const FarmCtx = createContext(null);
const KEY = 'fms.farm';
const read = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };

export function FarmProvider({ children }) {
  const { profile } = useAuth();
  const farms = profile?.farms || [];
  const [farmId, setId] = useState(read);

  // keep selection valid: default to the only farm; drop stale ids
  useEffect(() => {
    if (!profile) return;
    if (farmId && !farms.some((f) => f.farm_id === farmId)) setId('');
    else if (!farmId && farms.length === 1) setId(farms[0].farm_id);
  }, [profile, farms, farmId]);

  const setFarmId = useCallback((id) => {
    setId(id || '');
    try { id ? localStorage.setItem(KEY, id) : localStorage.removeItem(KEY); } catch { /* ignore */ }
  }, []);

  const selectedFarm = farms.find((f) => f.farm_id === farmId) || null;
  const value = useMemo(() => ({
    farms, farmId, selectedFarm, setFarmId,
    farmParams: farmId ? { farm_id: farmId } : {},
  }), [farms, farmId, selectedFarm, setFarmId]);
  return <FarmCtx.Provider value={value}>{children}</FarmCtx.Provider>;
}
export const useFarm = () => {
  const v = useContext(FarmCtx);
  if (!v) throw new Error('useFarm must be used inside <FarmProvider>');
  return v;
};
