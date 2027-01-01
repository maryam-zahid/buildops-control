import { z } from "zod";

import { optionalTextSchema } from "@/validations/common.schema";

/* Material rate log (Module 4). */

export const materialRateSchema = z.object({
  materialId: z.string().trim().min(1, "Choose the material."),

  rate: z
    .string()
    .trim()
    .transform((value) => Number(value))
    .refine((value) => Number.isFinite(value) && value > 0 && value <= 10_000_000, "Enter a rate above zero."),

  effectiveDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Select the date."),

  supplierId: z
    .string()
    .optional()
    .transform((value) => value?.trim() || null),

  note: optionalTextSchema(300, "Note"),
});
