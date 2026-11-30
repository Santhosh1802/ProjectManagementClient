import { z } from "zod"

export const phaseStatuses = ["PLANNED", "ACTIVE", "COMPLETED", "CANCELLED"] as const

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?)?$/

export const phaseSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Phase name is required.")
      .max(120, "Phase name must be 120 characters or less."),
    description: z
      .string()
      .trim()
      .max(500, "Description must be 500 characters or less.")
      .optional(),
    status: z.enum(phaseStatuses),
    color: z
      .string()
      .trim()
      .min(1, "Color is required.")
      .max(32, "Color must be 32 characters or less."),
    startDate: z
      .string()
      .trim()
      .optional()
      .refine((val) => !val || DATE_PATTERN.test(val), "Please select a valid start date."),
    endDate: z
      .string()
      .trim()
      .optional()
      .refine((val) => !val || DATE_PATTERN.test(val), "Please select a valid end date."),
  })
  .refine(
    (data) => {
      if (!data.startDate || !data.endDate) return true
      const start = new Date(data.startDate.replace(" ", "T")).getTime()
      const end = new Date(data.endDate.replace(" ", "T")).getTime()
      if (Number.isNaN(start) || Number.isNaN(end)) return true
      return start <= end
    },
    {
      message: "End date must be on or after start date.",
      path: ["endDate"],
    }
  )

export type PhaseFormValues = z.infer<typeof phaseSchema>
