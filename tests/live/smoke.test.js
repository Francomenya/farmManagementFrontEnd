// Runs against YOUR running backend:  FMS_API=http://127.0.0.1:5000/api/v1 FMS_USER=owner FMS_PASS=... npm run test:live
import { describe, expect, it } from 'vitest';
import axios from 'axios';

const base = process.env.FMS_API || 'http://127.0.0.1:5000/api/v1';
const user = process.env.FMS_USER;
const pass = process.env.FMS_PASS;
const run = user && pass ? describe : describe.skip;

run('live backend contract', () => {
  let tokens;
  it('logs in and returns the token pair the frontend expects', async () => {
    const { data } = await axios.post(`${base}/auth/login`, { identifier: user, password: pass });
    tokens = data.data;
    expect(tokens).toHaveProperty('access_token');
    expect(tokens).toHaveProperty('refresh_token');
  });
  it('profile exposes permissions and farms', async () => {
    const { data } = await axios.get(`${base}/auth/profile`, { headers: { Authorization: `Bearer ${tokens.access_token}` } });
    expect(Array.isArray(data.data.permissions)).toBe(true);
    expect(Array.isArray(data.data.farms)).toBe(true);
    expect(data.data).toHaveProperty('must_change_password');
  });
  it('dashboard overview has the sections the dashboard page reads', async () => {
    const { data } = await axios.get(`${base}/dashboard/overview`, { headers: { Authorization: `Bearer ${tokens.access_token}` } });
    for (const k of ['farms', 'production', 'attention']) expect(data.data).toHaveProperty(k);
  });
  it('unread-count has the badge field', async () => {
    const { data } = await axios.get(`${base}/notifications/unread-count`, { headers: { Authorization: `Bearer ${tokens.access_token}` } });
    expect(data.data).toHaveProperty('unread');
  });
  it('refresh rotates the pair', async () => {
    const { data } = await axios.post(`${base}/auth/refresh`, { refresh_token: tokens.refresh_token });
    expect(data.data.refresh_token).not.toBe(tokens.refresh_token);
  });
});

run('live backend contract (F2)', () => {
  let h;
  it('farms, blocks, seasons and users lists have the fields the F2 screens read', async () => {
    const { data: l } = await axios.post(`${base}/auth/login`, { identifier: user, password: pass });
    h = { headers: { Authorization: `Bearer ${l.data.access_token}` } };
    const farms = (await axios.get(`${base}/farms`, h)).data;
    expect(farms.meta).toHaveProperty('total');
    if (farms.data.length) for (const k of ['farm_id', 'farm_name', 'farm_code', 'blocks_count', 'active_cycles', 'my_role']) expect(farms.data[0]).toHaveProperty(k);
    expect((await axios.get(`${base}/blocks`, h)).data.meta).toHaveProperty('total');
    expect(Array.isArray((await axios.get(`${base}/seasons`, h)).data.data)).toBe(true);
  });
});

run('live backend contract (F3)', () => {
  it('crops, cycles, activity types and production records have the fields the F3 screens read', async () => {
    const { data: l } = await axios.post(`${base}/auth/login`, { identifier: user, password: pass });
    const h = { headers: { Authorization: `Bearer ${l.data.access_token}` } };
    const crops = (await axios.get(`${base}/crops`, h)).data;
    for (const k of ['crop_id', 'crop_name', 'varieties_count', 'stages_count']) expect(crops.data[0]).toHaveProperty(k);
    const cycles = (await axios.get(`${base}/crop-cycles`, h)).data;
    if (cycles.data.length) for (const k of ['cycle_id', 'cycle_name', 'crop_name', 'block_name', 'cycle_status', 'harvested_kg']) expect(cycles.data[0]).toHaveProperty(k);
    const types = (await axios.get(`${base}/activity-types`, h)).data.data;
    expect(types[0]).toHaveProperty('activity_code');
    const recs = (await axios.get(`${base}/production-records`, h)).data;
    expect(recs.meta.summary).toHaveProperty('awaiting_approval');
  });
});

