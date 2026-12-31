import { useState } from 'react';
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import UserAvatar from './UserAvatar';
import { AppBar, Badge, Box, Chip, Divider, Drawer, IconButton, List, ListItemButton, ListItemIcon, ListItemText, ListSubheader, Menu, MenuItem, Select, Toolbar, Tooltip, Typography, useMediaQuery, useTheme } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import NotificationsIcon from '@mui/icons-material/Notifications';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import LightModeIcon from '@mui/icons-material/LightMode';
import SpaIcon from '@mui/icons-material/Spa';
import { useAuth } from '../auth/AuthContext';
import { useFarm } from '../farm/FarmContext';
import { useColorMode } from '../theme';
import { BUILT_BATCHES, NAV_GROUPS } from '../nav';
import { notificationsApi } from '../api/notifications';
import { initials, humanize } from '../utils/format';
import { APP_NAME } from '../config';

const WIDTH = 252;

function SideNav({ onNavigate }) {
  const { can } = useAuth();
  return (
    <Box component="nav" aria-label="Main navigation" sx={{ overflowY: 'auto', pb: 2 }}>
      {NAV_GROUPS.map((g) => {
        const items = g.items.filter((i) => can(i.permission));
        if (!items.length) return null;
        return (
          <List key={g.label} dense subheader={<ListSubheader sx={{ bgcolor: 'transparent', lineHeight: '30px' }}>{g.label}</ListSubheader>}>
            {items.map((i) => (
              <ListItemButton key={i.path} component={NavLink} to={i.path} end={i.path === '/'} onClick={onNavigate}
                sx={{ mx: 1, borderRadius: 2, '&.active': { bgcolor: 'primary.main', color: 'primary.contrastText', '& .MuiListItemIcon-root': { color: 'inherit' } } }}>
                <ListItemIcon sx={{ minWidth: 36 }}><i.icon fontSize="small" /></ListItemIcon>
                <ListItemText primary={i.label} />
                {!BUILT_BATCHES.includes(i.batch) && <Chip size="small" label={i.batch} sx={{ height: 18, fontSize: 10 }} />}
              </ListItemButton>
            ))}
          </List>
        );
      })}
    </Box>
  );
}

export default function Layout() {
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState(null);
  const nav = useNavigate();
  const { pathname } = useLocation();
  const { profile, logout, can } = useAuth();
  const { farms, farmId, setFarmId } = useFarm();
  const { mode, toggle } = useColorMode();

  const unread = useQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: () => notificationsApi.unreadCount().then((r) => r.data),
    enabled: can('notifications.view'),
    refetchInterval: 60000,
    retry: false,
  });
  const count = unread.data?.unread ?? 0;

  const drawer = (
    <Box sx={{ width: WIDTH, display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Toolbar sx={{ gap: 1 }}><SpaIcon color="primary" /><Typography fontWeight={700} noWrap>{APP_NAME}</Typography></Toolbar>
      <Divider />
      <SideNav onNavigate={() => setOpen(false)} />
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100%' }}>
      <AppBar position="fixed" sx={{ zIndex: (t) => t.zIndex.drawer + 1 }}>
        <Toolbar sx={{ gap: 1 }}>
          {!desktop && <IconButton color="inherit" edge="start" aria-label="Open menu" onClick={() => setOpen(true)}><MenuIcon /></IconButton>}
          <SpaIcon sx={{ display: { xs: 'none', md: 'block' } }} />
          <Typography variant="h6" noWrap sx={{ flexGrow: 1 }}>{APP_NAME}</Typography>
          {farms.length > 1 && (
            <Select size="small" value={farmId} displayEmpty onChange={(e) => setFarmId(e.target.value)} aria-label="Select farm"
              sx={{ color: '#fff', minWidth: 150, maxWidth: 220, '.MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,.5)' }, '.MuiSvgIcon-root': { color: '#fff' } }}>
              <MenuItem value="">All farms</MenuItem>
              {farms.map((f) => <MenuItem key={f.farm_id} value={f.farm_id}>{f.farm_name}</MenuItem>)}
            </Select>
          )}
          {farms.length === 1 && <Chip label={farms[0].farm_name} sx={{ color: '#fff', borderColor: 'rgba(255,255,255,.6)' }} variant="outlined" />}
          <Tooltip title={mode === 'dark' ? 'Light mode' : 'Dark mode'}>
            <IconButton color="inherit" onClick={toggle} aria-label="Toggle dark mode">{mode === 'dark' ? <LightModeIcon /> : <DarkModeIcon />}</IconButton>
          </Tooltip>
          {can('notifications.view') && (
            <Tooltip title="Notifications">
              <IconButton color="inherit" aria-label={`Notifications, ${count} unread`} onClick={() => nav('/notifications')}>
                <Badge badgeContent={count} color="secondary" max={99}><NotificationsIcon /></Badge>
              </IconButton>
            </Tooltip>
          )}
          <IconButton onClick={(e) => setAnchor(e.currentTarget)} aria-label="Account menu" size="small">
            <UserAvatar profile={profile} sx={{ width: 34, height: 34, bgcolor: 'secondary.main', color: '#1b1b1b', fontSize: 14 }} />
          </IconButton>
          <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
            <Box sx={{ px: 2, py: 1 }}>
              <Typography fontWeight={600}>{profile?.full_name}</Typography>
              <Typography variant="caption" color="text.secondary">{humanize(profile?.role)}</Typography>
            </Box>
            <Divider />
            <MenuItem onClick={() => { setAnchor(null); nav('/profile'); }}>My profile</MenuItem>
            <MenuItem onClick={() => { setAnchor(null); nav('/change-password'); }}>Change password</MenuItem>
            <MenuItem onClick={() => { setAnchor(null); logout(); }}>Sign out</MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>

      {desktop
        ? <Drawer variant="permanent" sx={{ width: WIDTH, flexShrink: 0, '& .MuiDrawer-paper': { width: WIDTH, boxSizing: 'border-box' } }} open>{drawer}</Drawer>
        : <Drawer variant="temporary" open={open} onClose={() => setOpen(false)} ModalProps={{ keepMounted: true }} sx={{ '& .MuiDrawer-paper': { width: WIDTH } }}>{drawer}</Drawer>}

      <Box component="main" key={pathname} sx={{ flexGrow: 1, minWidth: 0, p: { xs: 2, md: 3 } }}>
        <Toolbar />
        <Outlet />
      </Box>
    </Box>
  );
}
