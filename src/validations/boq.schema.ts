import { z } from "zod";

import { boqPhases, boqUnits } from "@/types/boq.types";

/* Live BOQ item form (Module 5). Numbers arrive as text from the form. */

const numberText = (label: string, { min = 0, max = 100_000_000, allowZero = true } = {}) =>
  z
    .string()
    .trim()
    .transform((value) => (value === "" ? 0 : Number(value)))
    .refine(
      (value) => Number.isFinite(value) && value >= min && value <= max && (allowZero || value > 0),
      `${label} must be a number${allowZero ? "" : " above zero"}.`
    );

const rateLineSchema = z.object({
  materialId: z.string().trim().min(1, "Choose the material on every rate line."),
  consumptionPerUnit: z.number().positive("Consumption per unit must be above zero.").max(100_000),
  wastagePercent: z.number().min(0, "Wastage cannot be negative.").max(50, "Wastage cannot exceed 50%."),
  rate: z.number().positive("Every rate line needs a rate above zero.").max(10_000_000),
});

export const boqItemSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{2,4}-\d{2,3}$/, "Use a code like FD-01."),
    phase: z.enum(boqPhases, { message: "Select the phase." }),
    description: z.string().trim().min(3, "Describe the item (at least 3 characters).").max(200, "Description cannot exceed 200 characters."),
    unit: z.enum(boqUnits, { message: "Select the unit." }),
    isLumpSum: z.string().optional().transform((value) => value === "on" || value === "true"),
    quantity: numberText("Quantity"),
    labourRate: numberText("Labour rate"),
    otherRate: numberText("Other rate"),
    lumpSumMaterial: numberText("Lump-sum material"),
    lumpSumLabour: numberText("Lump-sum labour"),
    lumpSumOther: numberText("Lump-sum other"),
    taskId: z.string().optional().transform((value) => value?.trim() || null),
    rateLines: z
      .string()
      .optional()
      .transform((value, context) => {
        try {
          return JSON.parse(value || "[]") as unknown;
        } catch {
          context.addIssue({ code: "custom", message: "Rate lines could not be read." });
          return z.NEVER;
        }
      })
      .pipe(z.array(rateLineSchema).max(20, "Use at most 20 rate lines.")),
  })
  .superRefine((data, context) => {
    if (data.isLumpSum) {
      if (data.lumpSumMaterial + data.lumpSumLabour + data.lumpSumOther <= 0) {
        context.addIssue({ code: "custom", path: ["lumpSumMaterial"], message: "Enter the lump-sum amounts." });
      }
    } else if (data.quantity <= 0) {
      context.addIssue({ code: "custom", path: ["quantity"], message: "Quantity must be above zero." });
    }
  })
  .transform((data) =>
    data.isLumpSum
      ? {
          ...data,
          unit: "LS" as const,
          quantity: 1,
          labourRate: 0,
          otherRate: 0,
          rateLines: [],
          lumpSumMaterial: Math.round(data.lumpSumMaterial),
          lumpSumLabour: Math.round(data.lumpSumLabour),
          lumpSumOther: Math.round(data.lumpSumOther),
        }
      : { ...data, lumpSumMaterial: 0, lumpSumLabour: 0, lumpSumOther: 0 }
  );

export const boqDecisionSchema = z.object({
  decision: z.enum(["APPROVE", "REQUEST_CHANGES"], { message: "Choose approve or request changes." }),
  note: z.string().trim().max(500, "The note cannot exceed 500 characters.").transform((value) => value || null),
});
