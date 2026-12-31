import { z } from 'zod';
import { optNum, reqNum } from './payload';

export const PAY_METHODS = ['CASH', 'MPESA', 'BANK_TRANSFER', 'CHEQUE', 'CREDIT', 'OTHER'];
export const REVENUE_SOURCES = ['BYPRODUCT_SALE', 'SERVICE_INCOME', 'GRANT_SUBSIDY', 'OTHER'];
export const MASS_UNITS = ['KG', 'G', 'TONNE', 'BAG_50KG', 'BAG_90KG'];
export const TX_TYPES = ['STOCK_IN', 'STOCK_OUT', 'RETURN', 'ADJUSTMENT', 'STOCK_TRANSFER'];
const s = (max) => z.string().trim().max(max).optional().or(z.literal(''));
const grade = optNum('Quantity', 0, 1e8);

export const harvestSchema = z.object({
  cycle_id: z.string().min(1, 'Choose a crop cycle'), harvest_date: z.string().min(1, 'Pick the date'),
  quantity_harvested: reqNum('Quantity', { gt: 0, max: 1e8 }), unit: z.string().min(1), quantity_kg: optNum('Weight', 0, 1e8),
  grade_a_quantity: grade, grade_b_quantity: grade, grade_c_quantity: grade, rejected_quantity: grade,
  harvesting_labour_cost: optNum('Labour cost', 0, 1e9), quality_notes: s(5000), remarks: s(5000),
}).refine((v) => MASS_UNITS.includes(v.unit) || (v.quantity_kg !== '' && Number(v.quantity_kg) > 0), { path: ['quantity_kg'], message: 'Give the total weight in kg for this unit' })
  .refine((v) => ['grade_a_quantity', 'grade_b_quantity', 'grade_c_quantity', 'rejected_quantity'].reduce((t, k) => t + (Number(v[k]) || 0), 0) <= Number(v.quantity_harvested) + 1e-9,
    { path: ['grade_a_quantity'], message: 'Grades plus rejected cannot exceed the quantity harvested' });

export const saleSchema = z.object({
  customer_name: z.string().trim().min(2, 'Enter the customer name').max(150), customer_phone: s(30),
  quantity_sold: reqNum('Quantity', { gt: 0, max: 1e8 }), selling_price_per_unit: reqNum('Price', { min: 0, max: 1e8 }),
  sale_date: z.string().optional().or(z.literal('')), payment_method: z.string().optional().or(z.literal('')), amount_received: optNum('Amount received', 0, 1e11),
});

export const itemSchema = z.object({
  farm_id: z.string().min(1, 'Choose a farm'), category_id: z.string().min(1, 'Choose a category'), item_name: z.string().trim().min(2, 'Enter the item name').max(150),
  brand_name: s(100), product_description: s(5000), unit_of_measure: z.string().min(1, 'Choose a unit'), reorder_level: optNum('Reorder level', 0, 1e8),
  storage_location: s(120), expiry_date: z.string().optional().or(z.literal('')), opening_quantity: optNum('Opening quantity', 0, 1e8), opening_unit_cost: optNum('Unit cost', 0, 1e8),
  status: z.enum(['ACTIVE', 'INACTIVE']),
}).refine((v) => v.opening_quantity === '' || Number(v.opening_quantity) === 0 || v.opening_unit_cost !== '', { path: ['opening_unit_cost'], message: 'Enter the cost per unit of the opening stock' });

export const supplierSchema = z.object({
  farm_id: z.string().min(1, 'Choose a farm'), supplier_name: z.string().trim().min(2, 'Enter the supplier name').max(150), contact_person: s(120),
  phone_number: s(30), email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')), physical_address: s(255),
});

export const txSchema = z.object({
  transaction_type: z.enum(TX_TYPES), item_id: z.string().min(1, 'Choose an item'), quantity: reqNum('Quantity', { gt: 0, max: 1e8 }),
  transaction_date: z.string().optional().or(z.literal('')), unit_cost: optNum('Unit cost', 0, 1e8), supplier_id: z.string().optional().or(z.literal('')),
  reference_number: s(60), expiry_date: z.string().optional().or(z.literal('')), cycle_id: z.string().optional().or(z.literal('')),
  direction: z.string().optional().or(z.literal('')), reason: s(255), destination_farm_id: z.string().optional().or(z.literal('')),
  linked_transaction_id: z.string().optional().or(z.literal('')), remarks: s(2000),
}).superRefine((v, ctx) => {
  const need = (k, msg) => { if (!v[k]) ctx.addIssue({ code: 'custom', path: [k], message: msg }); };
  if (v.transaction_type === 'STOCK_IN' && (v.unit_cost === '' || Number(v.unit_cost) < 0)) ctx.addIssue({ code: 'custom', path: ['unit_cost'], message: 'Enter the cost per unit' });
  if (v.transaction_type === 'STOCK_OUT') need('remarks', 'State the purpose of the issue');
  if (v.transaction_type === 'RETURN') need('linked_transaction_id', 'Choose the issue being returned');
  if (v.transaction_type === 'ADJUSTMENT') { need('direction', 'Choose increase or decrease'); need('reason', 'A reason is required'); }
  if (v.transaction_type === 'STOCK_TRANSFER') need('destination_farm_id', 'Choose the destination farm');
});

export const expenseSchema = z.object({
  farm_id: z.string().min(1, 'Choose a farm'), category_id: z.string().min(1, 'Choose a category'), expense_description: z.string().trim().min(2, 'Describe the expense').max(255),
  amount: reqNum('Amount', { gt: 0, max: 1e11 }), payment_date: z.string().min(1, 'Pick the date'), payment_method: z.string().optional().or(z.literal('')),
  reference_number: s(60), cycle_id: z.string().optional().or(z.literal('')), block_id: z.string().optional().or(z.literal('')),
});

export const revenueSchema = z.object({
  farm_id: z.string().min(1, 'Choose a farm'), revenue_source: z.enum(['BYPRODUCT_SALE', 'SERVICE_INCOME', 'GRANT_SUBSIDY', 'OTHER']), description: s(255),
  total_amount: reqNum('Amount', { min: 0, max: 1e11 }), transaction_date: z.string().min(1, 'Pick the date'), payment_status: z.enum(['PENDING', 'PARTIAL', 'PAID']), cycle_id: z.string().optional().or(z.literal('')),
});
