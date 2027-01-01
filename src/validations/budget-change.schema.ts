import { z } from "zod";

export const budgetChangeRequestSchema = z.object({
  itemCode: z.string().trim().min(1, "Choose the BOQ item."),
  amount: z
    .string()
    .trim()
    .transform((value) => Number(value.replaceAll(",", "")))
    .refine((value) => Number.isFinite(value), "Enter the change in whole rupees."),
  reason: z.string().trim().min(10, "Explain the reason (at least 10 characters).").max(500, "The reason cannot exceed 500 characters."),
});

export const budgetChangeDecisionSchema = z
  .object({
    decision: z.enum(["APPROVE", "REJECT"], { message: "Choose approve or reject." }),
    note: z.string().trim().max(500, "The note cannot exceed 500 characters.").transform((value) => value || null),
  })
  .superRefine((data, context) => {
    if (data.decision === "REJECT" && (!data.note || data.note.length < 5)) {
      context.addIssue({ code: "custom", path: ["note"], message: "Give the reason for rejecting (at least 5 characters)." });
    }
  });
