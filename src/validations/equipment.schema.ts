import { z } from "zod";

/* Company-wide equipment register (Module 4 master data). */

export const equipmentOwnershipValues = ["OWNED", "RENTED"] as const;

export const equipmentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Enter the equipment name (at least 3 characters).")
    .max(100, "Equipment name cannot exceed 100 characters."),

  ownership: z.enum(equipmentOwnershipValues, { message: "Select owned or rented." }),

  dailyRent: z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : Number(value)))
    .refine(
      (value) => value === null || (Number.isInteger(value) && value >= 0 && value <= 10_000_000),
      "Enter the daily rent in whole rupees."
    ),
});

export const equipmentNoteSchema = z.object({
  note: z
    .string()
    .trim()
    .min(5, "Write a short note (at least 5 characters).")
    .max(500, "The note cannot exceed 500 characters."),
});

export const equipmentAllocationSchema = z.object({
  equipmentId: z.string().trim().min(1, "Choose the equipment."),
  fromDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Select the start date."),
  toDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Select the end date."),
});
