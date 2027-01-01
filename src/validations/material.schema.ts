import { z } from "zod";

/* Company-wide material catalogue (Module 4 master data). */

export const materialUnitValues = ["bag", "cft", "kg", "nos", "ton", "sft", "rft", "m3", "litre", "set"] as const;

export const materialSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Enter the material name (at least 3 characters).")
    .max(100, "Material name cannot exceed 100 characters."),

  unit: z.enum(materialUnitValues, { message: "Select the unit." }),

  category: z
    .string()
    .trim()
    .min(2, "Enter a category, for example Cement or Steel.")
    .max(50, "Category cannot exceed 50 characters."),
});

export type MaterialInput = z.infer<typeof materialSchema>;
