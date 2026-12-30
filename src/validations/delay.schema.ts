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
    .min(1, "Enter the delay in whole days (1–90).")
    .max(90, "Enter the delay in whole days (1–90)."),

  siteIssueId: optionalIdSchema,

  // Keys of the readiness suggestions the reporter ticked.
  suggestionKeys: z.array(z.string().trim().min(1)).max(20).default([]),
});
