import { z } from "zod";

import { ProjectStatus, ProjectType } from "@/generated/prisma/enums";

import {
  dateSchema,
  idSchema,
  optionalIdSchema,
  optionalNumberSchema,
} from "@/validations/common.schema";

const projectFields = {
  name: z
    .string()
    .trim()
    .min(3, "Project name must contain at least 3 characters.")
    .max(120, "Project name cannot exceed 120 characters."),

  type: z.enum(ProjectType),

  location: z
    .string()
    .trim()
    .min(3, "Location must contain at least 3 characters.")
    .max(200, "Location cannot exceed 200 characters."),

  floors: z.coerce
    .number()
    .int("Floors must be a whole number.")
    .min(1, "A project needs at least 1 floor.")
    .max(200, "Floors cannot exceed 200."),

  coveredArea: z.coerce
    .number()
    .positive("Covered area must be greater than zero.")
    .max(10_000_000, "Covered area is too large."),

  units: optionalNumberSchema("Units").refine(
    (value) => value === null || Number.isInteger(value),
    "Units must be a whole number."
  ),

  startDate: dateSchema,
  endDate: dateSchema,

  clientId: optionalIdSchema,
};

function endAfterStart<T extends { startDate: Date; endDate: Date }>(
  data: T,
  context: z.RefinementCtx
) {
  if (data.endDate <= data.startDate) {
    context.addIssue({
      code: "custom",
      path: ["endDate"],
      message: "End date must be after the start date.",
    });
  }
}

export const createProjectSchema = z
  .object({
    ...projectFields,
    managerId: z.string().trim().min(1, "Select the Project Manager."),
  })
  .superRefine(endAfterStart);

export const updateProjectSchema = z
  .object({
    ...projectFields,
    status: z.enum(ProjectStatus),
  })
  .superRefine(endAfterStart);

export const projectMemberSchema = z.object({
  projectId: idSchema,
  userId: idSchema,
});

export const projectManagerSchema = z.object({
  projectId: idSchema,
  managerId: z.string().trim().min(1, "Select a Project Manager."),
});

export const requirementSchema = z.object({
  room: z
    .string()
    .trim()
    .min(2, "Room or area must contain at least 2 characters.")
    .max(80, "Room or area cannot exceed 80 characters."),

  length: optionalNumberSchema("Length"),
  width: optionalNumberSchema("Width"),

  specification: z
    .string()
    .trim()
    .min(3, "Specification must contain at least 3 characters.")
    .max(1000, "Specification cannot exceed 1000 characters."),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type ProjectMemberInput = z.infer<typeof projectMemberSchema>;
export type ProjectManagerInput = z.infer<typeof projectManagerSchema>;
export type RequirementInput = z.infer<typeof requirementSchema>;
