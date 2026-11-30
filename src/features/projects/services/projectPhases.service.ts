import api from "@/config/api"
import type { ApiResponse } from "@/features/tasks/types/task.types"
import type {
  CreatePhaseRequest,
  ProjectPhase,
  UpdatePhaseRequest,
} from "../types/phase.types"

/**
 * List phases / sprints for a project.
 * GET /api/projects/{projectId}/phases
 */
export async function getProjectPhases(projectId: string): Promise<ProjectPhase[]> {
  const response = await api.get<ApiResponse<ProjectPhase[]>>(
    `/projects/${projectId}/phases`
  )
  return response.data.data
}

/**
 * Create a new phase or sprint within a project.
 * POST /api/projects/{projectId}/phases
 */
export async function createProjectPhase(
  projectId: string,
  request: CreatePhaseRequest
): Promise<ProjectPhase> {
  const response = await api.post<ApiResponse<ProjectPhase>>(
    `/projects/${projectId}/phases`,
    request
  )
  return response.data.data
}

/**
 * Update a project phase / sprint.
 * PATCH /api/projects/{projectId}/phases/{phaseId}
 */
export async function updateProjectPhase(
  projectId: string,
  phaseId: string,
  request: UpdatePhaseRequest
): Promise<ProjectPhase> {
  const response = await api.patch<ApiResponse<ProjectPhase>>(
    `/projects/${projectId}/phases/${phaseId}`,
    request
  )
  return response.data.data
}

/**
 * Reorder phases within a project.
 * PUT /api/projects/{projectId}/phases/reorder
 */
export async function reorderProjectPhases(
  projectId: string,
  phaseIds: string[]
): Promise<ProjectPhase[]> {
  const response = await api.put<ApiResponse<ProjectPhase[]>>(
    `/projects/${projectId}/phases/reorder`,
    { phaseIds }
  )
  return response.data.data
}

/**
 * Delete a phase / sprint (tasks remain unassigned in the project).
 * DELETE /api/projects/{projectId}/phases/{phaseId}
 */
export async function deleteProjectPhase(
  projectId: string,
  phaseId: string
): Promise<boolean> {
  const response = await api.delete<ApiResponse<boolean>>(
    `/projects/${projectId}/phases/${phaseId}`
  )
  return response.data.data
}
