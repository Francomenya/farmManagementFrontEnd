import { z } from 'zod';
import { optNum, reqNum } from './payload';

export const farmSchema = z.object({
  farm_name: z.string().trim().min(2, 'Enter the farm name').max(150),
  farm_code: z.string().trim().max(30).optional().or(z.literal('')),
  county: z.string().optional().or(z.literal('')),
  sub_county: z.string().trim().max(80).optional().or(z.literal('')),
  ward: z.string().trim().max(80).optional().or(z.literal('')),
  physical_location: z.string().trim().max(255).optional().or(z.literal('')),
  latitude: optNum('Latitude', -90, 90),
  longitude: optNum('Longitude', -180, 180),
  total_acreage: optNum('Acreage', 0, 10000000),
  description: z.string().trim().max(5000).optional().or(z.literal('')),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']),
}).refine((v) => (v.latitude === '') === (v.longitude === ''), { path: ['longitude'], message: 'Enter both latitude and longitude, or neither' });

export const blockSchema = z.object({
  farm_id: z.string().min(1, 'Choose a farm'),
  block_name: z.string().trim().min(1, 'Enter the block name').max(100),
  block_code: z.string().trim().max(30).optional().or(z.literal('')),
  acreage: reqNum('Acreage', { gt: 0, max: 100000 }),
  soil_type: z.string().trim().max(60).optional().or(z.literal('')),
  irrigation_type: z.string().optional().or(z.literal('')),
  description: z.string().trim().max(5000).optional().or(z.literal('')),
  status: z.enum(['ACTIVE', 'FALLOW', 'INACTIVE']),
});

export const seasonSchema = z.object({
  farm_id: z.string().min(1, 'Choose a farm'),
  season_name: z.string().trim().min(1, 'Enter the season name').max(80),
  season_type: z.string().min(1),
  start_date: z.string().min(1, 'Pick a start date'),
  end_date: z.string().min(1, 'Pick an end date'),
}).refine((v) => !v.start_date || !v.end_date || v.end_date >= v.start_date, { path: ['end_date'], message: 'End date cannot be before the start date' });

export const userCreateSchema = z.object({
  full_name: z.string().trim().min(2, 'Enter the full name').max(150),
  username: z.string().trim().min(3, 'At least 3 characters').max(50).regex(/^[A-Za-z0-9._-]+$/, 'Letters, digits, dot, dash and underscore only'),
  email: z.string().trim().email('Enter a valid email'),
  phone_number: z.string().trim().optional().or(z.literal('')),
  role: z.enum(['ADMIN', 'AGRONOMIST']),
  farm_ids: z.array(z.string()).default([]),
  temporary_password: z.string().optional().or(z.literal('')),
});
export const userEditSchema = z.object({
  full_name: z.string().trim().min(2, 'Enter the full name').max(150),
  email: z.string().trim().email('Enter a valid email'),
  phone_number: z.string().trim().optional().or(z.literal('')),
});
