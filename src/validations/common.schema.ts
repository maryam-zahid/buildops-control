import { z } from "zod";

/* Shared field schemas for Module 2 and Module 3 forms. */

export const idSchema = z.string().trim().min(1, "A valid record is required.");

// HTML date inputs send YYYY-MM-DD; store as a UTC calendar date.

export const dateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Select a valid date.")
  .transform((value) => new Date(`${value}T00:00:00.000Z`))
  .refine((value) => !Number.isNaN(value.getTime()), "Select a valid date.");

export const optionalTextSchema = (maxLength: number, label: string) =>
  z
    .string()
    .trim()
    .max(maxLength, `${label} cannot exceed ${maxLength} characters.`)
    .transform((value) => value || null);

export const optionalNumberSchema = (label: string) =>
  z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : Number(value)))
    .refine(
      (value) => value === null || (Number.isFinite(value) && value > 0),
      `${label} must be a positive number.`
    );

export const optionalIdSchema = z
  .string()
  .trim()
  .transform((value) => value || null);
