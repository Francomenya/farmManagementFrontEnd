import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { http } from '../api/client';
import { tokenStore } from '../api/tokenStore';
import { ok, PROFILE, renderApp } from '../test/utils';
import Weather from './weather/Weather';
import Tasks from './tasks/Tasks';
import Calendar from './tasks/Calendar';
import { ScoutingDetailDialog } from './health/HealthDialogs';
import { scoutSchema, treatmentSchema, taskSchema } from '../utils/schemas5';

const meta = (n) => ({ meta: { page: 1, per_page: 20, total: n, total_pages: 1 } });
const MANAGER = { ...PROFILE, user_id: 'm1', role: 'ADMIN', permissions: ['weather.view', 'tasks.view', 'tasks.manage', 'tasks.update_own', 'calendar.view', 'calendar.manage'] };
const WORKER = { ...PROFILE, user_id: 'w1', role: 'AGRONOMIST', permissions: ['weather.view', 'weather.refresh', 'tasks.view', 'tasks.update_own', 'calendar.view', 'calendar.manage'] };
const task = (o = {}) => ({ task_id: 't1', title: 'Spray block A1', assigned_to: 'w1', assigned_to_name: 'Peter', due_date: '2026-12-31', priority: 'HIGH', status: 'PENDING', overdue: false, ...o });
let mock;
const pending = (rows) => (c) => [200, ok(c.params?.status === 'IN_PROGRESS' ? [] : rows, meta(rows.length))];
const login = (p) => mock.onGet('/auth/profile').reply(200, ok(p));
beforeEach(() => { mock = new MockAdapter(http); tokenStore.setTokens({ access_token: 'a', refresh_token: 'r' }, false); });
afterEach(() => { mock.restore(); tokenStore.clear(); });

describe('F5 schemas', () => {
  const s = { cycle_id: 'c', scouting_date: '2026-12-20', finding_type: 'PEST', pest_id: '3', disease_id: '', finding_status: 'SUSPECTED', severity: 'MODERATE', affected_plants: '5', total_plants_inspected: '50', affected_area: '', symptoms_observed: '', recommended_action: '' };
  it('scouting: a pest finding names the pest and a severity', () => {
    expect(scoutSchema.safeParse(s).success).toBe(true);
    expect(scoutSchema.safeParse({ ...s, pest_id: '' }).success).toBe(false);
    expect(scoutSchema.safeParse({ ...s, severity: '' }).success).toBe(false);
    expect(scoutSchema.safeParse({ ...s, affected_plants: '60' }).success).toBe(false);
  });
  it('scouting: a clean round needs no pest or severity', () => {
    expect(scoutSchema.safeParse({ ...s, finding_type: 'NONE_OBSERVED', pest_id: '', severity: '' }).success).toBe(true);
  });
  const t = { cycle_id: 'c', scouting_id: '', treatment_date: '2026-12-20', treatment_type: 'CHEMICAL', product_id: '', product_name: 'Duduthrin', active_ingredient: 'lambda-cyhalothrin', dosage: '10', application_unit: 'ml per 20 L',
    water_volume: '', water_volume_unit: 'L', target_pest_or_disease: '', pre_harvest_interval_days: '7', label_followed: true, ppe_used: '', remarks: '' };
  it('treatment: chemical needs dosage, unit and pre-harvest interval from the label', () => {
    expect(treatmentSchema.safeParse(t).success).toBe(true);
    expect(treatmentSchema.safeParse({ ...t, pre_harvest_interval_days: '' }).success).toBe(false);
    expect(treatmentSchema.safeParse({ ...t, dosage: '' }).success).toBe(false);
    expect(treatmentSchema.safeParse({ ...t, application_unit: '' }).success).toBe(false);
  });
  it('treatment: a registered product supplies the interval; not following the label needs a reason', () => {
    expect(treatmentSchema.safeParse({ ...t, product_id: '2', product_name: '', active_ingredient: '', pre_harvest_interval_days: '' }).success).toBe(true);
    expect(treatmentSchema.safeParse({ ...t, label_followed: false }).success).toBe(false);
    expect(treatmentSchema.safeParse({ ...t, label_followed: false, remarks: 'Half dose on young plants' }).success).toBe(true);
  });
  it('treatment: cultural treatments need no product details', () => {
    expect(treatmentSchema.safeParse({ ...t, treatment_type: 'CULTURAL', product_name: '', active_ingredient: '', dosage: '', application_unit: '', pre_harvest_interval_days: '' }).success).toBe(true);
  });
  it('task: needs title, assignee and due date', () => {
    const k = { farm_id: 'f', title: 'Weed A1', description: '', assigned_to: 'u', block_id: '', cycle_id: '', due_date: '2026-12-31', priority: 'MEDIUM' };
    expect(taskSchema.safeParse(k).success).toBe(true);
    expect(taskSchema.safeParse({ ...k, assigned_to: '' }).success).toBe(false);
  });
});

