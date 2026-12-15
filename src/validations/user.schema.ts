import { z } from "zod";
import { Role } from "@/generated/prisma/enums";

const phoneNumberSchema = z
  .string()
  .trim()
  .transform((value) =>
    value.replace(/[\s()-]/g, "")
  )
  .refine(
    (value) =>
      value === "" || /^\+[1-9]\d{7,14}$/.test(value),
    {
      message:
        "Enter a valid international phone number, e.g. +923001234567.",
    }
  )
  .transform((value) => value || null);

export const createUserSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(2, "First name must contain at least 2 characters.")
    .max(50, "First name cannot exceed 50 characters."),

  lastName: z
    .string()
    .trim()
    .min(2, "Last name must contain at least 2 characters.")
    .max(50, "Last name cannot exceed 50 characters."),

  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please enter a valid email address.")
    .max(254, "Email address is too long."),

  phoneNumber: phoneNumberSchema,

  password: z
    .string()
    .min(12, "Password must contain at least 12 characters.")
    .max(128, "Password cannot exceed 128 characters."),

  role: z.enum(Role),
});

export const updateUserSchema = createUserSchema.pick({
  firstName: true,
  lastName: true,
  phoneNumber: true,
  role: true,
});

export const updateUserStatusSchema = z.object({
  userId: z.string().trim().min(1, "User ID is required."),
  isActive: z.boolean(),
});

export type CreateUserInput = z.infer<
  typeof createUserSchema
>;

export type UpdateUserInput = z.infer<
  typeof updateUserSchema
>;

export type UpdateUserStatusInput = z.infer<
  typeof updateUserStatusSchema
>;