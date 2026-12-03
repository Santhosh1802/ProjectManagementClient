export type WebhookProvider = "CUSTOM" | "SLACK" | "MICROSOFT_TEAMS"

export interface WorkspaceWebhook {
  id: string
  workspaceId: string
  name: string
  provider: WebhookProvider
  targetUrl: string
  signingSecretPreview: string
  eventTypes: string[]
  active: boolean
  createdAt: string
  updatedAt: string
}

export interface WebhookDeliveryLog {
  id: string
  webhookId: string
  eventType: string
  status: "SUCCESS" | "FAILED" | string
  httpStatus: number | null
  responseSnippet: string | null
  latencyMs: number | null
  deliveredAt: string
}

export interface CreateWebhookRequest {
  name: string
  provider: WebhookProvider
  targetUrl: string
  eventTypes?: string[]
  active?: boolean
}

export interface UpdateWebhookRequest {
  name?: string
  provider?: WebhookProvider
  targetUrl?: string
  eventTypes?: string[]
  active?: boolean
}

export interface ReminderPolicy {
  workspaceId: string
  dueSoonEnabled: boolean
  dueSoonHoursBefore: number
  overdueEscalationEnabled: boolean
  dailyDigestEnabled: boolean
  digestHourUtc: number
  lastRunAt: string | null
  updatedAt: string | null
}

export interface UpdateReminderPolicyRequest {
  dueSoonEnabled?: boolean
  dueSoonHoursBefore?: number
  overdueEscalationEnabled?: boolean
  dailyDigestEnabled?: boolean
  digestHourUtc?: number
}

export interface ReminderRunResult {
  workspaceId: string
  dueSoonCount: number
  overdueCount: number
  webhooksDispatched: number
  executedAt: string
}

export interface CalendarFeedToken {
  feedToken: string
  feedPath: string
  includeCompleted: boolean
  rotatedAt: string
}