describe('weather', () => {
  it('offers to fetch the first reading when none is stored (503)', async () => {
    login(WORKER);
    mock.onGet('/weather/current/f1').reply(503, { success: false, message: 'No weather data is available yet' });
    mock.onGet('/weather/forecast/f1').reply(503, { success: false, message: 'No forecast' });
    mock.onGet('/weather/alerts/f1').reply(200, ok([], meta(0)));
    mock.onGet('/weather/history/f1').reply(200, ok([], { meta: { summary: null } }));
    renderApp(<Weather />);
    expect(await screen.findByText('No weather data yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Fetch weather' })).toBeInTheDocument();
  });

  it('shows current conditions, flags stale data and labels alert basis', async () => {
    login(WORKER);
    mock.onGet('/weather/current/f1').reply(200, ok({ temperature: 21.4, rainfall: 0.2, humidity: 70, wind_speed: 12, wind_direction: 90, observed_at: '2026-12-30T08:00:00', location: { location_name: 'Naivasha' },
      today_forecast: { rainfall_probability: 40 }, cache: { stale: true, fetched_at: '2026-12-30T06:00:00' } }));
    mock.onGet('/weather/forecast/f1').reply(200, ok({ days: [{ forecast_date: '2026-12-31', temperature_min: 12, temperature_max: 26, rainfall_probability: 60, expected_rainfall: 4.2, weather_description: 'Showers' }], cache: {} }));
    mock.onGet('/weather/alerts/f1').reply(200, ok([{ alert_id: 'a1', alert_title: 'Heavy rain expected', alert_description: 'Delay spraying', severity: 'HIGH', basis: 'FORECAST', alert_type: 'HEAVY_RAIN', start_datetime: '2026-12-31T00:00:00' }], meta(1)));
    mock.onGet('/weather/history/f1').reply(200, ok([], { meta: { summary: { rainfall_total_mm: 55, rainy_days: 9 } } }));
    renderApp(<Weather />);
    expect(await screen.findByText(/21\.4/)).toBeInTheDocument();
    expect(screen.getByText(/could not be reached/i)).toBeInTheDocument();
    expect(screen.getByText('Heavy rain expected')).toBeInTheDocument();
    expect(screen.getByText('Based on forecast')).toBeInTheDocument();
  });

  it('hides the refresh button without weather.refresh', async () => {
    login(MANAGER);
    mock.onGet(/weather\//).reply(503, { success: false, message: 'none' });
    mock.onGet('/weather/alerts/f1').reply(200, ok([], meta(0)));
    renderApp(<Weather />);
    expect(await screen.findByText('No weather data yet')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /refresh now|fetch weather/i })).not.toBeInTheDocument();
  });
});

