import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { projectKeys, taskKeys } from "@/lib/queryKeys"
import {
  createProjectPhase,
  deleteProjectPhase,
  getProjectPhases,
  reorderProjectPhases,
  updateProjectPhase,
} from "../services/projectPhases.service"
import type { CreatePhaseRequest, UpdatePhaseRequest } from "../types/phase.types"

export function useProjectPhasesQuery(
  projectId: string | undefined,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: projectKeys.phases(projectId ?? ""),
    queryFn: () =>
      projectId ? getProjectPhases(projectId) : Promise.reject("No projectId"),
    enabled: Boolean(projectId) && (options?.enabled ?? true),
  })
}

export function useCreateProjectPhaseMutation(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (request: CreatePhaseRequest) => createProjectPhase(projectId, request),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: projectKeys.phases(projectId) })
      void queryClient.invalidateQueries({ queryKey: taskKeys.byProject(projectId) })
    },
  })
}

export function useUpdateProjectPhaseMutation(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ phaseId, data }: { phaseId: string; data: UpdatePhaseRequest }) =>
      updateProjectPhase(projectId, phaseId, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: projectKeys.phases(projectId) })
      void queryClient.invalidateQueries({ queryKey: taskKeys.byProject(projectId) })
      void queryClient.invalidateQueries({ queryKey: taskKeys.all })
    },
  })
}

export function useReorderProjectPhasesMutation(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (phaseIds: string[]) => reorderProjectPhases(projectId, phaseIds),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: projectKeys.phases(projectId) })
    },
  })
}

export function useDeleteProjectPhaseMutation(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (phaseId: string) => deleteProjectPhase(projectId, phaseId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: projectKeys.phases(projectId) })
      void queryClient.invalidateQueries({ queryKey: taskKeys.byProject(projectId) })
      void queryClient.invalidateQueries({ queryKey: taskKeys.all })
    },
  })
}
