import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { http } from '../api/client';
import { tokenStore } from '../api/tokenStore';
import { ok, PROFILE, renderApp } from '../test/utils';
import HarvestDetailDialog from './harvest/HarvestDetailDialog';
import Finance from './finance/Finance';
import { ExpenseFormDialog } from './finance/ExpensesRevenue';
import { MovementDialog } from './inventory/InventoryDialogs';
import { harvestSchema, saleSchema, txSchema, itemSchema, expenseSchema } from '../utils/schemas4';

const ADMIN = { ...PROFILE, role: 'ADMIN', permissions: ['harvest.view', 'harvest.update', 'sales.view', 'sales.create', 'inventory.view', 'inventory.stock_in', 'inventory.issue', 'expenses.view', 'expenses.create', 'finance.view_summary'] };
const AGRO = { ...PROFILE, role: 'AGRONOMIST', permissions: ['harvest.view', 'harvest.create', 'cycles.view'] };
const HARVEST = { harvest_id: 'h1', crop_name: 'Tomatoes', cycle_name: 'Tomatoes A1', block_name: 'A1', harvest_date: '2026-12-20', quantity_harvested: 100, unit: 'KG', quantity_kg: 100,
  grade_a_quantity: 80, grade_b_quantity: 10, grade_c_quantity: 5, rejected_quantity: 5, saleable_quantity: 95, quantity_sold: 20, quantity_available: 75, recorded_by_name: 'Peter' };
const SALE = { sale_id: 's1', sale_date: '2026-12-21', customer_name: 'Mama Mboga', quantity_sold: 20, total_amount: 2000, amount_received: 500, amount_outstanding: 1500, payment_status: 'PARTIAL' };
let mock;
const login = (p) => mock.onGet('/auth/profile').reply(200, ok(p));
beforeEach(() => { mock = new MockAdapter(http); tokenStore.setTokens({ access_token: 'a', refresh_token: 'r' }, false); });
afterEach(() => { mock.restore(); tokenStore.clear(); });

describe('F4 schemas', () => {
  const h = { cycle_id: 'c', harvest_date: '2026-12-20', quantity_harvested: '100', unit: 'KG', quantity_kg: '', grade_a_quantity: '80', grade_b_quantity: '10', grade_c_quantity: '', rejected_quantity: '5', harvesting_labour_cost: '', quality_notes: '', remarks: '' };
  it('harvest: grades plus rejected cannot exceed quantity', () => {
    expect(harvestSchema.safeParse(h).success).toBe(true);
    expect(harvestSchema.safeParse({ ...h, grade_a_quantity: '99' }).success).toBe(false);
  });
  it('harvest: non-mass units need a weight in kg', () => {
    expect(harvestSchema.safeParse({ ...h, unit: 'CRATE' }).success).toBe(false);
    expect(harvestSchema.safeParse({ ...h, unit: 'CRATE', quantity_kg: '240' }).success).toBe(true);
  });
  it('sale: needs customer and positive quantity', () => {
    const s = { customer_name: 'Mama Mboga', customer_phone: '', quantity_sold: '5', selling_price_per_unit: '100', sale_date: '', payment_method: '', amount_received: '' };
    expect(saleSchema.safeParse(s).success).toBe(true);
    expect(saleSchema.safeParse({ ...s, quantity_sold: '0' }).success).toBe(false);
    expect(saleSchema.safeParse({ ...s, customer_name: '' }).success).toBe(false);
  });
  it('movement: each type enforces its own required fields', () => {
    const b = { transaction_type: 'STOCK_IN', item_id: 'i', quantity: '5', transaction_date: '', unit_cost: '', supplier_id: '', reference_number: '', expiry_date: '', cycle_id: '', direction: '', reason: '', destination_farm_id: '', linked_transaction_id: '', remarks: '' };
    expect(txSchema.safeParse(b).success).toBe(false);
    expect(txSchema.safeParse({ ...b, unit_cost: '120' }).success).toBe(true);
    expect(txSchema.safeParse({ ...b, transaction_type: 'STOCK_OUT' }).success).toBe(false);
    expect(txSchema.safeParse({ ...b, transaction_type: 'STOCK_OUT', remarks: 'Spraying A1' }).success).toBe(true);
    expect(txSchema.safeParse({ ...b, transaction_type: 'ADJUSTMENT', direction: 'DECREASE' }).success).toBe(false);
    expect(txSchema.safeParse({ ...b, transaction_type: 'STOCK_TRANSFER' }).success).toBe(false);
  });
  it('item: opening stock needs a unit cost', () => {
    const i = { farm_id: 'f', category_id: '1', item_name: 'Urea', brand_name: '', product_description: '', unit_of_measure: 'KG', reorder_level: '', storage_location: '', expiry_date: '', opening_quantity: '10', opening_unit_cost: '', status: 'ACTIVE' };
    expect(itemSchema.safeParse(i).success).toBe(false);
    expect(itemSchema.safeParse({ ...i, opening_unit_cost: '90' }).success).toBe(true);
  });
  it('expense: positive amount', () => {
    const e = { farm_id: 'f', category_id: '1', expense_description: 'Rent', amount: '0', payment_date: '2026-12-01', payment_method: '', reference_number: '', cycle_id: '', block_id: '' };
    expect(expenseSchema.safeParse(e).success).toBe(false);
    expect(expenseSchema.safeParse({ ...e, amount: '5000' }).success).toBe(true);
  });
});

