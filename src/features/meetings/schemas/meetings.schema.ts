import { z } from "zod"

export const createMeetingSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, "Meeting title must be at least 2 characters")
      .max(180, "Meeting title must be at most 180 characters"),
    description: z.string().trim().max(2000).optional(),
    mode: z.enum(["AUDIO_ONLY", "VIDEO"]),
    instant: z.boolean(),
    projectId: z.string().optional(),
    whiteboardId: z.string().optional(),
    scheduledStartAt: z.string().optional(),
    scheduledEndAt: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.instant && !data.scheduledStartAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["scheduledStartAt"],
        message: "Scheduled start time is required for scheduled meetings",
      })
    }
  })

export type CreateMeetingFormValues = z.infer<typeof createMeetingSchema>

export const joinByCodeSchema = z.object({
  joinCode: z
    .string()
    .trim()
    .min(4, "Enter a valid meeting join code")
    .max(32, "Join code is too long"),
})

export type JoinByCodeFormValues = z.infer<typeof joinByCodeSchema>
