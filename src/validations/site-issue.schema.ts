import { z } from "zod";

import { idSchema, optionalTextSchema } from "@/validations/common.schema";

export const siteIssueTypeValues = [
  "DELAY",
  "EQUIPMENT_BREAKDOWN",
  "SHORTAGE",
  "OTHER",
] as const;

export const reportSiteIssueSchema = z
  .object({
    taskId: idSchema,

    type: z.enum(siteIssueTypeValues, { message: "Select the issue type." }),

    description: z
      .string()
      .trim()
      .min(10, "Describe the issue in at least 10 characters.")
      .max(1000, "Description cannot exceed 1000 characters."),

    equipmentName: optionalTextSchema(100, "Equipment"),

    // A machine from the Equipment Register allocated to the task.
    equipmentId: z
      .string()
      .optional()
      .transform((value) => value?.trim() || null),

    estimatedDelayDays: z
      .string()
      .trim()
      .transform((value) => (value === "" ? null : Number(value)))
      .refine(
        (value) => value === null || (Number.isInteger(value) && value >= 1 && value <= 90),
        "Enter the delay in whole days (1–90)."
      ),
  })
  .superRefine((data, context) => {
    if (data.type === "EQUIPMENT_BREAKDOWN" && !data.equipmentName && !data.equipmentId) {
      context.addIssue({
        code: "custom",
        path: ["equipmentName"],
        message: "Name the equipment that broke down.",
      });
    }

    if (data.type === "DELAY" && data.estimatedDelayDays === null) {
      context.addIssue({
        code: "custom",
        path: ["estimatedDelayDays"],
        message: "Enter the expected delay in days.",
      });
    }
  });

export const resolveSiteIssueSchema = z.object({
  issueId: idSchema,

  resolutionNote: z
    .string()
    .trim()
    .min(5, "Say how the issue was resolved (at least 5 characters).")
    .max(500, "Resolution note cannot exceed 500 characters."),
});
