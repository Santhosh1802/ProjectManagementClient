import api from "@/config/api"
import type { ApiResponse } from "@/features/tasks/types/task.types"
import type {
  CreateWorkflowColumnRequest,
  UpdateWorkflowColumnRequest,
  WorkflowColumn,
  WorkflowTemplateType,
} from "../types/workflowColumn.types"

export async function getProjectWorkflowColumns(
  projectId: string,
  includeArchived = false
): Promise<WorkflowColumn[]> {
  const response = await api.get<ApiResponse<WorkflowColumn[]>>(
    `/projects/${projectId}/workflow-columns`,
    {
      params: { includeArchived },
    }
  )
  return response.data.data
}

export async function createProjectWorkflowColumn(
  projectId: string,
  request: CreateWorkflowColumnRequest
): Promise<WorkflowColumn> {
  const response = await api.post<ApiResponse<WorkflowColumn>>(
    `/projects/${projectId}/workflow-columns`,
    request
  )
  return response.data.data
}

export async function updateProjectWorkflowColumn(
  projectId: string,
  columnId: string,
  request: UpdateWorkflowColumnRequest
): Promise<WorkflowColumn> {
  const response = await api.patch<ApiResponse<WorkflowColumn>>(
    `/projects/${projectId}/workflow-columns/${columnId}`,
    request
  )
  return response.data.data
}

export async function reorderProjectWorkflowColumns(
  projectId: string,
  columnIds: string[]
): Promise<WorkflowColumn[]> {
  const response = await api.put<ApiResponse<WorkflowColumn[]>>(
    `/projects/${projectId}/workflow-columns/reorder`,
    { columnIds }
  )
  return response.data.data
}

export async function applyProjectWorkflowTemplate(
  projectId: string,
  template: WorkflowTemplateType
): Promise<WorkflowColumn[]> {
  const response = await api.post<ApiResponse<WorkflowColumn[]>>(
    `/projects/${projectId}/workflow-columns/apply-template`,
    { template }
  )
  return response.data.data
}

export async function deleteProjectWorkflowColumn(
  projectId: string,
  columnId: string,
  fallbackColumnId?: string
): Promise<boolean> {
  const response = await api.delete<ApiResponse<boolean>>(
    `/projects/${projectId}/workflow-columns/${columnId}`,
    {
      params: fallbackColumnId ? { fallbackColumnId } : undefined,
    }
  )
  return response.data.data
}