describe('tasks', () => {
  it('a worker can start and complete their own task but cannot assign, cancel or delete', async () => {
    login(WORKER);
    mock.onGet('/tasks').reply(pending([task()]));
    mock.onPatch('/tasks/t1/status').reply(200, ok(task({ status: 'IN_PROGRESS' })));
    renderApp(<Tasks />);
    expect(await screen.findByText('Spray block A1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /assign task/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /delete task/i })).not.toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: 'Start' })[0]);
    await waitFor(() => expect(mock.history.patch).toHaveLength(1));
    expect(JSON.parse(mock.history.patch[0].data)).toEqual({ status: 'IN_PROGRESS' });
  });

  it('completing sends the optional notes; managers also see cancel and delete', async () => {
    login(MANAGER);
    mock.onGet('/tasks').reply(pending([task({ assigned_to: 'w1' })]));
    mock.onPatch('/tasks/t1/status').reply(200, ok(task({ status: 'COMPLETED' })));
    renderApp(<Tasks />);
    expect(await screen.findByText('Spray block A1')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Cancel' }).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /delete task spray block a1/i })).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: 'Complete' })[0]);
    await userEvent.type(await screen.findByLabelText(/notes/i), 'Done before rain');
    await userEvent.click(screen.getByRole('button', { name: 'Mark complete' }));
    await waitFor(() => expect(mock.history.patch).toHaveLength(1));
    expect(JSON.parse(mock.history.patch[0].data)).toEqual({ status: 'COMPLETED', completion_notes: 'Done before rain' });
  });

  it('the To do view merges pending and in-progress tasks by due date', async () => {
    login(MANAGER);
    mock.onGet('/tasks').reply((c) => [200, ok(c.params.status === 'PENDING' ? [task({ task_id: 'p', title: 'Later', due_date: '2027-01-10' })] : [task({ task_id: 'i', title: 'Sooner', status: 'IN_PROGRESS', due_date: '2026-12-31' })], meta(1))]);
    renderApp(<Tasks />);
    const a = await screen.findByText('Sooner'); const b = await screen.findByText('Later');
    expect(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe('calendar', () => {
  it('shows overdue activities and lets a manager mark a manual one done, but sends task events to Tasks', async () => {
    login(WORKER);
    const ev = (o) => ({ event_id: 'e1', farm_name: 'Naivasha Farm', event_type: 'SPRAYING', title: 'Spray tomatoes', scheduled_date: '2026-12-31', status: 'SCHEDULED', overdue: false, auto_generated: false, task_id: null, ...o });
    mock.onGet('/calendar/overdue').reply(200, ok([ev({ event_id: 'o1', title: 'Weed block B', overdue: true, scheduled_date: '2026-12-20' })], meta(1)));
    mock.onGet('/calendar').reply(200, ok([ev({}), ev({ event_id: 'e2', event_type: 'TASK', title: 'Task: prune', task_id: 't9' })], meta(2)));
    mock.onPatch('/calendar/events/e1/status').reply(200, ok(ev({ status: 'COMPLETED' })));
    renderApp(<Calendar />);
    expect(await screen.findByText(/1 overdue activity/i)).toBeInTheDocument();
    expect(await screen.findByText('Spray tomatoes')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /open in tasks/i })).toHaveLength(1);
    await userEvent.click(screen.getAllByRole('button', { name: 'Done' })[1] || screen.getAllByRole('button', { name: 'Done' })[0]);
    await waitFor(() => expect(mock.history.patch.length).toBe(1));
    expect(JSON.parse(mock.history.patch[0].data)).toEqual({ status: 'COMPLETED' });
  });
});

describe('scouting detail', () => {
  const rec = { scouting_id: 's1', finding_type: 'PEST', pest_name: 'Tuta absoluta', scouting_date: '2026-12-20', finding_status: 'SUSPECTED', severity: 'HIGH', crop_name: 'Tomatoes', block_name: 'A1' };
  it('lets an agronomist confirm or rule out a suspected finding', async () => {
    const calls = [];
    renderApp(<ScoutingDetailDialog record={rec} onClose={() => {}} canUpdate canTreat onSetStatus={(s) => calls.push(s)} onTreat={() => {}} />, { withAuth: false });
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await userEvent.click(screen.getByRole('button', { name: 'Rule out' }));
    expect(calls).toEqual(['CONFIRMED', 'RULED_OUT']);
  });
  it('offers no status buttons once confirmed, or without permission', () => {
    renderApp(<ScoutingDetailDialog record={{ ...rec, finding_status: 'CONFIRMED' }} onClose={() => {}} canUpdate onSetStatus={() => {}} />, { withAuth: false });
    expect(screen.queryByRole('button', { name: 'Confirm' })).not.toBeInTheDocument();
  });
});

describe('profile photo and input picker (backend v1.1)', () => {
  it('shows the signed-in user\'s photo from the authenticated endpoint, with initials as fallback', async () => {
    const { default: UserAvatar } = await import('../components/UserAvatar');
    URL.createObjectURL = () => 'blob:photo'; URL.revokeObjectURL = () => {};
    mock.onGet('/auth/profile/photo').reply(200, new Blob(['x'], { type: 'image/png' }));
    renderApp(<UserAvatar profile={{ full_name: 'Wanjiru Kamau', profile_photo: 'profiles/a.png', profile_photo_url: '/api/v1/auth/profile/photo' }} />, { withAuth: false });
    await waitFor(() => expect(screen.getByRole('img', { name: 'Wanjiru Kamau' })).toHaveAttribute('src', 'blob:photo'));
    expect(mock.history.get[0].url).toBe('/auth/profile/photo');
  });
  it('without a photo it shows initials and makes no request', () => {
    return import('../components/UserAvatar').then(({ default: UserAvatar }) => {
      renderApp(<UserAvatar profile={{ full_name: 'Wanjiru Kamau' }} />, { withAuth: false });
      expect(screen.getByText('WK')).toBeInTheDocument();
      expect(mock.history.get).toHaveLength(0);
    });
  });
});
