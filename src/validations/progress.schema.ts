import { z } from "zod";

import {
  dateSchema,
  idSchema,
  optionalTextSchema,
} from "@/validations/common.schema";

/* Workers report recent work only (SRS Module 3: today and the
   previous 2 days). Older work goes through the supervisor. */

export const MAX_WORK_DATE_AGE_DAYS = 2;

const DAY_MS = 24 * 60 * 60 * 1000;

export const submitProgressSchema = z.object({
  taskId: idSchema,

  // One day of tolerance: local dates (Asia/Karachi) run ahead of UTC.
  workDate: dateSchema
    .refine(
      (value) => value.getTime() <= Date.now() + DAY_MS,
      "Work date cannot be in the future."
    )
    .refine(
      // Same one-day tolerance on the old side for the time-zone offset.
      (value) => value.getTime() >= Date.now() - (MAX_WORK_DATE_AGE_DAYS + 1) * DAY_MS,
      `Work date can be at most ${MAX_WORK_DATE_AGE_DAYS} days ago.`
    ),

  quantity: z.coerce
    .number()
    .positive("Enter the quantity of work completed.")
    .max(1_000_000, "Quantity is too large."),

  note: optionalTextSchema(500, "Note"),

  delayReason: optionalTextSchema(300, "Delay reason"),
});

export const reviewDecisions = [
  "VERIFY",
  "CORRECT",
  "REJECT",
  "REQUEST_EVIDENCE",
] as const;

export const reviewProgressSchema = z
  .object({
    reportId: idSchema,

    decision: z.enum(reviewDecisions),

    verifiedQuantity: z
      .string()
      .trim()
      .transform((value) => (value === "" ? null : Number(value))),

    feedback: optionalTextSchema(500, "Feedback"),
  })
  .superRefine((data, context) => {
    if (data.decision === "CORRECT") {
      if (
        data.verifiedQuantity === null ||
        !Number.isFinite(data.verifiedQuantity) ||
        data.verifiedQuantity <= 0
      ) {
        context.addIssue({
          code: "custom",
          path: ["verifiedQuantity"],
          message: "Enter the corrected quantity.",
        });
      }
    }

    if (data.decision !== "VERIFY" && !data.feedback) {
      context.addIssue({
        code: "custom",
        path: ["feedback"],
        message: "Feedback is required for this decision.",
      });
    }
  });

export const evidenceSchema = z.object({
  reportId: idSchema,
  note: optionalTextSchema(500, "Note"),
});

export const dailyReportSchema = z.object({
  projectId: idSchema,

  reportDate: dateSchema.refine(
    (value) => value.getTime() <= Date.now() + 24 * 60 * 60 * 1000,
    "Report date cannot be in the future."
  ),

  manpowerCount: z.coerce
    .number()
    .int("Manpower must be a whole number.")
    .min(0, "Manpower cannot be negative.")
    .max(5000, "Manpower is too large."),

  materialNote: optionalTextSchema(1000, "Material note"),
  equipmentNote: optionalTextSchema(1000, "Equipment note"),
  issues: optionalTextSchema(1000, "Issues"),
  workPerformed: optionalTextSchema(1000, "Work performed"),
  weather: optionalTextSchema(200, "Weather"),
  remarks: optionalTextSchema(1000, "Remarks"),
});

export type SubmitProgressInput = z.infer<typeof submitProgressSchema>;
export type ReviewProgressInput = z.infer<typeof reviewProgressSchema>;
export type DailyReportInput = z.infer<typeof dailyReportSchema>;
