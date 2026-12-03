import api from "@/config/api"
import type { ApiResponse } from "@/features/projects/types/project.types"
import type {
  AiAgentRun,
  AiReviewGateStatus,
  CreateAiAgentRunRequest,
  GeneratedAgentPromptBundle,
  ProjectAiAnalytics,
  ProjectAiConfig,
  TaskAiSpec,
  UpdateProjectAiConfigRequest,
  UpdateTaskAiSpecRequest,
} from "../types/vibecoding.types"

export async function getProjectAiConfig(projectId: string): Promise<ProjectAiConfig> {
  const res = await api.get<ApiResponse<ProjectAiConfig>>(`/projects/${projectId}/ai/config`)
  return res.data.data
}

export async function updateProjectAiConfig(
  projectId: string,
  payload: UpdateProjectAiConfigRequest
): Promise<ProjectAiConfig> {
  const res = await api.put<ApiResponse<ProjectAiConfig>>(
    `/projects/${projectId}/ai/config`,
    payload
  )
  return res.data.data
}

export async function getProjectAiAnalytics(projectId: string): Promise<ProjectAiAnalytics> {
  const res = await api.get<ApiResponse<ProjectAiAnalytics>>(
    `/projects/${projectId}/ai/analytics`
  )
  return res.data.data
}

export async function getTaskAiSpec(taskId: string): Promise<TaskAiSpec> {
  const res = await api.get<ApiResponse<TaskAiSpec>>(`/tasks/${taskId}/ai/spec`)
  return res.data.data
}

export async function updateTaskAiSpec(
  taskId: string,
  payload: UpdateTaskAiSpecRequest
): Promise<TaskAiSpec> {
  const res = await api.put<ApiResponse<TaskAiSpec>>(`/tasks/${taskId}/ai/spec`, payload)
  return res.data.data
}

export async function updateTaskReviewGate(
  taskId: string,
  reviewGateStatus: AiReviewGateStatus
): Promise<TaskAiSpec> {
  const res = await api.patch<ApiResponse<TaskAiSpec>>(`/tasks/${taskId}/ai/review-gate`, {
    reviewGateStatus,
  })
  return res.data.data
}

export async function getTaskAgentPromptBundle(
  taskId: string
): Promise<GeneratedAgentPromptBundle> {
  const res = await api.get<ApiResponse<GeneratedAgentPromptBundle>>(
    `/tasks/${taskId}/ai/prompt-bundle`
  )
  return res.data.data
}

export async function listTaskAgentRuns(taskId: string): Promise<AiAgentRun[]> {
  const res = await api.get<ApiResponse<AiAgentRun[]>>(`/tasks/${taskId}/ai/runs`)
  return res.data.data ?? []
}

export async function logTaskAgentRun(
  taskId: string,
  payload: CreateAiAgentRunRequest
): Promise<AiAgentRun> {
  const res = await api.post<ApiResponse<AiAgentRun>>(`/tasks/${taskId}/ai/runs`, payload)
  return res.data.data
}

export async function deleteTaskAgentRun(taskId: string, runId: string): Promise<void> {
  await api.delete(`/tasks/${taskId}/ai/runs/${runId}`)
}
