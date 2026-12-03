// features/tasks/schema/task.schema.ts

import { z } from "zod"

const taskStatuses = [
  "TODO",
  "IN_PROGRESS",
  "DONE",
  "CANCELLED",
] as const

const taskPriorities = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "URGENT",
] as const

const SCHEDULE_DATE_REGEX = /^\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?)?$/

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Task title is required.")
    .max(100, "Task title must be 100 characters or less."),

  description: z
    .string()
    .trim()
    .min(10, "Description must be between 10 and 300 characters.")
    .max(300, "Description must be between 10 and 300 characters."),

  taskStatus: z.enum(taskStatuses, {
    message: "Please select a valid task status.",
  }),

  taskPriority: z.enum(taskPriorities, {
    message: "Please select a valid task priority.",
  }),

  projectId: z
    .string()
    .trim()
    .min(1, "Project is required."),

  assignedToId: z
    .string()
    .trim()
    .min(1, "Assignee is required."),

  assigneeIds: z.array(z.string()).optional(),

  phaseId: z.string().optional(),

  workflowColumnId: z.string().optional(),

  milestone: z.boolean().optional(),

  estimatedHours: z
    .string()
    .trim()
    .optional()
    .refine((val) => {
      if (!val) return true
      const num = Number(val)
      return !Number.isNaN(num) && num >= 0 && num <= 10000
    }, "Estimated hours must be between 0 and 10,000."),

  startDate: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => !val || SCHEDULE_DATE_REGEX.test(val),
      "Please select a valid start date.",
    ),

  dueDate: z
    .string()
    .trim()
    .min(1, "Due date and time is required.")
    .regex(
      /^\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?)?$/,
      "Please select a valid due date and time.",
    ),
}).refine(
  (data) => {
    if (!data.startDate || !data.dueDate) return true
    const start = new Date(data.startDate.replace(" ", "T")).getTime()
    const due = new Date(data.dueDate.replace(" ", "T")).getTime()
    if (Number.isNaN(start) || Number.isNaN(due)) return true
    return start <= due
  },
  {
    message: "Start date must be on or before due date.",
    path: ["startDate"],
  }
)

export type CreateTaskFormValues = z.infer<typeof createTaskSchema>

export const editTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Task title is required.")
    .max(100, "Task title must be 100 characters or less."),

  description: z
    .string()
    .trim()
    .min(10, "Description must be between 10 and 300 characters.")
    .max(300, "Description must be between 10 and 300 characters."),

  taskStatus: z.enum(taskStatuses, {
    message: "Please select a valid task status.",
  }),

  taskPriority: z.enum(taskPriorities, {
    message: "Please select a valid task priority.",
  }),

  projectId: z
    .string()
    .trim()
    .min(1, "Project is required."),

  assignedToId: z
    .string()
    .trim()
    .min(1, "Assignee is required."),

  assigneeIds: z.array(z.string()).optional(),

  phaseId: z.string().optional(),

  workflowColumnId: z.string().optional(),

  milestone: z.boolean().optional(),

  estimatedHours: z
    .string()
    .trim()
    .optional()
    .refine((val) => {
      if (!val) return true
      const num = Number(val)
      return !Number.isNaN(num) && num >= 0 && num <= 10000
    }, "Estimated hours must be between 0 and 10,000."),

  startDate: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => !val || SCHEDULE_DATE_REGEX.test(val),
      "Please select a valid start date.",
    ),

  dueDate: z
    .string()
    .trim()
    .min(1, "Due date and time is required.")
    .regex(
      /^\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?)?$/,
      "Please select a valid due date and time.",
    ),
}).refine(
  (data) => {
    if (!data.startDate || !data.dueDate) return true
    const start = new Date(data.startDate.replace(" ", "T")).getTime()
    const due = new Date(data.dueDate.replace(" ", "T")).getTime()
    if (Number.isNaN(start) || Number.isNaN(due)) return true
    return start <= due
  },
  {
    message: "Start date must be on or before due date.",
    path: ["startDate"],
  }
)

export type EditTaskFormValues = z.infer<typeof editTaskSchema>

export const createSubtaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Subtask title is required.")
    .max(200, "Subtask title must be 200 characters or less."),
  assignedToId: z.string().optional(),
})

export type CreateSubtaskFormValues = z.infer<typeof createSubtaskSchema>