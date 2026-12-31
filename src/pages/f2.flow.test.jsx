import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { Route, Routes } from 'react-router-dom';
import { http } from '../api/client';
import { tokenStore } from '../api/tokenStore';
import { ok, PROFILE, renderApp } from '../test/utils';
import Farms from './farm/Farms';
import FarmDetail from './farm/FarmDetail';
import Users from './users/Users';

const OWNER = { ...PROFILE, permissions: [...PROFILE.permissions, 'farms.create', 'farms.update', 'farms.assign_users', 'blocks.view', 'blocks.manage', 'users.view', 'users.create', 'users.update', 'users.assign_role', 'users.change_status', 'users.reset_password'] };
const meta = (n) => ({ meta: { page: 1, per_page: 20, total: n, total_pages: 1 } });
let mock;
beforeEach(() => { mock = new MockAdapter(http); tokenStore.setTokens({ access_token: 'a', refresh_token: 'r' }, false); mock.onGet('/auth/profile').reply(200, ok(OWNER)); });
afterEach(() => { mock.restore(); tokenStore.clear(); });

describe('farms', () => {
  it('lists farms and shows the New farm button for owners', async () => {
    mock.onGet('/farms').reply(200, ok([{ farm_id: 'f1', farm_name: 'Naivasha Farm', farm_code: 'NVS', county: 'Nakuru', total_acreage: 40, blocks_count: 3, active_cycles: 2, my_role: 'OWNER', status: 'ACTIVE' }], meta(1)));
    renderApp(<Farms />);
    expect(await screen.findByText('Naivasha Farm')).toBeInTheDocument();
    expect(screen.getByText('40 ac')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /new farm/i })).toBeInTheDocument();
  });

  it('hides the New farm button without farms.create', async () => {
    mock.onGet('/auth/profile').reply(200, ok({ ...OWNER, permissions: ['farms.view', 'dashboard.view'] }));
    mock.onGet('/farms').reply(200, ok([], meta(0)));
    renderApp(<Farms />);
    expect(await screen.findByText(/no farms yet/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /new farm/i })).not.toBeInTheDocument();
  });

  it('creates a farm: validates, posts a clean payload and shows server field errors', async () => {
    mock.onGet('/farms').reply(200, ok([], meta(0)));
    mock.onPost('/farms').replyOnce(422, { message: 'Validation failed', errors: [{ field: 'farm_name', message: 'A farm with that name already exists' }] })
      .onPost('/farms').reply(201, ok({ farm_id: 'f2' }));
    renderApp(<Farms />);
    await userEvent.click(await screen.findByRole('button', { name: /new farm/i }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: /save/i }));
    expect(await within(dialog).findByText(/enter the farm name/i)).toBeInTheDocument();
    expect(mock.history.post).toHaveLength(0);

    await userEvent.type(within(dialog).getByLabelText(/farm name/i), 'Naivasha Farm');
    await userEvent.type(within(dialog).getByLabelText(/total acreage/i), '40');
    await userEvent.click(within(dialog).getByRole('button', { name: /save/i }));
    expect(await within(dialog).findByText(/already exists/i)).toBeInTheDocument();
    expect(JSON.parse(mock.history.post[0].data)).toEqual({ farm_name: 'Naivasha Farm', total_acreage: 40, status: 'ACTIVE' });

    await userEvent.click(within(dialog).getByRole('button', { name: /save/i }));
    await waitFor(() => expect(mock.history.post).toHaveLength(2));
  });
});

describe('farm detail team', () => {
  it('removes a team member after confirmation', async () => {
    mock.onGet('/farms/f1').reply(200, ok({ farm_id: 'f1', farm_name: 'Naivasha Farm', farm_code: 'NVS', my_role: 'OWNER', status: 'ACTIVE', summary: { blocks_count: 1, active_cycles: 0, users_count: 1, blocks_acreage: 5 } }));
    mock.onGet('/blocks').reply(200, ok([], meta(0)));
    mock.onGet('/farms/f1/users').reply(200, ok([{ user_id: 'u9', full_name: 'Peter Otieno', username: 'potieno', role: 'AGRONOMIST', account_status: 'ACTIVE', assigned_at: '2026-12-01 08:00:00' }]));
    mock.onDelete('/farms/f1/users/u9').reply(200, ok(null));
    renderApp(<Routes><Route path="/farms/:id" element={<FarmDetail />} /></Routes>, { route: '/farms/f1' });
    await userEvent.click(await screen.findByRole('tab', { name: /team/i }));
    await userEvent.click(await screen.findByRole('button', { name: /remove peter otieno/i }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /^remove$/i }));
    await waitFor(() => expect(mock.history.delete).toHaveLength(1));
  });
});

describe('users', () => {
  const row = { user_id: 'u9', full_name: 'Peter Otieno', username: 'potieno', email: 'p@x.com', role: 'AGRONOMIST', account_status: 'ACTIVE', farms_count: 1, last_login: null };

  it('creates a user and shows the generated password once', async () => {
    mock.onGet('/users').reply(200, ok([], meta(0)));
    mock.onPost('/users').reply(201, ok({ user_id: 'u10', full_name: 'Jane Achieng', temporary_password: 'Xk29-abCD-77qz' }));
    renderApp(<Users />);
    await userEvent.click(await screen.findByRole('button', { name: /new user/i }));
    const d = await screen.findByRole('dialog');
    await userEvent.type(within(d).getByLabelText(/full name/i), 'Jane Achieng');
    await userEvent.type(within(d).getByLabelText(/username/i), 'jachieng');
    await userEvent.type(within(d).getByLabelText(/^email/i), 'jane@x.com');
    await userEvent.click(within(d).getByRole('button', { name: /create user/i }));
    expect(await screen.findByDisplayValue('Xk29-abCD-77qz')).toBeInTheDocument();
    const sent = JSON.parse(mock.history.post[0].data);
    expect(sent).toMatchObject({ full_name: 'Jane Achieng', username: 'jachieng', role: 'AGRONOMIST' });
    expect(sent.temporary_password).toBeUndefined();
  });

  it('suspends a user through the actions menu with confirmation', async () => {
    mock.onGet('/users').reply(200, ok([row], meta(1)));
    mock.onPatch('/users/u9/status').reply(200, ok({ ...row, account_status: 'SUSPENDED' }));
    renderApp(<Users />);
    await userEvent.click(await screen.findByRole('button', { name: /actions for peter otieno/i }));
    await userEvent.click(await screen.findByRole('menuitem', { name: /suspend/i }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /suspended/i }));
    await waitFor(() => expect(mock.history.patch).toHaveLength(1));
    expect(JSON.parse(mock.history.patch[0].data)).toEqual({ status: 'SUSPENDED' });
  });

  it('hides actions the role lacks', async () => {
    mock.onGet('/auth/profile').reply(200, ok({ ...OWNER, permissions: ['users.view'] }));
    mock.onGet('/users').reply(200, ok([row], meta(1)));
    renderApp(<Users />);
    await userEvent.click(await screen.findByRole('button', { name: /actions for peter otieno/i }));
    expect(screen.queryByRole('menuitem', { name: /suspend/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /new user/i })).not.toBeInTheDocument();
  });
});
