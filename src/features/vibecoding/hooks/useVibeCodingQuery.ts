import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { vibeCodingKeys } from "@/lib/queryKeys"
import {
  deleteTaskAgentRun,
  getProjectAiAnalytics,
  getProjectAiConfig,
  getTaskAgentPromptBundle,
  getTaskAiSpec,
  listTaskAgentRuns,
  logTaskAgentRun,
  updateProjectAiConfig,
  updateTaskAiSpec,
  updateTaskReviewGate,
} from "../services/vibecoding.service"
import type {
  AiAgentRun,
  AiReviewGateStatus,
  CreateAiAgentRunRequest,
  ProjectAiConfig,
  TaskAiSpec,
  UpdateProjectAiConfigRequest,
  UpdateTaskAiSpecRequest,
} from "../types/vibecoding.types"

export function useProjectAiConfigQuery(projectId?: string) {
  return useQuery({
    queryKey: vibeCodingKeys.projectConfig(projectId ?? ""),
    queryFn: () => getProjectAiConfig(projectId!),
    enabled: Boolean(projectId),
    staleTime: 30_000,
  })
}

export function useProjectAiAnalyticsQuery(projectId?: string) {
  return useQuery({
    queryKey: vibeCodingKeys.projectAnalytics(projectId ?? ""),
    queryFn: () => getProjectAiAnalytics(projectId!),
    enabled: Boolean(projectId),
    staleTime: 20_000,
  })
}

export function useUpdateProjectAiConfigMutation(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpdateProjectAiConfigRequest) =>
      updateProjectAiConfig(projectId, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData<ProjectAiConfig>(
        vibeCodingKeys.projectConfig(projectId),
        updated
      )
      void queryClient.invalidateQueries({
        queryKey: vibeCodingKeys.projectAnalytics(projectId),
      })
    },
  })
}

export function useTaskAiSpecQuery(taskId?: string) {
  return useQuery({
    queryKey: vibeCodingKeys.taskSpec(taskId ?? ""),
    queryFn: () => getTaskAiSpec(taskId!),
    enabled: Boolean(taskId),
    staleTime: 20_000,
  })
}

export function useUpdateTaskAiSpecMutation(taskId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpdateTaskAiSpecRequest) => updateTaskAiSpec(taskId, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData<TaskAiSpec>(vibeCodingKeys.taskSpec(taskId), updated)
      void queryClient.invalidateQueries({
        queryKey: vibeCodingKeys.taskPromptBundle(taskId),
      })
    },
  })
}

export function useUpdateTaskReviewGateMutation(taskId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (status: AiReviewGateStatus) => updateTaskReviewGate(taskId, status),
    onSuccess: (updated) => {
      queryClient.setQueryData<TaskAiSpec>(vibeCodingKeys.taskSpec(taskId), updated)
    },
  })
}

export function useTaskAgentPromptBundleQuery(taskId?: string) {
  return useQuery({
    queryKey: vibeCodingKeys.taskPromptBundle(taskId ?? ""),
    queryFn: () => getTaskAgentPromptBundle(taskId!),
    enabled: Boolean(taskId),
    staleTime: 30_000,
  })
}

export function useTaskAgentRunsQuery(taskId?: string) {
  return useQuery({
    queryKey: vibeCodingKeys.taskRuns(taskId ?? ""),
    queryFn: () => listTaskAgentRuns(taskId!),
    enabled: Boolean(taskId),
    staleTime: 15_000,
  })
}

export function useLogTaskAgentRunMutation(taskId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateAiAgentRunRequest) => logTaskAgentRun(taskId, payload),
    onSuccess: (created) => {
      queryClient.setQueryData<AiAgentRun[]>(vibeCodingKeys.taskRuns(taskId), (prev = []) => [
        created,
        ...prev,
      ])
      void queryClient.invalidateQueries({ queryKey: vibeCodingKeys.taskSpec(taskId) })
    },
  })
}

export function useDeleteTaskAgentRunMutation(taskId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (runId: string) => deleteTaskAgentRun(taskId, runId),
    onSuccess: (_res, runId) => {
      queryClient.setQueryData<AiAgentRun[]>(vibeCodingKeys.taskRuns(taskId), (prev = []) =>
        prev.filter((r) => r.id !== runId)
      )
    },
  })
}
