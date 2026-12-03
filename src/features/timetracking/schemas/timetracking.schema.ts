import { z } from "zod"

export const EXPENSE_CATEGORIES = [
  "SOFTWARE",
  "INFRASTRUCTURE",
  "CONTRACTOR",
  "TRAVEL",
  "HARDWARE",
  "OTHER",
] as const

export const BUDGET_CURRENCIES = [
  "USD",
  "EUR",
  "GBP",
  "INR",
  "CAD",
  "AUD",
] as const

export const logTimeSchema = z
  .object({
    taskId: z.string().trim().min(1, "Please select a task."),
    hours: z
      .string()
      .trim()
      .refine((v) => {
        if (v === "") return true
        const n = Number(v)
        return Number.isInteger(n) && n >= 0 && n <= 24
      }, "Hours must be a whole number between 0 and 24."),
    minutes: z
      .string()
      .trim()
      .refine((v) => {
        if (v === "") return true
        const n = Number(v)
        return Number.isInteger(n) && n >= 0 && n <= 59
      }, "Minutes must be a whole number between 0 and 59."),
    date: z
      .string()
      .trim()
      .optional()
      .refine(
        (v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v),
        "Please select a valid date."
      ),
    description: z
      .string()
      .trim()
      .max(500, "Description must not exceed 500 characters.")
      .optional(),
    billable: z.boolean(),
  })
  .refine(
    (data) => {
      const h = data.hours ? Number(data.hours) : 0
      const m = data.minutes ? Number(data.minutes) : 0
      const total = h * 60 + m
      return total >= 1 && total <= 1440
    },
    {
      message: "Total duration must be between 1 minute and 24 hours.",
      path: ["minutes"],
    }
  )

export type LogTimeFormValues = z.infer<typeof logTimeSchema>

export const projectBudgetSettingsSchema = z.object({
  budgetAmount: z
    .string()
    .trim()
    .optional()
    .refine((val) => {
      if (!val) return true
      const n = Number(val)
      return !Number.isNaN(n) && n >= 0 && n <= 999_999_999_999.99
    }, "Budget amount must be a valid non-negative number."),
  budgetCurrency: z.enum(BUDGET_CURRENCIES, {
    message: "Please select a valid currency.",
  }),
  defaultHourlyRate: z
    .string()
    .trim()
    .optional()
    .refine((val) => {
      if (!val) return true
      const n = Number(val)
      return !Number.isNaN(n) && n >= 0 && n <= 99_999_999.99
    }, "Default hourly rate must be a valid non-negative number."),
  budgetAlertThreshold: z
    .string()
    .trim()
    .min(1, "Alert threshold is required.")
    .refine((val) => {
      const n = Number(val)
      return Number.isInteger(n) && n >= 1 && n <= 100
    }, "Alert threshold must be a whole number between 1 and 100."),
})

export type ProjectBudgetSettingsFormValues = z.infer<
  typeof projectBudgetSettingsSchema
>

export const createExpenseSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Expense title is required.")
    .max(150, "Expense title must be 150 characters or less."),
  category: z.enum(EXPENSE_CATEGORIES, {
    message: "Please select an expense category.",
  }),
  amount: z
    .string()
    .trim()
    .min(1, "Amount is required.")
    .refine((val) => {
      const n = Number(val)
      return !Number.isNaN(n) && n > 0 && n <= 9_999_999_999.99
    }, "Amount must be greater than 0."),
  incurredDate: z
    .string()
    .trim()
    .min(1, "Date is required.")
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Please select a valid date."),
  notes: z
    .string()
    .trim()
    .max(500, "Notes must not exceed 500 characters.")
    .optional(),
  billable: z.boolean(),
})

export type CreateExpenseFormValues = z.infer<typeof createExpenseSchema>

export const memberCapacitySchema = z.object({
  weeklyCapacityHours: z
    .string()
    .trim()
    .min(1, "Weekly capacity is required.")
    .refine((val) => {
      const n = Number(val)
      return !Number.isNaN(n) && n >= 0 && n <= 168
    }, "Weekly capacity must be between 0 and 168 hours."),
  hourlyRate: z
    .string()
    .trim()
    .optional()
    .refine((val) => {
      if (!val) return true
      const n = Number(val)
      return !Number.isNaN(n) && n >= 0 && n <= 99_999_999.99
    }, "Hourly rate must be a valid non-negative number."),
})

export type MemberCapacityFormValues = z.infer<typeof memberCapacitySchema>
