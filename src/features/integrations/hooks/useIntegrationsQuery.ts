import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { integrationKeys } from "@/lib/queryKeys"
import {
  createWorkspaceWebhook,
  deleteWorkspaceWebhook,
  getCalendarFeedToken,
  getReminderPolicy,
  listWebhookDeliveryLogs,
  listWorkspaceWebhooks,
  rotateCalendarFeedToken,
  testWorkspaceWebhook,
  triggerReminderSweep,
  updateReminderPolicy,
  updateWorkspaceWebhook,
} from "../services/integrations.service"
import type {
  CreateWebhookRequest,
  UpdateReminderPolicyRequest,
  UpdateWebhookRequest,
} from "../types/integrations.types"

const STALE_MS = 30_000

export function useWorkspaceWebhooksQuery(
  workspaceId: string | undefined,
  enabled = true
) {
  return useQuery({
    queryKey: integrationKeys.webhooks(workspaceId ?? ""),
    queryFn: () => listWorkspaceWebhooks(workspaceId!),
    enabled: Boolean(workspaceId) && enabled,
    staleTime: STALE_MS,
  })
}

export function useWebhookDeliveryLogsQuery(
  workspaceId: string | undefined,
  webhookId: string | undefined,
  enabled = true
) {
  return useQuery({
    queryKey: integrationKeys.webhookLogs(workspaceId ?? "", webhookId ?? ""),
    queryFn: () => listWebhookDeliveryLogs(workspaceId!, webhookId!),
    enabled: Boolean(workspaceId) && Boolean(webhookId) && enabled,
    staleTime: STALE_MS,
  })
}

export function useCreateWebhookMutation(workspaceId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (request: CreateWebhookRequest) =>
      createWorkspaceWebhook(workspaceId, request),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: integrationKeys.webhooks(workspaceId),
      })
    },
  })
}

export function useUpdateWebhookMutation(workspaceId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      webhookId,
      data,
    }: {
      webhookId: string
      data: UpdateWebhookRequest
    }) => updateWorkspaceWebhook(workspaceId, webhookId, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: integrationKeys.webhooks(workspaceId),
      })
    },
  })
}

export function useDeleteWebhookMutation(workspaceId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (webhookId: string) =>
      deleteWorkspaceWebhook(workspaceId, webhookId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: integrationKeys.webhooks(workspaceId),
      })
    },
  })
}

export function useTestWebhookMutation(workspaceId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (webhookId: string) =>
      testWorkspaceWebhook(workspaceId, webhookId),
    onSuccess: (_log, webhookId) => {
      void queryClient.invalidateQueries({
        queryKey: integrationKeys.webhookLogs(workspaceId, webhookId),
      })
    },
  })
}

export function useReminderPolicyQuery(
  workspaceId: string | undefined,
  enabled = true
) {
  return useQuery({
    queryKey: integrationKeys.reminders(workspaceId ?? ""),
    queryFn: () => getReminderPolicy(workspaceId!),
    enabled: Boolean(workspaceId) && enabled,
    staleTime: STALE_MS,
  })
}

export function useUpdateReminderPolicyMutation(workspaceId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (request: UpdateReminderPolicyRequest) =>
      updateReminderPolicy(workspaceId, request),
    onSuccess: (updated) => {
      queryClient.setQueryData(integrationKeys.reminders(workspaceId), updated)
    },
  })
}

export function useTriggerReminderSweepMutation(workspaceId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => triggerReminderSweep(workspaceId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: integrationKeys.reminders(workspaceId),
      })
    },
  })
}

export function useCalendarFeedTokenQuery(enabled = true) {
  return useQuery({
    queryKey: integrationKeys.calendarFeed(),
    queryFn: getCalendarFeedToken,
    enabled,
    staleTime: 60_000,
  })
}

export function useRotateCalendarFeedTokenMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (includeCompleted?: boolean) =>
      rotateCalendarFeedToken(includeCompleted),
    onSuccess: (updated) => {
      queryClient.setQueryData(integrationKeys.calendarFeed(), updated)
    },
  })
}
