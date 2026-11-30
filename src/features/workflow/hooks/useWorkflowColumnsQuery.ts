import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { projectKeys, taskKeys } from "@/lib/queryKeys"
import {
  applyProjectWorkflowTemplate,
  createProjectWorkflowColumn,
  deleteProjectWorkflowColumn,
  getProjectWorkflowColumns,
  reorderProjectWorkflowColumns,
  updateProjectWorkflowColumn,
} from "../services/workflowColumns.service"
import type {
  CreateWorkflowColumnRequest,
  UpdateWorkflowColumnRequest,
  WorkflowTemplateType,
} from "../types/workflowColumn.types"

export function useProjectWorkflowColumnsQuery(
  projectId: string | undefined,
  includeArchived = false,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: projectKeys.workflowColumns(projectId ?? "", includeArchived),
    queryFn: () =>
      projectId
        ? getProjectWorkflowColumns(projectId, includeArchived)
        : Promise.resolve([]),
    enabled: Boolean(projectId) && (options?.enabled ?? true),
  })
}

function invalidateWorkflowBoardQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  projectId: string
) {
  void queryClient.invalidateQueries({
    queryKey: [...projectKeys.detail(projectId), "workflow-columns"],
  })
  void queryClient.invalidateQueries({
    queryKey: taskKeys.byProject(projectId),
  })
  void queryClient.invalidateQueries({
    queryKey: taskKeys.all,
  })
  void queryClient.invalidateQueries({
    queryKey: projectKeys.detail(projectId),
  })
}

export function useCreateWorkflowColumnMutation(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (request: CreateWorkflowColumnRequest) =>
      createProjectWorkflowColumn(projectId, request),
    onSuccess: () => invalidateWorkflowBoardQueries(queryClient, projectId),
  })
}

export function useUpdateWorkflowColumnMutation(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      columnId,
      data,
    }: {
      columnId: string
      data: UpdateWorkflowColumnRequest
    }) => updateProjectWorkflowColumn(projectId, columnId, data),
    onSuccess: () => invalidateWorkflowBoardQueries(queryClient, projectId),
  })
}

export function useReorderWorkflowColumnsMutation(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (columnIds: string[]) =>
      reorderProjectWorkflowColumns(projectId, columnIds),
    onSuccess: () => invalidateWorkflowBoardQueries(queryClient, projectId),
  })
}

export function useApplyWorkflowTemplateMutation(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (template: WorkflowTemplateType) =>
      applyProjectWorkflowTemplate(projectId, template),
    onSuccess: () => invalidateWorkflowBoardQueries(queryClient, projectId),
  })
}

export function useDeleteWorkflowColumnMutation(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      columnId,
      fallbackColumnId,
    }: {
      columnId: string
      fallbackColumnId?: string
    }) => deleteProjectWorkflowColumn(projectId, columnId, fallbackColumnId),
    onSuccess: () => invalidateWorkflowBoardQueries(queryClient, projectId),
  })
}
