import { z } from "zod";

import { TaskPriority } from "@/generated/prisma/enums";

import {
  idSchema,
  optionalIdSchema,
  optionalNumberSchema,
  optionalTextSchema,
} from "@/validations/common.schema";

export const phaseSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Phase name must contain at least 2 characters.")
    .max(80, "Phase name cannot exceed 80 characters."),
});

export const taskSchema = z
  .object({
    phaseId: idSchema,

    name: z
      .string()
      .trim()
      .min(3, "Task name must contain at least 3 characters.")
      .max(150, "Task name cannot exceed 150 characters."),

    floor: optionalTextSchema(40, "Floor"),
    zone: optionalTextSchema(40, "Zone"),

    priority: z.enum(TaskPriority),

    durationDays: z.coerce
      .number()
      .int("Duration must be a whole number of days.")
      .min(1, "Duration must be at least 1 day.")
      .max(1000, "Duration cannot exceed 1000 days."),

    plannedEffort: z.coerce
      .number()
      .positive("Planned effort must be greater than zero.")
      .max(100_000, "Planned effort is too large."),

    plannedQuantity: optionalNumberSchema("Planned quantity"),

    unit: optionalTextSchema(20, "Unit"),

    requiresHoldPoint: z
      .string()
      .optional()
      .transform((value) => value === "on" || value === "true"),

    drawingReference: optionalTextSchema(120, "Drawing reference"),
  })
  .superRefine((data, context) => {
    if (data.plannedQuantity !== null && !data.unit) {
      context.addIssue({
        code: "custom",
        path: ["unit"],
        message: "Enter a unit for the planned quantity.",
      });
    }
  });

export const dependencySchema = z.object({
  taskId: idSchema,
  predecessorId: idSchema,
});

export const supervisorSchema = z.object({
  taskId: idSchema,
  supervisorId: optionalIdSchema,
});

export const workerAssignmentSchema = z.object({
  taskId: idSchema,
  workerId: idSchema,
});

export type PhaseInput = z.infer<typeof phaseSchema>;
export type TaskInput = z.infer<typeof taskSchema>;

/* Plan approval: the first baseline needs no reason; a re-baseline does. */

export const approvePlanSchema = z.object({
  reason: z
    .string()
    .trim()
    .max(500, "Reason cannot exceed 500 characters.")
    .transform((value) => value || null),
});
