import { z } from 'zod';
import { optNum, reqNum } from './payload';

export const UNITS = [
  ['KG', 'Kilogram'], ['G', 'Gram'], ['TONNE', 'Tonne'], ['BAG_50KG', '50 kg bag'], ['BAG_90KG', '90 kg bag'], ['L', 'Litre'], ['ML', 'Millilitre'],
  ['PIECE', 'Piece'], ['CRATE', 'Crate'], ['BUNCH', 'Bunch'], ['PACKET', 'Packet'], ['BOTTLE', 'Bottle'], ['SACHET', 'Sachet'], ['ROLL', 'Roll'],
];
export const CATEGORIES = ['VEGETABLE', 'CEREAL', 'LEGUME', 'ROOT_TUBER', 'FRUIT', 'CASH_CROP', 'OTHER'];
export const OBS_TYPES = ['GENERAL', 'CROP_CONDITION', 'PEST', 'DISEASE', 'NUTRIENT_DEFICIENCY', 'WEED', 'WEATHER_DAMAGE', 'SOIL_MOISTURE', 'OTHER'];
export const SEVERITIES = ['NONE', 'LOW', 'MODERATE', 'HIGH', 'SEVERE'];

const s = (max) => z.string().trim().max(max).optional().or(z.literal(''));

export const cropSchema = z.object({
  crop_name: z.string().trim().min(2, 'Enter the crop name').max(80),
  scientific_name: s(120), crop_category: z.string().optional().or(z.literal('')),
  default_yield_unit: s(20), description: s(5000), status: z.enum(['ACTIVE', 'INACTIVE']),
});
export const varietySchema = z.object({
  variety_name: z.string().trim().min(1, 'Enter the variety name').max(100),
  maturity_period_days: optNum('Maturity days', 1, 1000), description: s(5000),
});
export const stageSchema = z.object({
  stage_name: z.string().trim().min(1, 'Enter the stage name').max(100),
  stage_order: reqNum('Order', { gt: 0, max: 100 }),
  minimum_days: optNum('Minimum days', 0, 1000), maximum_days: optNum('Maximum days', 0, 1000),
  description: s(5000), key_agronomic_requirements: s(5000),
}).refine((v) => v.minimum_days === '' || v.maximum_days === '' || Number(v.maximum_days) >= Number(v.minimum_days), { path: ['maximum_days'], message: 'Cannot be less than the minimum' });

export const cycleSchema = z.object({
  farm_id: z.string().min(1, 'Choose a farm'), block_id: z.string().min(1, 'Choose a block'), crop_id: z.string().min(1, 'Choose a crop'),
  variety_id: z.string().optional().or(z.literal('')), season_id: z.string().optional().or(z.literal('')),
  cycle_name: s(150), planting_date: z.string().min(1, 'Pick the planting date'), expected_harvest_date: z.string().optional().or(z.literal('')),
  planted_area: reqNum('Planted area', { gt: 0, max: 100000 }),
  seed_quantity: optNum('Seed quantity', 0, 100000000), seed_unit: z.string().optional().or(z.literal('')),
  expected_yield: optNum('Expected yield', 0, 100000000000), expected_yield_unit: z.string().optional().or(z.literal('')),
  cycle_status: z.enum(['PLANNED', 'ACTIVE']), notes: s(5000),
}).refine((v) => !v.expected_harvest_date || v.expected_harvest_date >= v.planting_date, { path: ['expected_harvest_date'], message: 'Cannot be before the planting date' })
  .refine((v) => v.seed_quantity === '' || v.seed_unit, { path: ['seed_unit'], message: 'Choose a unit' })
  .refine((v) => v.expected_yield === '' || v.expected_yield_unit, { path: ['expected_yield_unit'], message: 'Choose a unit' });

export const stageLogSchema = z.object({
  stage_id: z.string().min(1, 'Choose the stage observed'), observation_date: z.string().min(1, 'Pick the date'), observations: s(5000),
});
export const observationSchema = z.object({
  observation_date: z.string().min(1, 'Pick the date'), observation_type: z.string(), severity: z.string().optional().or(z.literal('')),
  observation_description: z.string().trim().min(3, 'Describe what you saw').max(5000), recommendation: s(5000),
});

export const recordSchema = z.object({
  cycle_id: z.string().min(1, 'Choose a crop cycle'), activity_type: z.string().min(1, 'Choose the activity'), activity_date: z.string().min(1, 'Pick the date'),
  activity_description: s(5000),
  labour_used: optNum('Labour', 0, 100000), labour_cost: optNum('Labour cost', 0, 1e9), equipment_cost: optNum('Equipment cost', 0, 1e9), other_cost: optNum('Other cost', 0, 1e9),
  remarks: s(5000),
  inputs: z.array(z.object({ inventory_item_id: z.string().min(1, 'Choose an item'), quantity_used: reqNum('Quantity', { gt: 0, max: 1e8 }) })).default([]),
});
