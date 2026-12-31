import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { Route, Routes } from 'react-router-dom';
import { http } from '../api/client';
import { tokenStore } from '../api/tokenStore';
import { ok, PROFILE, renderApp } from '../test/utils';
import ProductionRecords from './production/ProductionRecords';
import CycleDetail from './crops/CycleDetail';
import Crops from './crops/Crops';
import { cycleSchema, recordSchema, stageSchema } from '../utils/schemas3';

const meta = (n, summary) => ({ meta: { page: 1, per_page: 20, total: n, total_pages: 1, ...(summary ? { summary } : {}) } });
const ADMIN = { ...PROFILE, user_id: 'admin1', role: 'ADMIN', permissions: ['production.view', 'production.approve', 'production.edit_any', 'production.delete', 'inventory.view', 'cycles.view', 'cycles.update', 'crops.view', 'stage_logs.view', 'observations.create'] };
const AGRO = { ...PROFILE, user_id: 'agro1', role: 'AGRONOMIST', permissions: ['production.view', 'production.create', 'production.edit_own', 'cycles.view', 'crops.view', 'stage_logs.view', 'stage_logs.create', 'observations.create'] };
const rec = (o = {}) => ({ record_id: 'r1', cycle_id: 'c1', cycle_name: 'Tomatoes A1', crop_name: 'Tomatoes', block_name: 'A1', activity_type: 'SPRAYING', activity_name: 'Spraying', activity_date: '2026-12-20',
  activity_cost_total: 1000, inputs_cost: 0, approval_status: 'SUBMITTED', recorded_by: 'agro1', recorded_by_name: 'Peter Otieno', inputs: [], total_cost: 1000, costs_counted: false, ...o });
let mock;
const login = (p) => mock.onGet('/auth/profile').reply(200, ok(p));
beforeEach(() => { mock = new MockAdapter(http); tokenStore.setTokens({ access_token: 'a', refresh_token: 'r' }, false); });
afterEach(() => { mock.restore(); tokenStore.clear(); });

describe('validation schemas', () => {
  it('cycle: harvest cannot precede planting; units pair with quantities', () => {
    const c = { farm_id: 'f', block_id: 'b', crop_id: '1', variety_id: '', season_id: '', cycle_name: '', planting_date: '2027-03-01', expected_harvest_date: '2027-06-01', planted_area: '2',
      seed_quantity: '', seed_unit: '', expected_yield: '', expected_yield_unit: 'KG', cycle_status: 'ACTIVE', notes: '' };
    expect(cycleSchema.safeParse(c).success).toBe(true);
    expect(cycleSchema.safeParse({ ...c, expected_harvest_date: '2027-02-01' }).success).toBe(false);
    expect(cycleSchema.safeParse({ ...c, seed_quantity: '5' }).success).toBe(false);
    expect(cycleSchema.safeParse({ ...c, planted_area: '0' }).success).toBe(false);
  });
  it('record: inputs need item and a positive quantity', () => {
    const r = { cycle_id: 'c', activity_type: 'SPRAYING', activity_date: '2026-12-20', activity_description: '', labour_used: '', labour_cost: '', equipment_cost: '', other_cost: '', remarks: '', inputs: [] };
    expect(recordSchema.safeParse(r).success).toBe(true);
    expect(recordSchema.safeParse({ ...r, inputs: [{ inventory_item_id: 'i', quantity_used: '0' }] }).success).toBe(false);
    expect(recordSchema.safeParse({ ...r, labour_cost: '-5' }).success).toBe(false);
  });
  it('stage: max days not below min', () => {
    const s = { stage_name: 'Flowering', stage_order: '4', minimum_days: '40', maximum_days: '30', description: '', key_agronomic_requirements: '' };
    expect(stageSchema.safeParse(s).success).toBe(false);
    expect(stageSchema.safeParse({ ...s, maximum_days: '60' }).success).toBe(true);
  });
});

