/**
 * Per-step zod validation for the Create Token wizard (T3).
 * Plain zod — no react-hook-form (R8).
 */

import { z } from 'zod';
import { parseSupplyToBigInt } from '@/lib/token/parseSupply';

const optionalUrl = z
  .string()
  .trim()
  .refine((v) => v === '' || /^https?:\/\/.+\..+/.test(v), {
    message: 'Must be a valid http(s) URL or empty',
  });

export const detailsSchema = z.object({
  name: z.string().trim().min(1, 'Token name is required').max(32, 'Max 32 characters'),
  symbol: z.string().trim().min(1, 'Symbol is required').max(8, 'Max 8 characters'),
  totalSupply: z
    .string()
    .trim()
    .refine((v) => v !== '', 'Supply is required')
    .refine(
      (v) => {
        try {
          parseSupplyToBigInt(v, 9);
          return true;
        } catch {
          return false;
        }
      },
      { message: 'Plain decimal number only (no scientific notation, no signs)' },
    ),
  decimals: z
    .string()
    .refine((v) => /^\d{1,2}$/.test(v), 'Whole number 0–9')
    .refine((v) => Number(v) >= 0 && Number(v) <= 9, 'Whole number 0–9'),
  description: z.string().max(500, 'Max 500 characters'),
  website: optionalUrl,
  twitter: z.string().trim().max(32, 'Max 32 characters'),
  telegram: z.string().trim().max(64, 'Max 64 characters'),
});

export type DetailsValues = z.infer<typeof detailsSchema>;

/** Validates supply against the actual decimals the user chose. */
export function validateSupply(totalSupply: string, decimals: string): string | null {
  try {
    parseSupplyToBigInt(totalSupply.trim(), Number(decimals));
    return null;
  } catch (err) {
    return err instanceof Error ? err.message : 'Invalid supply';
  }
}

export const logoMaxBytes = 500 * 1024;
export const logoAcceptedTypes = ['image/png', 'image/jpeg', 'image/jpg'];

export function validateLogoFile(file: File): string | null {
  if (file.size > logoMaxBytes) return 'File is too large. Maximum size is 500KB.';
  if (!logoAcceptedTypes.includes(file.type)) return 'Only PNG and JPG images are allowed.';
  return null;
}