run('live backend contract (F4)', () => {
  it('harvests, inventory, expenses and finance have the fields the F4 screens read', async () => {
    const { data: l } = await axios.post(`${base}/auth/login`, { identifier: user, password: pass });
    const h = { headers: { Authorization: `Bearer ${l.data.access_token}` } };
    const hv = (await axios.get(`${base}/harvests`, h)).data;
    expect(hv.meta.summary).toHaveProperty('total_kg');
    const inv = (await axios.get(`${base}/inventory/stock-summary`, h)).data.data;
    for (const k of ['total_items', 'total_value', 'low_stock_items', 'expiring_items']) expect(inv).toHaveProperty(k);
    const cats = (await axios.get(`${base}/expense-categories`, h)).data.data;
    expect(cats[0]).toHaveProperty('is_inventory_backed');
    expect((await axios.get(`${base}/expenses`, h)).data.meta.summary).toHaveProperty('total');
    const fin = (await axios.get(`${base}/financial/summary`, h)).data.data;
    for (const k of ['revenue', 'direct_costs', 'overheads', 'gross_profit', 'net_profit', 'metrics', 'monthly']) expect(fin).toHaveProperty(k);
    expect((await axios.get(`${base}/financial/crop-profitability`, h)).data.data).toHaveProperty('by_crop');
  });
});

run('live backend contract (F5)', () => {
  it('weather, crop health, tasks and calendar have the fields the F5 screens read', async () => {
    const { data: l } = await axios.post(`${base}/auth/login`, { identifier: user, password: pass });
    const h = { headers: { Authorization: `Bearer ${l.data.access_token}` } };
    const farm = (await axios.get(`${base}/farms`, h)).data.data[0];
    if (farm) {
      const alerts = (await axios.get(`${base}/weather/alerts/${farm.farm_id}`, h)).data;
      expect(Array.isArray(alerts.data)).toBe(true);
      const cur = await axios.get(`${base}/weather/current/${farm.farm_id}`, h).catch((e) => e.response);
      expect([200, 503]).toContain(cur.status);
    }
    const pests = (await axios.get(`${base}/pests`, h)).data.data;
    if (pests.length) for (const k of ['id', 'name', 'type', 'verified']) expect(pests[0]).toHaveProperty(k);
    expect((await axios.get(`${base}/scouting`, h)).data.meta).toHaveProperty('total');
    expect((await axios.get(`${base}/treatments`, h)).data.meta).toHaveProperty('total');
    expect((await axios.get(`${base}/pesticide-products`, h)).data.meta).toHaveProperty('safety_note');
    const tasks = (await axios.get(`${base}/tasks`, h)).data;
    if (tasks.data.length) for (const k of ['task_id', 'title', 'assigned_to', 'due_date', 'priority', 'status', 'overdue']) expect(tasks.data[0]).toHaveProperty(k);
    expect((await axios.get(`${base}/calendar`, h)).data.meta).toHaveProperty('window');
    expect(Array.isArray((await axios.get(`${base}/calendar/overdue`, h)).data.data)).toBe(true);
  });
});

run('live backend contract (F6 and backend v1.1)', () => {
  it('dashboards, reports, the photo endpoint and the input picker answer as the F6 screens expect', async () => {
    const { data: l } = await axios.post(`${base}/auth/login`, { identifier: user, password: pass });
    const h = { headers: { Authorization: `Bearer ${l.data.access_token}` } };
    const prof = (await axios.get(`${base}/auth/profile`, h)).data.data;
    expect(prof).toHaveProperty('profile_photo_url');                       // backend v1.1
    const photo = await axios.get(`${base}/auth/profile/photo`, { ...h, responseType: 'arraybuffer' }).catch((e) => e.response);
    expect([200, 404]).toContain(photo.status);
    const lookup = await axios.get(`${base}/inventory/lookup`, h).catch((e) => e.response);   // backend v1.1
    expect([200, 403]).toContain(lookup.status);
    if (lookup.status === 200) for (const r of lookup.data.data.slice(0, 1)) { for (const k of ['item_id', 'item_name', 'unit_of_measure', 'current_quantity']) expect(r).toHaveProperty(k); expect(r).not.toHaveProperty('average_unit_cost'); }
    const fy = { params: { financial_year: new Date().getMonth() >= 6 ? new Date().getFullYear() : new Date().getFullYear() - 1 } };
    for (const p of ['production', 'harvest', 'crop-performance']) {
      const r = await axios.get(`${base}/dashboard/${p}`, { ...h, ...fy }).catch((e) => e.response);
      expect([200, 403]).toContain(r.status);
    }
    const cat = (await axios.get(`${base}/reports`, h).catch((e) => e.response));
    expect([200, 403]).toContain(cat.status);
    if (cat.status === 200 && cat.data.data.length) {
      const first = cat.data.data[0];
      for (const k of ['name', 'title', 'description', 'formats', 'filters']) expect(first).toHaveProperty(k);
      const run1 = await axios.get(`${base}/reports/${first.name}`, { ...h, params: { format: 'json' } });
      expect(run1.data.data.sections[0]).toHaveProperty('columns');
    }
  });
});
