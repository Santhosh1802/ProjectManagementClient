import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { gitOpsKeys } from "@/lib/queryKeys"
import {
  addTaskManualGitLink,
  connectProjectGitRepository,
  deleteProjectGitRepository,
  deleteTaskGitLink,
  getTaskBranchSuggestion,
  listProjectGitRepositories,
  listTaskGitLinks,
  rotateGitRepositorySecret,
} from "../services/gitops.service"
import type {
  CreateGitRepositoryRequest,
  CreateManualGitLinkRequest,
  GitRepository,
  TaskGitLink,
} from "../types/gitops.types"

export function useProjectGitRepositoriesQuery(projectId?: string) {
  return useQuery({
    queryKey: gitOpsKeys.projectRepos(projectId ?? ""),
    queryFn: () => listProjectGitRepositories(projectId!),
    enabled: Boolean(projectId),
    staleTime: 30_000,
  })
}

export function useConnectGitRepositoryMutation(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateGitRepositoryRequest) =>
      connectProjectGitRepository(projectId, payload),
    onSuccess: (created) => {
      queryClient.setQueryData<GitRepository[]>(
        gitOpsKeys.projectRepos(projectId),
        (prev = []) => [created, ...prev]
      )
    },
  })
}

export function useRotateGitSecretMutation(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (repositoryId: string) => rotateGitRepositorySecret(projectId, repositoryId),
    onSuccess: (updated) => {
      queryClient.setQueryData<GitRepository[]>(
        gitOpsKeys.projectRepos(projectId),
        (prev = []) => prev.map((r) => (r.id === updated.id ? updated : r))
      )
    },
  })
}

export function useDeleteGitRepositoryMutation(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (repositoryId: string) => deleteProjectGitRepository(projectId, repositoryId),
    onSuccess: (_res, repositoryId) => {
      queryClient.setQueryData<GitRepository[]>(
        gitOpsKeys.projectRepos(projectId),
        (prev = []) => prev.filter((r) => r.id !== repositoryId)
      )
    },
  })
}

export function useTaskGitLinksQuery(taskId?: string) {
  return useQuery({
    queryKey: gitOpsKeys.taskLinks(taskId ?? ""),
    queryFn: () => listTaskGitLinks(taskId!),
    enabled: Boolean(taskId),
    staleTime: 20_000,
  })
}

export function useTaskBranchSuggestionQuery(taskId?: string) {
  return useQuery({
    queryKey: gitOpsKeys.branchSuggestion(taskId ?? ""),
    queryFn: () => getTaskBranchSuggestion(taskId!),
    enabled: Boolean(taskId),
    staleTime: 60_000,
  })
}

export function useAddManualGitLinkMutation(taskId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateManualGitLinkRequest) =>
      addTaskManualGitLink(taskId, payload),
    onSuccess: (created) => {
      queryClient.setQueryData<TaskGitLink[]>(gitOpsKeys.taskLinks(taskId), (prev = []) => {
        const exists = prev.some((l) => l.id === created.id)
        return exists ? prev.map((l) => (l.id === created.id ? created : l)) : [created, ...prev]
      })
    },
  })
}

export function useDeleteTaskGitLinkMutation(taskId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (linkId: string) => deleteTaskGitLink(taskId, linkId),
    onSuccess: (_res, linkId) => {
      queryClient.setQueryData<TaskGitLink[]>(gitOpsKeys.taskLinks(taskId), (prev = []) =>
        prev.filter((l) => l.id !== linkId)
      )
    },
  })
}
