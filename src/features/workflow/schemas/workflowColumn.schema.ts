import { z } from "zod"

export const workflowColumnStatusCategories = [
  "TODO",
  "IN_PROGRESS",
  "DONE",
  "CANCELLED",
] as const

export const workflowColumnSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Column name is required")
    .max(80, "Column name cannot exceed 80 characters"),
  description: z
    .string()
    .trim()
    .max(300, "Description cannot exceed 300 characters")
    .optional()
    .or(z.literal("")),
  statusCategory: z.enum(workflowColumnStatusCategories, {
    message: "Please select a status category",
  }),
  color: z
    .string()
    .trim()
    .min(4, "Please choose a valid column color")
    .max(32, "Color value is too long"),
  wipLimit: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => {
        if (!val) return true
        const parsed = Number(val)
        return Number.isInteger(parsed) && parsed >= 1 && parsed <= 500
      },
      { message: "WIP limit must be a whole number between 1 and 500" }
    ),
  enforceWipLimit: z.boolean(),
})

export type WorkflowColumnFormValues = z.infer<typeof workflowColumnSchema>
