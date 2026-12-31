import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { http } from '../api/client';
import { tokenStore } from '../api/tokenStore';
import { ok, PROFILE, renderApp } from '../test/utils';
import Analytics from './analytics/Analytics';
import Reports from './reports/Reports';

const AGRO = { ...PROFILE, role: 'AGRONOMIST', permissions: ['dashboard.view', 'production.view', 'harvest.view', 'scouting.view'] };
const ADMIN = { ...PROFILE, role: 'ADMIN', permissions: ['dashboard.view', 'production.view', 'harvest.view', 'inventory.view', 'scouting.view', 'reports.view', 'reports.export'] };
const OWNER_VIEW = { ...PROFILE, role: 'OWNER', permissions: ['dashboard.view', 'reports.view'] };
const CATALOGUE = [
  { name: 'expenses', title: 'Farm Expenses Report', description: 'Direct and overhead expenses.', formats: ['json', 'csv', 'xlsx', 'pdf'], filters: ['farm_id', 'date_from', 'type'] },
  { name: 'inventory', title: 'Inventory Report', description: 'Stock on hand.', formats: ['json', 'csv', 'xlsx', 'pdf'], filters: ['farm_id', 'type'] }];
const REPORT = { title: 'Farm Expenses Report', filters: [{ label: 'Farm(s)', value: 'Naivasha Farm' }], generated_at: '2026-12-30T12:00:00', notes: [],
  sections: [{ title: 'Expenses', note: null, columns: [{ key: 'desc', label: 'Description', type: 'text' }, { key: 'amount', label: 'Amount', type: 'money' }], rows: [{ desc: 'Rent', amount: 5000 }], totals: { amount: 5000 } }] };
let mock;
const login = (p) => mock.onGet('/auth/profile').reply(200, ok(p));
beforeEach(() => { mock = new MockAdapter(http); tokenStore.setTokens({ access_token: 'a', refresh_token: 'r' }, false); });
afterEach(() => { mock.restore(); tokenStore.clear(); vi.restoreAllMocks(); });

describe('analytics', () => {
  it('shows only the sections the role may see, and no inventory or money tabs for an agronomist', async () => {
    login(AGRO);
    mock.onGet('/dashboard/production').reply(200, ok({ activities: { total: 12, completed: 8, pending: 3, awaiting_approval: 2, rejected: 1 }, activities_monthly: [], growth_stage_distribution: [], activities_by_type: [], yield_per_acre: [], actual_vs_expected_yield: [] }));
    renderApp(<Analytics />);
    expect(await screen.findByRole('tab', { name: 'Production' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Harvest & sales' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Inventory' })).not.toBeInTheDocument();
    expect(await screen.findByText('Awaiting approval')).toBeInTheDocument();
  });

  it('sends the financial year explicitly and switches tabs without leaking sales when the API omits them', async () => {
    login(ADMIN);
    mock.onGet('/dashboard/production').reply(200, ok({ activities: { total: 1 }, activities_monthly: [], growth_stage_distribution: [], activities_by_type: [], yield_per_acre: [], actual_vs_expected_yield: [] }));
    mock.onGet('/dashboard/harvest').reply(200, ok({ totals: { total_harvested_kg: 500, harvest_sessions: 4 }, harvest_by_crop_kg: [], harvest_trend_monthly: [], trend_crops: [], quality_grades_kg: [], sales: null }));
    renderApp(<Analytics />);
    await screen.findByRole('tab', { name: 'Harvest & sales' });
    expect(mock.history.get.find((g) => g.url === '/dashboard/production').params.financial_year).toMatch(/^20\d\d$/);
    await userEvent.click(screen.getByRole('tab', { name: 'Harvest & sales' }));
    expect(await screen.findByText('Harvest sessions')).toBeInTheDocument();
    expect(screen.queryByText('Sales revenue')).not.toBeInTheDocument();
  });
});

describe('reports', () => {
  it('lists the catalogue and previews a report with its totals row', async () => {
    login(ADMIN);
    mock.onGet('/reports').reply(200, ok(CATALOGUE));
    mock.onGet('/reports/expenses').reply(200, ok(REPORT));
    renderApp(<Reports />);
    await userEvent.click(await screen.findByText('Farm Expenses Report'));
    await userEvent.click(await screen.findByRole('button', { name: 'Preview' }));
    expect(await screen.findByText('Rent')).toBeInTheDocument();
    expect(screen.getAllByText('KES 5,000.00')).toHaveLength(2);
    expect(mock.history.get.find((g) => g.url === '/reports/expenses').params.format).toBe('json');
  });

  it('downloads a file in the chosen format with the period and filters, as an authenticated blob', async () => {
    login(ADMIN);
    URL.createObjectURL = () => 'blob:x'; URL.revokeObjectURL = () => {};
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    mock.onGet('/reports').reply(200, ok(CATALOGUE));
    mock.onGet('/reports/expenses').reply(200, new Blob(['pdf']), { 'content-disposition': 'attachment; filename="expenses_20261230_1200.pdf"' });
    renderApp(<Reports />);
    await userEvent.click(await screen.findByText('Farm Expenses Report'));
    await userEvent.click(await screen.findByRole('button', { name: 'PDF' }));
    await waitFor(() => expect(mock.history.get.some((g) => g.url === '/reports/expenses')).toBe(true));
    const p = mock.history.get.find((g) => g.url === '/reports/expenses').params;
    expect(p.format).toBe('pdf'); expect(p.financial_year).toMatch(/^20\d\d$/);
    expect(await screen.findByText(/downloaded expenses_20261230_1200\.pdf/i)).toBeInTheDocument();
  });

  it('a role that can view but not export gets previews only', async () => {
    login(OWNER_VIEW);
    mock.onGet('/reports').reply(200, ok(CATALOGUE));
    renderApp(<Reports />);
    await userEvent.click(await screen.findByText('Inventory Report'));
    expect(await screen.findByRole('button', { name: 'Preview' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'PDF' })).not.toBeInTheDocument();
    expect(screen.getByText(/can preview this report but not download/i)).toBeInTheDocument();
  });
});
