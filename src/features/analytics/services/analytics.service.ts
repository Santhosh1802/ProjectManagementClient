import api from "@/config/api"
import type { ApiResponse } from "@/features/projects/types/project.types"
import type {
  BurndownPoint,
  HistoricalAnalytics,
  OverviewAnalytics,
  ProjectAnalytics,
  WorkloadAnalytics,
} from "../types/analytics.types"

/**
 * Fetch overview analytics metrics across accessible projects.
 * GET /api/analytics/overview
 */
export async function getOverviewAnalytics(): Promise<OverviewAnalytics> {
  const res = await api.get<ApiResponse<OverviewAnalytics>>("/analytics/overview")
  return res.data.data
}

/**
 * Fetch project specific analytics.
 * GET /api/analytics/projects/{projectId}
 */
export async function getProjectAnalytics(projectId: string): Promise<ProjectAnalytics> {
  const res = await api.get<ApiResponse<ProjectAnalytics>>(`/analytics/projects/${projectId}`)
  return res.data.data
}

/**
 * Fetch team workload analytics.
 * GET /api/analytics/workload
 */
export async function getWorkloadAnalytics(projectId?: string | null): Promise<WorkloadAnalytics> {
  const params: Record<string, string> = {}
  if (projectId) {
    params.projectId = projectId
  }
  const res = await api.get<ApiResponse<WorkloadAnalytics>>("/analytics/workload", { params })
  return res.data.data
}

/**
 * Fetch historical burndown, velocity, cycle time, bottlenecks, and time/budget report.
 * GET /api/analytics/historical?projectId=...&days=30
 */
export async function getHistoricalAnalytics(
  projectId?: string | null,
  days = 30
): Promise<HistoricalAnalytics> {
  const params: Record<string, string | number> = { days }
  if (projectId) {
    params.projectId = projectId
  }
  const res = await api.get<ApiResponse<HistoricalAnalytics>>("/analytics/historical", {
    params,
  })
  return res.data.data
}

/**
 * Capture or refresh today's daily metric snapshot for a project.
 * POST /api/analytics/projects/{projectId}/snapshots
 */
export async function captureProjectSnapshot(
  projectId: string
): Promise<BurndownPoint> {
  const res = await api.post<ApiResponse<BurndownPoint>>(
    `/analytics/projects/${projectId}/snapshots`
  )
  return res.data.data
}