describe('approval inbox', () => {
  it('admins land on the awaiting-approval filter', async () => {
    login(ADMIN);
    mock.onGet('/production-records').reply(200, ok([rec()], meta(1, { awaiting_approval: 1, approved_activity_cost: 0 })));
    renderApp(<ProductionRecords />);
    expect(await screen.findByText('Spraying')).toBeInTheDocument();
    expect(mock.history.get.find((g) => g.url === '/production-records').params.status).toBe('SUBMITTED');
    expect(screen.getByText(/1 awaiting approval/i)).toBeInTheDocument();
  });

  it('approves a submitted record with an optional comment', async () => {
    login(ADMIN);
    mock.onGet('/production-records').reply(200, ok([rec()], meta(1)));
    mock.onGet('/production-records/r1').reply(200, ok(rec()));
    mock.onPost('/production-records/r1/approve').reply(200, ok(rec({ approval_status: 'APPROVED' })));
    renderApp(<ProductionRecords />);
    await userEvent.click(await screen.findByText('Spraying'));
    await userEvent.click(await screen.findByRole('button', { name: /^approve$/i }));
    const d = (await screen.findAllByRole('dialog')).at(-1);
    await userEvent.type(within(d).getByLabelText(/comment/i), 'Good work');
    await userEvent.click(within(d).getByRole('button', { name: /^approve$/i }));
    await waitFor(() => expect(mock.history.post).toHaveLength(1));
    expect(JSON.parse(mock.history.post[0].data)).toEqual({ comment: 'Good work' });
  });

  it('requires a reason to reject', async () => {
    login(ADMIN);
    mock.onGet('/production-records').reply(200, ok([rec()], meta(1)));
    mock.onGet('/production-records/r1').reply(200, ok(rec()));
    mock.onPost('/production-records/r1/reject').reply(200, ok(rec({ approval_status: 'REJECTED' })));
    renderApp(<ProductionRecords />);
    await userEvent.click(await screen.findByText('Spraying'));
    await userEvent.click(await screen.findByRole('button', { name: /^reject$/i }));
    const d = (await screen.findAllByRole('dialog')).at(-1);
    const btn = within(d).getByRole('button', { name: /^reject$/i });
    expect(btn).toBeDisabled();
    await userEvent.type(within(d).getByLabelText(/reason/i), 'Wrong block');
    expect(btn).toBeEnabled();
    await userEvent.click(btn);
    await waitFor(() => expect(JSON.parse(mock.history.post[0].data)).toEqual({ reason: 'Wrong block' }));
  });

  it("does not offer approval on the admin's own record", async () => {
    login(ADMIN);
    mock.onGet('/production-records').reply(200, ok([rec({ recorded_by: 'admin1' })], meta(1)));
    mock.onGet('/production-records/r1').reply(200, ok(rec({ recorded_by: 'admin1' })));
    renderApp(<ProductionRecords />);
    await userEvent.click(await screen.findByText('Spraying'));
    await screen.findByText(/awaiting approval\. costs/i);
    expect(screen.queryByRole('button', { name: /^approve$/i })).not.toBeInTheDocument();
  });
});

describe('agronomist view', () => {
  it('can submit own draft but never approve; nothing is fetched from inventory until the form is used', async () => {
    login(AGRO);
    mock.onGet('/production-records').reply(200, ok([rec({ approval_status: 'DRAFT' })], meta(1)));
    mock.onGet('/production-records/r1').reply(200, ok(rec({ approval_status: 'DRAFT' })));
    mock.onPost('/production-records/r1/submit').reply(200, ok(rec()));
    renderApp(<ProductionRecords />);
    expect(mock.history.get.find((g) => g.url === '/production-records')?.params?.status).toBeUndefined();
    await userEvent.click(await screen.findByText('Spraying'));
    expect(screen.queryByRole('button', { name: /^approve$/i })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: /submit for approval/i }));
    await waitFor(() => expect(mock.history.post).toHaveLength(1));
    expect(mock.history.get.some((g) => g.url.includes('/inventory'))).toBe(false);
  });

  it('new record dialog lets an agronomist choose inputs from the read-only picker', async () => {
    login({ ...AGRO, permissions: AGRO.permissions });
    mock.onGet('/crop-cycles/c1').reply(200, ok({ cycle_id: 'c1', farm_id: 'f1', crop_name: 'Tomatoes', block_name: 'A1', cycle_status: 'ACTIVE' }));
    mock.onGet('/inventory/lookup').reply(200, ok([{ item_id: 'i1', item_name: 'Mancozeb', unit_of_measure: 'KG', current_quantity: 10 }], meta(1)));
    mock.onGet('/production-records').reply(200, ok([], meta(0)));
    mock.onGet('/activity-types').reply(200, ok([{ activity_code: 'SPRAYING', activity_name: 'Spraying' }]));
    mock.onGet('/crop-cycles').reply(200, ok([{ cycle_id: 'c1', crop_name: 'Tomatoes', block_name: 'A1', cycle_status: 'ACTIVE', planting_date: '2026-10-01' }], meta(1)));
    renderApp(<ProductionRecords />);
    await userEvent.click(await screen.findByRole('button', { name: /new record/i }));
    expect(screen.queryByText(/added by an admin/i)).not.toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /add input/i })).toBeInTheDocument();
    expect(mock.history.get.some((g) => g.url === '/inventory/items')).toBe(false);
  });
});

