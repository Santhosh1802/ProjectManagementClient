import { z } from "zod"

export const WEBHOOK_PROVIDERS = [
  "CUSTOM",
  "SLACK",
  "MICROSOFT_TEAMS",
] as const

export const EXTERNAL_LINK_PROVIDERS = [
  "GOOGLE_DRIVE",
  "DROPBOX",
  "ONEDRIVE",
  "FIGMA",
  "GITHUB",
  "NOTION",
  "OTHER",
] as const

export const createWebhookSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(120, "Name must be 120 characters or less."),
  provider: z.enum(WEBHOOK_PROVIDERS),
  targetUrl: z
    .string()
    .trim()
    .min(1, "Webhook URL is required.")
    .regex(/^https?:\/\/.+/, "URL must start with http:// or https://")
    .max(1000, "URL must not exceed 1000 characters."),
  eventTypes: z
    .array(z.string())
    .min(1, "Select at least one event type."),
  active: z.boolean(),
})

export type CreateWebhookFormValues = z.infer<typeof createWebhookSchema>

export const reminderPolicySchema = z.object({
  dueSoonEnabled: z.boolean(),
  dueSoonHoursBefore: z
    .string()
    .trim()
    .refine((v) => {
      const n = Number(v)
      return Number.isInteger(n) && n >= 1 && n <= 168
    }, "Lead time must be a whole number between 1 and 168 hours."),
  overdueEscalationEnabled: z.boolean(),
  dailyDigestEnabled: z.boolean(),
  digestHourUtc: z
    .string()
    .trim()
    .refine((v) => {
      const n = Number(v)
      return Number.isInteger(n) && n >= 0 && n <= 23
    }, "Digest UTC hour must be between 0 and 23."),
})

export type ReminderPolicyFormValues = z.infer<typeof reminderPolicySchema>

export const externalLinkAttachmentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Link title is required.")
    .max(255, "Title must be 255 characters or less."),
  externalUrl: z
    .string()
    .trim()
    .min(1, "URL is required.")
    .regex(/^https?:\/\/.+/, "URL must start with http:// or https://")
    .max(1000, "URL must not exceed 1000 characters."),
  externalProvider: z.enum(EXTERNAL_LINK_PROVIDERS),
})

export type ExternalLinkAttachmentFormValues = z.infer<
  typeof externalLinkAttachmentSchema
>
