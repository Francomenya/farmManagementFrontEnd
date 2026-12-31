import { z } from 'zod';
import { optNum, reqNum } from './payload';

export const FINDING_TYPES = ['PEST', 'DISEASE', 'NUTRIENT_DEFICIENCY', 'WEED', 'PHYSIOLOGICAL', 'OTHER', 'NONE_OBSERVED'];
export const SEVERITIES = ['LOW', 'MODERATE', 'HIGH', 'SEVERE'];
export const TREATMENT_TYPES = ['CULTURAL', 'MECHANICAL', 'BIOLOGICAL', 'CHEMICAL', 'OTHER'];
export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
export const EVENT_TYPES = ['FERTILIZER_APPLICATION', 'SPRAYING', 'IRRIGATION', 'SCOUTING', 'WEEDING', 'PRUNING', 'OTHER'];
const s = (max) => z.string().trim().max(max).optional().or(z.literal(''));
const id = z.string().optional().or(z.literal(''));

export const scoutSchema = z.object({
  cycle_id: z.string().min(1, 'Choose a crop cycle'), scouting_date: z.string().min(1, 'Pick the date'), finding_type: z.enum(FINDING_TYPES),
  pest_id: id, disease_id: id, finding_status: z.enum(['SUSPECTED', 'CONFIRMED']), severity: z.string().optional().or(z.literal('')),
  affected_plants: optNum('Affected plants', 0, 1e8), total_plants_inspected: optNum('Plants inspected', 1, 1e8), affected_area: optNum('Affected area', 0, 1e5),
  symptoms_observed: s(5000), recommended_action: s(5000),
}).superRefine((v, ctx) => {
  const bad = (path, message) => ctx.addIssue({ code: 'custom', path: [path], message });
  if (v.finding_type === 'NONE_OBSERVED') return;
  if (v.finding_type === 'PEST' && !v.pest_id) bad('pest_id', 'Choose the pest');
  if (v.finding_type === 'DISEASE' && !v.disease_id) bad('disease_id', 'Choose the disease');
  if (!v.severity) bad('severity', 'Give the severity of the finding');
  if (v.affected_plants !== '' && v.total_plants_inspected !== '' && Number(v.affected_plants) > Number(v.total_plants_inspected)) bad('affected_plants', 'Cannot exceed the plants inspected');
});

export const treatmentSchema = z.object({
  cycle_id: z.string().min(1, 'Choose a crop cycle'), scouting_id: id, treatment_date: z.string().min(1, 'Pick the date'), treatment_type: z.enum(TREATMENT_TYPES),
  product_id: id, product_name: s(150), active_ingredient: s(200), dosage: optNum('Dosage', 0, 1e8), application_unit: s(30), water_volume: optNum('Water volume', 0, 1e8),
  water_volume_unit: s(10), target_pest_or_disease: s(150), pre_harvest_interval_days: optNum('Pre-harvest interval', 0, 365), label_followed: z.boolean(), ppe_used: s(255), remarks: s(5000),
}).superRefine((v, ctx) => {
  if (v.treatment_type !== 'CHEMICAL') return;
  const bad = (path, message) => ctx.addIssue({ code: 'custom', path: [path], message });
  if (!v.product_id && !v.product_name) bad('product_name', 'Name the product or choose it from the register');
  if (!v.product_id && !v.active_ingredient) bad('active_ingredient', 'Required for chemical treatments');
  if (v.dosage === '' || Number(v.dosage) <= 0) bad('dosage', 'Enter the dosage exactly as on the product label');
  else if (!v.application_unit) bad('application_unit', 'Enter the dosage unit, e.g. ml per 20 L');
  if (!v.product_id && v.pre_harvest_interval_days === '') bad('pre_harvest_interval_days', 'Take the pre-harvest interval from the product label');
  if (!v.label_followed && !v.remarks) bad('remarks', 'Explain why the label was not followed');
});

export const taskSchema = z.object({
  farm_id: z.string().min(1, 'Choose a farm'), title: z.string().trim().min(2, 'Enter a title').max(180), description: s(5000), assigned_to: z.string().min(1, 'Choose who does it'),
  block_id: id, cycle_id: id, due_date: z.string().min(1, 'Pick the due date'), priority: z.enum(PRIORITIES),
});

export const eventSchema = z.object({
  farm_id: z.string().min(1, 'Choose a farm'), event_type: z.enum(EVENT_TYPES), title: z.string().trim().min(2, 'Enter a title').max(180), description: s(5000),
  scheduled_date: z.string().min(1, 'Pick the date'), block_id: id, cycle_id: id,
});