describe('cycle detail', () => {
  const cycle = (status) => ({ cycle_id: 'c1', cycle_name: 'Tomatoes A1', crop_name: 'Tomatoes', block_name: 'A1', farm_name: 'Naivasha', planted_area: 2, planting_date: '2026-10-01', cycle_status: status,
    summary: { days_since_planting: 90, production_records_by_status: { SUBMITTED: 2 }, harvested_kg: 120, harvest_sessions: 3, direct_cost_to_date: 45000, current_stage: { stage_name: 'Flowering', observation_date: '2026-12-10' } } });
  const setup = (status) => {
    login(ADMIN);
    mock.onGet('/crop-cycles/c1').reply(200, ok(cycle(status)));
    mock.onGet('/crop-cycles/c1/growth-stages').reply(200, ok({ days_since_planting: 90, stages: [{ stage_id: 1, stage_order: 1, stage_name: 'Seedling', logged: true, is_current: false, expected_now: false, minimum_days: 0, maximum_days: 20 }, { stage_id: 2, stage_order: 2, stage_name: 'Flowering', logged: true, is_current: true, expected_now: true, minimum_days: 40, maximum_days: 70 }] }));
    mock.onGet('/crop-cycles/c1/stage-logs').reply(200, ok([]));
  };
  const renderIt = () => renderApp(<Routes><Route path="/cycles/:id" element={<CycleDetail />} /></Routes>, { route: '/cycles/c1' });

  it('shows summary, pending-approval warning and only the legal status moves', async () => {
    setup('ACTIVE'); renderIt();
    expect(await screen.findByText('Flowering', { selector: 'h5' })).toBeInTheDocument();
    expect(screen.getByText(/2 production record\(s\) awaiting approval/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /start harvesting/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /complete cycle/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /cancel cycle/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /mark active/i })).not.toBeInTheDocument();
  });

  it('locks a completed cycle (no edit or status buttons)', async () => {
    setup('COMPLETED'); renderIt();
    await screen.findByText('Tomatoes A1', { selector: 'h1' });
    expect(screen.queryByRole('button', { name: /edit/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /complete cycle/i })).not.toBeInTheDocument();
  });

  it('cancelling needs a reason and sends it', async () => {
    setup('ACTIVE');
    mock.onPatch('/crop-cycles/c1/status').reply(200, ok(cycle('CANCELLED')));
    renderIt();
    await userEvent.click(await screen.findByRole('button', { name: /cancel cycle/i }));
    const d = await screen.findByRole('dialog');
    const confirmBtn = within(d).getByRole('button', { name: /cancel cycle/i });
    expect(confirmBtn).toBeDisabled();
    await userEvent.type(within(d).getByLabelText(/reason/i), 'Flooded');
    await userEvent.click(confirmBtn);
    await waitFor(() => expect(mock.history.patch).toHaveLength(1));
    expect(JSON.parse(mock.history.patch[0].data)).toEqual({ status: 'CANCELLED', reason: 'Flooded' });
  });

  it('surfaces the server conflict when completing is refused', async () => {
    setup('ACTIVE');
    mock.onPatch('/crop-cycles/c1/status').reply(409, { message: 'Review the production records awaiting approval before completing the cycle' });
    renderIt();
    await userEvent.click(await screen.findByRole('button', { name: /complete cycle/i }));
    const d = await screen.findByRole('dialog');
    await userEvent.click(within(d).getByRole('button', { name: /complete cycle/i }));
    expect(await within(d).findByText(/review the production records/i)).toBeInTheDocument();
  });
});

describe('crops', () => {
  it('lists the catalogue and hides Add crop for non-owners', async () => {
    login(ADMIN);
    mock.onGet('/crops').reply(200, ok([{ crop_id: 1, crop_name: 'Tomatoes', scientific_name: 'Solanum lycopersicum', crop_category: 'VEGETABLE', varieties_count: 3, stages_count: 6, status: 'ACTIVE' }], meta(1)));
    renderApp(<Crops />);
    expect(await screen.findByText('Tomatoes')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /add crop/i })).not.toBeInTheDocument();
  });
});
