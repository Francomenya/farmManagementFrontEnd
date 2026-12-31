import { describe, expect, it } from 'vitest';
import { changePasswordSchema, loginSchema, passwordRule } from './schemas';

describe('schemas', () => {
  it('mirrors the backend password policy', () => {
    expect(passwordRule.safeParse('Abcdef12').success).toBe(true);
    for (const bad of ['short1A', 'alllowercase1', 'ALLUPPER123', 'NoDigitsHere']) expect(passwordRule.safeParse(bad).success).toBe(false);
  });
  it('requires matching, different passwords', () => {
    const base = { current_password: 'Oldpass123', new_password: 'Newpass123', confirm: 'Newpass123' };
    expect(changePasswordSchema.safeParse(base).success).toBe(true);
    expect(changePasswordSchema.safeParse({ ...base, confirm: 'x' }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ ...base, new_password: 'Oldpass123', confirm: 'Oldpass123' }).success).toBe(false);
  });
  it('login needs both fields', () => {
    expect(loginSchema.safeParse({ identifier: ' ', password: '' }).success).toBe(false);
  });
});
