import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { Route, Routes } from 'react-router-dom';
import { http, bare } from '../api/client';
import { tokenStore } from '../api/tokenStore';
import { PublicOnly, RequireAuth, RequirePermission } from './guards';
import Login from '../pages/Login';
import Dashboard from '../pages/Dashboard';
import { ok, PROFILE, renderApp } from '../test/utils';
import { useAuth } from './AuthContext';

let mock, bareMock;
beforeEach(() => { mock = new MockAdapter(http); bareMock = new MockAdapter(bare); });
afterEach(() => { mock.restore(); bareMock.restore(); tokenStore.clear(); });

function Routes_() {
  return (
    <Routes>
      <Route element={<PublicOnly />}><Route path="/login" element={<Login />} /></Route>
      <Route element={<RequireAuth />}>
        <Route path="/" element={<p>HOME</p>} />
        <Route path="/change-password" element={<p>CHANGE</p>} />
        <Route path="/secret" element={<RequirePermission permission="users.create"><p>SECRET</p></RequirePermission>} />
      </Route>
    </Routes>
  );
}

describe('auth flow', () => {
  it('redirects anonymous visitors to the login page', async () => {
    renderApp(<Routes_ />, { route: '/' });
    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument();
  });

  it('validates the login form before calling the API', async () => {
    renderApp(<Routes_ />, { route: '/login' });
    await userEvent.click(await screen.findByRole('button', { name: /^sign in$/i }));
    expect(await screen.findByText(/enter your username or email/i)).toBeInTheDocument();
    expect(mock.history.post).toHaveLength(0);
  });

  it('logs in, stores tokens and lands on the home page', async () => {
    mock.onPost('/auth/login').reply(200, ok({ access_token: 'a', refresh_token: 'r', user: {} }));
    mock.onGet('/auth/profile').reply(200, ok(PROFILE));
    renderApp(<Routes_ />, { route: '/login' });
    await userEvent.type(await screen.findByLabelText(/username or email/i), 'wanjiru');
    await userEvent.type(screen.getByLabelText(/^password/i), 'Secret123');
    await userEvent.click(screen.getByLabelText(/keep me signed in/i));
    await userEvent.click(screen.getByRole('button', { name: /^sign in$/i }));
    expect(await screen.findByText('HOME')).toBeInTheDocument();
    expect(JSON.parse(mock.history.post[0].data)).toEqual({ identifier: 'wanjiru', password: 'Secret123' });
    expect(localStorage.getItem('fms.refresh')).toBe('r');
  });

  it('shows the server message for bad credentials', async () => {
    mock.onPost('/auth/login').reply(401, { success: false, message: 'Invalid username or password', errors: [] });
    renderApp(<Routes_ />, { route: '/login' });
    await userEvent.type(await screen.findByLabelText(/username or email/i), 'x');
    await userEvent.type(screen.getByLabelText(/^password/i), 'y');
    await userEvent.click(screen.getByRole('button', { name: /^sign in$/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid username or password/i);
  });

  it('restores the session from a stored refresh token', async () => {
    tokenStore.setTokens({ access_token: null, refresh_token: 'r' }, false);
    mock.onGet('/auth/profile').replyOnce(401, {}).onGet('/auth/profile').reply(200, ok(PROFILE));
    bareMock.onPost('/auth/refresh').reply(200, ok({ access_token: 'n', refresh_token: 'r2' }));
    renderApp(<Routes_ />, { route: '/' });
    expect(await screen.findByText('HOME')).toBeInTheDocument();
  });

  it('forces the change-password page when required', async () => {
    tokenStore.setTokens({ access_token: 'a', refresh_token: 'r' }, false);
    mock.onGet('/auth/profile').reply(200, ok({ ...PROFILE, must_change_password: true }));
    renderApp(<Routes_ />, { route: '/' });
    expect(await screen.findByText('CHANGE')).toBeInTheDocument();
  });

  it('shows Access denied when a permission is missing', async () => {
    tokenStore.setTokens({ access_token: 'a', refresh_token: 'r' }, false);
    mock.onGet('/auth/profile').reply(200, ok(PROFILE));
    renderApp(<Routes_ />, { route: '/secret' });
    expect(await screen.findByRole('heading', { name: /access denied/i })).toBeInTheDocument();
    expect(screen.queryByText('SECRET')).not.toBeInTheDocument();
  });

  it('exposes can()/hasRole() from the profile', async () => {
    tokenStore.setTokens({ access_token: 'a', refresh_token: 'r' }, false);
    mock.onGet('/auth/profile').reply(200, ok(PROFILE));
    function Probe() { const { can, hasRole, status } = useAuth(); return <p>{status}|{String(can('farms.view'))}|{String(can('users.create'))}|{String(hasRole('OWNER'))}</p>; }
    renderApp(<Probe />);
    await waitFor(() => expect(screen.getByText('authenticated|true|false|true')).toBeInTheDocument());
  });
});

describe('dashboard', () => {
  it('renders KPIs and the attention panel from the overview', async () => {
    tokenStore.setTokens({ access_token: 'a', refresh_token: 'r' }, false);
    mock.onGet('/auth/profile').reply(200, ok(PROFILE));
    mock.onGet('/dashboard/overview').reply(200, ok({
      farms: { active_farms: 2, total_farm_acreage: 120 },
      production: { acreage_under_production: 45.5, active_cycles: 6, crops_cultivated: 3, crop_names: ['Maize', 'Beans'], harvest_kg_in_period: 1520, harvest_sessions_in_period: 4 },
      attention: { production_records_awaiting_approval: 3, low_stock_items: 0, overdue_tasks: 2 },
      financial: { revenue: 1500000, direct_costs: 400000, overheads: 100000, gross_profit: 1100000, net_profit: 1000000 },
    }));
    mock.onGet('/dashboard/harvest').reply(200, ok({ harvest_trend_monthly: [], quality_grades_kg: [] }));
    mock.onGet('/dashboard/financial').reply(403, { message: 'Denied' });
    renderApp(<Dashboard />);
    expect(await screen.findByText('Maize, Beans')).toBeInTheDocument();
    expect(screen.getByText('1,520 kg')).toBeInTheDocument();
    expect(screen.getByText('45.5 ac')).toBeInTheDocument();
    expect(screen.getByText('Records awaiting approval')).toBeInTheDocument();
    expect(screen.getByText('KES 1.1M')).toBeInTheDocument();
  });

  it('shows an error state with retry when the overview fails', async () => {
    tokenStore.setTokens({ access_token: 'a', refresh_token: 'r' }, false);
    mock.onGet('/auth/profile').reply(200, ok(PROFILE));
    mock.onGet(/\/dashboard\//).reply(500, { message: 'Boom' });
    renderApp(<Dashboard />);
    expect(await screen.findByText('Boom')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });
});
