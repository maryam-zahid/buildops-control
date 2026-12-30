import { z } from "zod";

import { delayCauseTypes } from "@/lib/delay-rules";
import { idSchema, optionalIdSchema } from "@/validations/common.schema";

export const reportDelaySchema = z.object({
  taskId: idSchema,

  causeType: z.enum(delayCauseTypes, { message: "Select the main cause of the delay." }),

  description: z
    .string()
    .trim()
    .min(10, "Describe the delay in at least 10 characters.")
    .max(1000, "Description cannot exceed 1000 characters."),

  estimatedDays: z.coerce
    .number({ message: "Enter the expected delay in days." })
    .int("Enter whole days.")
    // SRS 6.9 validation: "estimated days ≥ 0". The 90-day upper limit is
    // an assumption to catch typing mistakes.
    .min(0, "Enter the delay in whole days (0–90).")
    .max(90, "Enter the delay in whole days (0–90)."),

  siteIssueId: optionalIdSchema,

  // Keys of the readiness suggestions the reporter ticked.
  suggestionKeys: z.array(z.string().trim().min(1)).max(20).default([]),
});

const noteSchema = z
  .string()
  .trim()
  .max(1000, "Note cannot exceed 1000 characters.")
  .transform((value) => value || null);

export const reviewDelayLinkSchema = z.object({
  linkId: idSchema,
  decision: z.enum(["CONFIRM", "REMOVE"]),
  note: noteSchema,
});

export const addDelayLinkSchema = z.object({
  delayId: idSchema,
  // "<recordType>:<recordId>" from the record list on the delay page.
  recordKey: z.string().trim().regex(/^(TASK|SITE_ISSUE|INSPECTION|ASSIGNMENT):.+$/, "Select a record to link."),
  causeType: z.enum(delayCauseTypes, { message: "Select the cause type." }),
});

export const decideDelaySchema = z.object({
  delayId: idSchema,
  decision: z.enum(["CONFIRM", "DISMISS"]),
  note: noteSchema,
});

export const correctiveActionSchema = z.object({
  delayId: idSchema,
  correctiveAction: z.string().trim().min(5, "Describe the corrective action (at least 5 characters).").max(1000),
  actionOwner: z.string().trim().max(120).transform((value) => value || null),
  actionDueDate: z
    .string()
    .trim()
    .transform((value) => (value ? new Date(`${value}T00:00:00.000Z`) : null))
    .refine((value) => value === null || !Number.isNaN(value.getTime()), "Select a valid date."),
});

export const resolveDelaySchema = z.object({
  delayId: idSchema,
  note: noteSchema,
});
