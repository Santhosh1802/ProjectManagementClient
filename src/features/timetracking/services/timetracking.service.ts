import api from "@/config/api"
import type { ApiResponse } from "@/features/projects/types/project.types"
import type {
  CreateProjectExpenseRequest,
  CreateTimeEntryRequest,
  GetTimesheetParams,
  ProjectBudgetSummary,
  ProjectExpense,
  StartTimerRequest,
  StopTimerRequest,
  TaskTimeSummary,
  TimeEntry,
  TimesheetResponse,
  UpdateMemberCapacityRequest,
  UpdateProjectBudgetRequest,
  UpdateTimeEntryRequest,
} from "../types/timetracking.types"

export async function getActiveTimer(): Promise<TimeEntry | null> {
  const response = await api.get<ApiResponse<TimeEntry | null>>(
    "/time-tracking/timer/active"
  )
  return response.data.data ?? null
}

export async function startTimer(
  request: StartTimerRequest
): Promise<TimeEntry> {
  const response = await api.post<ApiResponse<TimeEntry>>(
    "/time-tracking/timer/start",
    request
  )
  return response.data.data
}

export async function stopTimer(
  request?: StopTimerRequest
): Promise<TimeEntry> {
  const response = await api.post<ApiResponse<TimeEntry>>(
    "/time-tracking/timer/stop",
    request ?? {}
  )
  return response.data.data
}

export async function discardTimer(): Promise<boolean> {
  const response = await api.delete<ApiResponse<boolean>>(
    "/time-tracking/timer/discard"
  )
  return response.data.data
}

export async function logManualTime(
  request: CreateTimeEntryRequest
): Promise<TimeEntry> {
  const response = await api.post<ApiResponse<TimeEntry>>(
    "/time-tracking/entries",
    request
  )
  return response.data.data
}

export async function updateTimeEntry(
  entryId: string,
  request: UpdateTimeEntryRequest
): Promise<TimeEntry> {
  const response = await api.patch<ApiResponse<TimeEntry>>(
    `/time-tracking/entries/${entryId}`,
    request
  )
  return response.data.data
}

export async function deleteTimeEntry(entryId: string): Promise<boolean> {
  const response = await api.delete<ApiResponse<boolean>>(
    `/time-tracking/entries/${entryId}`
  )
  return response.data.data
}

export async function getTaskTimeSummary(
  taskId: string
): Promise<TaskTimeSummary> {
  const response = await api.get<ApiResponse<TaskTimeSummary>>(
    `/time-tracking/tasks/${taskId}/entries`
  )
  return response.data.data
}

export async function getTimesheet(
  params?: GetTimesheetParams
): Promise<TimesheetResponse> {
  const response = await api.get<ApiResponse<TimesheetResponse>>(
    "/time-tracking/timesheet",
    {
      params: {
        ...(params?.weekStart ? { weekStart: params.weekStart } : {}),
        ...(params?.userId ? { userId: params.userId } : {}),
        ...(params?.projectId ? { projectId: params.projectId } : {}),
        ...(params?.billableOnly !== undefined
          ? { billableOnly: params.billableOnly }
          : {}),
      },
    }
  )
  return response.data.data
}

export async function getProjectBudgetSummary(
  projectId: string
): Promise<ProjectBudgetSummary> {
  const response = await api.get<ApiResponse<ProjectBudgetSummary>>(
    `/projects/${projectId}/budget`
  )
  return response.data.data
}

export async function updateProjectBudgetSettings(
  projectId: string,
  request: UpdateProjectBudgetRequest
): Promise<ProjectBudgetSummary> {
  const response = await api.patch<ApiResponse<ProjectBudgetSummary>>(
    `/projects/${projectId}/budget/settings`,
    request
  )
  return response.data.data
}

export async function updateMemberCapacity(
  projectId: string,
  userId: string,
  request: UpdateMemberCapacityRequest
): Promise<ProjectBudgetSummary> {
  const response = await api.patch<ApiResponse<ProjectBudgetSummary>>(
    `/projects/${projectId}/budget/members/${userId}/capacity`,
    request
  )
  return response.data.data
}

export async function createProjectExpense(
  projectId: string,
  request: CreateProjectExpenseRequest
): Promise<ProjectExpense> {
  const response = await api.post<ApiResponse<ProjectExpense>>(
    `/projects/${projectId}/budget/expenses`,
    request
  )
  return response.data.data
}

export async function deleteProjectExpense(
  projectId: string,
  expenseId: string
): Promise<boolean> {
  const response = await api.delete<ApiResponse<boolean>>(
    `/projects/${projectId}/budget/expenses/${expenseId}`
  )
  return response.data.data
}
