import api from "@/config/api"
import type { ApiResponse } from "@/features/projects/types/project.types"
import type {
  CalendarFeedToken,
  CreateWebhookRequest,
  ReminderPolicy,
  ReminderRunResult,
  UpdateReminderPolicyRequest,
  UpdateWebhookRequest,
  WebhookDeliveryLog,
  WorkspaceWebhook,
} from "../types/integrations.types"

export async function listWorkspaceWebhooks(
  workspaceId: string
): Promise<WorkspaceWebhook[]> {
  const res = await api.get<ApiResponse<WorkspaceWebhook[]>>(
    `/workspaces/${workspaceId}/integrations/webhooks`
  )
  return res.data.data
}

export async function createWorkspaceWebhook(
  workspaceId: string,
  request: CreateWebhookRequest
): Promise<WorkspaceWebhook> {
  const res = await api.post<ApiResponse<WorkspaceWebhook>>(
    `/workspaces/${workspaceId}/integrations/webhooks`,
    request
  )
  return res.data.data
}

export async function updateWorkspaceWebhook(
  workspaceId: string,
  webhookId: string,
  request: UpdateWebhookRequest
): Promise<WorkspaceWebhook> {
  const res = await api.patch<ApiResponse<WorkspaceWebhook>>(
    `/workspaces/${workspaceId}/integrations/webhooks/${webhookId}`,
    request
  )
  return res.data.data
}

export async function deleteWorkspaceWebhook(
  workspaceId: string,
  webhookId: string
): Promise<boolean> {
  const res = await api.delete<ApiResponse<boolean>>(
    `/workspaces/${workspaceId}/integrations/webhooks/${webhookId}`
  )
  return res.data.data
}

export async function testWorkspaceWebhook(
  workspaceId: string,
  webhookId: string
): Promise<WebhookDeliveryLog> {
  const res = await api.post<ApiResponse<WebhookDeliveryLog>>(
    `/workspaces/${workspaceId}/integrations/webhooks/${webhookId}/test`
  )
  return res.data.data
}

export async function listWebhookDeliveryLogs(
  workspaceId: string,
  webhookId: string
): Promise<WebhookDeliveryLog[]> {
  const res = await api.get<ApiResponse<WebhookDeliveryLog[]>>(
    `/workspaces/${workspaceId}/integrations/webhooks/${webhookId}/logs`
  )
  return res.data.data
}

export async function getReminderPolicy(
  workspaceId: string
): Promise<ReminderPolicy> {
  const res = await api.get<ApiResponse<ReminderPolicy>>(
    `/workspaces/${workspaceId}/integrations/reminders`
  )
  return res.data.data
}

export async function updateReminderPolicy(
  workspaceId: string,
  request: UpdateReminderPolicyRequest
): Promise<ReminderPolicy> {
  const res = await api.put<ApiResponse<ReminderPolicy>>(
    `/workspaces/${workspaceId}/integrations/reminders`,
    request
  )
  return res.data.data
}

export async function triggerReminderSweep(
  workspaceId: string
): Promise<ReminderRunResult> {
  const res = await api.post<ApiResponse<ReminderRunResult>>(
    `/workspaces/${workspaceId}/integrations/reminders/run-now`
  )
  return res.data.data
}

export async function getCalendarFeedToken(): Promise<CalendarFeedToken> {
  const res = await api.get<ApiResponse<CalendarFeedToken>>(
    "/integrations/calendar-feed/token"
  )
  return res.data.data
}

export async function rotateCalendarFeedToken(
  includeCompleted?: boolean
): Promise<CalendarFeedToken> {
  const res = await api.post<ApiResponse<CalendarFeedToken>>(
    "/integrations/calendar-feed/rotate",
    null,
    {
      params:
        includeCompleted !== undefined ? { includeCompleted } : undefined,
    }
  )
  return res.data.data
}
