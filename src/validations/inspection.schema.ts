import { z } from "zod";

import { idSchema, optionalTextSchema } from "@/validations/common.schema";

export const holdPointInspectionSchema = z
  .object({
    taskId: idSchema,

    result: z.enum(["PASS", "FAIL"], { message: "Select PASS or FAIL." }),

    notes: optionalTextSchema(1000, "Notes"),

    failureReason: optionalTextSchema(1000, "Rejection reason"),
  })
  .superRefine((data, context) => {
    if (data.result === "FAIL" && (!data.failureReason || data.failureReason.length < 5)) {
      context.addIssue({
        code: "custom",
        path: ["failureReason"],
        message: "Give the rejection reason (at least 5 characters) so the work can be corrected.",
      });
    }
  })
  .transform((data) => ({
    ...data,
    // A reason belongs to a failed inspection only.
    failureReason: data.result === "FAIL" ? data.failureReason : null,
  }));
