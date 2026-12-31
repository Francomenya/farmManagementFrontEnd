import { Navigate, Route, Routes } from 'react-router-dom';
import { PublicOnly, RequireAuth, RequirePermission } from './auth/guards';
import Layout from './components/Layout';
import Login from './pages/Login';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import ChangePassword from './pages/ChangePassword';
import Dashboard from './pages/Dashboard';
import Notifications from './pages/Notifications';
import Profile from './pages/Profile';
import NotFound from './pages/NotFound';
import Planned from './pages/Planned';
import Farms from './pages/farm/Farms';
import FarmDetail from './pages/farm/FarmDetail';
import Blocks from './pages/farm/Blocks';
import Seasons from './pages/farm/Seasons';
import Users from './pages/users/Users';
import Crops from './pages/crops/Crops';
import CropDetail from './pages/crops/CropDetail';
import Cycles from './pages/crops/Cycles';
import CycleDetail from './pages/crops/CycleDetail';
import ProductionRecords from './pages/production/ProductionRecords';
import Harvests from './pages/harvest/Harvests';
import Inventory from './pages/inventory/Inventory';
import ExpensesRevenue from './pages/finance/ExpensesRevenue';
import Finance from './pages/finance/Finance';
import Weather from './pages/weather/Weather';
import CropHealth from './pages/health/CropHealth';
import Tasks from './pages/tasks/Tasks';
import Calendar from './pages/tasks/Calendar';
import Analytics from './pages/analytics/Analytics';
import Reports from './pages/reports/Reports';
import { PLANNED_ITEMS } from './nav';

export default function App() {
  return (
    <Routes>
      <Route element={<PublicOnly />}>
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
      </Route>
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route index element={<RequirePermission permission="dashboard.view"><Dashboard /></RequirePermission>} />
          <Route path="notifications" element={<RequirePermission permission="notifications.view"><Notifications /></RequirePermission>} />
          <Route path="profile" element={<Profile />} />
          <Route path="change-password" element={<ChangePassword />} />
          <Route path="farms" element={<RequirePermission permission="farms.view"><Farms /></RequirePermission>} />
          <Route path="farms/:id" element={<RequirePermission permission="farms.view"><FarmDetail /></RequirePermission>} />
          <Route path="blocks" element={<RequirePermission permission="blocks.view"><Blocks /></RequirePermission>} />
          <Route path="seasons" element={<RequirePermission permission="farms.view"><Seasons /></RequirePermission>} />
          <Route path="users" element={<RequirePermission permission="users.view"><Users /></RequirePermission>} />
          <Route path="crops" element={<RequirePermission permission="crops.view"><Crops /></RequirePermission>} />
          <Route path="crops/:id" element={<RequirePermission permission="crops.view"><CropDetail /></RequirePermission>} />
          <Route path="cycles" element={<RequirePermission permission="cycles.view"><Cycles /></RequirePermission>} />
          <Route path="cycles/:id" element={<RequirePermission permission="cycles.view"><CycleDetail /></RequirePermission>} />
          <Route path="production-records" element={<RequirePermission permission="production.view"><ProductionRecords /></RequirePermission>} />
          <Route path="harvests" element={<RequirePermission permission="harvest.view"><Harvests /></RequirePermission>} />
          <Route path="inventory" element={<RequirePermission permission="inventory.view"><Inventory /></RequirePermission>} />
          <Route path="expenses" element={<RequirePermission permission="expenses.view"><ExpensesRevenue /></RequirePermission>} />
          <Route path="finance" element={<RequirePermission permission="finance.view_summary"><Finance /></RequirePermission>} />
          <Route path="weather" element={<RequirePermission permission="weather.view"><Weather /></RequirePermission>} />
          <Route path="crop-health" element={<RequirePermission permission="pest_disease.view"><CropHealth /></RequirePermission>} />
          <Route path="tasks" element={<RequirePermission permission="tasks.view"><Tasks /></RequirePermission>} />
          <Route path="calendar" element={<RequirePermission permission="calendar.view"><Calendar /></RequirePermission>} />
          <Route path="analytics" element={<RequirePermission permission="dashboard.view"><Analytics /></RequirePermission>} />
          <Route path="reports" element={<RequirePermission permission="reports.view"><Reports /></RequirePermission>} />
          {PLANNED_ITEMS.map((i) => (
            <Route key={i.path} path={i.path.slice(1)} element={<RequirePermission permission={i.permission}><Planned item={i} /></RequirePermission>} />
          ))}
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