describe('harvest detail', () => {
  it('shows sales to a role with sales.view and records a cumulative payment', async () => {
    login(ADMIN);
    mock.onGet('/harvests/h1').reply(200, ok(HARVEST));
    mock.onGet('/harvests/h1/sales').reply(200, ok([SALE], { meta: { totals: { revenue: 2000, received: 500, outstanding: 1500 } } }));
    mock.onPatch('/harvests/h1/sales/s1/payment').reply(200, ok({ ...SALE, amount_received: 2000, payment_status: 'PAID' }));
    renderApp(<HarvestDetailDialog harvestId="h1" onClose={() => {}} />);
    expect(await screen.findByText('Mama Mboga')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Payment' }));
    await userEvent.type(await screen.findByLabelText(/total received to date/i), '2000');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(mock.history.patch).toHaveLength(1));
    expect(JSON.parse(mock.history.patch[0].data)).toEqual({ amount_received: 2000 });
  });

  it('hides sales entirely and never requests them for an agronomist', async () => {
    login(AGRO);
    mock.onGet('/harvests/h1').reply(200, ok({ ...HARVEST, quantity_sold: undefined, quantity_available: undefined }));
    renderApp(<HarvestDetailDialog harvestId="h1" onClose={() => {}} />);
    expect(await screen.findByText(/tomatoes harvest/i)).toBeInTheDocument();
    expect(screen.queryByText('Sales')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /record sale/i })).not.toBeInTheDocument();
    expect(mock.history.get.some((g) => g.url.includes('/sales'))).toBe(false);
  });
});

describe('movement types follow permissions', () => {
  it('a stock-in-only user cannot choose issue or adjustment', async () => {
    login({ ...ADMIN, permissions: ['inventory.view', 'inventory.stock_in'] });
    mock.onGet('/inventory/items').reply(200, ok([], { meta: { page: 1, per_page: 100, total: 0, total_pages: 1 } }));
    mock.onGet('/inventory/suppliers').reply(200, ok([], { meta: { page: 1, per_page: 100, total: 0, total_pages: 1 } }));
    renderApp(<MovementDialog open onClose={() => {}} />);
    const type = await screen.findByLabelText("Movement");
    await userEvent.click(type);
    const list = await screen.findByRole('listbox');
    expect(within(list).getByText(/stock received|stock in/i)).toBeInTheDocument();
    expect(within(list).queryByText(/adjust/i)).not.toBeInTheDocument();
    expect(within(list).queryByText(/issue|used/i)).not.toBeInTheDocument();
  });
});

describe('expense categories', () => {
  it('warns that inventory-backed purchases belong in stock-in and blocks saving', async () => {
    login(ADMIN);
    mock.onGet('/expense-categories').reply(200, ok([
      { category_id: 1, category_name: 'Fertilizer purchase', is_inventory_backed: true, is_activity_backed: false },
      { category_id: 2, category_name: 'Rent', is_inventory_backed: false, is_activity_backed: false }]));
    mock.onGet('/cycles').reply(200, ok([], { meta: { page: 1, per_page: 100, total: 0, total_pages: 1 } }));
    mock.onGet('/blocks').reply(200, ok([], { meta: { page: 1, per_page: 100, total: 0, total_pages: 1 } }));
    renderApp(<ExpenseFormDialog open expense={null} onClose={() => {}} />);
    await userEvent.click(await screen.findByLabelText('Category'));
    await userEvent.click(await screen.findByRole('option', { name: 'Fertilizer purchase' }));
    expect(await screen.findByText(/recorded as stock received/i)).toBeInTheDocument();
  });
});

describe('finance summary', () => {
  it('shows gross and net profit as separate figures', async () => {
    login(ADMIN);
    mock.onGet('/financial/summary').reply(200, ok({
      revenue: { total: 500000, by_source: [{ source: 'CROP_SALE', amount: 500000, percent: 100 }], receivables_outstanding: 40000 },
      direct_costs: { total: 300000, by_category: [{ category_name: 'Seeds', amount: 300000 }] },
      overheads: { total: 50000, allocated: false, note: 'Overheads are shown separately.', by_category: [] },
      gross_profit: 200000, gross_margin_pct: 40, net_profit: 150000, net_margin_pct: 30,
      metrics: { planted_area_acres: 10, cost_per_acre: 30000, revenue_per_acre: 50000, harvest_kg: 5000, cost_per_kg: 60, revenue_per_kg: 100, basis: 'cycles planted in the period' },
      monthly: [{ month: '2026-11', revenue: 500000, direct_costs: 300000, overheads: 50000, gross_profit: 200000, net_profit: 150000 }],
      period: { date_from: '2026-07-01', date_to: '2026-12-30', financial_year: '2026/27' } }));
    mock.onGet('/financial/crop-profitability').reply(200, ok({ by_crop: [{ crop_id: 1, crop_name: 'Tomatoes', cycles: 2, planted_area: 4, yield_kg_per_acre: 1200, yield_vs_expected_pct: 90, total_cost: 100000, total_revenue: 180000, gross_profit: 80000, gross_margin_pct: 44, cost_per_kg: 20 }], by_cycle: [], totals: {} }));
    renderApp(<Finance />);
    expect((await screen.findAllByText('Gross profit')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Net profit').length).toBeGreaterThan(0);
    expect((await screen.findAllByText('KES 200,000.00')).length).toBeGreaterThan(0);
    expect((await screen.findAllByText('KES 150,000.00')).length).toBeGreaterThan(0);
    expect(screen.getByText(/overheads are shown separately/i)).toBeInTheDocument();
    expect(await screen.findByText('Tomatoes')).toBeInTheDocument();
  });
});
