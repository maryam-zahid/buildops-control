import { z } from "zod";

import { optionalTextSchema } from "@/validations/common.schema";

/* Company-wide supplier register (Module 4 master data). */

export const supplierSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Enter the supplier name (at least 3 characters).")
    .max(100, "Supplier name cannot exceed 100 characters."),

  category: z.string().trim().min(2, "Enter a category.").max(50, "Category cannot exceed 50 characters."),

  city: z.string().trim().min(2, "Enter the city.").max(50, "City cannot exceed 50 characters."),

  contactName: optionalTextSchema(80, "Contact person"),

  phone: z
    .string()
    .trim()
    .regex(/^0\d{3}-?\d{7}$/, "Enter a mobile number like 0300-5551234."),

  materialIds: z
    .array(z.string().trim().min(1))
    .min(1, "Choose at least one material.")
    .transform((ids) => [...new Set(ids)]),
});

export type SupplierInput = z.infer<typeof supplierSchema>;
