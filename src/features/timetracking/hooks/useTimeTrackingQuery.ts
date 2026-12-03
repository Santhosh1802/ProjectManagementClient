import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { taskKeys, timeTrackingKeys } from "@/lib/queryKeys"
import {
  createProjectExpense,
  deleteProjectExpense,
  deleteTimeEntry,
  discardTimer,
  getActiveTimer,
  getProjectBudgetSummary,
  getTaskTimeSummary,
  getTimesheet,
  logManualTime,
  startTimer,
  stopTimer,
  updateMemberCapacity,
  updateProjectBudgetSettings,
  updateTimeEntry,
} from "../services/timetracking.service"
import type {
  CreateProjectExpenseRequest,
  CreateTimeEntryRequest,
  GetTimesheetParams,
  StartTimerRequest,
  StopTimerRequest,
  UpdateMemberCapacityRequest,
  UpdateProjectBudgetRequest,
  UpdateTimeEntryRequest,
} from "../types/timetracking.types"

const TIME_STALE_MS = 30_000

export function useActiveTimerQuery(enabled = true) {
  return useQuery({
    queryKey: timeTrackingKeys.activeTimer(),
    queryFn: getActiveTimer,
    enabled,
    staleTime: TIME_STALE_MS,
    refetchOnWindowFocus: true,
  })
}

export function useTaskTimeSummaryQuery(
  taskId: string | undefined,
  enabled = true
) {
  return useQuery({
    queryKey: timeTrackingKeys.taskSummary(taskId ?? ""),
    queryFn: () => getTaskTimeSummary(taskId ?? ""),
    enabled: Boolean(taskId) && enabled,
    staleTime: TIME_STALE_MS,
  })
}

export function useTimesheetQuery(
  params?: GetTimesheetParams,
  enabled = true
) {
  return useQuery({
    queryKey: timeTrackingKeys.timesheet(params),
    queryFn: () => getTimesheet(params),
    enabled,
    staleTime: TIME_STALE_MS,
  })
}

export function useProjectBudgetQuery(
  projectId: string | undefined,
  enabled = true
) {
  return useQuery({
    queryKey: timeTrackingKeys.projectBudget(projectId ?? ""),
    queryFn: () => getProjectBudgetSummary(projectId ?? ""),
    enabled: Boolean(projectId) && enabled,
    staleTime: TIME_STALE_MS,
  })
}

function invalidateScopedTimeQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  taskId?: string,
  projectId?: string
) {
  if (taskId) {
    void queryClient.invalidateQueries({
      queryKey: timeTrackingKeys.taskSummary(taskId),
    })
    void queryClient.invalidateQueries({
      queryKey: taskKeys.detail(taskId),
    })
  }
  if (projectId) {
    void queryClient.invalidateQueries({
      queryKey: timeTrackingKeys.projectBudget(projectId),
    })
  }
  void queryClient.invalidateQueries({
    queryKey: timeTrackingKeys.timesheets(),
  })
}

export function useStartTimerMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (request: StartTimerRequest) => startTimer(request),
    onSuccess: (startedEntry) => {
      queryClient.setQueryData(timeTrackingKeys.activeTimer(), startedEntry)
      invalidateScopedTimeQueries(
        queryClient,
        startedEntry.taskId,
        startedEntry.projectId
      )
    },
  })
}

export function useStopTimerMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (request?: StopTimerRequest) => stopTimer(request),
    onSuccess: (stoppedEntry) => {
      queryClient.setQueryData(timeTrackingKeys.activeTimer(), null)
      invalidateScopedTimeQueries(
        queryClient,
        stoppedEntry.taskId,
        stoppedEntry.projectId
      )
    },
  })
}

export function useDiscardTimerMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => discardTimer(),
    onSuccess: () => {
      queryClient.setQueryData(timeTrackingKeys.activeTimer(), null)
    },
  })
}

export function useLogManualTimeMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (request: CreateTimeEntryRequest) => logManualTime(request),
    onSuccess: (created) => {
      invalidateScopedTimeQueries(queryClient, created.taskId, created.projectId)
    },
  })
}

export function useUpdateTimeEntryMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      entryId,
      data,
    }: {
      entryId: string
      data: UpdateTimeEntryRequest
    }) => updateTimeEntry(entryId, data),
    onSuccess: (updated) => {
      invalidateScopedTimeQueries(queryClient, updated.taskId, updated.projectId)
    },
  })
}

export function useDeleteTimeEntryMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      entryId,
    }: {
      entryId: string
      taskId?: string
      projectId?: string
    }) => deleteTimeEntry(entryId),
    onSuccess: (_deleted, variables) => {
      invalidateScopedTimeQueries(
        queryClient,
        variables.taskId,
        variables.projectId
      )
    },
  })
}

export function useUpdateProjectBudgetMutation(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (request: UpdateProjectBudgetRequest) =>
      updateProjectBudgetSettings(projectId, request),
    onSuccess: (updatedSummary) => {
      queryClient.setQueryData(
        timeTrackingKeys.projectBudget(projectId),
        updatedSummary
      )
    },
  })
}

export function useUpdateMemberCapacityMutation(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      userId,
      data,
    }: {
      userId: string
      data: UpdateMemberCapacityRequest
    }) => updateMemberCapacity(projectId, userId, data),
    onSuccess: (updatedSummary) => {
      queryClient.setQueryData(
        timeTrackingKeys.projectBudget(projectId),
        updatedSummary
      )
    },
  })
}

export function useCreateProjectExpenseMutation(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (request: CreateProjectExpenseRequest) =>
      createProjectExpense(projectId, request),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: timeTrackingKeys.projectBudget(projectId),
      })
    },
  })
}

export function useDeleteProjectExpenseMutation(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (expenseId: string) =>
      deleteProjectExpense(projectId, expenseId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: timeTrackingKeys.projectBudget(projectId),
      })
    },
  })
}
