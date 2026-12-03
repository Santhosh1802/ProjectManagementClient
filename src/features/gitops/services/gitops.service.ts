import api from "@/config/api"
import type { ApiResponse } from "@/features/projects/types/project.types"
import type {
  CreateGitRepositoryRequest,
  CreateManualGitLinkRequest,
  GitRepository,
  TaskBranchSuggestion,
  TaskGitLink,
} from "../types/gitops.types"

export async function listProjectGitRepositories(projectId: string): Promise<GitRepository[]> {
  const res = await api.get<ApiResponse<GitRepository[]>>(
    `/projects/${projectId}/git/repositories`
  )
  return res.data.data ?? []
}

export async function connectProjectGitRepository(
  projectId: string,
  payload: CreateGitRepositoryRequest
): Promise<GitRepository> {
  const res = await api.post<ApiResponse<GitRepository>>(
    `/projects/${projectId}/git/repositories`,
    payload
  )
  return res.data.data
}

export async function rotateGitRepositorySecret(
  projectId: string,
  repositoryId: string
): Promise<GitRepository> {
  const res = await api.post<ApiResponse<GitRepository>>(
    `/projects/${projectId}/git/repositories/${repositoryId}/rotate-secret`
  )
  return res.data.data
}

export async function deleteProjectGitRepository(
  projectId: string,
  repositoryId: string
): Promise<void> {
  await api.delete(`/projects/${projectId}/git/repositories/${repositoryId}`)
}

export async function listTaskGitLinks(taskId: string): Promise<TaskGitLink[]> {
  const res = await api.get<ApiResponse<TaskGitLink[]>>(`/tasks/${taskId}/git/links`)
  return res.data.data ?? []
}

export async function getTaskBranchSuggestion(taskId: string): Promise<TaskBranchSuggestion> {
  const res = await api.get<ApiResponse<TaskBranchSuggestion>>(
    `/tasks/${taskId}/git/branch-suggestion`
  )
  return res.data.data
}

export async function addTaskManualGitLink(
  taskId: string,
  payload: CreateManualGitLinkRequest
): Promise<TaskGitLink> {
  const res = await api.post<ApiResponse<TaskGitLink>>(
    `/tasks/${taskId}/git/links`,
    payload
  )
  return res.data.data
}

export async function deleteTaskGitLink(taskId: string, linkId: string): Promise<void> {
  await api.delete(`/tasks/${taskId}/git/links/${linkId}`)
}
