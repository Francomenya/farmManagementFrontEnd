import { z } from 'zod';

export const passwordRule = z.string()
  .min(8, 'At least 8 characters')
  .max(128, 'At most 128 characters')
  .regex(/[a-z]/, 'Add a lowercase letter')
  .regex(/[A-Z]/, 'Add an uppercase letter')
  .regex(/\d/, 'Add a digit');

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Enter your username or email'),
  password: z.string().min(1, 'Enter your password'),
  remember: z.boolean().optional(),
});

export const changePasswordSchema = z.object({
  current_password: z.string().min(1, 'Enter your current password'),
  new_password: passwordRule,
  confirm: z.string(),
}).refine((v) => v.new_password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' })
  .refine((v) => v.new_password !== v.current_password, { path: ['new_password'], message: 'Choose a different password' });

export const resetSchema = z.object({ new_password: passwordRule, confirm: z.string() })
  .refine((v) => v.new_password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' });

export const forgotSchema = z.object({ email: z.string().trim().email('Enter a valid email address') });

export const profileSchema = z.object({
  full_name: z.string().trim().min(2, 'Enter your full name').max(150),
  email: z.string().trim().email('Enter a valid email address'),
  phone_number: z.string().trim().optional().or(z.literal('')),
});
