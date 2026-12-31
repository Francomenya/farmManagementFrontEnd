import DashboardIcon from '@mui/icons-material/Dashboard';
import NotificationsIcon from '@mui/icons-material/Notifications';
import AgricultureIcon from '@mui/icons-material/Agriculture';
import GrassIcon from '@mui/icons-material/Grass';
import EventIcon from '@mui/icons-material/Event';
import PeopleIcon from '@mui/icons-material/People';
import GridViewIcon from '@mui/icons-material/GridView';
import YardIcon from '@mui/icons-material/Yard';
import AutorenewIcon from '@mui/icons-material/Autorenew';
import AssignmentIcon from '@mui/icons-material/Assignment';
import ScaleIcon from '@mui/icons-material/Scale';
import InventoryIcon from '@mui/icons-material/Inventory2';
import PaymentsIcon from '@mui/icons-material/Payments';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import CloudIcon from '@mui/icons-material/Cloud';
import BugReportIcon from '@mui/icons-material/BugReport';
import TaskAltIcon from '@mui/icons-material/TaskAlt';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import InsightsIcon from '@mui/icons-material/Insights';
import DescriptionIcon from '@mui/icons-material/Description';

// `batch` marks which frontend batch builds the screen; 'F1' = available now.
export const NAV_GROUPS = [
  { label: 'Overview', items: [
    { path: '/', label: 'Dashboard', icon: DashboardIcon, permission: 'dashboard.view', batch: 'F1' },
    { path: '/notifications', label: 'Notifications', icon: NotificationsIcon, permission: 'notifications.view', batch: 'F1' },
  ] },
  { label: 'Farm', items: [
    { path: '/farms', label: 'Farms', icon: AgricultureIcon, permission: 'farms.view', batch: 'F2', blurb: 'Farms, team assignments and locations.' },
    { path: '/seasons', label: 'Seasons', icon: EventIcon, permission: 'farms.view', batch: 'F2', blurb: 'Growing seasons and financial years.' },
    { path: '/blocks', label: 'Blocks', icon: GridViewIcon, permission: 'blocks.view', batch: 'F2', blurb: 'Plots and blocks on each farm.' },
    { path: '/users', label: 'Users', icon: PeopleIcon, permission: 'users.view', batch: 'F2', blurb: 'Create users, assign roles, activate or suspend accounts.' },
  ] },
  { label: 'Production', items: [
    { path: '/crops', label: 'Crops', icon: GrassIcon, permission: 'crops.view', batch: 'F3', blurb: 'Crop catalogue, varieties and growth stages.' },
    { path: '/cycles', label: 'Crop cycles', icon: AutorenewIcon, permission: 'cycles.view', batch: 'F3', blurb: 'Planting-to-harvest cycles per block.' },
    { path: '/production-records', label: 'Production records', icon: AssignmentIcon, permission: 'production.view', batch: 'F3', blurb: 'Field activities with draft, submit and approval workflow.' },
  ] },
  { label: 'Stock & money', items: [
    { path: '/harvests', label: 'Harvests & sales', icon: ScaleIcon, permission: 'harvest.view', batch: 'F4', blurb: 'Harvest sessions, grades and sales.' },
    { path: '/inventory', label: 'Inventory', icon: InventoryIcon, permission: 'inventory.view', batch: 'F4', blurb: 'Items, stock movements, suppliers, low-stock and expiry.' },
    { path: '/expenses', label: 'Expenses & revenue', icon: PaymentsIcon, permission: 'expenses.view', batch: 'F4', blurb: 'Operational expenses and revenue records.' },
    { path: '/finance', label: 'Finance', icon: TrendingUpIcon, permission: 'finance.view_summary', batch: 'F4', blurb: 'Cost, profit and profitability by crop.' },
  ] },
  { label: 'Crop health & planning', items: [
    { path: '/weather', label: 'Weather', icon: CloudIcon, permission: 'weather.view', batch: 'F5', blurb: 'Current conditions, 7-day forecast and alerts.' },
    { path: '/crop-health', label: 'Crop health', icon: BugReportIcon, permission: 'pest_disease.view', batch: 'F5', blurb: 'Pest and disease library, scouting and treatments.' },
    { path: '/tasks', label: 'Tasks', icon: TaskAltIcon, permission: 'tasks.view', batch: 'F5', blurb: 'Assign and track farm tasks.' },
    { path: '/calendar', label: 'Calendar', icon: CalendarMonthIcon, permission: 'calendar.view', batch: 'F5', blurb: 'Upcoming and overdue farm activities.' },
  ] },
  { label: 'Insights', items: [
    { path: '/analytics', label: 'Analytics', icon: InsightsIcon, permission: 'dashboard.view', batch: 'F6', blurb: 'Production, harvest, crop-performance and financial analytics.' },
    { path: '/reports', label: 'Reports', icon: DescriptionIcon, permission: 'reports.view', batch: 'F6', blurb: 'Download reports as PDF, Excel or CSV.' },
  ] },
];

export const BUILT_BATCHES = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6'];
export const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);
export const PLANNED_ITEMS = ALL_NAV_ITEMS.filter((i) => !BUILT_BATCHES.includes(i.batch));
